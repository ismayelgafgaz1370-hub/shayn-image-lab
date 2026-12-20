"""Generalisation-phase trainer (same exported format-3 layout, so transformer.js runs it unchanged).

What changed relative to train2.py, and the root cause each change addresses
---------------------------------------------------------------------------
* Guards: train2 happily trained on an EMPTY corpus and then re-used the 87-byte
  tokenizer file written by that failed run (every character -> <unk>); the run
  looked healthy (val token-acc 0.98) while learning nothing. train3 refuses an
  empty corpus, validates a pre-existing tokenizer against the corpus (unk rate)
  and records the tokenizer's SHA-256 in the metrics.
* Initialisation: nn.Embedding(N(0,1)) + default Linear init gave an initial
  loss of 7.2 on a 1.2k vocab (ln V = 7.1) with unit-variance embeddings next to
  LayerNorm'd features. train3 uses GPT-style N(0,0.02) init and scales the two
  residual-output projections of each block by 1/sqrt(2*layers), so deep blocks
  start close to identity.
* Tied input/output embeddings (exported lmHead == emb; no JS change): halves the
  vocab-sized parameters, which dominate a ~1M-parameter model, and forces output
  tokens to live in the same space as input tokens (helps copy-type skills).
* Weight decay is applied only to matrices (not bias/LayerNorm/embeddings/pos).
* AdamW betas (0.9,0.95); dropout available (JS runtime ignores it: inference only).
* Resumable checkpoints are written periodically, not only on timeout, and keep
  tokenizer + config so a resumed run cannot silently change them.
"""
import argparse,hashlib,json,math,os,random,time
from pathlib import Path
import torch,torch.nn.functional as F
from train2 import Model,make_examples,batchify,evaluate,export,lr_at,read_rows
from model_rope import RModel
from tokenizer_v2 import BPETokenizerV2,train_bpe,load_tokenizer

def init_weights(model,layers,tie):
    std=0.02
    for m in model.modules():
        if isinstance(m,torch.nn.Linear):
            torch.nn.init.normal_(m.weight,0.,std)
            if m.bias is not None: torch.nn.init.zeros_(m.bias)
        elif isinstance(m,torch.nn.Embedding): torch.nn.init.normal_(m.weight,0.,std)
    for b in model.blocks:
        torch.nn.init.normal_(b.o.weight,0.,std/math.sqrt(2*layers)); torch.nn.init.normal_(b.w2.weight,0.,std/math.sqrt(2*layers))
    if not getattr(model,"rope",False): torch.nn.init.normal_(model.pos,0.,std)
    if tie: model.head.weight=model.emb.weight

def param_groups(model,wd):
    decay=[];no=[]
    for n,p in model.named_parameters():
        (decay if p.ndim==2 and not n.startswith(("emb","pos","head")) else no).append(p)
    return [{"params":decay,"weight_decay":wd},{"params":no,"weight_decay":0.}]

def unk_rate(tok,rows):
    tot=unk=0
    for r in rows[:3000]:
        for i in tok.encode(r["input"])+tok.encode(r["target"]): tot+=1; unk+=(i==tok.unk)
    return unk/max(tot,1)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--train",required=True); ap.add_argument("--val",required=True); ap.add_argument("--out",required=True)
    ap.add_argument("--vocab-size",type=int,default=1200); ap.add_argument("--dim",type=int,default=128); ap.add_argument("--heads",type=int,default=4); ap.add_argument("--layers",type=int,default=3); ap.add_argument("--context",type=int,default=112)
    ap.add_argument("--steps",type=int,default=3000); ap.add_argument("--lr",type=float,default=1e-3); ap.add_argument("--batch",type=int,default=32); ap.add_argument("--seed",type=int,default=7)
    ap.add_argument("--warmup",type=int,default=150); ap.add_argument("--dropout",type=float,default=0.05); ap.add_argument("--wd",type=float,default=0.05); ap.add_argument("--no-tie",action="store_true"); ap.add_argument("--rope",action="store_true",help="rotary positions instead of learned absolute ones (export format 4)")
    ap.add_argument("--eval-every",type=int,default=0); ap.add_argument("--tokenizer",required=True,help="v2 BPE json: loaded+validated if present, else learned from --train and saved")
    ap.add_argument("--ckpt"); ap.add_argument("--ckpt-every",type=int,default=500); ap.add_argument("--max-seconds",type=float,default=0); ap.add_argument("--metrics")
    a=ap.parse_args(); random.seed(a.seed); torch.manual_seed(a.seed); t0=time.time(); tie=not a.no_tie
    tr=read_rows(a.train); va=read_rows(a.val)
    if not tr: raise SystemExit("ERROR: empty training corpus: "+a.train)
    if os.path.exists(a.tokenizer):
        tok=load_tokenizer(json.load(open(a.tokenizer,encoding="utf-8")))
        if not isinstance(tok,BPETokenizerV2): raise SystemExit("ERROR: --tokenizer is not a v2 model")
        u=unk_rate(tok,tr)
        if u>0.005: raise SystemExit(f"ERROR: tokenizer {a.tokenizer} does not fit this corpus (unk rate {u:.3f}); delete it to relearn")
    else:
        tok=BPETokenizerV2(train_bpe([r["input"]+"\n"+r["target"] for r in tr],a.vocab_size)); tok.save(a.tokenizer)
    tok_sha=hashlib.sha256(Path(a.tokenizer).read_bytes()).hexdigest()
    train=make_examples(tr,tok,a.context); sk_tr=make_examples.skipped; val=make_examples(va,tok,a.context); sk_va=make_examples.skipped
    if not train[0]: raise SystemExit("ERROR: no trainable examples (all longer than context?)")
    device=torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model=(RModel if a.rope else Model)(len(tok.vocab),a.dim,a.heads,a.layers,a.context,a.dropout).to(device); init_weights(model,a.layers,tie)
    pad=tok.pad; opt=torch.optim.AdamW(param_groups(model,a.wd),lr=a.lr,betas=(.9,.95))
    step=0; history=[]; order=[]; rng=random.Random(a.seed); cfg={"dim":a.dim,"heads":a.heads,"layers":a.layers,"context":a.context,"tie":tie,"rope":a.rope,"tok_sha":tok_sha}
    if a.ckpt and os.path.exists(a.ckpt):
        st=torch.load(a.ckpt,map_location=device,weights_only=False)
        if st["cfg"]!=cfg: raise SystemExit(f"ERROR: checkpoint config {st['cfg']} != requested {cfg}")
        model.load_state_dict(st["model"]); opt.load_state_dict(st["opt"]); step=st["step"]; history=st["history"]; rng.setstate(st["rng"]); order=st["order"]; print(f"resumed at step {step}")
    def save_ck():
        if a.ckpt: torch.save({"model":model.state_dict(),"opt":opt.state_dict(),"step":step,"history":history,"rng":rng.getstate(),"order":order,"cfg":cfg},a.ckpt)
    n=len(train[0]); last=0.; ev=a.eval_every or max(1,a.steps//10)
    while step<a.steps:
        if len(order)<min(a.batch,n): order=list(range(n)); rng.shuffle(order)
        idx=[order.pop() for _ in range(min(a.batch,n))]; step+=1
        for g in opt.param_groups: g["lr"]=lr_at(step,a.steps,a.lr,a.warmup)
        model.train(); X,Y,M=batchify(*train,idx,pad); X=X.to(device);Y=Y.to(device);M=M.to(device)
        logits=model(X); losses=F.cross_entropy(logits.reshape(-1,logits.size(-1)),Y.reshape(-1),ignore_index=pad,reduction="none").view_as(Y)
        loss=losses[M].mean(); opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(),1.0); opt.step(); last=float(loss.detach().cpu())
        if not math.isfinite(last): raise SystemExit(f"ERROR: non-finite loss at step {step}")
        if step==1 or step%ev==0 or step==a.steps:
            vl,vacc=evaluate(model,val,device,pad,a.batch); history.append({"step":step,"train_loss":last,"val_loss":vl,"val_token_acc":vacc})
            print(f"step={step} target_loss={last:.4f} val_loss={vl:.4f} val_tok_acc={vacc:.4f}",flush=True)
        if a.ckpt and step%a.ckpt_every==0 and step<a.steps: save_ck()
        if a.max_seconds and time.time()-t0>a.max_seconds and step<a.steps:
            save_ck(); print(f"PAUSED at step {step}; rerun the same command to resume"); return
    vl,acc=evaluate(model,val,device,pad,a.batch)
    ex=export(model,tok,a.context,a.steps,last,vl)
    if a.rope: ex.update({"format":4,"rope":True,"ropeBase":10000.0,"pos":[]})
    Path(a.out).write_text(json.dumps(ex,ensure_ascii=False),encoding="utf-8")
    params=sum(p.numel() for p in model.parameters())
    if a.metrics: Path(a.metrics).write_text(json.dumps({"params":params,"vocab":len(tok.vocab),"tokenizer_sha256":tok_sha,"tied_embeddings":tie,"train_rows":len(tr),"val_rows":len(va),"skipped_too_long_train":sk_tr,"skipped_too_long_val":sk_va,"final_train_loss":last,"final_val_loss":vl,"final_val_token_acc":acc,"config":cfg,"steps":a.steps,"history":history},ensure_ascii=False,indent=1),encoding="utf-8")
    print(f"trained={len(tr)} val={len(va)} skipped_long={sk_tr}/{sk_va} vocab={len(tok.vocab)} params={params} train_loss={last:.4f} val_loss={vl:.4f} val_acc={acc:.4f} device={device}")

if __name__=="__main__": main()
