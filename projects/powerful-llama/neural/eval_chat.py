"""Greedy generation on held-out chat tests. Two scores per category:
exact = reply is a valid target; content = reply carries the required information (fairer to models
trained with other wording). No runtime rules: this file only scores outputs."""
import argparse,json,re,collections
from pathlib import Path
import torch
from bench import load_model
from tokenizer_v2 import normalize
from chat_format import prompt,USER,CUE
CATS=["greeting","repeated","conversation","context","identity","knowledge","math_sum","math_diff","reasoning_unseen_combo","reasoning_unseen_entity",
      "newwording_knowledge","newwording_math","newwording_context","newwording_identity"]
def last_user(s): return s.rsplit(USER,1)[1].rsplit("\n"+CUE,1)[0]
def content_ok(cat,r,o):
    t=r["target"]; cat=cat.replace("newwording_","")
    if cat=="greeting": return bool(re.search("سلام|درود|خوش اومدی",o))
    if cat=="repeated": return bool(re.search("دوباره|بازم",o))
    if cat=="conversation":
        for k in ("خوشحال|چه خوب","خواهش|قابلی","خداحافظ|دیدار","متأسف|متوجه|می‌فهمم"):
            if re.search(k,t): return bool(re.search(k,o))
        return "خوبم" in o
    if cat=="identity": return bool(re.search("کوریون" if "کوریون" in t else "مدل",o))
    if cat=="knowledge": return t.split()[-2] in o
    if cat.startswith("math"): return re.findall("[۰-۹]+",t)[0] in re.findall("[۰-۹]+",o)
    if cat=="context":
        for pat in (r"شما (.+?) دوست","رنگ (.+?) را",r"اسم شما (.+?) است",r"شما در (.+?) زندگی",r"شما (.+?) هستید"):
            m=re.search(pat,t)
            if m: return m.group(1) in o
    return normalize(o)==normalize(t)
@torch.no_grad()
def generate(m,tok,prompts,max_new=48,bs=64):
    enc=[[tok.bos]+tok.encode(p)+[tok.sep] for p in prompts]; res=[""]*len(enc); groups=collections.defaultdict(list)
    for i,e in enumerate(enc): groups[len(e)].append(i)
    for L,ids in groups.items():
        for s in range(0,len(ids),bs):
            ch=ids[s:s+bs]; X=torch.tensor([enc[i] for i in ch]); done=[False]*len(ch); gen=[[] for _ in ch]
            for _ in range(max_new):
                if X.shape[1]>m.ctx or all(done): break
                n=m(X)[:,-1].argmax(-1); X=torch.cat([X,n[:,None]],1)
                for j,t in enumerate(n.tolist()):
                    if t==tok.eos: done[j]=True
                    elif not done[j]: gen[j].append(t)
            for j,i in enumerate(ch): res[i]=tok.decode(gen[j])
    return res
def main():
    ap=argparse.ArgumentParser(); ap.add_argument("--model",required=True); ap.add_argument("--data",required=True); ap.add_argument("--out",required=True)
    ap.add_argument("--raw",action="store_true",help="send only the last user text (old single-turn format)"); ap.add_argument("--limit",type=int,default=200)
    a=ap.parse_args(); m,tok=load_model(a.model); m.eval(); rep={}
    for c in CATS:
        rows=[json.loads(l) for l in (Path(a.data)/f"test_{c}.jsonl").read_text(encoding="utf-8").splitlines()][:a.limit]
        outs=generate(m,tok,[last_user(r["input"]) if a.raw else r["input"] for r in rows])
        ex=sum(normalize(o) in {normalize(t) for t in r.get("valid_targets",[r["target"]])} for r,o in zip(rows,outs))
        co=sum(content_ok(c,r,o) for r,o in zip(rows,outs))
        rep[c]={"n":len(rows),"exact":ex,"content":co,"distinct_outputs":len(set(outs)),"samples":[[last_user(r["input"]),o] for r,o in list(zip(rows,outs))[:3]]}
        print(c,len(rows),ex,co,flush=True)
    turns=[]; chat=[]
    for _ in range(4):
        turns.append("سلام"); o=generate(m,tok,["سلام" if a.raw else prompt(turns)])[0]; chat.append(o); turns.append(o)
    rep["four_hellos"]=chat; print(chat)
    Path(a.out).write_text(json.dumps(rep,ensure_ascii=False,indent=1),encoding="utf-8")
if __name__=="__main__": main()
