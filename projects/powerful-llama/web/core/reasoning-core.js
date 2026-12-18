/* Quorion Reasoning Core — multi-step symbolic reasoning layer */
(function(root){
"use strict";
const VERSION="0.3.0";
function norm(s){return String(s??"").trim().toLowerCase().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[؟?!.،؛:]+$/g,"").replace(/\s+/g," ").trim()}
function strip(x){return norm(x).replace(/^(?:یک|یه|این|اون|همین|همون)\s+/,"").replace(/\s+(?:است|هست|بود|شد|میباشد|می‌باشد)$/,"").trim()}
function arithmetic(q){
 const s=norm(q).replace(/جمع\s+با/g,"+").replace(/به علاوه/g,"+").replace(/منهای/g,"-").replace(/ضرب(?:در|در\s*)/g,"*").replace(/تقسیم(?:بر|در)/g,"/");
 const m=s.match(/^(-?\d+(?:\.\d+)?)\s*([+\-*\/])\s*(-?\d+(?:\.\d+)?)$/); if(!m)return null;
 const a=+m[1],op=m[2],b=+m[3]; if(op==="/"&&b===0)return {ok:false,reason:"division_by_zero"};
 return {ok:true,value:op==="+"?a+b:op==="-"?a-b:op==="*"?a*b:a/b};
}
function fact(subject,predicate,object,negated=false,source="memory",meta={}){return {subject:strip(subject),predicate,object:strip(object),negated,source,...meta}}
function factsFromMemory(memory){
 const out=[]; const push=f=>f&&out.push(f);
 for(const e of memory||[]){if(e.role!=="user")continue;const s=norm(e.text);let m;
  m=s.match(/^(.+?)\s+(?:است|هست|بود|شد)$/);if(m)push(fact(m[1],"is","true"));
  m=s.match(/^(.+?)\s+(?:نیست|نبود|نشد)$/);if(m)push(fact(m[1],"is","true",true));
  m=s.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+)$/);if(m)push(fact(m[1],"gt",m[2]));
  m=s.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+)$/);if(m)push(fact(m[1],"lt",m[2]));
  m=s.match(/^(.+?)\s+(?:سنگین‌تر|سنگین تر)\s+از\s+(.+)$/);if(m)push(fact(m[1],"gt_weight",m[2]));
  m=s.match(/^(.+?)\s+(?:برابر|مساوی)\s+(.+)$/);if(m)push(fact(m[1],"eq",m[2]));
  m=s.match(/^(.+?)\s+(?:دوست|دشمن)\s+(.+)$/);if(m)push(fact(m[1],"relation",m[2],false,"memory",{symmetric:true}));
  m=s.match(/^(.+?)\s+(?:باعث|سبب)\s+(.+)$/);if(m)push(fact(m[1],"cause",m[2],false,"memory",{transitive:true}));
  m=s.match(/^(.+?)\s+(?:بخشی از|جزو|عضوی از)\s+(.+)$/);if(m)push(fact(m[1],"part_of",m[2],false,"memory",{transitive:true}));
  m=s.match(/^(.+?)\s+(?:در|داخل|داخلِ)\s+(.+)$/);if(m)push(fact(m[1],"inside",m[2],false,"memory",{transitive:true}));
 }
 return out;
}
function parseUniversal(q){const m=norm(q).match(/^اگر\s+همه\s+(.+?)\s+(?:هستند|هستن|هست)\s+و\s+(.+?)\s+(?:هم|نیز)?\s*(?:هستند|هستن|هست|یک)\s+(.+)$/);return m?{type:"universal",a:strip(m[1]),b:strip(m[2]),c:strip(m[3])}:null}
function conditional(q){const s=norm(q).replace(/^اگه\s+/,"اگر ");if(!s.startsWith("اگر "))return null;const p=s.slice(4).replace(/\s+(?:آنگاه|پس|بنابراین)\s+/g,"،").split(/\s*[،,]\s*/);return p.length<2?null:{if:strip(p[0]),then:strip(p.slice(1).join(" "))}}
function parseStatement(s){
 const q=norm(s);let m=q.match(/^(.+?)\s+(?:است|هست|بود|شد)$/);if(m)return fact(m[1],"is","true");
 m=q.match(/^(.+?)\s+(?:نیست|نبود|نشد)$/);if(m)return fact(m[1],"is","true",true);
 m=q.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر)\s+از\s+(.+)$/);if(m)return fact(m[1],"gt",m[2]);
 m=q.match(/^(.+?)\s+(?:کوچکتر|کوچک‌تر)\s+از\s+(.+)$/);if(m)return fact(m[1],"lt",m[2]);
 m=q.match(/^(.+?)\s+(?:برابر|مساوی)\s+(.+)$/);if(m)return fact(m[1],"eq",m[2]);
 for(const [re,p] of [[/^(.+?)\s+(?:باعث|سبب)\s+(.+)$/,"cause"],[/^(.+?)\s+(?:بخشی از|جزو|عضوی از)\s+(.+)$/,"part_of"],[/^(.+?)\s+(?:در|داخل|داخلِ)\s+(.+)$/,"inside"],[/^(.+?)\s+(?:قبل از)\s+(.+)$/,"before"],[/^(.+?)\s+(?:بعد از)\s+(.+)$/,"after"]]){m=q.match(re);if(m)return fact(m[1],p,m[2])}
 return null;
}
function expandFacts(initial){
 const all=initial.map(x=>({...x})),key=f=>[f.subject,f.predicate,f.object,f.negated?1:0].join("|"),seen=new Set(all.map(key));
 const add=f=>{if(!f||seen.has(key(f)))return false;seen.add(key(f));all.push(f);return true};let changed=true,round=0;
 while(changed&&round++<10){changed=false;
  for(const f of [...all]){if(f.negated)continue;
   if(f.predicate==="gt")changed=add(fact(f.object,"lt",f.subject,false,"inferred"))||changed;
   if(f.predicate==="lt")changed=add(fact(f.object,"gt",f.subject,false,"inferred"))||changed;
   if(f.predicate==="before")changed=add(fact(f.object,"after",f.subject,false,"inferred"))||changed;
   if(f.predicate==="after")changed=add(fact(f.object,"before",f.subject,false,"inferred"))||changed;
   if(f.predicate==="eq"){for(const g of all)if(!g.negated&&g.subject===f.subject)changed=add(fact(f.object,g.predicate,g.object,false,"inferred"))||changed;for(const g of all)if(!g.negated&&g.subject===f.object)changed=add(fact(f.subject,g.predicate,g.object,false,"inferred"))||changed}
   if(f.symmetric)changed=add(fact(f.object,f.predicate,f.subject,false,"inferred",{symmetric:true}))||changed;
  }
  for(const a of [...all])for(const b of [...all])if(!a.negated&&!b.negated&&a.object===b.subject&&a.predicate===b.predicate&&["gt","lt","cause","part_of","inside","before","after"].includes(a.predicate))changed=add(fact(a.subject,a.predicate,b.object,false,"inferred",{transitive:true}))||changed;
  for(const a of [...all]){if(a.negated||a.predicate!=="is"||a.object==="true")continue;for(const b of [...all])if(!b.negated&&b.subject===a.object&&b.predicate!=="is")changed=add(fact(a.subject,b.predicate,b.object,false,"inferred"))||changed}
 }
 return all;
}
function findEntity(q,frames){const n=norm(q);for(const f of frames||[]){const v=f?.value?strip(f.value):"";if(v&&(n.includes(v)||v.includes(n)))return v}return null}
function queryRelation(q,facts){
 const s=norm(q).replace(/^آیا\s+/,""),m=s.match(/^(.+?)\s+(بزرگتر|بزرگ‌تر|کوچکتر|کوچک‌تر|باعث|سبب|بخشی از|جزو|عضوی از|داخل|در|قبل از|بعد از|دوست|دشمن)\s+(.+)$/);if(!m)return null;
 const map={"بزرگتر":"gt","بزرگ‌تر":"gt","کوچکتر":"lt","کوچک‌تر":"lt","باعث":"cause","سبب":"cause","بخشی از":"part_of","جزو":"part_of","عضوی از":"part_of","داخل":"inside","در":"inside","قبل از":"before","بعد از":"after","دوست":"relation","دشمن":"relation"},p=map[m[2]],a=strip(m[1]),b=strip(m[3]);
 const yes=facts.find(f=>!f.negated&&f.subject===a&&f.predicate===p&&f.object===b);if(yes)return {answer:"بله؛ این رابطه از اطلاعات موجود و زنجیرهٔ استدلال قابل نتیجه‌گیری است.",confidence:yes.source==="inferred"?0.95:0.99,mode:"relation-inference"};
 const no=facts.find(f=>f.negated&&f.subject===a&&f.predicate===p&&f.object===b);if(no)return {answer:"نه؛ این رابطه در اطلاعات موجود رد شده است.",confidence:0.97,mode:"relation-negation"};return null;
}
function contradictionReport(facts){const groups=new Map();for(const f of facts){const k=[f.subject,f.predicate,f.object].join("|");if(!groups.has(k))groups.set(k,[]);groups.get(k).push(f)}for(const [k,v] of groups)if(v.some(x=>x.negated)&&v.some(x=>!x.negated))return {key:k,facts:v};return null}
function answerFromFacts(q,facts){
 const s=strip(q);let m=s.match(/^(.+?)\s+(?:است|هست)$/);if(m){const x=strip(m[1]),yes=facts.find(f=>!f.negated&&f.subject===x&&f.predicate==="is"),no=facts.find(f=>f.negated&&f.subject===x&&f.predicate==="is");if(yes)return {answer:"بله؛ این نتیجه از اطلاعات و استدلال گفت‌وگو به دست آمد.",confidence:.97,mode:"inference"};if(no)return {answer:"نه؛ این گزاره با اطلاعات و استدلال گفت‌وگو سازگار نیست.",confidence:.97,mode:"inference"}}return queryRelation(q,facts);
}
function solve(message,frame,memory,knowledge){
 const q=norm(message);if(!q)return null;const ar=arithmetic(q);if(ar?.ok)return {answer:"حاصلش می‌شه: "+(Math.round(ar.value*1e10)/1e10),confidence:.99,mode:"calculation"};if(ar?.reason==="division_by_zero")return {answer:"تقسیم بر صفر تعریف نشده است.",confidence:1,mode:"verification"};
 const expanded=expandFacts(factsFromMemory(memory)),contradictions=contradictionReport(expanded),direct=answerFromFacts(q,expanded);if(direct)return direct;
 const u=parseUniversal(q);if(u){const a=strip(u.a),b=strip(u.b),c=strip(u.c),premise=expanded.find(f=>!f.negated&&f.subject===a&&f.predicate==="is");if(premise&&(b===c||b.includes(c)||c.includes(b)))return {answer:"بله؛ از مقدمهٔ داده‌شده می‌توان نتیجه گرفت که «"+b+"» درست است.",confidence:.94,mode:"universal-deduction"}}
 const cond=conditional(q);if(cond){const premise=expanded.find(f=>!f.negated&&(f.subject===strip(cond.if)||strip(cond.if).includes(f.subject)));if(premise)return {answer:"اگر «"+cond.if+"» برقرار باشد، نتیجهٔ منطقیِ مطرح‌شده «"+cond.then+"» است.",confidence:.9,mode:"modus-ponens"};const k=knowledge?.find?.(x=>(x.keys||[]).some(y=>strip(y)===strip(cond.if)));if(k)return {answer:"با فرض «"+cond.if+"»، نتیجه را بر اساس دانش مرتبط بررسی کردم: "+k.answer,confidence:.86,mode:"conditional-knowledge"}}
 if(contradictions){const [sub,,obj]=contradictions.key.split("|");if(q.includes(sub)&&q.includes(obj))return {answer:"در اطلاعات موجود دربارهٔ این موضوع تناقض وجود دارد؛ بنابراین قبل از پاسخ قطعی باید منبع یا گزارهٔ متناقض بررسی شود.",confidence:.99,mode:"contradiction-verification"}}
 const ref=findEntity(q,frame?.references);if(ref&&/^(?:چرا|چطور|چه جوری|چجوری|چیه|چیست)/.test(q))return {answer:"سؤال را به «"+ref+"» مرتبط کردم و همان موضوع را مبنای پاسخ قرار می‌دهم.",confidence:.72,mode:"reference-resolution"};return null;
}
root.QuorionReasoning={VERSION,solve,arithmetic,factsFromMemory,expandFacts,parseUniversal,conditional,parseStatement};
})(typeof globalThis!=="undefined"?globalThis:this);
