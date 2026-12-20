"""Causal Transformer with rotary position embeddings (RoPE, LLaMA-style), same weight layout as train2.Model minus learned positions.

Why: with learned absolute positions, a copy/induction circuit has to be learned separately for every absolute position the
copied word can occupy; unseen words (never trained in any position pattern) were copied with corrupted sub-tokens
(e.g. صندلی -> نیدلی). RoPE makes attention depend on *relative* offsets, so one induction head serves every position.
Rotation (half-split convention, identical in transformer.js): for head dim hd, j<hd/2, theta_j = base^(-2j/hd);
(x1,x2) -> (x1 cos(pos*theta) - x2 sin(pos*theta), x1 sin(pos*theta) + x2 cos(pos*theta)).
"""
import math,torch,torch.nn as nn,torch.nn.functional as F
from train2 import Block

ROPE_BASE=10000.0
def rope_tables(T,hd,device,base=ROPE_BASE):
    th=base**(-torch.arange(0,hd//2,device=device,dtype=torch.float32)*2/hd)
    ang=torch.arange(T,device=device,dtype=torch.float32)[:,None]*th[None]
    return ang.cos(),ang.sin()
def apply_rope(x,cos,sin):
    h=x.shape[-1]//2; x1,x2=x[...,:h],x[...,h:]
    return torch.cat([x1*cos-x2*sin,x1*sin+x2*cos],-1)

class RBlock(Block):
    def forward(self,x):
        z=self.n1(x); B,T,D=z.shape; hd=D//self.h
        q=self.q(z).view(B,T,self.h,hd).transpose(1,2); k=self.k(z).view(B,T,self.h,hd).transpose(1,2); v=self.v(z).view(B,T,self.h,hd).transpose(1,2)
        cos,sin=rope_tables(T,hd,x.device); q=apply_rope(q,cos,sin); k=apply_rope(k,cos,sin)
        a=(q@k.transpose(-2,-1))/math.sqrt(hd)
        a=a.masked_fill(torch.triu(torch.ones(T,T,device=x.device,dtype=torch.bool),1),-1e9)
        y=(F.softmax(a,-1)@v).transpose(1,2).contiguous().view(B,T,D)
        x=x+self.drop(self.o(y))
        return x+self.drop(self.w2(F.gelu(self.w1(self.n2(x)))))

class RModel(nn.Module):
    def __init__(self,vocab,d,h,layers,ctx,dropout=0.0):
        super().__init__(); self.d=d; self.h=h; self.ctx=ctx; self.rope=True
        self.emb=nn.Embedding(vocab,d); self.register_buffer("pos",torch.zeros(ctx,d))
        self.blocks=nn.ModuleList([RBlock(d,h,dropout) for _ in range(layers)]); self.norm=nn.LayerNorm(d); self.head=nn.Linear(d,vocab,bias=False)
    def forward(self,x):
        z=self.emb(x)
        for b in self.blocks: z=b(z)
        return self.head(self.norm(z))
