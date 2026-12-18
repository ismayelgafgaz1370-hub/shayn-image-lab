"""Train the Powerful LLaMA Transformer from random initialization.

This is the corrected learning path: BPE tokens, explicit
<BOS> input <SEP> target <EOS>, loss on target tokens only, causal attention,
pre-LN blocks and GELU. No pretrained weights or external LLM are used.
"""
import argparse,json,math,random,re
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
    def __init__(self,d,h,dropout=0.0):
        super().__init__(); self.h=h; self.drop=nn.Dropout(dropout)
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
        x=x+self.drop(self.o(y))
        x=x+self.drop(self.w2(F.gelu(self.w1(self.n2(x)))))
        return x

class Model(nn.Module):
    def __init__(self,vocab,d,h,layers,ctx,dropout=0.0):
        super().__init__(); self.d=d; self.h=h; self.ctx=ctx
        self.emb=nn.Embedding(vocab,d); self.pos=nn.Parameter(torch.randn(ctx,d)*.02)
        self.blocks=nn.ModuleList([Block(d,h,dropout) for _ in range(layers)])
        self.norm=nn.LayerNorm(d); self.head=nn.Linear(d,vocab,bias=False)
    def forward(self,x):
        z=self.emb(x)+self.pos[:x.shape[1]]
        for b in self.blocks:z=b(z)
        return self.head(self.norm(z))

def make_examples(rows,tok,ctx):
    xs=[]; ys=[]; masks=[]; skipped=0
    for r in rows:
        ids=[tok.bos]+tok.encode(r["input"])+[tok.sep]+tok.encode(r["target"])+[tok.eos]
        if len(ids)<3:continue
        if len(ids)>ctx+1: skipped+=1; continue  # never truncate away <EOS>/target tokens
        x=ids[:-1]; y=ids[1:]
        mask=[0]*len(y)
        try: sep=x.index(tok.sep)
        except ValueError: continue
        for i in range(sep,len(y)): mask[i]=1
        xs.append(x); ys.append(y); masks.append(mask)
    make_examples.skipped=skipped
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

def augment_punct(rows,p,seed):
    """Training-only robustness augmentation: add a twin of a row whose input lacks its final punctuation.
    Teaches that a trailing ؟ . ! does not change the request. Validation/benchmark data are never augmented."""
    out=list(rows); rng=random.Random(seed)
    for r in rows:
        v=re.sub(r"[؟?.!،,]+\s*$","",r["input"]).strip()
        if v and v!=r["input"] and rng.random()<p: out.append({**r,"input":v})
    return out

def lr_at(step,total,base,warmup):
    if step<warmup: return base*step/max(1,warmup)
    t=(step-warmup)/max(1,total-warmup); return base*(0.1+0.9*0.5*(1+math.cos(math.pi*t)))

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--train",required=True); ap.add_argument("--val",required=True); ap.add_argument("--out",required=True)
    ap.add_argument("--vocab-size",type=int,default=1200); ap.add_argument("--dim",type=int,default=128); ap.add_argument("--heads",type=int,default=4); ap.add_argument("--layers",type=int,default=3); ap.add_argument("--context",type=int,default=80)
    ap.add_argument("--steps",type=int,default=2500); ap.add_argument("--lr",type=float,default=3e-4); ap.add_argument("--batch",type=int,default=16); ap.add_argument("--seed",type=int,default=7)
    ap.add_argument("--warmup",type=int,default=100); ap.add_argument("--dropout",type=float,default=0.0); ap.add_argument("--eval-every",type=int,default=0)
    ap.add_argument("--tokenizer",help="BPE json; loaded if it exists, otherwise learned from --train and saved here")
    ap.add_argument("--ckpt",help="resumable training state (torch file)"); ap.add_argument("--max-seconds",type=float,default=0,help="stop (and save --ckpt) after this many seconds; rerun to resume")
    ap.add_argument("--metrics",help="write training/validation metrics JSON here"); ap.add_argument("--aug-punct",type=float,default=0.0,help="probability of adding a final-punctuation-stripped twin of each training row")
    a=ap.parse_args(); random.seed(a.seed); torch.manual_seed(a.seed)
    import time,os
    t0=time.time()
    tr=read_rows(a.train); va=read_rows(a.val)
    if a.aug_punct>0: tr=augment_punct(tr,a.aug_punct,a.seed)
    if a.tokenizer and os.path.exists(a.tokenizer): tok=BPETokenizer(json.load(open(a.tokenizer,encoding="utf-8")))
    else:
        tok=BPETokenizer(train_bpe([r["input"]+" "+r["target"] for r in tr],a.vocab_size))
        if a.tokenizer: tok.save(a.tokenizer)
    train=make_examples(tr,tok,a.context); sk_tr=make_examples.skipped; val=make_examples(va,tok,a.context); sk_va=make_examples.skipped
    device=torch.device("cuda" if torch.cuda.is_available() else "cpu"); model=Model(len(tok.vocab),a.dim,a.heads,a.layers,a.context,a.dropout).to(device)
    pad=tok.stoi["<pad>"]; opt=torch.optim.AdamW(model.parameters(),lr=a.lr,weight_decay=.01)
    step=0; history=[]; order=[]; rng=random.Random(a.seed)
    if a.ckpt and os.path.exists(a.ckpt):
        st=torch.load(a.ckpt,map_location=device); model.load_state_dict(st["model"]); opt.load_state_dict(st["opt"]); step=st["step"]; history=st["history"]; rng.setstate(st["rng"]); order=st["order"]
        print(f"resumed at step {step}")
    n=len(train[0]); last=0.
    while step<a.steps:
        if len(order)<min(a.batch,n): order=list(range(n)); rng.shuffle(order)   # epoch-based sampling without replacement
        idx=[order.pop() for _ in range(min(a.batch,n))]; step+=1
        for g in opt.param_groups: g["lr"]=lr_at(step,a.steps,a.lr,a.warmup)
        model.train(); X,Y,M=batchify(*train,idx,pad); X=X.to(device);Y=Y.to(device);M=M.to(device)
        logits=model(X); losses=F.cross_entropy(logits.reshape(-1,logits.size(-1)),Y.reshape(-1),ignore_index=pad,reduction="none").view_as(Y)
        loss=losses[M].mean(); opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(),1.0); opt.step(); last=float(loss.detach().cpu())
        ev=a.eval_every or max(1,a.steps//10)
        if step==1 or step%ev==0 or step==a.steps:
            vl,vacc=evaluate(model,val,device,pad,a.batch); history.append({"step":step,"train_loss":last,"val_loss":vl,"val_token_acc":vacc})
            print(f"step={step} target_loss={last:.4f} val_loss={vl:.4f} val_tok_acc={vacc:.4f}",flush=True)
        if a.max_seconds and time.time()-t0>a.max_seconds and step<a.steps:
            torch.save({"model":model.state_dict(),"opt":opt.state_dict(),"step":step,"history":history,"rng":rng.getstate(),"order":order},a.ckpt)
            print(f"PAUSED at step {step}; rerun the same command to resume"); return
    vl,acc=evaluate(model,val,device,pad,a.batch)
    Path(a.out).write_text(json.dumps(export(model,tok,a.context,a.steps,last,vl),ensure_ascii=False),encoding="utf-8")
    params=sum(p.numel() for p in model.parameters())
    if a.metrics: Path(a.metrics).write_text(json.dumps({"params":params,"vocab":len(tok.vocab),"train_rows":len(tr),"val_rows":len(va),"skipped_too_long_train":sk_tr,"skipped_too_long_val":sk_va,"final_train_loss":last,"final_val_loss":vl,"final_val_token_acc":acc,"history":history},ensure_ascii=False,indent=1),encoding="utf-8")
    print(f"trained={len(tr)} val={len(va)} skipped_long={sk_tr}/{sk_va} vocab={len(tok.vocab)} params={params} train_loss={last:.4f} val_loss={vl:.4f} val_acc={acc:.4f} device={device}")

if __name__=="__main__": main()
