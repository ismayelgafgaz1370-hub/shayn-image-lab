/* Powerful LLaMA — from-scratch Transformer runtime
 * No OpenAI/Claude/Gemini/Groq, no pretrained weights.
 * This is the neural-model path: tokenizer -> embeddings -> causal self-attention ->
 * feed-forward -> logits -> autoregressive token generation.
 */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PowerfulTransformer=factory();})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function matVec(W,x){const out=new Array(W.length);for(let i=0;i<W.length;i++){let s=0;for(let j=0;j<x.length;j++)s+=W[i][j]*x[j];out[i]=s}return out}
function add(a,b){return a.map((v,i)=>v+b[i])}
function softmax(xs){let m=Math.max(...xs),e=xs.map(x=>Math.exp(x-m)),s=e.reduce((a,b)=>a+b,0);return e.map(x=>x/s)}
function relu(x){return x.map(v=>v>0?v:0)}
function layerNorm(x,g,b,eps=1e-5){let m=x.reduce((a,v)=>a+v,0)/x.length;let q=x.reduce((a,v)=>a+(v-m)*(v-m),0)/x.length;return x.map((v,i)=>(v-m)/Math.sqrt(q+eps)*g[i]+b[i])}
function dot(a,b){let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}
function attention(Q,K,V){const scale=Math.sqrt(Q[0].length),out=[];for(let i=0;i<Q.length;i++){const p=softmax(K.map((k,j)=>j>i?-1e9:dot(Q[i],k)/scale));const y=new Array(V[0].length).fill(0);for(let j=0;j<V.length;j++)for(let d=0;d<y.length;d++)y[d]+=p[j]*V[j][d];out.push(y)}return out}
function splitHeads(x,h){const d=x[0].length/h;return Array.from({length:h},(_,k)=>x.map(v=>v.slice(k*d,(k+1)*d)))}
function mergeHeads(heads){const n=heads[0].length,d=heads[0][0].length,out=[];for(let i=0;i<n;i++){let r=[];for(const h of heads)r=r.concat(h[i]);out.push(r)}return out}
function linearSeq(W,X){return X.map(x=>matVec(W,x))}
function block(X,p){const q=linearSeq(p.Wq,X),k=linearSeq(p.Wk,X),v=linearSeq(p.Wv,X);const heads=splitHeads(q,p.heads).map((qh,i)=>attention(qh,splitHeads(k,p.heads)[i],splitHeads(v,p.heads)[i]));let A=mergeHeads(heads);A=linearSeq(p.Wo,A);let R=X.map((x,i)=>add(x,A[i]));R=R.map((x)=>layerNorm(x,p.g1,p.b1));let F=R.map(x=>relu(matVec(p.W1,x)));F=linearSeq(p.W2,F);return R.map((x,i)=>layerNorm(add(x,F[i]),p.g2,p.b2))}
function argmax(a){let k=0;for(let i=1;i<a.length;i++)if(a[i]>a[k])k=i;return k}
function forward(ids,p){let X=ids.map((id,i)=>p.emb[id].map((v,d)=>v+p.pos[i][d]));for(const b of p.blocks)X=block(X,b);return {hidden:X,logits:matVec(p.lmHead,X[X.length-1])}}
function sample(logits,temperature=0.8){if(temperature<=0)return argmax(logits);return argmax(softmax(logits.map(x=>x/temperature)).map((p,i)=>Math.log(Math.max(p,1e-12))+(Math.random()*1e-9)*i))}
function generate(prompt,tokenizer,p,maxNew=80,temperature=0.8){let ids=tokenizer.encode(prompt);for(let i=0;i<maxNew;i++){const window=ids.slice(-p.context);const y=forward(window,p).logits;const next=sample(y,temperature);ids.push(next);if(next===tokenizer.eos)break}return tokenizer.decode(ids)}
return{forward,generate,layerNorm,attention};
});