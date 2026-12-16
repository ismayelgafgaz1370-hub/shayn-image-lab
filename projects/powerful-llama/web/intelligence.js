/* Powerful LLaMA — General Intelligence Layer
 * Symbolic, data-driven, dependency-free reasoning for the browser/runtime.
 * No external LLM, pretrained weights, GPU or network dependency.
 */
(function(){
"use strict";

const DIGITS={"۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9"};
const NUM_WORDS={
 "صفر":0,"یک":1,"یه":1,"یکم":1,"دو":2,"دوتا":2,"سه":3,"سه‌تا":3,"چهار":4,"پنج":5,"شش":6,"شیش":6,"هفت":7,"هشت":8,"نه":9,"ده":10,
 "یازده":11,"دوازده":12,"سیزده":13,"چهارده":14,"پانزده":15,"شانزده":16,"هفده":17,"هجده":18,"نوزده":19,"بیست":20,
 "سی":30,"چهل":40,"پنجاه":50,"شصت":60,"هفتاد":70,"هشتاد":80,"نود":90,"صد":100
};
const FINGLISH={
 "salam":"سلام","salamti":"سلامتی","khubi":"خوبی","khobi":"خوبی","chetori":"چطوری","che khabar":"چه خبر","chikhabar":"چه خبر",
 "kojayi":"کجایی","kojaei":"کجایی","kojayi":"کجایی","chikar mikoni":"چیکار می‌کنی","chikar mikoni":"چیکار می‌کنی",
 "chi kar mikoni":"چیکار می‌کنی","man":"من","to":"تو","tu":"تو","ma":"ما","shoma":"شما","in":"این","oon":"اون","on":"اون",
 "esmam":"اسمم","esme man":"اسم من","kiam":"کی‌ام","kim":"کیم","chi":"چی","che":"چه","chera":"چرا","chejori":"چه‌جوری",
 "chejuri":"چه‌جوری","chetori":"چطوری","mitooni":"می‌تونی","mitoni":"می‌تونی","mikham":"می‌خوام","mikham":"می‌خوام",
 "nemikham":"نمی‌خوام","dust":"دوست","dooset":"دوستت","eshgh":"عشق","eshghe":"عشقه","aslan":"اصلاً","merc":"مرسی",
 "merci":"مرسی","mamnoon":"ممنون","ok":"اوکی","oke":"اوکی","are":"آره","na":"نه","bale":"بله","lotfan":"لطفاً",
 "farda":"فردا","emrooz":"امروز","dishab":"دیشب","emshab":"امشب","alan":"الان","gheymat":"قیمت","dollar":"دلار","toman":"تومان"
};
function faNormalize(s){
 let x=String(s||"").trim().toLowerCase().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[ـ]/g,"");
 for(const [k,v] of Object.entries(DIGITS)) x=x.replaceAll(k,v);
 for(const [k,v] of Object.entries(FINGLISH).sort((a,b)=>b[0].length-a[0].length)){
   const re=new RegExp("(^|\\s)"+k.replace(/[.*+?^{}()|[\\]\\]/g,"\\$&")+"(?=\\s|$)","gi");
   x=x.replace(re,"$1"+v);
 }
 x=x.replace(/\s+/g," ").replace(/ ?، ?/g,"، ").replace(/ ?\؟/g,"؟").trim();
 return x;
}
function clean(s){return faNormalize(s).replace(/[!؟?.,؛:]+$/g,"").trim();}
function toks(s){return clean(s).split(/[^\p{L}\p{N}_]+/u).filter(Boolean);}
function numValue(s){
 s=String(s).trim();
 if(/^[-+]?\d+(?:\.\d+)?$/.test(s)) return Number(s);
 if(NUM_WORDS[s]!=null) return NUM_WORDS[s];
 const parts=s.split(/\s+و\s+|\s+/).filter(Boolean);
 if(parts.length>1 && parts.every(x=>NUM_WORDS[x]!=null)){
   let total=0, current=0;
   for(const p of parts){ const n=NUM_WORDS[p]; if(n===100){current=(current||1)*100; total+=current; current=0;} else current+=n; }
   return total+current;
 }
 return null;
}
function fmt(n){
 if(!Number.isFinite(n)) return null;
 const r=Math.round(n*1e10)/1e10;
 return String(r).replace(/\.0+$/,"");
}
function arithmetic(s){
 const n=faNormalize(s);
 const percent=n.match(/(?:درصد|٪)\s*(?:از)?\s*([\d.]+)/);
 let m=n.match(/([\d.]+)\s*(?:\+|جمع با|به علاوه)\s*([\d.]+)/);
 if(m)return fmt(Number(m[1])+Number(m[2]));
 m=n.match(/([\d.]+)\s*(?:-|منهای|منهایِ)\s*([\d.]+)/); if(m)return fmt(Number(m[1])-Number(m[2]));
 m=n.match(/([\d.]+)\s*(?:\*|×|ضربدر|ضرب در)\s*([\d.]+)/); if(m)return fmt(Number(m[1])*Number(m[2]));
 m=n.match(/([\d.]+)\s*(?:\/|÷|تقسیم بر|تقسیم)\s*([\d.]+)/); if(m&&Number(m[2])!==0)return fmt(Number(m[1])/Number(m[2]));
 m=n.match(/([\d.]+)\s*(?:درصد|٪)\s*(?:از)?\s*([\d.]+)/); if(m)return fmt(Number(m[1])*Number(m[2])/100);
 m=n.match(/(?:جذر|ریشه دوم|ریشه دومِ)\s*([\d.]+)/); if(m)return fmt(Math.sqrt(Number(m[1])));
 m=n.match(/(?:توان|به توان)\s*([\d.]+)\s*(?:به|در)\s*([\d.]+)/); if(m)return fmt(Number(m[1])**Number(m[2]));
 const nums=n.match(/-?\d+(?:\.\d+)?/g);
 if(nums&&nums.length===2){
   if(/جمع|حاصل جمع|جمعش|با هم/.test(n)) return fmt(Number(nums[0])+Number(nums[1]));
   if(/تفریق|منهای|کم کن/.test(n)) return fmt(Number(nums[0])-Number(nums[1]));
   if(/ضرب/.test(n)) return fmt(Number(nums[0])*Number(nums[1]));
   if(/تقسیم/.test(n)&&Number(nums[1])!==0) return fmt(Number(nums[0])/Number(nums[1]));
 }
 return null;
}
function factMemory(memory){
 const out=[];
 for(const e of (memory||[])){
   if(e.role!=="user")continue;
   const n=clean(e.text);
   let m=n.match(/^(?:اسمم|نامم|اسم من|نام من)\s*(?:هست|است|:)?\s*(.+)$/);
   if(m)out.push({type:"name",value:m[1].trim()});
   m=n.match(/^(?:من|اسم من)\s+([\p{L}]+)\s*(?:هستم|ام)$/u);
   if(m&&/اسم/.test(n))out.push({type:"name",value:m[1]});
   m=n.match(/^من\s+(.+?)\s+(?:زندگی می‌کنم|زندگی میکنم|هستم)$/);
   if(m)out.push({type:"fact",value:m[0]});
 }
 const uniq=[]; const seen=new Set();
 for(const x of out){const k=x.type+":"+x.value;if(!seen.has(k)){seen.add(k);uniq.push(x);}}
 return uniq;
}
function latestUser(memory){return [...(memory||[])].reverse().find(x=>x.role==="user")||null;}
function previousUser(memory){const a=(memory||[]).filter(x=>x.role==="user");return a[a.length-2]||null;}
function topicFrom(text){
 const t=toks(text).filter(x=>!["من","تو","ما","شما","این","اون","که","را","رو","به","از","در","برای","با","چی","چه","چرا","چطور","کجا","کی","آیا","است","هست","هستم","می","کنم"].includes(x));
 return t.sort((a,b)=>b.length-a.length)[0]||null;
}
function logic(s){
 const n=clean(s);
 let m=n.match(/^اگر\s+(.+?)\s+باشد،?\s*(.+?)\s*(?:است|هست)?[.؟]?$/);
 if(m) return null;
 // Modus ponens / modus tollens in natural Persian.
 const cond=n.match(/اگر\s+(.+?)\s+باشد(?:،|,|\s)+(.+?)(?:\.|$)/);
 if(cond){
   const rest=cond[2].trim();
   if(/^(?:پس|آنگاه|بنابراین)/.test(rest)) return {type:"rule",ifPart:cond[1],thenPart:rest.replace(/^(?:پس|آنگاه|بنابراین)\s*/,"")};
 }
 m=n.match(/اگر\s+(.+?)\s+باشد(?:،|,|\s)+(.+?)\s*$/);
 if(m)return {type:"rule",ifPart:m[1].trim(),thenPart:m[2].trim()};
 return null;
}
function compare(s){
 const n=clean(s);
 const m=n.match(/(.+?)\s+(?:بزرگتر|بیشتر|گرون‌تر|گران‌تر|سریع‌تر|بهتر|قوی‌تر)\s+از\s+(.+)/);
 if(m)return {a:m[1].trim(),b:m[2].trim(),relation:"greater"};
 const x=n.match(/(.+?)\s+(?:کوچکتر|کمتر|ارزان‌تر|ارزون‌تر|کندتر|ضعیف‌تر|بدتر)\s+از\s+(.+)/);
 if(x)return {a:x[1].trim(),b:x[2].trim(),relation:"less"};
 return null;
}
function deep(s,frame,memory){
 const original=String(s||"");
 const n=clean(original);
 if(!n)return null;

 // 1) Universal normalization / Finglish
 if(/[a-zA-Z]/.test(original)){
   const translated=faNormalize(original);
   if(translated!==n && translated!==clean(original)){
     return {handled:true,answer:"منظورت رو این‌طور فهمیدم: «"+translated+"»؛ ادامه بده داش."};
   }
 }

 // 2) Deterministic mathematics
 if(/(?:حاصل|حساب کن|چقدر میشه|چقدر می‌شود|جمع|تفریق|ضرب|تقسیم|درصد|جذر|ریشه|توان)/.test(n)){
   const a=arithmetic(n);
   if(a!=null)return {handled:true,answer:"حاصلش می‌شه: "+a};
 }

 // 3) User identity and durable conversational facts
 const facts=factMemory(memory);
 if(/^(?:من کیم|من کی هستم|اسمم چیه|اسم من چیه|نامم چیه|منو می‌شناسی)$/.test(n)){
   const name=facts.find(x=>x.type==="name");
   if(name)return {handled:true,answer:"تو "+name.value+" هستی ❤️"};
   return {handled:true,answer:"هنوز اسمت رو از خودت نگفتی؛ اگه بگی، در همین گفت‌وگو یادم می‌مونه."};
 }
 if(/^(?:اسمم|نامم)\s*(?:اسماعیل|اسماعیل هست|اسماعیل است)$/i.test(n))return {handled:true,answer:"حتماً؛ اسمت اسماعیله."};

 // 4) Contextual references / ellipsis
 if(/^(?:اون|این|اینش|اونش|همون|همین|این موضوع|اون موضوع)\s*(?:چیه|چی بود|چطور|چطوره|چرا|کجاست)?$/.test(n)){
   const p=previousUser(memory);
   if(p)return {handled:true,answer:"اگر منظورت همون موضوع قبلیه، دارم به «"+(topicFrom(p.text)||p.text)+"» برمی‌گردم. بگو دقیقاً کدوم بخشش رو می‌خوای."};
 }
 if(/^(?:چرا|چطور|چه جوری|چجوری)\s+(?:این|اون|همین|اونطوری|اینطوری)/.test(n)){
   const p=previousUser(memory);
   if(p)return {handled:true,answer:"این سؤال رو به حرف قبلیت وصل می‌کنم: «"+p.text+"». برای جواب دقیق، باید رابطه علت/روش رو از همین زمینه بررسی کنیم."};
 }

 // 5) Basic formal reasoning
 const rule=logic(n);
 if(rule)return {handled:true,answer:"قاعده رو فهمیدم: اگر «"+rule.ifPart+"» برقرار باشه، نتیجه «"+rule.thenPart+"» خواهد بود. اگر مقدمه رو تأیید کنی، می‌تونم نتیجه‌گیری رو ادامه بدم."};
 const cmp=compare(n);
 if(cmp)return {handled:true,answer:"داری «"+cmp.a+"» و «"+cmp.b+"» رو با رابطه «"+cmp.relation+"» مقایسه می‌کنی. برای نتیجه قطعی باید معیار یا مقدار هر دو مشخص باشه."};

 // 6) Negation / contradiction awareness
 if(/^(?:نه|خیر)،?\s*(.+)/.test(n)){
   const m=n.match(/^(?:نه|خیر)،?\s*(.+)/);
   return {handled:true,answer:"باشه؛ گزاره قبلی رو رد کردی. این بار «"+m[1]+"» رو به‌عنوان گزاره درست در نظر می‌گیرم."};
 }

 // 7) Generic semantic questions, prioritized before generic fallbacks
 if(/^(?:چقدر|چند|چه مقدار|میزان)\b/.test(n)){
   return {handled:true,answer:"سؤال تو درباره مقدار یا اندازه‌ست. اگر موضوع یا دو طرف مقایسه رو مشخص کنی، می‌تونم مقدار رو از داده یا محاسبه استخراج کنم."};
 }
 if(/^(?:چی|چه چیزی|چیه|کدام|کدوم)\b/.test(n) && topicFrom(n)){
   const key=topicFrom(n);
   if(typeof definitions!=="undefined" && definitions[key])return {handled:true,answer:definitions[key]};
 }

 // 8) State understanding with no internal implementation leakage
 if(/^(?:گشنمه|گرسنه‌ام|گرسنه ام)$/.test(n))return {handled:true,answer:"گشنته 😄 یه چیزی بخور که جون بگیری."};
 if(/^(?:تشنمه|تشنه‌ام|تشنه ام)$/.test(n))return {handled:true,answer:"تشنته؛ یه لیوان آب بخور داش."};
 if(/^(?:خسته‌ام|خستم)$/.test(n))return {handled:true,answer:"خسته‌ای؛ یه کم استراحت بد نیست. اگه کاری رو باید تموم کنی، می‌تونیم مرحله‌به‌مرحله جمعش کنیم."};
 if(/^(?:حوصله ندارم|حالم بده|حالم خوب نیست)$/.test(n))return {handled:true,answer:"می‌فهمم؛ فعلاً لازم نیست خودتو مجبور کنی. اگه خواستی بگو چی اذیتت کرده."};

 // 9) Knowledge retrieval from existing indexed knowledge
 if(typeof knowledge!=="undefined"){
   const ts=toks(n);
   let best=null,bestScore=0;
   for(const k of knowledge){
     let score=0;
     for(const tag of k.tags||[])for(const t of ts)if(t===tag||t.includes(tag)||tag.includes(t))score+=t===tag?3:1;
     if(score>bestScore){bestScore=score;best=k;}
   }
   if(best&&bestScore>=3&&/\?$/.test(original))return {handled:true,answer:best.text};
 }

 // 10) Meta self-description without hallucinating capabilities
 if(/(?:چه کارهایی بلدی|چه توانایی‌هایی داری|چه قابلیت‌هایی داری|چقدر باهوشی)/.test(n)){
   return {handled:true,answer:"فعلاً قدرت اصلی من در همین هسته، فهم ساختاری زبان، زمینه گفتگو، حافظه کوتاه‌مدت، بازیابی داده، محاسبه و استدلال نمادینه. هنوز نباید چیزی رو که داده یا ابزارش رو ندارم، وانمود کنم که بلدم."};
 }
 return null;
}
window.PowerfulIntelligence={run:deep,normalize:faNormalize};
})();
