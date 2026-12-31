"""Small LLaMA-style decoder-only Transformer trained from random initialization.
RMSNorm + RoPE + SwiGLU + GQA causal self-attention, no biases, tied embeddings.
Export format 5 is consumed by neural/transformer.js.
"""
import math, torch
import torch.nn as nn
import torch.nn.functional as F
ROPE_BASE=10000.0
class RMSNorm(nn.Module):
    def __init__(self,d,eps=1e-6):
        super().__init__(); self.weight=nn.Parameter(torch.ones(d)); self.eps=eps
    def forward(self,x): return x*torch.rsqrt(x.pow(2).mean(-1,keepdim=True)+self.eps)*self.weight
def rope(x):
    d=x.shape[-1]; h=d//2
    inv=ROPE_BASE**(-torch.arange(0,h,device=x.device,dtype=x.dtype)*2/d)
    pos=torch.arange(x.shape[-2],device=x.device,dtype=x.dtype); ang=pos[:,None]*inv[None,:]
    c,s=ang.cos()[None,None,:,:],ang.sin()[None,None,:,:]
    a,b=x[...,:h],x[...,h:]; return torch.cat((a*c-b*s,a*s+b*c),-1)
class LlamaBlock(nn.Module):
    def __init__(self,d,h,kv_heads=2,hidden=None,dropout=0.0):
        super().__init__(); assert d%h==0 and h%kv_heads==0; self.h=h; self.kv_heads=kv_heads; self.hd=d//h; self.kv_dim=kv_heads*self.hd
        self.drop=nn.Dropout(dropout); self.n1=RMSNorm(d); self.q=nn.Linear(d,d,bias=False); self.k=nn.Linear(d,self.kv_dim,bias=False); self.v=nn.Linear(d,self.kv_dim,bias=False); self.o=nn.Linear(d,d,bias=False)
        self.n2=RMSNorm(d); hidden=hidden or 4*d
        self.w1=nn.Linear(d,hidden,bias=False); self.w3=nn.Linear(d,hidden,bias=False); self.w2=nn.Linear(hidden,d,bias=False)
    def forward(self,x):
        z=self.n1(x); B,T,D=z.shape
        q=rope(self.q(z).view(B,T,self.h,self.hd).transpose(1,2)); k=rope(self.k(z).view(B,T,self.kv_heads,self.hd).transpose(1,2)); v=self.v(z).view(B,T,self.kv_heads,self.hd).transpose(1,2)
        k=k.repeat_interleave(self.h//self.kv_heads,dim=1); v=v.repeat_interleave(self.h//self.kv_heads,dim=1); a=(q@k.transpose(-2,-1))/math.sqrt(self.hd); mask=torch.triu(torch.ones(T,T,device=x.device,dtype=torch.bool),1); a=a.masked_fill(mask,-1e9)
        y=(F.softmax(a,-1)@v).transpose(1,2).contiguous().view(B,T,D); x=x+self.drop(self.o(y))
        z=self.n2(x); return x+self.drop(self.w2(F.silu(self.w1(z))*self.w3(z)))
class LlamaModel(nn.Module):
    def __init__(self,vocab,d=256,h=8,kv_heads=2,layers=6,ctx=160,ffn_hidden=2096,dropout=0.0):
        super().__init__(); assert d%h==0; self.d=d; self.h=h; self.ctx=ctx; self.emb=nn.Embedding(vocab,d)
        self.blocks=nn.ModuleList([LlamaBlock(d,h,kv_heads=kv_heads,hidden=ffn_hidden,dropout=dropout) for _ in range(layers)]); self.norm=RMSNorm(d); self.head=nn.Linear(d,vocab,bias=False)
    def forward(self,x):
        z=self.emb(x)
        for b in self.blocks:z=b(z)
        return self.head(self.norm(z))
def init_llama(model,layers):
    for m in model.modules():
        if isinstance(m,(nn.Linear,nn.Embedding)): nn.init.normal_(m.weight,0.,0.02)
    for b in model.blocks:
        nn.init.normal_(b.o.weight,0.,0.02/math.sqrt(2*layers)); nn.init.normal_(b.w2.weight,0.,0.02/math.sqrt(2*layers))
    model.head.weight=model.emb.weight
def export_llama(model,tok,ctx,steps,train_loss,val_loss,init_mode="random"):
    params=sum(p.numel() for p in model.parameters())
    def mat(w): return w.detach().cpu().tolist()
    blocks=[]
    for b in model.blocks:
        blocks.append({"heads":b.h,"kv_heads":b.kv_heads,"norm1_g":mat(b.n1.weight),"norm2_g":mat(b.n2.weight),"Wq":mat(b.q.weight),"Wk":mat(b.k.weight),"Wv":mat(b.v.weight),"Wo":mat(b.o.weight),"W1":mat(b.w1.weight),"W3":mat(b.w3.weight),"W2":mat(b.w2.weight)})
    return {"format":5,"arch":"llama","type":"causal-transformer","tokenizer":"bpe-from-scratch-v2","tokenizer_model":tok.model,"vocab":tok.vocab,"dim":model.d,"heads":model.h,"kv_heads":model.blocks[0].kv_heads,"layers":len(model.blocks),"ffn_hidden":model.blocks[0].w1.out_features,"context":ctx,"emb":mat(model.emb.weight),"blocks":blocks,"finalNormG":mat(model.norm.weight),"lmHead":mat(model.head.weight),"trained_steps":steps,"training_loss":train_loss,"validation_loss":val_loss,"params":params,"status":"trained","init_mode":init_mode}
