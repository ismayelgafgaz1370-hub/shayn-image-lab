/* Quorion Reasoning Core — general-purpose symbolic reasoning layer */
(function(root){
"use strict";
const VERSION="0.1.0";

function norm(s){
  return String(s??"").trim().toLowerCase()
    .replace(/[يى]/g,"ی").replace(/ك/g,"ک")
    .replace(/[؟?!.،؛:]+$/g,"").replace(/\s+/g," ").trim();
}
function toks(s){return norm(s).split(/\s+/).filter(Boolean)}
function strip(x){
  return norm(x).replace(/^(?:یک|یه|این|اون|همین|همون)\s+/,"")
    .replace(/\s+(?:است|هست|بود|شد|میباشد|می‌باشد)$/,"").trim();
}
function num(x){
  const m=String(x).replace(/,/g,"").match(/-?\d+(?:\.\d+)?/);
  return m?Number(m[0]):null;
}
function arithmetic(q){
  const s=norm(q).replace(/جمع\s+با/g,"+").replace(/به علاوه/g,"+")
    .replace(/منهای/g,"-").replace(/ضرب(?:در|در\s*)/g,"*")
    .replace(/تقسیم(?:بر|در)/g,"/");
  let m=s.match(/^(-?\d+(?:\.\d+)?)\s*([+\-*\/])\s*(-?\d+(?:\.\d+)?)$/);
  if(!m)return null;
  const a=Number(m[1]),op=m[2],b=Number(m[3]);
  if(op==="/"&&b===0)return {ok:false,reason:"division_by_zero"};
  const v=op==="+"?a+b:op==="-"?a-b:op==="*"?a*b:a/b;
  return {ok:true,value:v};
}
function factsFromMemory(memory){
  const out=[];
  for(const e of memory||[]){
    if(e.role!=="user")continue;
    const s=norm(e.text);
    let m=s.match(/^(.+?)\s+(?:است|هست|بود|شد)$/);
    if(m)out.push({subject:strip(m[1]),predicate:"is",object:true,negated:false});
    m=s.match(/^(.+?)\s+(?:نیست|نبود|نشد)$/);
    if(m)out.push({subject:strip(m[1]),predicate:"is",object:true,negated:true});
    m=s.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+)$/);
    if(m)out.push({subject:strip(m[1]),predicate:"gt",object:strip(m[2]),negated:false});
    m=s.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+)$/);
    if(m)out.push({subject:strip(m[1]),predicate:"lt",object:strip(m[2]),negated:false});
    m=s.match(/^(.+?)\s+(?:سنگین‌تر|سنگین تر)\s+از\s+(.+)$/);
    if(m)out.push({subject:strip(m[1]),predicate:"gt_weight",object:strip(m[2]),negated:false});
    m=s.match(/^(.+?)\s+(?:دوست|دشمن)\s+(.+)$/);
    if(m)out.push({subject:strip(m[1]),predicate:"relation",object:strip(m[2]),label:toks(s)[1],negated:false});
  }
  return out;
}
function parseUniversal(q){
  const s=norm(q);
  const m=s.match(/^اگر\s+همه\s+(.+?)\s+(?:هستند|هستن|هست)\s+و\s+(.+?)\s+(?:هم|نیز)?\s*(?:هستند|هستن|هست|یک)\s+(.+)$/);
  if(m)return {type:"universal",a:strip(m[1]),b:strip(m[2]),c:strip(m[3])};
  return null;
}
function conditional(q){
  const s=norm(q).replace(/^اگه\s+/,"اگر ");
  if(!s.startsWith("اگر "))return null;
  const p=s.slice(4).split(/\s*(?:،|,|پس|آنگاه|بنابراین)\s*/);
  if(p.length<2)return null;
  return {if:strip(p[0]),then:strip(p.slice(1).join(" "))};
}
function relationChain(q){
  const s=norm(q);
  const m=s.match(/^اگر\s+(.+?)\s+(.+?)\s+و\s+(.+?)\s+هم\s+(.+?)\s*[؟?]*$/);
  if(m)return {a:strip(m[1]),r1:strip(m[2]),b:strip(m[3]),r2:strip(m[4])};
  return null;
}
function solve(message,frame,memory,knowledge){
  const q=norm(message);
  if(!q)return null;

  const ar=arithmetic(q);
  if(ar?.ok)return {answer:"حاصلش می‌شه: "+(Math.round(ar.value*1e10)/1e10),confidence:0.99,mode:"calculation"};
  if(ar?.reason==="division_by_zero")return {answer:"تقسیم بر صفر تعریف نشده است.",confidence:1,mode:"verification"};

  const u=parseUniversal(q);
  if(u){
    const same=strip(u.a)===strip(u.c)||strip(u.a).includes(strip(u.c))||strip(u.c).includes(strip(u.a));
    if(same)return {answer:strip(u.b)+" هم "+strip(u.a)+" است.",confidence:0.94,mode:"deduction"};
  }

  const facts=factsFromMemory(memory);
  const by=(s,p,o)=>facts.find(f=>f.subject===s&&f.predicate===p&&(!o||f.object===o)&&!f.negated);
  const neg=(s,p,o)=>facts.find(f=>f.subject===s&&f.predicate===p&&(!o||f.object===o)&&f.negated);

  const qn=strip(q);
  let m=qn.match(/^(.+?)\s+(?:است|هست)\s*[؟?]*$/);
  if(m){
    const s=strip(m[1]);
    if(by(s,"is"))return {answer:"بله؛ بر اساس اطلاعات گفت‌وگو، «"+s+"» درست است.",confidence:0.93,mode:"memory-deduction"};
    if(neg(s,"is"))return {answer:"نه؛ بر اساس اطلاعات گفت‌وگو، «"+s+"» درست نیست.",confidence:0.93,mode:"memory-deduction"};
  }

  const cond=conditional(q);
  if(cond){
    const c=knowledge?.find?.(k=>(k.keys||[]).some(x=>strip(x)===cond.if||cond.if.includes(strip(x)))&&(k.answer||""));
    if(c)return {answer:"با فرض «"+cond.if+"»، نتیجه «"+cond.then+"» با دانش موجود سازگار است. "+c.answer,confidence:0.88,mode:"conditional-reasoning"};
    const matching=facts.find(f=>f.subject===cond.if||f.subject.includes(cond.if));
    if(matching)return {answer:"با فرض «"+cond.if+"»، نتیجه را بر اساس همان گزاره دنبال می‌کنم: "+cond.then,confidence:0.72,mode:"conditional-reasoning"};
  }

  const cmp=q.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر|کوچکتر|کوچک‌تر|سنگین‌تر|سبک‌تر|بلندتر|کوتاه‌تر)\s+(.+?)(?:\s+است|\s+هست)?$/);
  if(cmp){
    const a=strip(cmp[1]),b=strip(cmp[2]);
    const direct=facts.find(f=>(f.predicate==="gt"||f.predicate==="lt"||f.predicate==="gt_weight")&&f.subject===a&&f.object===b);
    if(direct)return {answer:"بله؛ این رابطه در زمینه گفت‌وگو مشخص شده است.",confidence:0.9,mode:"comparison"};
  }

  const negation=/(?:نیست|نمی|نه|هرگز|نباید|بدون)/.test(q);
  if(negation){
    const positive=q.replace(/(?:نیست|نمی|نه|هرگز|نباید|بدون)/g,"").replace(/\s+/g," ").trim();
    if(positive!==q){
      const pf=facts.find(f=>strip(f.subject)===strip(positive)&&!f.negated);
      if(pf)return {answer:"این گزاره با اطلاعات قبلی تناقض دارد؛ بنابراین باید «"+positive+"» را نادرست در نظر گرفت.",confidence:0.86,mode:"contradiction-check"};
    }
  }

  const ref=frame?.references?.[0]?.value;
  if(ref && /^(?:چرا|چطور|چه جوری|چجوری|چیه|چیست)/.test(q))
    return {answer:"سؤال را به «"+ref+"» ارجاع دادم و همان موضوع را مبنای استدلال قرار می‌دهم.",confidence:0.68,mode:"reference-reasoning"};

  return null;
}
root.QuorionReasoning={VERSION,solve,arithmetic,factsFromMemory,parseUniversal,conditional};
})(typeof globalThis!=="undefined"?globalThis:this);