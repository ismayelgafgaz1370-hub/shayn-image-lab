"""Train the from-scratch Powerful LLaMA Transformer.

No pretrained weights and no external LLM are used. This module currently builds
the tokenizer/model contract; it must not label random weights as a trained model.
"""
import json, argparse
from pathlib import Path

def chars(text):
    return sorted(set(text) | {"<pad>", "<eos>"})

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--corpus",required=True)
    ap.add_argument("--out",required=True)
    ap.add_argument("--dim",type=int,default=64)
    ap.add_argument("--heads",type=int,default=4)
    ap.add_argument("--layers",type=int,default=2)
    ap.add_argument("--context",type=int,default=128)
    args=ap.parse_args()
    text=Path(args.corpus).read_text(encoding="utf-8")
    vocab=chars(text)
    model={
      "format":1,
      "type":"causal-transformer",
      "tokenizer":"character",
      "vocab":vocab,
      "dim":args.dim,
      "heads":args.heads,
      "layers":args.layers,
      "context":args.context,
      "trained_steps":0,
      "status":"untrained-initialization"
    }
    Path(args.out).write_text(json.dumps(model,ensure_ascii=False),encoding="utf-8")
    print("Wrote model contract:",args.out)
    print("This is not a trained language model yet.")

if __name__=="__main__":
    main()
