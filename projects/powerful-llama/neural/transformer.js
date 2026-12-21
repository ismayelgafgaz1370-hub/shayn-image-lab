/* Powerful LLaMA raw runtime: format-5 RMSNorm + RoPE + SwiGLU. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PowerfulTransformer=factory();})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function dot(a,b){let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}
function mv(W,x){return W.map(r=>{let s=0;for(let i=0;i<x.length;i++)s+=r[i]*x[i];return s})}
function rms(x,g){let q=0;for(const v of x)q+=v*v;q/=x.length;const k=1/Math.sqrt(q+1e-6);return x.map((v,i)=>v*k*g[i])}
function softmax(a){let m=Math.max(...a),s=0,e=a.map(v=>{let z=Math.exp(v-m);s+=z;return z});return e.map(v=>v/s)}
function silu(x){return x/(1+Math.exp(-x))}
function rope(x,pos){const d=x.length,h=d>>1,o=new Array(d);for(let j=0;j<h;j++){const th=Math.pow(10000,-2*j/d),a=pos*th,c=Math.cos(a),s=Math.sin(a),u=x[j],v=x[j+h];o[j]=u*c-v*s;o[j+h]=u*s+v*c}return o}
function split(x,h,pos){const d=x.length/h;return Array.from({length:h},(_,i)=>rope(x.slice(i*d,(i+1)*d),pos))}
function merge(hs){let o=[];for(const h of hs)o=o.concat(h);return o}
function forward(ids,p){
 let X=ids.map(i=>p.emb[i].slice());
 for(const b of p.blocks){
  const z=X.map(x=>rms(x,b.norm1_g)),q=z.map(x=>mv(b.Wq,x)),k=z.map(x=>mv(b.Wk,x)),v=z.map(x=>mv(b.Wv,x)),att=[];
  for(let i=0;i<X.length;i++){const qh=split(q[i],p.heads,i),heads=[];for(let h=0;h<p.heads;h++){const sc=[];for(let j=0;j<=i;j++)sc.push(dot(qh[h],split(k[j],p.heads,j)[h])/Math.sqrt(qh[h].length));const pr=softmax(sc),y=new Array(qh[h].length).fill(0);for(let j=0;j<=i;j++){const vv=split(v[j],p.heads,j)[h];for(let d=0;d<y.length;d++)y[d]+=pr[j]*vv[d]}heads.push(y)}const y=mv(b.Wo,merge(heads));att.push(y.map((v,d)=>v+X[i][d]))}
  X=att.map(x=>{const z=rms(x,b.norm2_g),a=mv(b.W1,z),c=mv(b.W3,z);return mv(b.W2,a.map((v,i)=>silu(v)*c[i])).map((v,i)=>v+x[i])})
 }
 const h=X.map(x=>rms(x,p.finalNormG));return{hidden:h,logits:mv(p.lmHead,h[h.length-1])}
}
function tokenList(tok){return tok.vocab||[...(tok.specials||[]),...(tok.tokens||[])]}
const MARK="▁",WS_RE=/[ \t\r\f\v\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]/g;
function norm(s){return String(s??"").normalize("NFC").replace(/\u064a/g,"\u06cc").replace(/\u0649/g,"\u06cc").replace(/\u0643/g,"\u06a9").replace(/\r\n/g,"\n").replace(/\r/g,"\n").replace(WS_RE," ").replace(/ +/g," ").replace(/ ?\n ?/g,"\n").replace(/^ +| +$/g,"")}
const cache=new WeakMap();
function state(tok){let s=cache.get(tok);if(!s){const v=tokenList(tok);s={v,stoi:new Map(v.map((x,i)=>[x,i])),rank:new Map((tok.merges||[]).map((p,i)=>[p[0]+"\0"+p[1],i])),c:new Map(),specials:new Set(tok.specials||[])};cache.set(tok,s)}return s}
function word(a,s){const key=a.join("");if(s.c.has(key))return s.c.get(key);let x=a.slice();while(true){let br=-1,bi=-1;for(let i=0;i<x.length-1;i++){const r=s.rank.get(x[i]+"\0"+x[i+1]);if(r!==undefined&&(br<0||r<br)){br=r;bi=i}}if(bi<0)break;x.splice(bi,2,x[bi]+x[bi+1])}const ids=[];for(const q of x){if(s.stoi.has(q))ids.push(s.stoi.get(q));else for(const b of new TextEncoder().encode(q))ids.push(s.stoi.get("<0x"+b.toString(16).toUpperCase().padStart(2,"0")+">"))}s.c.set(key,ids);return ids}
function encode(text,tok){const s=state(tok),o=[];let nl=true;for(const p of (norm(text).match(/\n|[^ \n]+/gu)||[])){if(p==="\n"){o.push(...word(["\n"],s));nl=true}else{o.push(...word((nl?[]:[MARK]).concat(Array.from(p)),s));nl=false}}return o}
function decode(ids,tok){const s=state(tok),out=[],bytes=[];const flush=()=>{if(bytes.length){out.push(new TextDecoder().decode(new Uint8Array(bytes)));bytes.length=0}};for(const i of ids){const t=s.v[i];if(t==null)continue;if(s.specials.has(t)){flush();continue}const m=/^<0x([0-9A-F]{2})>$/.exec(t);if(m){bytes.push(parseInt(m[1],16));continue}flush();out.push(t)}flush();return out.join("").split(MARK).join(" ").replace(/^ +| +$/g,"")}
function argmax(a){let k=0;for(let i=1;i<a.length;i++)if(a[i]>a[k])k=i;return k}
function generate(prompt,model,maxNew=80){const tok=model.tokenizer_model,bos=tok.specials.indexOf("<bos>"),sep=tok.specials.indexOf("<sep>"),eos=tok.specials.indexOf("<eos>");let ids=[bos,...encode(prompt,tok),sep],start=ids.length;for(let i=0;i<maxNew;i++){const n=argmax(forward(ids.slice(-model.context),model).logits);ids.push(n);if(n===eos)break}return decode(ids.slice(start),tok)}
return{forward,generate,encode,decode,normalizeV2:norm,rms};
});
