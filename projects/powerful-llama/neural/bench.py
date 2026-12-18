"""Minimal raw-Transformer regression benchmark. No semantic engine or hardcoded answer map."""
import argparse,json,torch
from pathlib import Path
from train2 import Model
from tokenizer import BPETokenizer

def load_model(path):
    x=json.loads(Path(path).read_text(encoding="utf-8")); tok=BPETokenizer(x["tokenizer_model"])
    m=Model(len(x["vocab"]),x["dim"],x["heads"],x["layers"],x["context"])
    m.emb.weight.data=torch.tensor(x["emb"]); m.pos.data=torch.tensor(x["pos"]); m.head.weight.data=torch.tensor(x["lmHead"])
    m.norm.weight.data=torch.tensor(x["finalNormG"]); m.norm.bias.data=torch.tensor(x["finalNormB"])
    for b,p in zip(m.blocks,x["blocks"]):
        for mod,key in [(b.n1,"norm1_g"),(b.n1,"norm1_b"),(b.q,"Wq"),(b.q,"bq"),(b.k,"Wk"),(b.k,"bk"),(b.v,"Wv"),(b.v,"bv"),(b.o,"Wo"),(b.o,"bo"),(b.n2,"norm2_g"),(b.n2,"norm2_b"),(b.w1,"W1"),(b.w1,"b1"),(b.w2,"W2"),(b.w2,"b2")]:
            val=torch.tensor(p[key])
            if key.endswith("_g"): mod.weight.data=val
            elif key.endswith("_b"): mod.bias.data=val
            elif key.startswith("W"): mod.weight.data=val
            else: mod.bias.data=val
    return m,tok

def generate(m,tok,prompt,max_new=40):
    ids=[tok.bos]+tok.encode(prompt)+[tok.sep]
    for _ in range(max_new):
        x=torch.tensor([ids[-m.ctx:]])
        with torch.no_grad(): nxt=int(m(x)[0,-1].argmax())
        ids.append(nxt)
        if nxt==tok.eos:break
    return tok.decode(ids)

if __name__=="__main__":
    ap=argparse.ArgumentParser(); ap.add_argument("--model",required=True); a=ap.parse_args()
    m,tok=load_model(a.model); m.eval()
    tests=["سلام","خوبی؟","پایتخت ایران چیست؟","مورچه بزرگ‌تر است یا گربه؟","امروز هوا خوب است"]
    for q in tests: print(json.dumps({"input":q,"output":generate(m,tok,q)},ensure_ascii=False))
