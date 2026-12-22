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
  let x=ids.map(function(i){return p.emb[i].slice();});
  var heads=p.heads, hd=p.dim/heads, bi, i, h, j, d;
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
          var kh=rope(k[j].slice(h*hd,(h+1)*hd),j);
          var score=0;
          for(d=0;d<hd;d++) score+=qh[h][d]*kh[d];
          scores.push(score/Math.sqrt(hd));
        }
        var probs=softmax(scores);
        var y=new Array(hd).fill(0);
        for(j=0;j<=i;j++){
          var vh=v[j].slice(h*hd,(h+1)*hd);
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
// Drop the oldest whole exchanges (never the current user turn) until the prompt fits.
function fit(prompt,tok,room){let lines=String(prompt).split("\n"),ids=encode(lines.join("\n"),tok);while(ids.length>room){const k=lines.findIndex((l,i)=>i>0&&l.startsWith("کاربر:"));if(k<0)break;lines=lines.slice(k);ids=encode(lines.join("\n"),tok)}return ids.slice(-room)}
// temperature 0 (default) is greedy; otherwise temperature + top-k + top-p sampling.
function pick(logits,o){const t=o.temperature||0;let z=logits.slice();const recent=o.recent||[];const penalty=o.repetitionPenalty||1;if(penalty>1&&recent.length){const seen=new Set(recent);for(const i of seen){if(i>=0&&i<z.length){z[i]=z[i]<0?z[i]*penalty:z[i]/penalty;}}}if(o.noRepeatNgram>0&&recent.length>=o.noRepeatNgram-1){const n=o.noRepeatNgram,tail=recent.slice(-(n-1));for(let i=0;i+ n-1<recent.length;i++){let same=true;for(let j=0;j<n-1;j++)if(recent[i+j]!==tail[j]){same=false;break}if(same){const banned=recent[i+n-1];if(banned>=0&&banned<z.length)z[banned]=-Infinity;}}}if(!(t>0))return argmax(z);const rand=o.random||Math.random;let c=logits.map((v,i)=>[v/t,i]).sort((a,b)=>b[0]-a[0]);if(o.topK>0)c=c.slice(0,o.topK);const p=softmax(c.map(x=>x[0]));let n=p.length;if(o.topP>0&&o.topP<1){let s=0;for(let i=0;i<p.length;i++){s+=p[i];if(s>=o.topP){n=i+1;break}}}let total=0;for(let i=0;i<n;i++)total+=p[i];let r=rand()*total;for(let i=0;i<n;i++){r-=p[i];if(r<=0)return c[i][1]}return c[n-1][1]}
function generate(prompt,model,maxNew=48,opts={}){const tok=model.tokenizer_model,bos=tok.specials.indexOf("<bos>"),sep=tok.specials.indexOf("<sep>"),eos=tok.specials.indexOf("<eos>");let ids=[bos,...fit(prompt,tok,model.context-maxNew-2),sep],start=ids.length;for(let i=0;i<maxNew&&ids.length<=model.context;i++){const n=pick(forward(ids,model).logits,Object.assign({repetitionPenalty:1.06,noRepeatNgram:3,recent:ids.slice(-32)},opts));if(n===eos)break;ids.push(n)}return decode(ids.slice(start),tok)}
return{forward,generate,encode,decode,normalizeV2:norm,rms};
});
