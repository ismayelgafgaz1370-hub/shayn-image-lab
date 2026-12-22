"""Word-aware BPE tokenizer v2 (learned from scratch, dependency-free).

Differences from tokenizer.py (v1) and why they matter for generalisation
------------------------------------------------------------------------
* v1 merged characters across spaces and punctuation, so frequent *phrases* became
  single tokens ("سلام خوبی؟"-like units). Such tokens are memorised units: an
  unseen sentence that re-uses the words in a new order shares no tokens with them.
  v2 never merges across a word boundary, so recombined words are re-used as words.
* v1 mapped every unseen character (emoji, Latin, rare digits) to <unk>, silently
  deleting information. v2 has 256 byte-fallback tokens, so any text round-trips.
* v1 could not represent newlines/turn structure reliably; v2 keeps "\n" as a token.

Segmentation contract (must stay identical in transformer.js; checked by parity.py):
  1. normalize: NFC; ي->ی, ى->ی, ك->ک; \r\n and \r -> \n; every other Unicode
     space in WS -> " "; runs of spaces -> one space; strip spaces around text/newlines.
  2. pieces = split on " " and "\n": "\n" is its own piece, other pieces are words.
  3. a word gets the marker "▁" in front unless it is first in the text or directly
     follows "\n".
  4. each piece is split into Unicode code points and BPE merges are applied inside it.
  5. a symbol that is not in the vocabulary is replaced by its UTF-8 bytes "<0xHH>".
"""
from collections import Counter
import heapq,json,re,unicodedata

SPECIAL=["<pad>","<bos>","<eos>","<sep>","<unk>"]
BYTES=["<0x%02X>"%i for i in range(256)]
MARK="\u2581"
WS=" \t\r\f\v\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WS_RE=re.compile("["+re.escape(WS)+"]")

def normalize(s):
    s=unicodedata.normalize("NFC",str(s)).replace("\u064a","\u06cc").replace("\u0649","\u06cc").replace("\u0643","\u06a9")
    s=s.replace("\r\n","\n").replace("\r","\n")
    s=_WS_RE.sub(" ",s)
    s=re.sub(r" +"," ",s); s=re.sub(r" ?\n ?","\n",s)
    return s.strip(" ")

def pieces(text):
    out=[]; prev_nl=True
    for p in re.findall(r"\n|[^ \n]+",normalize(text)):
        if p=="\n": out.append(["\n"]); prev_nl=True
        else: out.append(([] if prev_nl else [MARK])+list(p)); prev_nl=False
    return out

def train_bpe(texts,vocab_size=1200,min_freq=2):
    words=Counter()
    for t in texts:
        for w in pieces(t): words[tuple(w)]+=1
    seqs=[(list(w),n) for w,n in words.items()]
    chars=set(c for s,_ in seqs for c in s)-{"\n"}|{"\n"}
    base=set(chars); vocab=set(base); merges=[]
    budget=vocab_size-len(SPECIAL)-len(BYTES)
    # incremental pair counts (same choice rule: highest count, then smallest pair)
    pairs=Counter(); where={}
    def count(i,sign):
        sym,n=seqs[i]
        for p in zip(sym,sym[1:]):
            pairs[p]+=sign*n
            if sign>0: where.setdefault(p,set()).add(i)
    for i in range(len(seqs)): count(i,1)
    heap=[(-n,p) for p,n in pairs.items()]; heapq.heapify(heap)
    while len(vocab)<budget and heap:
        neg,best=heapq.heappop(heap)
        if pairs[best]!=-neg: continue
        if -neg<min_freq: break
        if best[0]+best[1] in vocab: continue
        tok=best[0]+best[1]; merges.append(list(best)); vocab.add(tok); touched=set()
        for i in list(where.get(best,())):
            s,n=seqs[i]; o=[]; j=0; hit=False
            while j<len(s):
                if j+1<len(s) and (s[j],s[j+1])==best: o.append(tok); j+=2; hit=True
                else: o.append(s[j]); j+=1
            if not hit: continue
            touched.update(zip(s,s[1:])); count(i,-1); seqs[i]=(o,n); count(i,1); touched.update(zip(o,o[1:]))
        for p in touched:
            if pairs[p]>0: heapq.heappush(heap,(-pairs[p],p))
    return {"version":2,"specials":SPECIAL,"tokens":BYTES+sorted(vocab,key=lambda x:(len(x),x)),"merges":merges,"byte_fallback":True}

class BPETokenizerV2:
    def __init__(self,model):
        assert model.get("version")==2
        self.model=model; self.specials=model["specials"]; self.tokens=model["tokens"]; self.vocab=self.specials+self.tokens
        self.stoi={t:i for i,t in enumerate(self.vocab)}
        self.rank={tuple(p):i for i,p in enumerate(model["merges"])}
        self.pad=self.stoi["<pad>"]; self.bos=self.stoi["<bos>"]; self.eos=self.stoi["<eos>"]; self.sep=self.stoi["<sep>"]; self.unk=self.stoi["<unk>"]
        self._cache={}
    def _bpe(self,word):
        key="".join(word)
        if key in self._cache: return self._cache[key]
        s=list(word)
        while True:
            c=[(self.rank[(a,b)],i) for i,(a,b) in enumerate(zip(s,s[1:])) if (a,b) in self.rank]
            if not c: break
            _,i=min(c); s=s[:i]+[s[i]+s[i+1]]+s[i+2:]
        ids=[]
        for sym in s:
            if sym in self.stoi: ids.append(self.stoi[sym])
            else: ids.extend(self.stoi["<0x%02X>"%b] for b in sym.encode("utf-8"))
        self._cache[key]=ids; return ids
    def encode(self,text,add_bos=False,add_eos=False):
        ids=[self.bos] if add_bos else []
        for w in pieces(text): ids.extend(self._bpe(w))
        if add_eos: ids.append(self.eos)
        return ids
    def decode(self,ids):
        out=[]; buf=bytearray()
        def flush():
            if buf: out.append(bytes(buf).decode("utf-8","replace")); buf.clear()
        for i in ids:
            if not 0<=i<len(self.vocab): continue
            t=self.vocab[i]
            if t in self.specials: flush(); continue
            if t.startswith("<0x") and len(t)==6 and t in BYTES: buf.append(int(t[3:5],16)); continue
            flush(); out.append(t)
        flush()
        return "".join(out).replace(MARK," ").strip(" ")
    def save(self,path):
        with open(path,"w",encoding="utf-8") as f: json.dump(self.model,f,ensure_ascii=False)

def load_tokenizer(model):
    if model.get("version")==2: return BPETokenizerV2(model)
    from tokenizer import BPETokenizer
    return BPETokenizer(model)
