"""Train Powerful LLaMA from scratch with a small, explicit causal Transformer.

This uses PyTorch only as a numerical training framework. No pretrained model,
external LLM, or remote inference service is used. The exported JSON weights
match neural/transformer.js so the JavaScript runtime can perform inference.

A real capable model still needs a large, legally usable corpus and substantial
compute. The repository smoke test intentionally trains only a tiny model.
"""
import argparse, json, math, random
from pathlib import Path
import torch
import torch.nn as nn
import torch.nn.functional as F

def build_vocab(text):
    chars = sorted(set(text))
    specials = ["<pad>", "<eos>"]
    return specials + [c for c in chars if c not in specials]

def export_linear(weight):
    return weight.detach().cpu().tolist()

class TinyCausalTransformer(nn.Module):
    def __init__(self, vocab_size, dim, heads, layers, context):
        super().__init__()
        if dim % heads:
            raise ValueError("dim must be divisible by heads")
        self.dim, self.heads, self.layers, self.context = dim, heads, layers, context
        self.emb = nn.Parameter(torch.randn(vocab_size, dim) * 0.02)
        self.pos = nn.Parameter(torch.randn(context, dim) * 0.02)
        self.blocks = nn.ModuleList()
        for _ in range(layers):
            b = nn.ModuleDict({
                "Wq": nn.Linear(dim, dim, bias=False),
                "Wk": nn.Linear(dim, dim, bias=False),
                "Wv": nn.Linear(dim, dim, bias=False),
                "Wo": nn.Linear(dim, dim, bias=False),
                "g1": nn.Parameter(torch.ones(dim)),
                "b1": nn.Parameter(torch.zeros(dim)),
                "W1": nn.Linear(dim, dim, bias=False),
                "W2": nn.Linear(dim, dim, bias=False),
                "g2": nn.Parameter(torch.ones(dim)),
                "b2": nn.Parameter(torch.zeros(dim)),
            })
            self.blocks.append(b)
        self.lm_head = nn.Parameter(torch.randn(vocab_size, dim) * 0.02)

    def norm(self, x, g, b):
        return F.layer_norm(x, (self.dim,), g, b, 1e-5)

    def forward(self, ids):
        x = self.emb[ids] + self.pos[:ids.shape[1]]
        mask = torch.triu(torch.ones(ids.shape[1], ids.shape[1], device=ids.device), diagonal=1).bool()
        for b in self.blocks:
            q = b["Wq"](x); k = b["Wk"](x); v = b["Wv"](x)
            B,T,D = q.shape; hd = D // self.heads
            q = q.view(B,T,self.heads,hd).transpose(1,2)
            k = k.view(B,T,self.heads,hd).transpose(1,2)
            v = v.view(B,T,self.heads,hd).transpose(1,2)
            a = (q @ k.transpose(-2,-1)) / math.sqrt(hd)
            a = a.masked_fill(mask, -1e9)
            a = torch.softmax(a, dim=-1)
            y = (a @ v).transpose(1,2).contiguous().view(B,T,D)
            x = self.norm(x + b["Wo"](y), b["g1"], b["b1"])
            x = self.norm(x + b["W2"](F.relu(b["W1"](x))), b["g2"], b["b2"])
        return x @ self.lm_head.t()

def export_model(model, vocab, context, steps, loss):
    blocks=[]
    for b in model.blocks:
        blocks.append({
            "Wq": export_linear(b["Wq"].weight),
            "Wk": export_linear(b["Wk"].weight),
            "Wv": export_linear(b["Wv"].weight),
            "Wo": export_linear(b["Wo"].weight),
            "g1": b["g1"].detach().cpu().tolist(),
            "b1": b["b1"].detach().cpu().tolist(),
            "W1": export_linear(b["W1"].weight),
            "W2": export_linear(b["W2"].weight),
            "g2": b["g2"].detach().cpu().tolist(),
            "b2": b["b2"].detach().cpu().tolist(),
            "heads": model.heads,
        })
    return {
        "format": 2, "type": "causal-transformer", "tokenizer": "character",
        "vocab": vocab, "dim": model.dim, "heads": model.heads,
        "layers": model.layers, "context": context,
        "emb": model.emb.detach().cpu().tolist(),
        "pos": model.pos.detach().cpu().tolist(),
        "blocks": blocks, "lmHead": model.lm_head.detach().cpu().tolist(),
        "trained_steps": steps, "training_loss": float(loss),
        "status": "trained-from-scratch"
    }

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--corpus",required=True); ap.add_argument("--out",required=True)
    ap.add_argument("--dim",type=int,default=64); ap.add_argument("--heads",type=int,default=4)
    ap.add_argument("--layers",type=int,default=2); ap.add_argument("--context",type=int,default=128)
    ap.add_argument("--steps",type=int,default=1000); ap.add_argument("--lr",type=float,default=3e-4)
    ap.add_argument("--seed",type=int,default=7)
    args=ap.parse_args()
    random.seed(args.seed); torch.manual_seed(args.seed)
    text=Path(args.corpus).read_text(encoding="utf-8")
    vocab=build_vocab(text); stoi={c:i for i,c in enumerate(vocab)}
    eos=stoi["<eos>"]; ids=[stoi[c] for c in text] + [eos]
    if len(ids)<3: raise ValueError("corpus is too small")
    if len(ids)>200000: ids=ids[:200000]
    device=torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model=TinyCausalTransformer(len(vocab),args.dim,args.heads,args.layers,args.context).to(device)
    opt=torch.optim.AdamW(model.parameters(),lr=args.lr)
    last=0.0
    model.train()
    for step in range(1,args.steps+1):
        if len(ids)<=args.context+1: start=0
        else: start=random.randrange(0,len(ids)-args.context-1)
        chunk=torch.tensor(ids[start:start+args.context+1],dtype=torch.long,device=device).unsqueeze(0)
        x,y=chunk[:,:-1],chunk[:,1:]
        loss=F.cross_entropy(model(x).reshape(-1,len(vocab)),y.reshape(-1))
        opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(),1.0); opt.step()
        last=float(loss.detach().cpu())
        if step==1 or step%max(1,args.steps//10)==0: print(f"step={step} loss={last:.4f}")
    out=Path(args.out); out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(export_model(model,vocab,args.context,args.steps,last),ensure_ascii=False),encoding="utf-8")
    print(f"Wrote trained model: {out} | device={device} | vocab={len(vocab)} | loss={last:.4f}")

if __name__=="__main__":
    main()
