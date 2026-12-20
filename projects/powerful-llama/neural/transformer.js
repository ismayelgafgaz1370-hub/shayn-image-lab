/* Powerful LLaMA — from-scratch Transformer runtime.
 * Supports the corrected format-3 BPE model exported by train2.py.
 * No external LLM, pretrained weights or inference API.
 */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PowerfulTransformer=factory();})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function matVec(W,x,b){const o=new Array(W.length);for(let i=0;i<W.length;i++){let s=b?b[i]:0;for(let j=0;j<x.length;j++)s+=W[i][j]*x[j];o[i]=s}return o}
function add(a,b){return a.map((v,i)=>v+b[i])}
function erf(x){const s=x<0?-1:1;x=Math.abs(x);if(x>6)return s;let sum=x,term=x,n=0;if(x<3){while(Math.abs(term)>1e-16*Math.abs(sum)&&n<200){n++;term=-term*x*x/n;sum+=term/(2*n+1)}return s*2/Math.sqrt(Math.PI)*sum}
 let f=0;for(let k=60;k>=1;k--)f=k/2/(x+f);return s*(1-Math.exp(-x*x)/Math.sqrt(Math.PI)/(x+f))}
function gelu(x){return x.map(v=>0.5*v*(1+erf(v/Math.SQRT2)))}
function softmax(xs){let m=Math.max(...xs),e=xs.map(x=>Math.exp(x-m)),s=e.reduce((a,b)=>a+b,0);return e.map(x=>x/s)}
function layerNorm(x,g,b,eps=1e-5){let m=x.reduce((a,v)=>a+v,0)/x.length,q=x.reduce((a,v)=>a+(v-m)*(v-m),0)/x.length;return x.map((v,i)=>(v-m)/Math.sqrt(q+eps)*g[i]+b[i])}
function dot(a,b){let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}
function attention(Q,K,V){const scale=Math.sqrt(Q[0].length),out=[];for(let i=0;i<Q.length;i++){const p=softmax(K.map((k,j)=>j>i?-1e9:dot(Q[i],k)/scale));const y=new Array(V[0].length).fill(0);for(let j=0;j<V.length;j++)for(let d=0;d<y.length;d++)y[d]+=p[j]*V[j][d];out.push(y)}return out}
function splitHeads(x,h){const d=x[0].length/h;return Array.from({length:h},(_,k)=>x.map(v=>v.slice(k*d,(k+1)*d)))}
function mergeHeads(heads){const n=heads[0].length,out=[];for(let i=0;i<n;i++){let r=[];for(const h of heads)r=r.concat(h[i]);out.push(r)}return out}
function linearSeq(W,X,B){return X.map(x=>matVec(W,x,B))}
function block(X,p){
 const Z=X.map(x=>layerNorm(x,p.norm1_g,p.norm1_b));
 const q=linearSeq(p.Wq,Z,p.bq),k=linearSeq(p.Wk,Z,p.bk),v=linearSeq(p.Wv,Z,p.bv);
 const kh=splitHeads(k,p.heads),vh=splitHeads(v,p.heads),heads=splitHeads(q,p.heads).map((qh,i)=>attention(qh,kh[i],vh[i]));
 const A=linearSeq(p.Wo,mergeHeads(heads),p.bo);
 const R=X.map((x,i)=>add(x,A[i]));
 const F=R.map(x=>layerNorm(x,p.norm2_g,p.norm2_b)).map(x=>gelu(matVec(p.W1,x,p.b1))).map(x=>matVec(p.W2,x,p.b2));
 return R.map((x,i)=>add(x,F[i]));
}
function tokenList(tok){return tok.vocab||[...(tok.specials||[]),...(tok.tokens||[])];}
const MARK="▁",WS_RE=/[ \t\r\f\v\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]/g;
function normalizeV2(s){return String(s??"").normalize("NFC").replace(/\u064a/g,"\u06cc").replace(/\u0649/g,"\u06cc").replace(/\u0643/g,"\u06a9").replace(/\r\n/g,"\n").replace(/\r/g,"\n").replace(WS_RE," ").replace(/ +/g," ").replace(/ ?\n ?/g,"\n").replace(/^ +| +$/g,"")}
const _v2cache=new WeakMap();
function v2State(tok){let st=_v2cache.get(tok);if(!st){const vocab=tokenList(tok);st={vocab,stoi:new Map(vocab.map((x,i)=>[x,i])),rank:new Map((tok.merges||[]).map((p,i)=>[p[0]+"\u0000"+p[1],i])),cache:new Map(),specials:new Set(tok.specials||[])};_v2cache.set(tok,st)}return st}
function bpeWordV2(sym,st){const key=sym.join("");if(st.cache.has(key))return st.cache.get(key);let s=sym.slice();
 while(true){let best=-1,bi=-1;for(let i=0;i+1<s.length;i++){const r=st.rank.get(s[i]+"\u0000"+s[i+1]);if(r!==undefined&&(best<0||r<best)){best=r;bi=i}}if(bi<0)break;s.splice(bi,2,s[bi]+s[bi+1])}
 const ids=[];for(const x of s){if(st.stoi.has(x))ids.push(st.stoi.get(x));else for(const b of new TextEncoder().encode(x))ids.push(st.stoi.get("<0x"+b.toString(16).toUpperCase().padStart(2,"0")+">"))}
 st.cache.set(key,ids);return ids}
function bpeEncodeV2(text,tok){const st=v2State(tok),out=[];let prevNl=true;
 for(const p of (normalizeV2(text).match(/\n|[^ \n]+/gu)||[])){if(p==="\n"){out.push(...bpeWordV2(["\n"],st));prevNl=true}else{out.push(...bpeWordV2((prevNl?[]:[MARK]).concat(Array.from(p)),st));prevNl=false}}return out}
function decodeV2(ids,tok){const st=v2State(tok),out=[],buf=[];let bytes=buf;const flush=()=>{if(bytes.length){out.push(new TextDecoder("utf-8").decode(new Uint8Array(bytes)));bytes=[]}};
 for(const i of ids){if(!(i>=0&&i<st.vocab.length))continue;const t=st.vocab[i];if(st.specials.has(t)){flush();continue}
  const m=/^<0x([0-9A-F]{2})>$/.exec(t);if(m){bytes.push(parseInt(m[1],16));continue}flush();out.push(t)}flush();return out.join("").split(MARK).join(" ").replace(/^ +| +$/g,"")}
function bpeEncode(text,tok){return tok.version===2?bpeEncodeV2(text,tok):bpeEncodeV1(text,tok)}
function decode(ids,tok){return tok.version===2?decodeV2(ids,tok):decodeV1(ids,tok)}
function bpeEncodeV1(text,tok){let s=Array.from(String(text??"").normalize("NFC").replace(/\u064a/g,"\u06cc").replace(/\u0649/g,"\u06cc").replace(/\u0643/g,"\u06a9").replace(/\r\n/g,"\n").replace(/\r/g,"\n").replace(/[ \t]+/g," ").trim());const rank=new Map((tok.merges||[]).map((p,i)=>[p[0]+"\u0000"+p[1],i]));while(true){let best=-1,bi=-1;for(let i=0;i+1<s.length;i++){const r=rank.get(s[i]+"\u0000"+s[i+1]);if(r!==undefined&&(best<0||r<best)){best=r;bi=i}}if(bi<0)break;s.splice(bi,2,s[bi]+s[bi+1])}const vocab=tokenList(tok),map=new Map(vocab.map((x,i)=>[x,i])),unk=map.get("<unk>");return s.map(x=>map.has(x)?map.get(x):unk)}
function decodeV1(ids,tok){const v=tokenList(tok);return ids.filter(i=>i>=0&&i<v.length&&!/^<(pad|bos|eos|sep|unk)>$/.test(v[i])).map(i=>v[i]).join("")}
function forward(ids,p){let X=ids.map((id,i)=>p.emb[id].map((v,d)=>v+p.pos[i][d]));for(const b of p.blocks)X=block(X,b);const H=X.map(x=>layerNorm(x,p.finalNormG,p.finalNormB));return{hidden:H,logits:matVec(p.lmHead,H[H.length-1])}}
function argmax(a){let k=0;for(let i=1;i<a.length;i++)if(a[i]>a[k])k=i;return k}
function sample(logits,temperature=0){if(temperature<=0)return argmax(logits);const p=softmax(logits.map(x=>x/temperature));let r=Math.random(),s=0;for(let i=0;i<p.length;i++){s+=p[i];if(r<=s)return i}return p.length-1}
function generate(prompt,model,maxNew=80,temperature=0){const tok=model.tokenizer_model;let ids=[tok.specials.indexOf("<bos>"),...bpeEncode(prompt,tok),tok.specials.indexOf("<sep>")];for(let i=0;i<maxNew;i++){const window=ids.slice(-model.context),next=sample(forward(window,model).logits,temperature);ids.push(next);if(next===tok.specials.indexOf("<eos>"))break}return decode(ids,tok)}
return{forward,generate,bpeEncode,decode,normalizeV2,layerNorm,attention,gelu,erf};
});