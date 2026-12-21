"""Python/JS parity check for LLaMA format-5."""
import json,subprocess,tempfile,torch
from pathlib import Path
from model_llama import LlamaModel,init_llama,export_llama
from tokenizer_v2 import BPETokenizerV2,train_bpe
def main():
 tok=BPETokenizerV2(train_bpe(["سلام\nخوبم","پایتخت ایران چیست؟\nتهران"],128)); m=LlamaModel(len(tok.vocab),64,4,2,32); init_llama(m,2); m.eval()
 x=torch.tensor([[tok.bos,*tok.encode("سلام"),tok.sep]])
 with torch.no_grad(): py=m(x)[0,-1].tolist()
 with tempfile.TemporaryDirectory() as d:
  p=Path(d)/"m.json"; p.write_text(json.dumps(export_llama(m,tok,32,1,0,0),ensure_ascii=False),encoding="utf-8")
  (Path(d)/"t.js").write_text(Path(__file__).with_name("transformer.js").read_text(encoding="utf-8"),encoding="utf-8")
  (Path(d)/"run.js").write_text('const t=require("./t.js"),m=require("./m.json");const tok=m.tokenizer_model;const ids=[tok.specials.indexOf("<bos>"),...t.encode("سلام",tok),tok.specials.indexOf("<sep>")];console.log(JSON.stringify(t.forward(ids,m).logits));',encoding="utf-8")
  got=json.loads(subprocess.check_output(["node",str(Path(d)/"run.js")],cwd=d,text=True)); diff=max(abs(a-b) for a,b in zip(py,got)); print("PARITY max_abs_diff=",diff); assert diff<1e-4
if __name__=="__main__":main()
