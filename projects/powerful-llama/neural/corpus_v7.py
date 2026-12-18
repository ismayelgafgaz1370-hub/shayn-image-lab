"""Build a clean train/validation corpus from semantic JSONL shards.

Only rows with input/answer are used. Exact duplicate inputs are collapsed,
and a deterministic hash split prevents identical prompts leaking into both
sets. The output format is JSONL with input, target and source metadata.
"""
import argparse,json,glob,hashlib,re,unicodedata
from collections import Counter
from pathlib import Path

def norm_key(s):
    """Loose form used to keep benchmark prompts out of training: NFC, no ZWNJ, no punctuation/spacing differences."""
    s=unicodedata.normalize("NFC",str(s)).replace("\u200c","").replace("\u064a","\u06cc").replace("\u0643","\u06a9")
    return re.sub(r"[\s\.,;:!?؟،«»\"'()\-]+","",s).lower()

def load(paths):
    rows=[]
    for p in paths:
        for line in Path(p).read_text(encoding="utf-8").splitlines():
            try:r=json.loads(line)
            except Exception:continue
            a=str(r.get("input","")).strip(); b=str(r.get("answer",r.get("target",""))).strip()
            if a and b: rows.append({"input":a,"target":b,"source":str(p),"quality":str(r.get("quality",r.get("type","unlabelled")))})
    seen=set(); out=[]
    for r in rows:
        k=(r["input"],r["target"])
        if k not in seen: seen.add(k); out.append(r)
    return out

def split(rows,val_ratio=.1):
    train=[]; val=[]
    for r in rows:
        h=int(hashlib.sha256(r["input"].encode("utf-8")).hexdigest()[:8],16)/0xffffffff
        (val if h<val_ratio else train).append(r)
    return train,val

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--out",required=True); ap.add_argument("--val-out",required=True)
    ap.add_argument("--exclude",help="bench_cases.json: drop any row whose (loosely normalised) input equals a benchmark input marked unseen/near-seen")
    ap.add_argument("paths",nargs="*")
    a=ap.parse_args()
    paths=a.paths or sorted(glob.glob("projects/powerful-llama/neural/dataset-v*-shard-*.jsonl"))
    rows=load(paths)
    if a.exclude:
        held={norm_key(b["input"]) for b in json.load(open(a.exclude,encoding="utf-8")) if not ({"seen"}&set(b["category"]))}
        # near-seen benchmark prompts differ only by phrasing, so also drop exact-key collisions
        before=len(rows); rows=[r for r in rows if norm_key(r["input"]) not in held]; print("excluded rows matching held-out benchmark inputs:",before-len(rows))
    tr,va=split(rows)
    Path(a.out).write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in tr)+"\n",encoding="utf-8")
    Path(a.val_out).write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in va)+"\n",encoding="utf-8")
    print("rows",len(rows),"train",len(tr),"val",len(va)); tg={}
    for r in rows: tg.setdefault(r["input"],set()).add(r["target"])
    print("inputs with >1 distinct target (contradictory supervision):",sum(len(v)>1 for v in tg.values()),"of",len(tg)); print("quality (train):",dict(Counter(r["quality"] for r in tr)))
