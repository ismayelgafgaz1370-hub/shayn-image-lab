"""Raw neural benchmark for format-5 LLaMA-style model."""
import argparse,json,torch
from pathlib import Path
from tokenizer_v2 import BPETokenizerV2
from model_llama import LlamaModel
def load_model(path):
 x=json.loads(Path(path).read_text(encoding="utf-8"));tok=BPETokenizerV2(x["tokenizer_model"]);m=LlamaModel(len(x["vocab"]),x["dim"],x["heads"],x["layers"],x["context"],kv_heads=x.get("kv_heads",x["heads"]),ffn_hidden=x.get("ffn_hidden",1024))
 with torch.no_grad():
  m.emb.weight.copy_(torch.tensor(x["emb"]));m.head.weight.copy_(torch.tensor(x["lmHead"]));m.norm.weight.copy_(torch.tensor(x["finalNormG"]))
  for b,p in zip(m.blocks,x["blocks"]):
   b.n1.weight.copy_(torch.tensor(p["norm1_g"]));b.n2.weight.copy_(torch.tensor(p["norm2_g"]))
   for mod,key in [(b.q,"Wq"),(b.k,"Wk"),(b.v,"Wv"),(b.o,"Wo"),(b.w1,"W1"),(b.w3,"W3"),(b.w2,"W2")]:mod.weight.copy_(torch.tensor(p[key]))
 return m,tok
def generate(m,tok,prompt,max_new=60):
 ids=[tok.bos]+tok.encode(prompt)+[tok.sep];out=[]
 for _ in range(max_new):
  with torch.no_grad():n=int(m(torch.tensor([ids[-m.ctx:]]))[0,-1].argmax())
  ids.append(n)
  if n==tok.eos:break
  out.append(n)
 return tok.decode(out)
if __name__=="__main__":
 ap=argparse.ArgumentParser();ap.add_argument("--model",required=True);a=ap.parse_args();m,tok=load_model(a.model);m.eval()
 for q in ["سلام","خوبی؟","اسمت چیه؟","پایتخت ایران چیست؟","مورچه بزرگ‌تر است یا گربه؟","۲+۲ چند می‌شود؟"]:print(json.dumps({"input":q,"output":generate(m,tok,q)},ensure_ascii=False))
