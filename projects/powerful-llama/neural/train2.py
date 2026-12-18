"""Train the Powerful LLaMA Transformer from random initialization.

This is the corrected learning path: BPE tokens, explicit
<BOS> input <SEP> target <EOS>, loss on target tokens only, causal attention,
pre-LN blocks and GELU. No pretrained weights or external LLM are used.
"""
import argparse,json,math,random
from pathlib import Path
import torch
import torch.nn as nn
import torch.nn.functional as F
from tokenizer import BPETokenizer,train_bpe

def read_rows(path):
    out=[]
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        try:r=json.loads(line)
        except Exception:continue
        if r.get("input") and r.get("target"): out.append(r)
    return out

class Block(nn.Module):
    def __init__(self,d,h):
        super().__init__(); self.h=h
        self.n1=nn.LayerNorm(d); self.q=nn.Linear(d,d); self.k=nn.Linear(d,d); self.v=nn.Linear(d,d); self.o=nn.Linear(d,d)
        self.n2=nn.LayerNorm(d); self.w1=nn.Linear(d,4*d); self.w2=nn.Linear(4*d,d)
    def forward(self,x):
        z=self.n1(x); B,T,D=z.shape; hd=D//self.h
        q=self.q(z).view(B,T,self.h,hd).transpose(1,2)
        k=self.k(z).view(B,T,self.h,hd).transpose(1,2)
        v=self.v(z).view(B,T,self.h,hd).transpose(1,2)
        a=(q@k.transpose(-2,-1))/math.sqrt(hd)
        mask=torch.triu(torch.ones(T,T,device=x.device,dtype=torch.bool),1)
        a=a.masked_fill(mask,-1e9)
        a=F.softmax(a,-1)
        y=(a@v).transpose(1,2).contiguous().view(B,T,D)
        x=x+self.o(y)
        x=x+self.w2(F.gelu(self.w1(self.n2(x))))
        return x

class Model(nn.Module):
    def __init__(self,vocab,d,h,layers,ctx):
        super().__init__(); self.d=d; self.h=h; self.ctx=ctx
        self.emb=nn.Embedding(vocab,d); self.pos=nn.Parameter(torch.randn(ctx,d)*.02)
        self.blocks=nn.ModuleList([Block(d,h) for _ in range(layers)])
        self.norm=nn.LayerNorm(d); self.head=nn.Linear(d,vocab,bias=False)
    def forward(self,x):
        z=self.emb(x)+self.pos[:x.shape[1]]
        for b in self.blocks:z=b(z)
        return self.head(self.norm(z))

def make_examples(rows,tok,ctx):
    xs=[]; ys=[]; masks=[]
    for r in rows:
        ids=[tok.bos]+tok.encode(r["input"])+[tok.sep]+tok.encode(r["target"])+[tok.eos]
        if len(ids)<3:continue
        ids=ids[:ctx+1]
        x=ids[:-1]; y=ids[1:]
        mask=[0]*len(y)
        try: sep=x.index(tok.sep)
        except ValueError: continue
        for i in range(sep,len(y)): mask[i]=1
        xs.append(x); ys.append(y); masks.append(mask)
    return xs,ys,masks

def batchify(xs,ys,masks,idx,pad):
    n=len(idx); T=max(len(xs[i]) for i in idx)
    X=torch.full((n,T),pad,dtype=torch.long); Y=torch.full((n,T),pad,dtype=torch.long); M=torch.zeros((n,T),dtype=torch.bool)
    for j,i in enumerate(idx):
        L=len(xs[i]); X[j,:L]=torch.tensor(xs[i]); Y[j,:L]=torch.tensor(ys[i]); M[j,:L]=torch.tensor(masks[i],dtype=torch.bool)
    return X,Y,M

def evaluate(model,data,device,pad,batch=16):
    model.eval(); total=correct=0; loss_sum=0.
    with torch.no_grad():
        for s in range(0,len(data[0]),batch):
            idx=list(range(s,min(s+batch,len(data[0])))); X,Y,M=batchify(*data,idx,pad); X=X.to(device);Y=Y.to(device);M=M.to(device)
            logits=model(X); flat=F.cross_entropy(logits.reshape(-1,logits.size(-1)),Y.reshape(-1),ignore_index=pad,reduction="none").view_as(Y)
            loss_sum+=float(flat[M].sum()); total+=int(M.sum()); correct+=int((logits.argmax(-1)[M]==Y[M]).sum())
    return loss_sum/max(total,1),correct/max(total,1)

def export(model,tok,ctx,steps,train_loss,val_loss):
    def mat(w): return w.detach().cpu().tolist()
    blocks=[]
    for b in model.blocks:
        blocks.append({"heads":b.h,"norm1_g":b.n1.weight.detach().cpu().tolist(),"norm1_b":b.n1.bias.detach().cpu().tolist(),
        "Wq":mat(b.q.weight),"bq":b.q.bias.detach().cpu().tolist(),"Wk":mat(b.k.weight),"bk":b.k.bias.detach().cpu().tolist(),
        "Wv":mat(b.v.weight),"bv":b.v.bias.detach().cpu().tolist(),"Wo":mat(b.o.weight),"bo":b.o.bias.detach().cpu().tolist(),
        "norm2_g":b.n2.weight.detach().cpu().tolist(),"norm2_b":b.n2.bias.detach().cpu().tolist(),
        "W1":mat(b.w1.weight),"b1":b.w1.bias.detach().cpu().tolist(),"W2":mat(b.w2.weight),"b2":b.w2.bias.detach().cpu().tolist()})
    return {"format":3,"type":"causal-transformer","tokenizer":"bpe-from-scratch","tokenizer_model":tok.model,
    "vocab":tok.vocab,"dim":model.d,"heads":model.h,"layers":len(model.blocks),"context":ctx,
    "emb":model.emb.weight.detach().cpu().tolist(),"pos":model.pos.detach().cpu().tolist(),
    "blocks":blocks,"finalNormG":model.norm.weight.detach().cpu().tolist(),"finalNormB":model.norm.bias.detach().cpu().tolist(),
    "lmHead":model.head.weight.detach().cpu().tolist(),"trained_steps":steps,
    "training_loss":train_loss,"validation_loss":val_loss,"status":"trained-from-scratch"}

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--train",required=True); ap.add_argument("--val",required=True); ap.add_argument("--out",required=True)
    ap.add_argument("--vocab-size",type=int,default=1200); ap.add_argument("--dim",type=int,default=128); ap.add_argument("--heads",type=int,default=4); ap.add_argument("--layers",type=int,default=3); ap.add_argument("--context",type=int,default=80)
    ap.add_argument("--steps",type=int,default=2500); ap.add_argument("--lr",type=float,default=3e-4); ap.add_argument("--batch",type=int,default=16); ap.add_argument("--seed",type=int,default=7)
    a=ap.parse_args(); random.seed(a.seed); torch.manual_seed(a.seed)
    tr=read_rows(a.train); va=read_rows(a.val)
    tok=BPETokenizer(train_bpe([r["input"]+" "+r["target"] for r in tr],a.vocab_size))
    train=make_examples(tr,tok,a.context); val=make_examples(va,tok,a.context)
    device=torch.device("cuda" if torch.cuda.is_available() else "cpu"); model=Model(len(tok.vocab),a.dim,a.heads,a.layers,a.context).to(device)
    opt=torch.optim.AdamW(model.parameters(),lr=a.lr,weight_decay=.01); last=0.
    model.train()
    for step in range(1,a.steps+1):
        idx=[random.randrange(len(train[0])) for _ in range(min(a.batch,len(train[0])))]
        X,Y,M=batchify(*train,idx,tok.stoi["<pad>"]); X=X.to(device);Y=Y.to(device);M=M.to(device)
        logits=model(X); losses=F.cross_entropy(logits.reshape(-1,logits.size(-1)),Y.reshape(-1),ignore_index=tok.stoi["<pad>"],reduction="none").view_as(Y)
        loss=losses[M].mean(); opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(),1.0); opt.step(); last=float(loss.detach().cpu())
        if step==1 or step%max(1,a.steps//10)==0: print(f"step={step} target_loss={last:.4f}")
    vl,acc=evaluate(model,val,device,tok.stoi["<pad>"],a.batch)
    Path(a.out).write_text(json.dumps(export(model,tok,a.context,a.steps,last,vl),ensure_ascii=False),encoding="utf-8")
    print(f"trained={len(tr)} val={len(va)} vocab={len(tok.vocab)} params={sum(p.numel() for p in model.parameters())} train_loss={last:.4f} val_loss={vl:.4f} val_acc={acc:.4f} device={device}")

if __name__=="__main__": main()
