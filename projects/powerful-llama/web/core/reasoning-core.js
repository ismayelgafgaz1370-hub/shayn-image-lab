/* Quorion Reasoning Core — multi-step symbolic reasoning layer */
(function(root){
"use strict";
const VERSION="0.4.0";
function norm(s){return String(s??"").trim().toLowerCase().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/(بزرگتر|بزرگ‌تر)ه/g,"بزرگتر است").replace(/(کوچکتر|کوچک‌تر|کوچیکتر|کوچیک‌تر)ه/g,"کوچکتر است").replace(/\b(?:مساویه)\b/g,"مساوی است").replace(/[؟?!.،؛:]+$/g,"").replace(/\s+/g," ").trim()}
function strip(x){return norm(x).replace(/^(?:یک|یه|این|اون|همین|همون)\s+/,"").replace(/\s+(?:است|هست|بود|شد|شود|می‌شود|میباشد|می‌باشد)$/,"").trim()}
function arithmetic(q){
 const s=norm(q).replace(/جمع\s+با/g,"+").replace(/به\s+علاوه/g,"+").replace(/منهای/g,"-").replace(/ضرب\s+در/g,"*").replace(/ضرب\s*در/g,"*").replace(/تقسیم\s+بر/g,"/").replace(/تقسیم\s*در/g,"/");
 const m=s.match(/^(-?\d+(?:\.\d+)?)\s*([+\-*\/])\s*(-?\d+(?:\.\d+)?)$/);if(!m)return null;
 const a=+m[1],op=m[2],b=+m[3];if(op==="/"&&b===0)return {ok:false,reason:"division_by_zero"};
 return {ok:true,value:op==="+"?a+b:op==="-"?a-b:op==="*"?a*b:a/b};
}
function fact(subject,predicate,object,negated=false,source="memory",meta={}){return {subject:strip(subject),predicate,object:strip(object),negated,source,...meta}}
function factsFromMemory(memory){
 const out=[];const push=f=>f&&out.push(f);
 for(const e of memory||[]){if(e.role!=="user")continue;const s=norm(e.text);let m;
  m=s.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+?)\s+(?:نیست|نبود|نشد)$/);if(m){push(fact(m[1],"gt",m[2],true));continue;}
  m=s.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+?)\s+(?:نیست|نبود|نشد)$/);if(m){push(fact(m[1],"lt",m[2],true));continue;}
  m=s.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+)$/);if(m){push(fact(m[1],"gt",m[2]));continue;}
  m=s.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+)$/);if(m){push(fact(m[1],"lt",m[2]));continue;}
  m=s.match(/^(.+?)\s+از\s+(.+?)\s+(?:بزرگتر|بزرگ‌تر)(?:\s+(?:است|هست))?$/);if(m){push(fact(m[1],"gt",m[2]));continue;}
  m=s.match(/^(.+?)\s+از\s+(.+?)\s+(?:کوچکتر|کوچک‌تر)(?:\s+(?:است|هست))?$/);if(m){push(fact(m[1],"lt",m[2]));continue;}
  m=s.match(/^(.+?)\s+از\s+(.+?)\s+(?:سنگین‌تر|سنگین تر)$/);if(m){push(fact(m[1],"gt_weight",m[2]));continue;}
  m=s.match(/^(.+?)\s+با\s+(.+?)\s+(?:برابر|مساوی)(?:\s+(?:است|هست|بود|شد))?$/);if(m){push(fact(m[1],"eq",m[2]));continue;}
  m=s.match(/^(.+?)\s+(?:برابر|مساوی)\s+(?:با\s+)?(.+?)(?:\s+(?:است|هست|بود|شد))?$/);if(m){push(fact(m[1],"eq",m[2]));continue;}
  m=s.match(/^(.+?)\s+(?:دوست|دشمن)\s+(.+)$/);if(m){push(fact(m[1],"relation",m[2],false,"memory",{symmetric:true}));continue;}
  m=s.match(/^(.+?)\s+(?:باعث|سبب)\s+(.+)$/);if(m){push(fact(m[1],"cause",m[2],false,"memory",{transitive:true}));continue;}
  m=s.match(/^(.+?)\s+(?:بخشی از|جزو|عضوی از)\s+(.+)$/);if(m){push(fact(m[1],"part_of",m[2],false,"memory",{transitive:true}));continue;}
  m=s.match(/^(.+?)\s+(?:در|داخل|داخلِ)\s+(.+)$/);if(m){push(fact(m[1],"inside",m[2],false,"memory",{transitive:true}));continue;}
  m=s.match(/^(.+?)\s+(?:قبل از)\s+(.+)$/);if(m){push(fact(m[1],"before",m[2],false,"memory",{transitive:true}));continue;}
  m=s.match(/^(.+?)\s+(?:بعد از)\s+(.+)$/);if(m){push(fact(m[1],"after",m[2],false,"memory",{transitive:true}));continue;}
  m=s.match(/^(.+?)\s+(.+?)\s+(?:نیست|نبود|نشد)$/);if(m){push(fact(m[1],"property",m[2],true));continue;}
  m=s.match(/^(.+?)\s+(.+?)\s+(?:است|هست|بود|شد)$/);if(m){push(fact(m[1],"property",m[2]));continue;}
 }
 return out;
}
function parseUniversal(q){
 const s=norm(q);
 let m=s.match(/^اگر\s+همه\s+(.+?)\s+(?:هستند|هستن|هست)\s+و\s+(.+?)\s+(?:هم|نیز)?\s*(?:هستند|هستن|هست|یک)\s+(.+)$/);
 return m?{type:"universal",a:strip(m[1]),b:strip(m[2]),c:strip(m[3])}:null;
}
function conditional(q){
 const s=norm(q).replace(/^اگه\s+/,"اگر ");if(!s.startsWith("اگر "))return null;
 const p=s.slice(4).replace(/\s+(?:آنگاه|پس|بنابراین)\s+/g,"،").split(/\s*[،,]\s*/);
 return p.length<2?null:{if:strip(p[0]),then:strip(p.slice(1).join(" "))};
}
function parseStatement(s){
 const q=norm(s).replace(/^آیا\s+/,"");let m;
 m=q.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+?)\s+(?:نیست|نبود|نشد)$/);if(m)return fact(m[1],"gt",m[2],true);
 m=q.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+?)\s+(?:نیست|نبود|نشد)$/);if(m)return fact(m[1],"lt",m[2],true);
 m=q.match(/^(.+?)\s+با\s+(.+?)\s+(?:برابر|مساوی)(?:\s+(?:است|هست|بود|شد))?$/);if(m)return fact(m[1],"eq",m[2]);
 m=q.match(/^(.+?)\s+(.+?)\s+(?:نیست|نبود|نشد)$/);if(m)return fact(m[1],"property",m[2],true);
 m=q.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+)$/);if(m)return fact(m[1],"gt",m[2]);
 m=q.match(/^(.+?)\s+از\s+(.+?)\s+(?:بزرگتر|بزرگ‌تر)(?:\s+(?:است|هست))?$/);if(m)return fact(m[1],"gt",m[2]);
 m=q.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+)$/);if(m)return fact(m[1],"lt",m[2]);
 m=q.match(/^(.+?)\s+از\s+(.+?)\s+(?:کوچکتر|کوچک‌تر)(?:\s+(?:است|هست))?$/);if(m)return fact(m[1],"lt",m[2]);
 m=q.match(/^(.+?)\s+(?:با\s+)?(?:برابر|مساوی)\s+(?:با\s+)?(.+?)(?:\s+(?:است|هست|بود|شد))?$/);if(m)return fact(m[1],"eq",m[2]);
 m=q.match(/^(.+?)\s+(.+?)\s+(?:است|هست|بود|شد)$/);if(m)return fact(m[1],"property",m[2]);
 for(const [re,p] of [[/^(.+?)\s+(?:باعث|سبب)\s+(.+)$/,"cause"],[/^(.+?)\s+(?:بخشی از|جزو|عضوی از)\s+(.+)$/,"part_of"],[/^(.+?)\s+(?:در|داخل|داخلِ)\s+(.+)$/,"inside"],[/^(.+?)\s+(?:قبل از)\s+(.+)$/,"before"],[/^(.+?)\s+(?:بعد از)\s+(.+)$/,"after"]]){m=q.match(re);if(m)return fact(m[1],p,m[2])}
 return null;
}
function expandFacts(initial){
 const all=initial.map(x=>({...x})),key=f=>[f.subject,f.predicate,f.object,f.negated?1:0].join("|"),seen=new Set(all.map(key));
 const add=f=>{if(!f||seen.has(key(f)))return false;seen.add(key(f));all.push(f);return true};
 let changed=true,round=0;
 while(changed&&round++<12){changed=false;
  for(const f of [...all]){if(f.negated)continue;
   if(f.predicate==="gt")changed=add(fact(f.object,"lt",f.subject,false,"inferred"))||changed;
   if(f.predicate==="lt")changed=add(fact(f.object,"gt",f.subject,false,"inferred"))||changed;
   if(f.predicate==="before")changed=add(fact(f.object,"after",f.subject,false,"inferred"))||changed;
   if(f.predicate==="after")changed=add(fact(f.object,"before",f.subject,false,"inferred"))||changed;
   if(f.predicate==="eq"){
    for(const g of all)if(!g.negated&&g.subject===f.subject)changed=add(fact(f.object,g.predicate,g.object,false,"inferred"))||changed;
    for(const g of all)if(!g.negated&&g.subject===f.object)changed=add(fact(f.subject,g.predicate,g.object,false,"inferred"))||changed;
   }
   if(f.symmetric)changed=add(fact(f.object,f.predicate,f.subject,false,"inferred",{symmetric:true}))||changed;
  }
  for(const a of [...all])for(const b of [...all])
   if(!a.negated&&!b.negated&&a.object===b.subject&&a.predicate===b.predicate&&["gt","lt","cause","part_of","inside","before","after"].includes(a.predicate))
    changed=add(fact(a.subject,a.predicate,b.object,false,"inferred",{transitive:true}))||changed;
  for(const a of [...all])if(!a.negated&&a.predicate==="is"&&a.object!=="true")
   for(const b of [...all])if(!b.negated&&b.subject===a.object&&b.predicate!=="is")
    changed=add(fact(a.subject,b.predicate,b.object,false,"inferred"))||changed;
 }
 return all;
}
function relationQuery(q){
 const s=norm(q).replace(/^آیا\s+/,"");
 const patterns=[
  [/^(.+?)\s+(بزرگتر|بزرگ‌تر)\s+از\s+(.+?)(?:\s+(?:است|هست))?$/,"gt"],
  [/^(.+?)\s+(کوچکتر|کوچک‌تر)\s+از\s+(.+?)(?:\s+(?:است|هست))?$/,"lt"],
  [/^(.+?)\s+(سنگین‌تر|سنگین تر)\s+از\s+(.+?)(?:\s+(?:است|هست))?$/,"gt_weight"],
  [/^(.+?)\s+از\s+(.+?)\s+(بزرگتر|بزرگ‌تر)(?:\s+(?:است|هست))?$/,"gt"],
  [/^(.+?)\s+از\s+(.+?)\s+(کوچکتر|کوچک‌تر)(?:\s+(?:است|هست))?$/,"lt"],
  [/^(.+?)\s+(باعث|سبب)\s+(.+)$/,"cause"],
  [/^(.+?)\s+(بخشی از|جزو|عضوی از)\s+(.+)$/,"part_of"],
  [/^(.+?)\s+(داخل|داخلِ|در)\s+(.+?)(?:\s+(?:است|هست))?$/,"inside"],
  [/^(.+?)\s+با\s+(.+?)\s+(?:برابر|مساوی)(?:\s+(?:است|هست))?$/,"eq"],
  [/^(.+?)\s+قبل از\s+(.+?)(?:\s+(?:است|هست))?$/,"before"],
  [/^(.+?)\s+بعد از\s+(.+?)(?:\s+(?:است|هست))?$/,"after"],
  [/^(.+?)\s+(دوست|دشمن)\s+(.+)$/,"relation"]
 ];
 for(const [re,p] of patterns){const m=s.match(re);if(m)return {subject:strip(m[1]),predicate:p,object:strip(m[m.length-1])};}
 return null;
}
function contradictionReport(facts){
 const groups=new Map();
 for(const f of facts){const k=[f.subject,f.predicate,f.object].join("|");if(!groups.has(k))groups.set(k,[]);groups.get(k).push(f)}
 for(const [k,v] of groups)if(v.some(x=>x.negated)&&v.some(x=>!x.negated))return {key:k,facts:v};
 return null;
}
function proofFor(subject,predicate,object,facts){
 const direct=facts.find(f=>!f.negated&&f.subject===subject&&f.predicate===predicate&&f.object===object);
 if(direct)return {ok:true,depth:direct.source==="inferred"?2:1,source:direct.source};
 const neg=facts.find(f=>f.negated&&f.subject===subject&&f.predicate===predicate&&f.object===object);
 return neg?{ok:false,depth:1,source:"negated"}:null;
}
function causalAnswer(q,facts){
 const s=norm(q);
 const clean=x=>strip(x).replace(/\b(?:شد|شود|شدن|است|هست)\b/g," ").replace(/\s+/g," ").trim();
 const related=(a,b)=>{const A=new Set(clean(a).split(" ").filter(Boolean)),B=new Set(clean(b).split(" ").filter(Boolean));if(!A.size||!B.size)return false;const hit=[...A].filter(x=>B.has(x)).length;return hit/Math.min(A.size,B.size)>=.5;};
 let m=s.match(/^(?:چرا|به چه دلیل)\s+(.+?)(?:\s+اتفاق افتاد|\s+رخ داد|\s+شد)?$/);
 if(!m)return null;
 const target=strip(m[1]);
 const causes=facts.filter(f=>!f.negated&&f.predicate==="cause"&&(f.object===target||related(f.object,target)));
 if(!causes.length)return null;
 const names=[...new Set(causes.map(f=>f.subject))];
 return {answer:"دلیل/علتِ قابل استناد در اطلاعات موجود: "+names.join("، ")+" است.",confidence:causes.some(f=>f.source==="inferred")?.9:.98,mode:"causal-proof"};
}
function chainAnswer(q,facts){
 const rq=relationQuery(q);if(!rq)return null;
 const p=proofFor(rq.subject,rq.predicate,rq.object,facts);
 if(p?.ok)return {answer:"بله؛ این رابطه با "+(p.depth>1?"چند مرحله استدلال":"اطلاعات مستقیم")+" به دست آمد.",confidence:p.depth>1?.94:.99,mode:"relation-proof"};
 if(p?.source==="negated")return {answer:"نه؛ این رابطه در اطلاعات موجود رد شده است.",confidence:.97,mode:"relation-negation"};
 return null;
}
function universalAnswer(q,facts){
 const u=parseUniversal(q);if(!u)return null;
 const premise=facts.find(f=>!f.negated&&f.subject===strip(u.a)&&f.predicate==="is");
 if(!premise)return null;
 if(strip(u.b)===strip(u.c)||strip(u.b).includes(strip(u.c))||strip(u.c).includes(strip(u.b)))
  return {answer:"بله؛ از مقدمهٔ داده‌شده می‌توان این نتیجه را استنتاج کرد.",confidence:.94,mode:"universal-deduction"};
 return null;
}
function conditionalAnswer(q,facts,knowledge,memory){
 const s=norm(q);
 const premiseKey=x=>norm(x).replace(/^اگر\s+/,"").split(/\s+/).map(t=>t.replace(/^(?:می‌|می|ب)/,"").replace(/د$/,"")).join(" ").trim();
 const c0=conditional(s);
 if(c0){
  const ifn=strip(c0.if), direct=facts.find(f=>!f.negated&&(f.subject===ifn||strip(f.subject)===ifn));
  if(direct)return {answer:"شرط برقرار است؛ نتیجهٔ منطقی آن «"+c0.then+"» است.",confidence:.94,mode:"modus-ponens"};
 }
 const c=conditional(q);if(!c)return null;
 const ifn=strip(c.if), premise=facts.find(f=>!f.negated&&(f.subject===ifn||ifn.includes(f.subject)));
 if(premise)return {answer:"با برقرار بودن شرط «"+c.if+"»، نتیجهٔ منطقی «"+c.then+"» به دست می‌آید.",confidence:.92,mode:"modus-ponens"};
 const raw=(memory||[]).filter(e=>e.role==="user").map(e=>strip(e.text));
 if(raw.some(x=>x===ifn||x.includes(ifn)||ifn.includes(x)||premiseKey(x)===premiseKey(ifn)))return {answer:"شرط در اطلاعات گفتگو برقرار است؛ نتیجهٔ منطقی آن «"+c.then+"» است.",confidence:.94,mode:"modus-ponens"};
 const k=knowledge?.find?.(x=>(x.keys||[]).some(y=>strip(y)===ifn));
 if(k)return {answer:"با فرض «"+c.if+"»، دانش مرتبط می‌گوید: "+k.answer,confidence:.84,mode:"conditional-knowledge"};
 return null;
}
function arithmeticAnswer(q){
 const ar=arithmetic(q);
 if(ar?.ok)return {answer:"حاصلش می‌شه: "+(Math.round(ar.value*1e10)/1e10),confidence:.995,mode:"calculation"};
 if(ar?.reason==="division_by_zero")return {answer:"تقسیم بر صفر تعریف نشده است.",confidence:1,mode:"verification"};
 return null;
}
function solve(message,frame,memory,knowledge){
 const q=norm(message);if(!q)return null;
 const ar=arithmeticAnswer(q);if(ar)return ar;
 const expanded=expandFacts(factsFromMemory(memory));
 const contradiction=contradictionReport(expanded);
 const rq0=relationQuery(q);
 if(rq0){
  const pos=expanded.some(f=>!f.negated&&f.subject===rq0.subject&&f.predicate===rq0.predicate&&f.object===rq0.object);
  const neg=expanded.some(f=>f.negated&&f.subject===rq0.subject&&f.predicate===rq0.predicate&&f.object===rq0.object);
  if(pos&&neg)return {answer:"دربارهٔ این موضوع تناقض در اطلاعات وجود دارد؛ بنابراین پاسخ قطعی نمی‌دهم تا گزارهٔ متناقض بررسی شود.",confidence:.99,mode:"contradiction-verification"};
 }
 const causal=causalAnswer(q,expanded);if(causal)return causal;
 const chain=chainAnswer(q,expanded);if(chain)return chain;
 const u=universalAnswer(q,expanded);if(u)return u;
 const c=conditionalAnswer(q,expanded,knowledge,memory);if(c)return c;
 if(contradiction){
  const [sub,,obj]=contradiction.key.split("|");
  if(q.includes(sub)&&q.includes(obj))return {answer:"دربارهٔ این موضوع تناقض در اطلاعات وجود دارد؛ بنابراین پاسخ قطعی نمی‌دهم تا گزارهٔ متناقض بررسی شود.",confidence:.99,mode:"contradiction-verification"};
 }
 const simple=parseStatement(q);
 if(simple){
  const p=proofFor(simple.subject,simple.predicate,simple.object,expanded);
  if(p?.ok)return {answer:"این گزاره با اطلاعات موجود سازگار است.",confidence:.96,mode:"statement-verification"};
  if(p?.source==="negated")return {answer:"نه؛ این گزاره با اطلاعات موجود رد شده است.",confidence:.97,mode:"statement-negation"};
 }
 return {answer:"برای این پرسش در اطلاعات و استدلال فعلی دادهٔ کافی ندارم؛ بنابراین پاسخ قطعی نمی‌دهم.",confidence:.2,mode:"unknown"};
}
}
root.QuorionReasoning={VERSION,solve,arithmetic,factsFromMemory,expandFacts,parseUniversal,conditional,parseStatement};
})(typeof globalThis!=="undefined"?globalThis:this);
