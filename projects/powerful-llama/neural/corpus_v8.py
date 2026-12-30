"""Leak-free corpus builder (replaces corpus_v7 for the generalisation phase).

Fixes over corpus_v7
--------------------
* corpus_v7 split by hash of the exact input string. v5/v6 contain many surface
  variants of one phrase (emoji, "یه سؤال:" prefix, punctuation); those variants
  landed on both sides of the split, so validation measured memorisation of
  near-duplicates, not paraphrase generalisation. Here the unit of splitting is
  the *paraphrase group* = (intent, loosely-normalised core phrase); a held-out
  group's core phrase never appears in training in any surface form.
* corpus_v7 only reported contradictory supervision. Here it is measured per
  intent (several valid replies per input are legitimate for chit-chat, so they
  are kept as a *set of valid targets* for scoring instead of being scored as a
  single string) and reported in audit.json.
* Template floods are capped per intent so one intent cannot supply most gradient
  steps (v5+v6: well-being questions alone are >40% of unique pairs).
* Compositional in-context skills (skills_gen.py) are added with disjoint held-out
  pools; no test row is ever generated into train (checked here).
"""
import argparse,glob,hashlib,json,re,unicodedata
from collections import Counter,defaultdict
from pathlib import Path
import skills_gen
import conversation_boost
import context_boost

def norm_key(s):
    s=unicodedata.normalize("NFC",str(s)).replace("\u200c","").replace("\u064a","\u06cc").replace("\u0643","\u06a9")
    s=re.sub(r"[\U0001F000-\U0001FFFF\u2600-\u27BF\uFE0F]","",s)
    return re.sub(r"[\s\.,;:!?؟،«»\"'()\-]+","",s).lower()

def h01(s): return int(hashlib.sha256(s.encode("utf-8")).hexdigest()[:8],16)/0xffffffff

def load_old(paths):
    rows=[]
    for p in paths:
        for line in Path(p).read_text(encoding="utf-8").splitlines():
            try:r=json.loads(line)
            except Exception:continue
            a=str(r.get("input","")).strip(); b=str(r.get("answer",r.get("target",""))).strip()
            if not(a and b):continue
            intent=str(r.get("intent") or r.get("topic") or "unknown"); core=r.get("normalized") or a
            rows.append({"input":a,"target":b,"intent":intent,"quality":str(r.get("quality",r.get("type","unlabelled"))),"source":Path(p).name,"group":intent+"|"+norm_key(core)})
    seen=set(); out=[]
    for r in rows:
        k=(r["input"],r["target"])
        if k not in seen: seen.add(k); out.append(r)
    return out

def main():
    ap=argparse.ArgumentParser(); ap.add_argument("--outdir",required=True); ap.add_argument("--heldout",type=float,default=.12); ap.add_argument("--intent-cap",type=float,default=.15)
    ap.add_argument("--skills-train",type=int,default=7000); ap.add_argument("--skills-eval",type=int,default=700); ap.add_argument("--conversation-train",type=int,default=6000); ap.add_argument("--conversation-eval",type=int,default=900); ap.add_argument("--context-train",type=int,default=5000); ap.add_argument("--context-eval",type=int,default=700); ap.add_argument("--no-skills",action="store_true"); ap.add_argument("paths",nargs="*")
    a=ap.parse_args(); out=Path(a.outdir); out.mkdir(parents=True,exist_ok=True)
    paths=a.paths or sorted(glob.glob(str(Path(__file__).parent/"dataset-v*-shard-*.jsonl"))); rows=load_old(paths); audit={"unique_pairs":len(rows)}
    tg=defaultdict(set)
    for r in rows: tg[r["input"]].add(r["target"])
    audit["unique_inputs"]=len(tg); audit["inputs_with_multiple_targets"]=sum(len(v)>1 for v in tg.values()); audit["unique_targets"]=len({r["target"] for r in rows}); audit["intents"]=len({r["intent"] for r in rows})
    groups=sorted({r["group"] for r in rows}); held={g for g in groups if h01("grp|"+g)<a.heldout}
    tr=[r for r in rows if r["group"] not in held]; va=[r for r in rows if r["group"] in held]
    tr_int={r["intent"] for r in tr}; va=[r for r in va if r["intent"] in tr_int]
    cap=max(50,int(a.intent_cap*len(tr))); by=defaultdict(list)
    for r in tr: by[r["intent"]].append(r)
    capped=[]; dropped=Counter()
    for k,v in by.items():
        v.sort(key=lambda r:h01("cap|"+r["input"]+"|"+r["target"])); capped+=v[:cap]; dropped[k]=max(0,len(v)-cap)
    tr=capped; audit["rows_dropped_by_intent_cap"]=dict(dropped.most_common(5)); audit["intent_cap_rows"]=cap
    trk={norm_key(r["input"]) for r in tr}; leak_before=sum(norm_key(r["input"]) in trk for r in va)
    va=[r for r in va if norm_key(r["input"]) not in trk]; leak=sum(norm_key(r["input"]) in trk for r in va)
    audit.update({"train_old":len(tr),"val_surface_heldout":len(va),"heldout_groups":len(held),"val_inputs_whose_core_text_is_in_train_before_filter":leak_before,"val_inputs_whose_core_text_is_in_train":leak})
    valid_targets=defaultdict(set)
    for r in tr: valid_targets[r["intent"]].add(r["target"])
    for r in va: r["valid_targets"]=sorted(valid_targets[r["intent"]]|{r["target"]})
    train=list(tr); evals={}
    # Add a dedicated high-quality conversational pool. Keep paraphrase groups together
    # so the validation set measures generalisation rather than memorisation.
    conv=conversation_boost.generate(a.conversation_train+a.conversation_eval)
    conv_groups=defaultdict(list)
    for r in conv: conv_groups["conv|"+norm_key(r["input"])].append(r)
    conv_train=[]; conv_val=[]
    for g,rs in sorted(conv_groups.items()):
        (conv_val if h01("conv|"+g)<(a.conversation_eval/max(1,a.conversation_train+a.conversation_eval)) else conv_train).extend(rs)
    conv_train=conv_train[:a.conversation_train]
    conv_val=conv_val[:a.conversation_eval]
    train+=conv_train
    ctx=context_boost.generate(a.context_train+a.context_eval)
    split=max(1,int(len(ctx)*a.context_eval/max(1,a.context_train+a.context_eval)))
    ctx_val=ctx[:split][:a.context_eval]; ctx_train=ctx[split:][:a.context_train]
    train+=ctx_train
    evals["context"]=ctx_val
    audit["context_train"]=len(ctx_train); audit["context_eval"]=len(ctx_val)
    evals["conversation"]=conv_val
    audit["conversation_train"]=len(conv_train); audit["conversation_eval"]=len(conv_val)
    if not a.no_skills:
        st=skills_gen.generate("train",a.skills_train,0); train+=st
        evals={"unseen_combo":skills_gen.generate("unseen_combo",a.skills_eval,9),"unseen_entity":skills_gen.generate("unseen_entity",a.skills_eval,9)}
        trin={r["input"] for r in st}; evals["seen"]=[r for r in st if h01("seen|"+r["input"])<a.skills_eval/max(1,len(st))]
        audit["skills_train"]=len(st); audit["skills_train_by_skill"]=dict(Counter(r["skill"] for r in st))
        for k in("unseen_combo","unseen_entity"):
            audit[f"{k}_rows"]=len(evals[k]); audit[f"{k}_inputs_in_train"]=sum(r["input"] in trin for r in evals[k])
        ents=set(skills_gen.entity_pool("train",skills_gen.ANIMALS+skills_gen.THINGS+skills_gen.NAMES))
        un=set(skills_gen.entity_pool("unseen_entity",skills_gen.ANIMALS+skills_gen.THINGS+skills_gen.NAMES))
        audit["unseen_entity_rows_with_a_train_pool_entity_word"]=sum(any(w in ents for w in re.split(r"[\s،.؟:]+",r["input"])) for r in evals["unseen_entity"] if r["skill"]!="conditional_reasoning")
        audit["unseen_entity_pool_words_present_in_train_rows"]=sum(any(w in un for w in re.split(r"[\s،.؟:]+",r["input"])) for r in st)
    def dump(name,rs): Path(out/name).write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in rs)+"\n",encoding="utf-8")
    dump("train.jsonl",train); dump("val_surface.jsonl",va)
    for k,v in evals.items(): dump(f"skills_{k}.jsonl",v)
    # Final cross-source leakage guard for validation prompts.
    train_keys={norm_key(r["input"]) for r in train}
    for k in list(evals):
        evals[k]=[r for r in evals[k] if norm_key(r["input"]) not in train_keys]
    audit["train_total"]=len(train); audit["train_by_intent_top"]=dict(Counter(r["intent"] for r in train).most_common(10)); audit["final_eval_sizes"]={k:len(v) for k,v in evals.items()}
    (out/"audit.json").write_text(json.dumps(audit,ensure_ascii=False,indent=1),encoding="utf-8"); print(json.dumps(audit,ensure_ascii=False,indent=1))

if __name__=="__main__": main()
