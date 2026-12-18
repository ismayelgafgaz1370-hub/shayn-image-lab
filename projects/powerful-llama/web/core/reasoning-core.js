/* Quorion Reasoning Core — multi-step symbolic reasoning layer */
(function(root){
"use strict";
const VERSION="0.2.0";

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

function fact(subject,predicate,object,negated=false,source="memory"){
  return {subject:strip(subject),predicate,object:strip(object),negated,source};
}
function factsFromMemory(memory){
  const out=[];
  for(const e of memory||[]){
    if(e.role!=="user")continue;
    const s=norm(e.text);
    let m=s.match(/^(.+?)\s+(?:است|هست|بود|شد)$/);
    if(m)out.push(fact(m[1],"is","true",false,"memory"));
    m=s.match(/^(.+?)\s+(?:نیست|نبود|نشد)$/);
    if(m)out.push(fact(m[1],"is","true",true,"memory"));
    m=s.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+)$/);
    if(m)out.push(fact(m[1],"gt",m[2],false,"memory"));
    m=s.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+)$/);
    if(m)out.push(fact(m[1],"lt",m[2],false,"memory"));
    m=s.match(/^(.+?)\s+(?:سنگین‌تر|سنگین تر)\s+از\s+(.+)$/);
    if(m)out.push(fact(m[1],"gt_weight",m[2],false,"memory"));
    m=s.match(/^(.+?)\s+(?:دوست|دشمن)\s+(.+)$/);
    if(m)out.push(fact(m[1],"relation",m[2],false,"memory"));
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
  const body=s.slice(4).replace(/\s+(?:آنگاه|پس|بنابراین)\s+/g,"،");
  const p=body.split(/\s*[،,]\s*/);
  if(p.length<2)return null;
  return {if:strip(p[0]),then:strip(p.slice(1).join(" "))};
}

function parseStatement(s){
  const q=norm(s);
  let m=q.match(/^(.+?)\s+(?:است|هست|بود|شد)$/);
  if(m)return fact(m[1],"is","true");
  m=q.match(/^(.+?)\s+(?:نیست|نبود|نشد)$/);
  if(m)return fact(m[1],"is","true",true);
  m=q.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+)$/);
  if(m)return fact(m[1],"gt",m[2]);
  m=q.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+)$/);
  if(m)return fact(m[1],"lt",m[2]);
  m=q.match(/^(.+?)\s+(?:برابر|مساوی)\s+(.+)$/);
  if(m)return fact(m[1],"eq",m[2]);
  return null;
}

function expandFacts(initial){
  const all=initial.map(x=>({...x}));
  const key=f=>[f.subject,f.predicate,f.object,f.negated?1:0].join("|");
  const seen=new Set(all.map(key));
  let changed=true,round=0;
  while(changed && round++<8){
    changed=false;
    const add=f=>{if(!f||seen.has(key(f)))return;seen.add(key(f));all.push(f);changed=true;};

    for(const f of [...all]){
      if(f.negated)continue;
      if(f.predicate==="gt")add(fact(f.object,"lt",f.subject,false,"inferred"));
      if(f.predicate==="lt")add(fact(f.object,"gt",f.subject,false,"inferred"));
      if(f.predicate==="eq"){
        for(const g of all)if(!g.negated && g.subject===f.subject)
          add(fact(f.object,g.predicate,g.object,false,"inferred"));
        for(const g of all)if(!g.negated && g.subject===f.object)
          add(fact(f.subject,g.predicate,g.object,false,"inferred"));
      }
    }

    for(const a of [...all]){
      if(a.negated || !["gt","lt"].includes(a.predicate))continue;
      for(const b of [...all]){
        if(b.negated || a.object!==b.subject || a.predicate!==b.predicate)continue;
        add(fact(a.subject,a.predicate,b.object,false,"inferred"));
      }
    }

    for(const a of [...all]){
      if(a.negated || a.predicate!=="is")continue;
      for(const b of [...all]){
        if(b.negated || b.predicate!=="is" || a.object!=="true" || b.subject!==a.object)continue;
        add(fact(a.subject,b.predicate,b.object,false,"inferred"));
      }
    }
  }
  return all;
}

function findEntity(q,frames){
  const n=norm(q);
  for(const f of frames||[]){
    const v=f?.value?strip(f.value):"";
    if(v && (n.includes(v)||v.includes(n)))return v;
  }
  return null;
}

function answerFromFacts(q,facts){
  const s=strip(q);
  let m=s.match(/^(.+?)\s+(?:است|هست)$/);
  if(m){
    const x=strip(m[1]);
    const yes=facts.find(f=>!f.negated&&f.subject===x&&f.predicate==="is");
    const no=facts.find(f=>f.negated&&f.subject===x&&f.predicate==="is");
    if(yes)return {answer:"بله؛ این نتیجه از اطلاعات و استدلال گفت‌وگو به دست آمد.",confidence:0.97,mode:"inference"};
    if(no)return {answer:"نه؛ این گزاره با اطلاعات و استدلال گفت‌وگو سازگار نیست.",confidence:0.97,mode:"inference"};
  }
  m=s.match(/^(.+?)\s+(بزرگتر|بزرگ‌تر|کوچکتر|کوچک‌تر)\s+از\s+(.+)$/);
  if(m){
    const a=strip(m[1]),rel=m[2],b=strip(m[3]);
    const p=rel.includes("بزرگ")?"gt":"lt";
    const f=facts.find(x=>!x.negated&&x.subject===a&&x.predicate===p&&x.object===b);
    if(f)return {answer:"بله؛ این رابطه از داده‌های موجود قابل استنتاج است.",confidence:f.source==="inferred"?0.95:0.99,mode:"multi-step-comparison"};
    const opposite=facts.find(x=>!x.negated&&x.subject===b&&x.predicate===(p==="gt"?"lt":"gt")&&x.object===a);
    if(opposite)return {answer:"نه؛ استدلال موجود نتیجهٔ مخالف را نشان می‌دهد.",confidence:0.95,mode:"multi-step-comparison"};
  }
  return null;
}

function solve(message,frame,memory,knowledge){
  const q=norm(message);
  if(!q)return null;

  const ar=arithmetic(q);
  if(ar?.ok)return {answer:"حاصلش می‌شه: "+(Math.round(ar.value*1e10)/1e10),confidence:0.99,mode:"calculation"};
  if(ar?.reason==="division_by_zero")return {answer:"تقسیم بر صفر تعریف نشده است.",confidence:1,mode:"verification"};

  const memoryFacts=factsFromMemory(memory);
  const expanded=expandFacts(memoryFacts);

  const direct=answerFromFacts(q,expanded);
  if(direct)return direct;

  const u=parseUniversal(q);
  if(u){
    const a=strip(u.a),b=strip(u.b),c=strip(u.c);
    const premise=expanded.find(f=>!f.negated&&f.subject===a&&f.predicate==="is");
    if(premise && (b===c||b.includes(c)||c.includes(b)))
      return {answer:"بله؛ از مقدمهٔ داده‌شده می‌توان نتیجه گرفت که «"+b+"» درست است.",confidence:0.94,mode:"universal-deduction"};
  }

  const cond=conditional(q);
  if(cond){
    const premise=expanded.find(f=>!f.negated&&(f.subject===strip(cond.if)||strip(cond.if).includes(f.subject)));
    if(premise)return {answer:"اگر «"+cond.if+"» برقرار باشد، نتیجهٔ منطقیِ مطرح‌شده «"+cond.then+"» است.",confidence:0.9,mode:"modus-ponens"};
    const k=knowledge?.find?.(x=>(x.keys||[]).some(y=>strip(y)===strip(cond.if)));
    if(k)return {answer:"با فرض «"+cond.if+"»، نتیجه را بر اساس دانش مرتبط بررسی کردم: "+k.answer,confidence:0.86,mode:"conditional-knowledge"};
  }

  const negation=/(?:نیست|نمی|نه|هرگز|نباید|بدون)/.test(q);
  if(negation){
    const positive=q.replace(/(?:نیست|نمی|نه|هرگز|نباید|بدون)/g,"").replace(/\s+/g," ").trim();
    const pf=expanded.find(f=>!f.negated&&strip(f.subject)===strip(positive));
    if(pf)return {answer:"این گزاره با اطلاعات قبلی تناقض دارد و نیاز به بازبینی دارد.",confidence:0.9,mode:"contradiction-check"};
  }

  const ref=findEntity(q,frame?.references);
  if(ref && /^(?:چرا|چطور|چه جوری|چجوری|چیه|چیست)/.test(q))
    return {answer:"سؤال را به «"+ref+"» مرتبط کردم و همان موضوع را مبنای پاسخ قرار می‌دهم.",confidence:0.72,mode:"reference-resolution"};

  return null;
}

root.QuorionReasoning={VERSION,solve,arithmetic,factsFromMemory,expandFacts,parseUniversal,conditional,parseStatement};
})(typeof globalThis!=="undefined"?globalThis:this);
