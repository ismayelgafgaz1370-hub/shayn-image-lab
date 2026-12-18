"""Build a clean train/validation corpus from semantic JSONL shards.

Only rows with input/answer are used. Exact duplicate inputs are collapsed,
and a deterministic hash split prevents identical prompts leaking into both
sets. The output format is JSONL with input, target and source metadata.
"""
import argparse,json,glob,hashlib
from pathlib import Path

def load(paths):
    rows=[]
    for p in paths:
        for line in Path(p).read_text(encoding="utf-8").splitlines():
            try:r=json.loads(line)
            except Exception:continue
            a=str(r.get("input","")).strip(); b=str(r.get("answer",r.get("target",""))).strip()
            if a and b: rows.append({"input":a,"target":b,"source":str(p)})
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
    ap.add_argument("paths",nargs="*")
    a=ap.parse_args()
    paths=a.paths or sorted(glob.glob("projects/powerful-llama/neural/dataset-v*-shard-*.jsonl"))
    rows=load(paths)
    tr,va=split(rows)
    Path(a.out).write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in tr)+"\n",encoding="utf-8")
    Path(a.val_out).write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in va)+"\n",encoding="utf-8")
    print("rows",len(rows),"train",len(tr),"val",len(va))
