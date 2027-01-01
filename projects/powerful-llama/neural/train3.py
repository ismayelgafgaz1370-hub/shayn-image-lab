"""Train the 33M-parameter LLaMA-style Powerful Transformer with GQA."""
import argparse,hashlib,json,math,os,random,signal
# 33M GQA training path: dim=384, heads=12, kv_heads=3, layers=8, ffn_hidden=3200.\n# Verified parameter target: 33,598,848.\n# Resumable 2000-step chunks keep training below GitHub-hosted runner limits.
# Scheduled workflow runs continue the checkpoint without relying on GITHUB_TOKEN workflow dispatch.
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
  a=str(r.get("input","")).strip();b=str(r.get("target",r.get("answer",""))).strip()
  if a and b:out.append({"input":a,"target":b})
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
 xs,ys,ms=data;T=max(len(xs[i]) for i in idx);n=len(idx);X=torch.full((n,T),pad,dtype=torch.long);Y=X.clone();M=torch.zeros((n,T),dtype=torch.bool)
 for j,i in enumerate(idx):
  L=len(xs[i]);X[j,:L]=torch.tensor(xs[i]);Y[j,:L]=torch.tensor(ys[i]);M[j,:L]=torch.tensor(ms[i])
 return X,Y,M
def evaluate(model,data,device,pad,batch_size):
 model.eval();tot=correct=0;ls=0.
 with torch.no_grad():
  for s in range(0,len(data[0]),batch_size):
   idx=list(range(s,min(s+batch_size,len(data[0]))));X,Y,M=batch(data,idx,pad);X=X.to(device);Y=Y.to(device);M=M.to(device);z=model(X)
   f=F.cross_entropy(z.reshape(-1,z.size(-1)),Y.reshape(-1),ignore_index=pad,reduction="none",label_smoothing=0.0).view_as(Y);ls+=float(f[M].sum());tot+=int(M.sum());correct+=int((z.argmax(-1)[M]==Y[M]).sum())
 return ls/max(1,tot),correct/max(1,tot)
def lr_at(step,total,base,warm):
 if step<=warm:return base*step/max(1,warm)
 t=(step-warm)/max(1,total-warm);return base*(.1+.9*.5*(1+math.cos(math.pi*t)))
def main():
 ap=argparse.ArgumentParser()
 for n in ("train","val","out","tokenizer"):ap.add_argument("--"+n,required=True)
 ap.add_argument("--vocab-size",type=int,default=3000);ap.add_argument("--dim",type=int,default=384);ap.add_argument("--heads",type=int,default=12);ap.add_argument("--kv-heads",type=int,default=3);ap.add_argument("--ffn-hidden",type=int,default=3072);ap.add_argument("--layers",type=int,default=8);ap.add_argument("--context",type=int,default=1024);ap.add_argument("--steps",type=int,default=40000);ap.add_argument("--run-steps",type=int,default=0);ap.add_argument("--lr",type=float,default=2.5e-4);ap.add_argument("--batch",type=int,default=16);ap.add_argument("--accum",type=int,default=1);ap.add_argument("--warmup",type=int,default=1500);ap.add_argument("--wd",type=float,default=.05);ap.add_argument("--dropout",type=float,default=.05);ap.add_argument("--label-smoothing",type=float,default=.03);ap.add_argument("--seed",type=int,default=7);ap.add_argument("--target-params",type=int,default=33571200);ap.add_argument("--checkpoint-in");ap.add_argument("--checkpoint-out",default="/tmp/powerful-llama-checkpoint.pt");ap.add_argument("--checkpoint-every",type=int,default=500)
 a=ap.parse_args();random.seed(a.seed);torch.manual_seed(a.seed);tr=read_rows(a.train);va=read_rows(a.val)
 if not tr:raise SystemExit("ERROR: empty training corpus")
 if os.path.exists(a.tokenizer):tok=load_tokenizer(json.loads(Path(a.tokenizer).read_text(encoding="utf-8")))
 else:tok=BPETokenizerV2(train_bpe([r["input"]+"\n"+r["target"] for r in tr],a.vocab_size));tok.save(a.tokenizer)
 if not isinstance(tok,BPETokenizerV2):raise SystemExit("ERROR: tokenizer must be v2")
 td,sktr=examples(tr,tok,a.context);vd,skva=examples(va,tok,a.context)
 if not td[0]:raise SystemExit("ERROR: no trainable examples")
 dev=torch.device("cuda" if torch.cuda.is_available() else "cpu")
 m=LlamaModel(len(tok.vocab),d=a.dim,h=a.heads,kv_heads=a.kv_heads,layers=a.layers,ctx=a.context,ffn_hidden=a.ffn_hidden,dropout=a.dropout).to(dev)
 init_llama(m,a.layers)
 params=sum(p.numel() for p in m.parameters())
 print(f"model_params={params} target={a.target_params} dim={a.dim} heads={a.heads} kv_heads={a.kv_heads} layers={a.layers} ffn_hidden={a.ffn_hidden}",flush=True)
 assert abs(params-a.target_params) <= 50000, f"parameter target missed: {params} vs {a.target_params}"
 opt=torch.optim.AdamW(m.parameters(),lr=a.lr,betas=(.9,.95),weight_decay=a.wd)
 step=0;order=[];rng=random.Random(a.seed);resume_mode="random"
 if a.checkpoint_in and os.path.exists(a.checkpoint_in):
  ck=torch.load(a.checkpoint_in,map_location=dev,weights_only=False)
  cfg=ck.get("config",{})
  expected={"dim":a.dim,"heads":a.heads,"kv_heads":a.kv_heads,"layers":a.layers,"ffn_hidden":a.ffn_hidden,"context":a.context,"vocab":len(tok.vocab),"params":params}
  for k,v in expected.items():
   if cfg.get(k)!=v:raise SystemExit(f"ERROR: checkpoint architecture mismatch for {k}: {cfg.get(k)} vs {v}")
  m.load_state_dict(ck["model"]);opt.load_state_dict(ck["optimizer"]);step=int(ck["step"]);order=list(ck.get("order",[]));rng.setstate(ck["python_rng"])
  torch.set_rng_state(ck["torch_rng"])
  resume_mode="resume"
  print(f"RESUMED checkpoint_step={step}",flush=True)
 total_end=a.steps if a.run_steps<=0 else min(a.steps,step+a.run_steps)
 def save_checkpoint():
  Path(a.checkpoint_out).parent.mkdir(parents=True,exist_ok=True)
  tmp=a.checkpoint_out+".tmp"
  torch.save({"version":1,"step":step,"model":m.state_dict(),"optimizer":opt.state_dict(),"order":order,"python_rng":rng.getstate(),"torch_rng":torch.get_rng_state(),"config":{"dim":a.dim,"heads":a.heads,"kv_heads":a.kv_heads,"layers":a.layers,"ffn_hidden":a.ffn_hidden,"context":a.context,"vocab":len(tok.vocab),"params":params}},tmp)
  os.replace(tmp,a.checkpoint_out)
 while step<total_end:
  m.train();opt.zero_grad();acc=0.
  for _ in range(max(1,a.accum)):
   if len(order)<min(a.batch,len(td[0])):order=list(range(len(td[0])));rng.shuffle(order)
   idx=[order.pop() for _ in range(min(a.batch,len(td[0])))]
   X,Y,M=batch(td,idx,tok.pad);X=X.to(dev);Y=Y.to(dev);M=M.to(dev);z=m(X)
   loss=F.cross_entropy(z.reshape(-1,z.size(-1)),Y.reshape(-1),ignore_index=tok.pad,reduction="none",label_smoothing=a.label_smoothing).view_as(Y);loss=loss[M].mean()/max(1,a.accum);loss.backward();acc+=float(loss.detach().cpu())
  torch.nn.utils.clip_grad_norm_(m.parameters(),1.0)
  for g in opt.param_groups:g["lr"]=lr_at(step+1,a.steps,a.lr,a.warmup)
  opt.step();step+=1
  if step==1 or step%max(1,a.checkpoint_every)==0 or step==total_end:
   save_checkpoint()
  if step==1 or step%max(1,a.steps//10)==0 or step==total_end:
   vl,va1=evaluate(m,vd,dev,tok.pad,a.batch);print(f"step={step} train_loss={acc:.4f} val_loss={vl:.4f} val_acc={va1:.4f}",flush=True)
 if step<a.steps:
  Path(a.out).write_text(json.dumps({"status":"checkpoint","init_mode":resume_mode,"trained_steps":step,"total_steps":a.steps,"format":5,"arch":"llama","context":a.context,"dim":a.dim,"layers":a.layers,"heads":a.heads,"kv_heads":a.kv_heads,"ffn_hidden":a.ffn_hidden,"params":params},ensure_ascii=False),encoding="utf-8")
  print(f"CHECKPOINT_READY step={step} target={a.steps} device={dev}",flush=True)
  return
 vl,va1=evaluate(m,vd,dev,tok.pad,a.batch);Path(a.out).write_text(json.dumps(export_llama(m,tok,a.context,a.steps,acc,vl,resume_mode),ensure_ascii=False),encoding="utf-8")
 print(f"trained={len(tr)} val={len(va)} skipped={sktr}/{skva} vocab={len(tok.vocab)} params={sum(p.numel() for p in m.parameters())} val_loss={vl:.4f} val_acc={va1:.4f} device={dev} init={resume_mode}")
if __name__=="__main__":main()
