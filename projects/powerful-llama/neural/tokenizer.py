"""Small, deterministic BPE tokenizer trained from scratch.

The tokenizer has no pretrained vocabulary. It learns merges from the supplied
Persian corpus and preserves whitespace, punctuation, digits, نیم‌فاصله and
Latin/Finglish text. It is intentionally dependency-free.
"""
from collections import Counter
import json,re,unicodedata

SPECIAL=["<pad>","<bos>","<eos>","<sep>","<unk>"]
def normalize(s):
    s=unicodedata.normalize("NFC",str(s)).replace("\u064a","\u06cc").replace("\u0649","\u06cc").replace("\u0643","\u06a9")
    s=s.replace("\r\n","\n").replace("\r","\n")
    s=re.sub(r"[ \t]+"," ",s)
    return s.strip()

def symbols(text):
    return list(normalize(text))  # Unicode code points (JS uses Array.from)

def train_bpe(texts,vocab_size=1200,min_freq=2):
    """Learn BPE merges. Unique strings are counted once with a weight, so
    duplicated corpus rows do not slow training. A merge whose result already
    exists as a token is skipped instead of ending training early."""
    weights=Counter(normalize(t) for t in texts if t)
    seqs=[(list(t),w) for t,w in weights.items()]
    vocab=set(x for s,_ in seqs for x in s)
    merges=[]; banned=set()
    while len(SPECIAL)+len(vocab)<vocab_size:
        pairs=Counter()
        for s,w in seqs:
            for a,b in zip(s,s[1:]): pairs[(a,b)]+=w
        best=None
        for pair,n in pairs.most_common():
            if n<min_freq: break
            if pair in banned or pair[0]+pair[1] in vocab: banned.add(pair); continue
            best=(pair,n); break
        if best is None: break
        pair,_=best; token=pair[0]+pair[1]
        merges.append([pair[0],pair[1]]); vocab.add(token)
        new=[]
        for s,w in seqs:
            out=[]; i=0
            while i<len(s):
                if i+1<len(s) and (s[i],s[i+1])==pair: out.append(token); i+=2
                else: out.append(s[i]); i+=1
            new.append((out,w))
        seqs=new
    tokens=sorted(vocab,key=lambda x:(len(x),x))
    return {"specials":SPECIAL,"tokens":tokens,"merges":merges}

def apply_merges(text,model):
    s=symbols(text)
    rank={tuple(p):i for i,p in enumerate(model["merges"])}
    while True:
        candidates=[(rank[(a,b)],i) for i,(a,b) in enumerate(zip(s,s[1:])) if (a,b) in rank]
        if not candidates: break
        _,i=min(candidates)
        s=s[:i]+[s[i]+s[i+1]]+s[i+2:]
    return s

class BPETokenizer:
    def __init__(self,model):
        self.model=model
        self.specials=model["specials"]
        self.tokens=model["tokens"]
        self.vocab=self.specials+self.tokens
        self.stoi={t:i for i,t in enumerate(self.vocab)}
        self.unk=self.stoi["<unk>"]; self.bos=self.stoi["<bos>"]; self.eos=self.stoi["<eos>"]; self.sep=self.stoi["<sep>"]
    def encode(self,text,add_bos=False,add_eos=False):
        ids=[self.stoi.get(t,self.unk) for t in apply_merges(text,self.model)]
        if add_bos: ids=[self.bos]+ids
        if add_eos: ids=ids+[self.eos]
        return ids
    def decode(self,ids):
        return "".join(self.vocab[i] if 0<=i<len(self.vocab) else "" for i in ids if i not in (self.bos,self.eos,self.sep,self.stoi["<pad>"],self.unk))
    def save(self,path):
        with open(path,"w",encoding="utf-8") as f: json.dump(self.model,f,ensure_ascii=False)

if __name__=="__main__":
    import argparse
    ap=argparse.ArgumentParser()
    ap.add_argument("--corpus",required=True); ap.add_argument("--out",required=True); ap.add_argument("--vocab-size",type=int,default=1200)
    a=ap.parse_args()
    text=open(a.corpus,encoding="utf-8").read()
    model=train_bpe([text],a.vocab_size)
    BPETokenizer(model).save(a.out)
    print("vocab",len(model["specials"])+len(model["tokens"]),"merges",len(model["merges"]))
