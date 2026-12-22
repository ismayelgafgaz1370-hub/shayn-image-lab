"""Train LLaMA-style Powerful Transformer from random initialization.

This training path deliberately improves the same 7M-parameter model before any
capacity increase: clean target-only loss, RoPE/RMSNorm/SwiGLU, tied embeddings,
cosine LR, AdamW, gradient clipping, training-only dropout, and punctuation
robustness augmentation. No pretrained weights or external LLM are used.
"""
import argparse,json,math,os,random,re,time
from pathlib import Path
import torch
import torch.nn.functional as F
from tokenizer_v2 import BPETokenizerV2,train_bpe,load_tokenizer
from model_llama import LlamaModel,init_llama,export_llama

def read_rows(path):
    out=[]
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        try:r=json.loads(line)
        except Exception:continue
        a=str(r.get("input","")).strip(); b=str(r.get("target",r.get("answer",""))).strip()
        if a and b: out.append({"input":a,"target":b})
    return out

def augment_punctuation(rows,prob,seed):
    if prob<=0:return rows
    rng=random.Random(seed); out=list(rows)
    for r in rows:
        s=re.sub(r"[؟?!.,،؛:]+\s*$","",r["input"]).strip()
        if s and s!=r["input"] and rng.random()<prob:
            out.append({"input":s,"target":r["target"]})
    return out

def examples(rows,tok,ctx):
    xs=[];ys=[];ms=[];sk=0
    for r in rows:
        ids=[tok.bos]+tok.encode(r["input"])+[tok.sep]+tok.encode(r["target"])+[tok.eos]
        if len(ids)<3 or len(ids)>ctx+1:sk+=1;continue
        x,y=ids[:-1],ids[1:];sep=x.index(tok.sep);m=[0]*len(y)
        for i in range(sep,len(y)):m[i]=1
        xs.append(x);ys.append(y);ms.append(m)
    return (xs,ys,ms),sk

def batch(data,idx,pad):
    xs,ys,ms=data;T=max(len(xs[i]) for i in idx);n=len(idx)
    X=torch.full((n,T),pad,dtype=torch.long);Y=X.clone();M=torch.zeros((n,T),dtype=torch.bool)
    for j,i in enumerate(idx):
        L=len(xs[i]);X[j,:L]=torch.tensor(xs[i]);Y[j,:L]=torch.tensor(ys[i]);M[j,:L]=torch.tensor(ms[i])
    return X,Y,M

def evaluate(model,data,device,pad,batch_size):
    model.eval();tot=correct=0;ls=0.
    with torch.no_grad():
        for s in range(0,len(data[0]),batch_size):
            idx=list(range(s,min(s+batch_size,len(data[0]))));X,Y,M=batch(data,idx,pad)
            X=X.to(device);Y=Y.to(device);M=M.to(device);z=model(X)
            f=F.cross_entropy(z.reshape(-1,z.size(-1)),Y.reshape(-1),ignore_index=pad,reduction="none").view_as(Y)
            ls+=float(f[M].sum());tot+=int(M.sum());correct+=int((z.argmax(-1)[M]==Y[M]).sum())
    return ls/max(1,tot),correct/max(1,tot)

def lr_at(step,total,base,warm):
    if step<=warm:return base*step/max(1,warm)
    t=(step-warm)/max(1,total-warm)
    return base*(.1+.9*.5*(1+math.cos(math.pi*t)))

def main():
    ap=argparse.ArgumentParser()
    for n in ("train","val","out","tokenizer"):ap.add_argument("--"+n,required=True)
    ap.add_argument("--vocab-size",type=int,default=3000);ap.add_argument("--dim",type=int,default=256)
    ap.add_argument("--heads",type=int,default=8);ap.add_argument("--layers",type=int,default=6);ap.add_argument("--context",type=int,default=128)
    ap.add_argument("--steps",type=int,default=100000);ap.add_argument("--lr",type=float,default=3e-4);ap.add_argument("--batch",type=int,default=16)
    ap.add_argument("--accum",type=int,default=4);ap.add_argument("--warmup",type=int,default=750);ap.add_argument("--wd",type=float,default=.05)
    ap.add_argument("--dropout",type=float,default=.08);ap.add_argument("--aug-punct",type=float,default=.25);ap.add_argument("--seed",type=int,default=7)
    ap.add_argument("--checkpoint");ap.add_argument("--time-limit",type=float,default=0)
    a=ap.parse_args();random.seed(a.seed);torch.manual_seed(a.seed)
    tr=read_rows(a.train);va=read_rows(a.val)
    if not tr:raise SystemExit("ERROR: empty training corpus")
    tr=augment_punctuation(tr,a.aug_punct,a.seed)
    if os.path.exists(a.tokenizer):tok=load_tokenizer(json.loads(Path(a.tokenizer).read_text(encoding="utf-8")))
    else:
        tok=BPETokenizerV2(train_bpe([r["input"]+"\n"+r["target"] for r in tr],a.vocab_size));tok.save(a.tokenizer)
    if not isinstance(tok,BPETokenizerV2):raise SystemExit("ERROR: tokenizer must be v2")
    td,sktr=examples(tr,tok,a.context);vd,skva=examples(va,tok,a.context)
    if not td[0]:raise SystemExit("ERROR: no trainable examples")
    dev=torch.device("cuda" if torch.cuda.is_available() else "cpu")
    m=LlamaModel(len(tok.vocab),a.dim,a.heads,a.layers,a.context,dropout=a.dropout).to(dev);init_llama(m,a.layers)
    opt=torch.optim.AdamW(m.parameters(),lr=a.lr,betas=(.9,.95),weight_decay=a.wd)
    step=0;order=[];rng=random.Random(a.seed);last=0.;t0=time.time();best_val=float("inf");bad=0
    if a.checkpoint and os.path.exists(a.checkpoint):
        c=torch.load(a.checkpoint,weights_only=False,map_location=dev);m.load_state_dict(c["model"]);opt.load_state_dict(c["opt"])
        step,order,last=c["step"],c["order"],c["loss"];rng.setstate(c["rng"]);torch.set_rng_state(c["torch_rng"])
    def save_ck():
        if a.checkpoint:torch.save({"model":m.state_dict(),"opt":opt.state_dict(),"step":step,"order":order,"loss":last,"rng":rng.getstate(),"torch_rng":torch.get_rng_state()},a.checkpoint)
    while step<a.steps:
        m.train();opt.zero_grad();acc=0.
        for _ in range(max(1,a.accum)):
            if len(order)<min(a.batch,len(td[0])):order=list(range(len(td[0])));rng.shuffle(order)
            idx=[order.pop() for _ in range(min(a.batch,len(td[0])))]
            X,Y,M=batch(td,idx,tok.pad);X=X.to(dev);Y=Y.to(dev);M=M.to(dev);z=m(X)
            loss=F.cross_entropy(z.reshape(-1,z.size(-1)),Y.reshape(-1),ignore_index=tok.pad,reduction="none").view_as(Y)
            loss=loss[M].mean()/max(1,a.accum);loss.backward();acc+=float(loss.detach().cpu())
        torch.nn.utils.clip_grad_norm_(m.parameters(),1.0)
        for g in opt.param_groups:g["lr"]=lr_at(step+1,a.steps,a.lr,a.warmup)
        opt.step();step+=1;last=acc
        if step==1 or step%max(1,a.steps//10)==0 or step==a.steps:
            vl,va1=evaluate(m,vd,dev,tok.pad,a.batch);print(f"step={step} train_loss={last:.4f} val_loss={vl:.4f} val_acc={va1:.4f}",flush=True)
            if vl < best_val - 1e-4: best_val=vl; bad=0
            else: bad+=1
            if step >= max(20000,a.steps//3) and bad >= 8:
                save_ck(); print(f"EARLY_STOP step={step} val_loss={vl:.4f} best={best_val:.4f}"); break
        if a.time_limit and time.time()-t0>a.time_limit and step<a.steps:
            save_ck();print(f"PAUSED step={step} loss={last:.4f}");return
    save_ck();vl,va1=evaluate(m,vd,dev,tok.pad,a.batch)
    Path(a.out).write_text(json.dumps(export_llama(m,tok,a.context,a.steps,last,vl),ensure_ascii=False),encoding="utf-8")
    print(f"trained={len(tr)} val={len(va)} skipped={sktr}/{skva} vocab={len(tok.vocab)} params={sum(p.numel() for p in m.parameters())} val_loss={vl:.4f} val_acc={va1:.4f} device={dev} dropout={a.dropout} aug_punct={a.aug_punct}")

if __name__=="__main__":main()
