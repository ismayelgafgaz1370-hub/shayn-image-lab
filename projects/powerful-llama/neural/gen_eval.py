"""Generation-based evaluation. Scores what the model actually *writes* (greedy decoding), never teacher-forced token accuracy.

Sets (all produced by corpus_v8.py; none of the test inputs is in the training file):
  skills_seen           training-distribution rows (memorisation reference)
  skills_unseen_combo   known entities in combinations never trained
  skills_unseen_entity  entities that never occur in any training row
  val_surface           held-out paraphrase groups of the older chat/grammar corpora
Scoring is exact match after tokenizer normalisation; for chat intents with several legitimate replies a
generated reply is also accepted when it is one of the valid replies of the reference intent ("valid-set").
No answer table or per-prompt rule exists in this file: probes are only printed, never scored.
"""
import argparse,json,collections
from pathlib import Path
import torch
from train2 import Model
from model_rope import RModel
from tokenizer_v2 import load_tokenizer,normalize

def load_model(path):
    x=json.loads(Path(path).read_text(encoding="utf-8")); tok=load_tokenizer(x["tokenizer_model"])
    m=(RModel if x.get("rope") else Model)(len(x["vocab"]),x["dim"],x["heads"],x["layers"],x["context"])
    m.emb.weight.data=torch.tensor(x["emb"]); m.head.weight.data=torch.tensor(x["lmHead"])
    if not x.get("rope"): m.pos.data=torch.tensor(x["pos"])
    m.norm.weight.data=torch.tensor(x["finalNormG"]); m.norm.bias.data=torch.tensor(x["finalNormB"])
    for b,p in zip(m.blocks,x["blocks"]):
        for mod,key in [(b.n1,"norm1_g"),(b.n1,"norm1_b"),(b.q,"Wq"),(b.q,"bq"),(b.k,"Wk"),(b.k,"bk"),(b.v,"Wv"),(b.v,"bv"),(b.o,"Wo"),(b.o,"bo"),(b.n2,"norm2_g"),(b.n2,"norm2_b"),(b.w1,"W1"),(b.w1,"b1"),(b.w2,"W2"),(b.w2,"b2")]:
            v=torch.tensor(p[key])
            if key.endswith("_g") or key.startswith("W"): mod.weight.data=v
            else: mod.bias.data=v
    return m.eval(),tok

@torch.no_grad()
def generate_batch(m,tok,prompts,max_new=56,bs=64):
    enc=[[tok.bos]+tok.encode(p)+[tok.sep] for p in prompts]; res=[None]*len(prompts); byl=collections.defaultdict(list)
    for i,e in enumerate(enc): byl[len(e)].append(i)
    for L,idxs in byl.items():
        for s in range(0,len(idxs),bs):
            ch=idxs[s:s+bs]; X=torch.tensor([enc[i] for i in ch]); done=torch.zeros(len(ch),dtype=torch.bool); gen=[[] for _ in ch]
            for _ in range(max_new):
                if X.shape[1]>=m.ctx: break
                nxt=m(X)[:,-1].argmax(-1); X=torch.cat([X,nxt[:,None]],1)
                for j,t in enumerate(nxt.tolist()):
                    if not done[j]:
                        if t==tok.eos: done[j]=True
                        else: gen[j].append(t)
                if bool(done.all()): break
            for j,i in enumerate(ch): res[i]=tok.decode(gen[j])
    return res

def read(p): return [json.loads(l) for l in Path(p).read_text(encoding="utf-8").splitlines() if l.strip()]

PROBES=["سلام","خوبی؟","پایتخت ایران چیست؟","مورچه بزرگ‌تر است یا گربه؟","فیل بزرگ است و مورچه کوچک است. کدام بزرگ‌تر است?",
        "گربه کوچک است و فیل بزرگ است. کدام کوچک‌تر است؟","من یک ماشین و یک عینک دارم. دومی آبی است. چه چیزی آبی است؟","امروز هوا خوب است"]

def main():
    ap=argparse.ArgumentParser(); ap.add_argument("--model",required=True); ap.add_argument("--data",required=True); ap.add_argument("--out"); ap.add_argument("--limit",type=int,default=0)
    a=ap.parse_args(); m,tok=load_model(a.model); d=Path(a.data); report={}
    for name in["skills_seen","skills_unseen_combo","skills_unseen_entity","val_surface"]:
        f=d/(name+".jsonl")
        if not f.exists(): continue
        rows=read(f); rows=rows[:a.limit] if a.limit else rows
        outs=generate_batch(m,tok,[r["input"] for r in rows]); per=collections.defaultdict(lambda:[0,0,0]); ex=[]
        for r,o in zip(rows,outs):
            key=r.get("skill") or r.get("intent","?"); ok=normalize(o)==normalize(r["target"])
            vs=ok or (bool(r.get("valid_targets")) and normalize(o) in {normalize(t) for t in r["valid_targets"]})
            per[key][0]+=1; per[key][1]+=ok; per[key][2]+=vs
            if not vs and len(ex)<4: ex.append({"input":r["input"][:110],"expected":r["target"],"got":o})
        n=sum(v[0] for v in per.values()); e=sum(v[1] for v in per.values()); vs=sum(v[2] for v in per.values())
        report[name]={"n":n,"exact":round(e/n,4),"valid_set":round(vs/n,4),"by_group":{k:{"n":v[0],"exact":round(v[1]/v[0],3),"valid_set":round(v[2]/v[0],3)} for k,v in sorted(per.items())},"failure_examples":ex}
        print(f"{name}: n={n} exact={e/n:.3f} valid_set={vs/n:.3f}",flush=True)
        if name!="val_surface": print("   "+"  ".join(f"{k}={v[1]/v[0]:.2f}" for k,v in sorted(per.items())))
    probes=dict(zip(PROBES,generate_batch(m,tok,PROBES))); report["probes_unscored"]=probes
    for q,o in probes.items(): print("PROBE",q,"=>",o)
    if a.out: Path(a.out).write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding="utf-8")

if __name__=="__main__": main()
