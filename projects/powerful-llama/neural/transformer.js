/* Powerful LLaMA raw runtime: format-5 RMSNorm + RoPE + SwiGLU + GQA. */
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
  let x=ids.map(function(i){return p.emb[i].slice();});
  var heads=p.heads, kvHeads=p.kv_heads||heads, hd=p.dim/heads, kvRepeat=heads/kvHeads, bi, i, h, j, d;
  for(bi=0;bi<p.blocks.length;bi++){
    var bl=p.blocks[bi];
    var z=x.map(function(v){return rms(v,bl.norm1_g);});
    var q=z.map(function(v){return mv(bl.Wq,v);});
    var k=z.map(function(v){return mv(bl.Wk,v);});
    var v=z.map(function(v){return mv(bl.Wv,v);});
    var att=[];
    for(i=0;i<x.length;i++){
      var merged=[];
      var qh=[];
      for(h=0;h<heads;h++) qh[h]=rope(q[i].slice(h*hd,(h+1)*hd),i);
      for(h=0;h<heads;h++){
        var scores=[];
        for(j=0;j<=i;j++){
          var kh=rope(k[j].slice((Math.floor(h/kvRepeat))*hd,(Math.floor(h/kvRepeat)+1)*hd),j);
          var score=0;
          for(d=0;d<hd;d++) score+=qh[h][d]*kh[d];
          scores.push(score/Math.sqrt(hd));
        }
        var probs=softmax(scores);
        var y=new Array(hd).fill(0);
        for(j=0;j<=i;j++){
          var vh=v[j].slice((Math.floor(h/kvRepeat))*hd,(Math.floor(h/kvRepeat)+1)*hd);
          for(d=0;d<hd;d++) y[d]+=probs[j]*vh[d];
        }
        merged=merged.concat(y);
      }
      var oy=mv(bl.Wo,merged);
      att.push(oy.map(function(value,idx){return value+x[i][idx];}));
    }
    x=att.map(function(vv){
      var zz=rms(vv,bl.norm2_g);
      var aa=mv(bl.W1,zz), cc=mv(bl.W3,zz);
      var gated=aa.map(function(value,idx){return silu(value)*cc[idx];});
      var yy=mv(bl.W2,gated);
      return yy.map(function(value,idx){return value+vv[idx];});
    });
  }
  var hstate=x.map(function(v){return rms(v,p.finalNormG);});
  return {hidden:hstate,logits:mv(p.lmHead,hstate[hstate.length-1])};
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
function sample(logits,opts,history){
  const temperature=Math.max(0.05,Number(opts.temperature??0.72));
  const topK=Math.max(1,Math.min(logits.length,Number(opts.topK??40)));
  const topP=Math.min(1,Math.max(0.1,Number(opts.topP??0.92)));
  const penalty=Math.max(1,Number(opts.repetitionPenalty??1.08));
  const z=logits.slice();
  if(penalty>1) for(const id of history){if(z[id]>0)z[id]/=penalty;else z[id]*=penalty;}
  if(temperature<=0.05)return argmax(z);
  const pairs=z.map((v,i)=>[v/temperature,i]).sort((a,b)=>b[0]-a[0]).slice(0,topK);
  const m=pairs[0][0]; let probs=pairs.map(p=>[Math.exp(p[0]-m),p[1]]);
  const sum=probs.reduce((s,p)=>s+p[0],0); probs=probs.map(p=>[p[0]/sum,p[1]]);
  let cut=0; while(cut<probs.length && cut<probs.length-1 && probs.slice(0,cut+1).reduce((s,p)=>s+p[0],0)<topP)cut++;
  probs=probs.slice(0,cut+1); const ps=probs.reduce((s,p)=>s+p[0],0); let r=Math.random()*ps;
  for(const [p,id] of probs){r-=p;if(r<=0)return id}
  return probs[probs.length-1][1];
}
function generate(prompt,model,maxNew=80,options={}){
  const tok=model.tokenizer_model,bos=tok.specials.indexOf("<bos>"),sep=tok.specials.indexOf("<sep>"),eos=tok.specials.indexOf("<eos>");
  const clean=norm(prompt), ids=[bos,...encode(clean,tok),sep],start=ids.length, history=[];
  for(let i=0;i<maxNew;i++){
    const logits=forward(ids.slice(-model.context),model).logits;
    const n=options.greedy?argmax(logits):sample(logits,options,history);
    ids.push(n);history.push(n);if(n===eos)break;
  }
  return decode(ids.slice(start),tok);
}
return{forward,generate,encode,decode,normalizeV2:norm,rms};
});
