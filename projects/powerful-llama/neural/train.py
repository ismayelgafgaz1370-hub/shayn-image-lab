"""Train the from-scratch Powerful LLaMA Transformer.
No pretrained weights and no external LLM are used.
This intentionally starts small; useful capability requires a substantially larger
licensed Persian corpus and long training runs.

Input: a UTF-8 text file, one training document/line at a time.
Output: JSON model weights consumed by the browser/remote runtime after conversion.
"""
import json, math, random, argparse
from pathlib import Path

def chars(text):
    vocab=sorted(set(text)+{"<pad>","<eos>"})
    return vocab

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--corpus",required=True)
    ap.add_argument("--out",required=True)
    ap.add_argument("--dim",type=int,default=64)
    ap.add_argument("--heads",type=int,default=4)
    ap.add_argument("--layers",type=int,default=2)
    ap.add_argument("--context",type=int,default=128)
    ap.add_argument("--steps",type=int,default=10000)
    args=ap.parse_args()
    text=Path(args.corpus).read_text(encoding="utf-8")
    vocab=chars(text)
    # This file deliberately defines the training contract and model format.
    # Actual gradient training is implemented in the next training milestone;
    # do not treat randomly initialized weights as a trained language model.
    model={
      "format":1,"type":"causal-transformer","tokenizer":"character",
      "vocab":vocab,"dim":args.dim,"heads":args.heads,"layers":args.layers,
      "context":args.context,"trained_steps":0,
      "status":"untrained-initialization"
    }
    Path(args.out).write_text(json.dumps(model,ensure_ascii=False),encoding="utf-8")
    print("Wrote model contract:",args.out)
    print("IMPORTANT: this is not trained yet; supply a real licensed Persian corpus and implement/enable gradient training before inference.")

if __name__=="__main__": main()
