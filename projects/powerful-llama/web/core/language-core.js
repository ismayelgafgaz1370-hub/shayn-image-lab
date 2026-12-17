/* Powerful Language Engine — Unified Core */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PowerfulLanguageCore=factory();})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const VERSION="1.5.1";
const PersianLexicon=(typeof globalThis!=="undefined"&&globalThis.PowerfulPersianLexicon)?globalThis.PowerfulPersianLexicon:null;
function lexicalEntry(w){if(!PersianLexicon)return null;const q=clean(w);return PersianLexicon.entries.find(e=>e.word===q)||PersianLexicon.entries.find(e=>e.synonyms&&e.synonyms.includes(q))||null}
function morphologicalAnalysis(w){const q=clean(w),m=PersianLexicon&&PersianLexicon.morphology;if(!m)return{surface:q,base:q,prefixes:[],suffixes:[],features:[]};let base=q,prefixes=[],suffixes=[];for(const p of [...m.prefixes].sort((a,b)=>b.length-a.length))if(base.startsWith(p)&&base.length>p.length+1){prefixes.push(p);base=base.slice(p.length);break}for(const s of [...m.suffixes].sort((a,b)=>b.length-a.length))if(base.endsWith(s)&&base.length>s.length+1){suffixes.push(s);base=base.slice(0,-s.length);break}const e=lexicalEntry(base)||lexicalEntry(q);return{surface:q,base:e?e.word:base,prefixes,suffixes,features:[...(prefixes.some(x=>m.verbPrefixes.includes(x))?["verb-prefix"]:[]),...(suffixes.some(x=>m.plural.includes(x))?["plural"]:[]),...(suffixes.some(x=>m.comparative.includes(x))?["comparison"]:[])]}}
function lexicalAnalysis(n){const ts=tokens(n);return ts.map(w=>{const e=lexicalEntry(w),m=morphologicalAnalysis(w);return{word:w,base:m.base,pos:e?.pos||((/^می|^نمی|^ب/.test(w))?"verb":"unknown"),meaning:e?.meaning||null,root:e?.root||m.base,synonyms:e?.synonyms||[],antonyms:e?.antonyms||[],concepts:e?.concepts||[],morphology:m}})}
function semanticRelations(words){const out=[];for(const x of words){if(x.synonyms.length||x.antonyms.length||x.concepts.length)out.push({word:x.word,synonyms:x.synonyms,antonyms:x.antonyms,concepts:x.concepts})}return out}
function grammarFrame(n,lex){const ts=tokens(n),g=PersianLexicon?.grammar;let neg=!!(g&&g.negation.some(x=>ts.includes(x)||n.includes(x)));let question=!!(g&&g.question.some(x=>ts.includes(x)))||/[؟?]$/.test(n);let condition=ts.includes("اگر");let time=ts.find(x=>["امروز","فردا","دیروز","امشب","دیشب","الان","صبح","شب"].includes(x))||null;let place=ts.find(x=>["کجا","تهران","ایران","مکان","جا"].includes(x))||null;return{wordOrder:g?.wordOrder||["subject","object","verb"],negation,question,condition,time,place,roles:lex.map(x=>x.pos)}}

const F={"salam":"سلام","salamti":"سلامتی","khubi":"خوبی","khobi":"خوبی","chetori":"چطوری","kojayi":"کجایی","che khabar":"چه خبر","chikhabar":"چه خبر","chikar mikoni":"چیکار می‌کنی","man":"من","to":"تو","tu":"تو","ma":"ما","shoma":"شما","oon":"اون","on":"اون","in":"این","esmam":"اسمم","kiam":"کی‌ام","kim":"کیم","chi":"چی","che":"چه","chera":"چرا","chejuri":"چه‌جوری","chejori":"چه‌جوری","mitooni":"می‌تونی","mitoni":"می‌تونی","mikham":"می‌خوام","nemikham":"نمی‌خوام","merci":"مرسی","merc":"مرسی","mamnoon":"ممنون","ok":"اوکی","are":"آره","na":"نه","bale":"بله","lotfan":"لطفاً","farda":"فردا","emrooz":"امروز","alan":"الان","gheymat":"قیمت","dollar":"دلار","toman":"تومان","khobe":"خوبه","khoob":"خوب","chek":"چک","dorost":"درست","kon":"کن","mikonam":"می‌کنم","mikoni":"می‌کنی","mishe":"می‌شه","nemishe":"نمی‌شه","nemidoonam":"نمی‌دونم","fadat":"فدات","eshgh":"عشق"};
function normalize(s){let x=String(s??"").trim().toLowerCase().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[ـ]/g,"");const d={"۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9"};for(const[a,b]of Object.entries(d))x=x.replaceAll(a,b);for(const[k,v]of Object.entries(F).sort((a,b)=>b[0].length-a[0].length)){const e=k.replace(/[.*+?^{}()|[\]\\]/g,"\\$&");x=x.replace(new RegExp("(^|\\s)"+e+"(?=\\s|$)","gi"),"$1"+v)}return fuzzyNormalize(x.replace(/[\u200c\u200f\u202a-\u202e]/g," ").replace(/\s+/g," ").replace(/ ?، ?/g,"، ").replace(/ ?([؟!?])/g,"$1").trim())}
function editDistance(a,b){const x=String(a),y=String(b);if(Math.abs(x.length-y.length)>2)return 99;const d=Array.from({length:x.length+1},(_,i)=>{const r=new Array(y.length+1);r[0]=i;return r});for(let j=1;j<=y.length;j++)d[0][j]=j;for(let i=1;i<=x.length;i++)for(let j=1;j<=y.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(x[i-1]===y[j-1]?0:1));return d[x.length][y.length]}
function fuzzyNormalize(x){const parts=x.split(/(\s+)/);const vocab=Object.keys(F).concat(Object.values(F));return parts.map(p=>{if(!/^[\p{L}]+$/u.test(p)||p.length<3)return p;let best=p,bd=99;for(const v of vocab){const d=editDistance(p,v);const limit=p.length<=4?1:2;if(d<=limit&&d<bd){bd=d;best=v}}return best}).join("")}
function clean(s){return normalize(s).replace(/[!؟?.,؛:]+$/g,"").trim()} function tokens(s){return clean(s).split(/[^\p{L}\p{N}_]+/u).filter(Boolean)}
const seedKnowledge=[
{id:"iran",keys:["ایران","پایتخت","تهران"],answer:"پایتخت ایران تهران است."},
{id:"water",keys:["آب","جوش","درجه","سلسیوس"],answer:"آب در فشار معمولی حدود ۱۰۰ درجهٔ سلسیوس به جوش می‌آید."},
{id:"earth",keys:["زمین","خورشید","سال"],answer:"زمین به دور خورشید حرکت می‌کند و یک دور آن تقریباً یک سال طول می‌کشد."},
{id:"sky",keys:["آسمان","آبی","رنگ","چرا"],answer:"آسمان در روز عمدتاً آبی دیده می‌شود چون نور خورشید در جو زمین پراکنده می‌شود و نور آبی بیشتر در جهات مختلف پخش می‌شود."}
];
const shardKnowledge=(typeof globalThis!=="undefined"&&Array.isArray(globalThis.PowerfulKnowledgeShards))?globalThis.PowerfulKnowledgeShards:[];
const knowledge=[...shardKnowledge,...seedKnowledge];
function retrieve(n){const ts=tokens(n);let best=null,score=0;for(const k of knowledge){let s=0;for(const a of k.keys)for(const t of ts){if(t===a)s+=3;else if(t.includes(a)||a.includes(t))s++}if(s>score){score=s;best=k}}return best&&score>=3?best:null}
function arithmetic(s){
const n=normalize(s);
let m=n.match(/([\d.]+)\s*(?:\+|جمع با|به علاوه)\s*([\d.]+)/);if(m)return +m[1]+ +m[2];
m=n.match(/([\d.]+)\s*(?:-|منهای)\s*([\d.]+)/);if(m)return +m[1]- +m[2];
m=n.match(/([\d.]+)\s*(?:\*|×|ضربدر|ضرب در)\s*([\d.]+)/);if(m)return +m[1]* +m[2];
m=n.match(/([\d.]+)\s*(?:\/|÷|تقسیم بر|تقسیم)\s*([\d.]+)/);if(m&&+m[2]!==0)return +m[1]/+m[2];
m=n.match(/([\d.]+)\s*(?:درصد|٪)\s*(?:از)?\s*([\d.]+)/);if(m)return +m[1]*+m[2]/100;
const nums=[...n.matchAll(/(?:^|\s)(\d+(?:\.\d+)?)\s*(?=تا|عدد|مورد|دانه|تا\s+)/g)].map(x=>+x[1]);
if(nums.length>=2&&/(?:داشته باشم|دارم|داشته|بهم|به من|دیگه|دیگر|اضافه|بدن|بده)/.test(n))return nums[0]+nums[1];
return null}
function facts(memory){
const out=[];
for(const e of memory||[]){
 if(e.role!=="user")continue;
 const n=clean(e.text);
 let m=n.match(/^(?:من\s+)?(?:اسمم|نامم|اسم من|نام من)\s*(?:هست|است|می‌باشد|میشه|:)?\s*(.+)$/);
 if(m&&m[1]&&!/^(چیه|چی|کجاست|چیست)$/.test(m[1]))out.push({type:"name",value:m[1].trim()});
 m=n.match(/^من\s+(.+?)\s+(?:زندگی می‌کنم|زندگی میکنم)$/);
 if(m)out.push({type:"location",value:m[1]});
}
return out;
}
function wellbeingQuestion(n){
 const ts=tokens(n);
 const status=new Set(["حال","حالت","اوضاع","وضع","وضعیت","احوال","احوالت","شرایط"]);
 const ask=new Set(["چطوره","چطوری","چه‌طوری","چه‌جوری","چه‌طور","چه‌طوره","خوبه","خوبی","خوب هستی","خوب هست"]);
 const hasStatus=ts.some(x=>status.has(x)||x.startsWith("حال")||x.startsWith("اوضاع")||x.startsWith("احوال"));
 const hasAsk=ts.some(x=>ask.has(x)||x.startsWith("چطور")||x.startsWith("چه‌طور")||x.startsWith("چه‌جور")||x==="خوبی");
 return (hasStatus&&hasAsk)||ts.includes("خوبی")||ts.includes("چطوری")||ts.includes("چه‌طوری")||ts.includes("چه‌جوری");
}
function intent(n){if(/^(سلام|درود|صبح بخیر|شب بخیر|سلامتی|خسته نباشی)/.test(n))return"greeting";if(/^(ممنون|مرسی|متشکرم|دمت گرم|فدات)/.test(n))return"thanks";if(wellbeingQuestion(n))return"wellbeing";if(/^(عشق|عزیزم|نفسم|گلم|جونم|رفیق|داداش|داش)$/.test(n))return"affection";if(/^(چرا|به چه دلیل)/.test(n))return"why";if(/^(چطور|چه جوری|چجوری)/.test(n))return"how";if(/^(چی|چه چیزی|چیه|کدوم|کدام)/.test(n))return"what";if(/^(کجا|کجاست|کجایی)/.test(n))return"where";if(/^(کی|چه زمانی|چه موقع)/.test(n))return"when";if(/\?$/.test(n)||/^(آیا|میشه|می‌شه)/.test(n))return"question";if(/^(من|اسمم|نامم)/.test(n))return"self";return"statement"}
function topic(n){const stop=new Set(["من","تو","ما","شما","این","اون","که","را","رو","به","از","در","برای","با","چی","چه","چرا","چطور","کجا","کی","آیا","است","هست","هستم","می","کنم"]);return tokens(n).filter(x=>!stop.has(x)).sort((a,b)=>b.length-a.length)[0]||null}
function style(memory){const n=normalize((memory||[]).filter(x=>x.role==="user").map(x=>x.text).join(" "));return{register:/(داداش|داش|عشقم|نفسم|گلم|رفیق|دمت گرم|فدات)/.test(n)?"casual":"neutral",warmth:/(عشقم|نفسم|گلم|جونم|عزیزم|فدات|قربونت)/.test(n)?2:0}}
function compose(a,st){if(st.register==="casual"){a=a.replace(/اگر/g,"اگه").replace(/می‌توانم/g,"می‌تونم").replace(/می‌توانیم/g,"می‌تونیم").replace(/درباره/g,"راجع به");if(st.warmth>=2&&!/[❤️😊😄]/.test(a))a+=" ❤️"}return a}
function semanticLexicon(){
return{
 address:["عشقم","نفسم","گلم","جونم","عزیزم","رفیق","عزیز","نفسمی","گلمی","جونمی","عشقم"],

 affection:["عشق","عشقم","نفسم","گلم","جونم","عزیزم","فدات","قربونت"],
 mood:["حوصله","حال","احساس","خوشحال","ناراحت","خسته","خوب"],
 lowMood:["ندارم","نداشتم","نداشتی","نداشت","بی‌حوصله","حوصله ندارم","حوصله نداشتم","حال ندارم","حال نداشتم"],
 positiveMood:["خوبم","خوشحالم","سرحالم","حالم خوبه"],
 negative:["نه","نیست","نیستم","ندارم","نداشتم","نمی","نشد"],
 temporal:["امروز","امشب","دیشب","دیروز","الان","فردا","صبح","شب"],
 self:["من","اسمم","نامم"],
 question:["چی","چیه","چرا","چطور","چجوری","چه‌جوری","چطوری","کجا","کی","کدوم","آیا","مگه"],
 desire:["می‌خوام","میخوام","می‌خواهم","میخواهم","می‌خوام که"],
 solitude:["تنها","تنهایی","تنها باشم","تنها بودن"],
 thanks:["مرسی","ممنون","متشکرم","دمت گرم","فدات"],
 affectionStatement:["دوست دارم","دوستت دارم","عاشقتم","عاشق توام","عاشق تو هستم","خیلی دوستت دارم"],
 greeting:["سلام","درود","صبح بخیر","شب بخیر"]
};
}
function lexeme(word){
const w=clean(word),L=semanticLexicon(),roles=[];
for(const [role,items] of Object.entries(L))if(items.some(x=>x===w||w.includes(x)||x.includes(w)))roles.push(role);
return{word:w,roles};
}
function affectionStatement(n){
 const ts=tokens(n);
 const joined=ts.join(" ");
 const direct=["دوست دارم","عاشقتم","عاشق توام","عاشق تو هستم","دوستت دارم","خیلی دوستت دارم"];
 if(direct.some(x=>joined===x||n===x))return true;
 const hasLove=ts.some(x=>x==="دوست"||x==="عاشق");
 const hasTarget=ts.some(x=>["ت","تو","تورو","تو رو"].includes(x))||/دوستت|عاشقتم|عاشقتم/.test(n);
 const hasVerb=ts.some(x=>["دارم","داریم","هستم","هست"].includes(x));
 return (hasLove&&hasVerb)||hasTarget&&hasLove;
}
function normalizeAffectionVocative(n){
 const ts=tokens(n);
 if(ts.length===1){
   const w=ts[0];
   const forms={نفسمی:"نفسم",گلمی:"گلم",جونمی:"جونم",عشقم:"عشقم"};
   if(forms[w])return forms[w];
 }
 return n;
}
function semanticMeaning(n){
const ts=tokens(n),lex=ts.map(lexeme),rich=lexicalAnalysis(n),has=r=>lex.some(x=>x.roles.includes(r)),wellbeing=wellbeingQuestion(n),affectionStmt=affectionStatement(n);
const possession= /^(?:من|ما|او|اون|تو|شما)\s+(?:یک|یه|دو|سه|چند|یک‌|یه‌)?[^،؟!?]+\s+(?:دارم|داری|داره|داریم|دارید|دارند|داشت|داشتم|داشتی|داشتیم|داشتید|داشتند)$/.test(n);
const friendPossession=/\b(?:یک|یه|دو|سه|چند)\s+(?:دوست|رفیق|آشنا|همکار|برادر|خواهر|کتاب|ماشین|خانه|پول|سؤال|مسئله)\b/.test(n);
const challenge=/^(?:مگه|مگر)\b/.test(n)||/\b(?:من)\s+(?:پرسیدم|گفتم|خواستم|نگفتم|نپرسیدم)\b/.test(n);
const correction=/\b(?:اشتباه|غلط|درست نیست|منظورم این نبود|نپرسیدم|نگفتم|نخواستم)\b/.test(n);
const denialAct=/^(?:نه|نخیر|اصلاً|ابداً)\\b/.test(n);
const meaning={tokens:lex,speechAct:wellbeing?"wellbeing":has("question")?"question":has("greeting")?"greeting":has("thanks")?"thanks":has("address")?"address":"statement",address:has("address"),affection:has("affection"),mood:has("mood")||has("lowMood")||has("positiveMood"),moodPolarity:has("lowMood")?"negative":has("positiveMood")?"positive":"unknown",negation:has("negative"),time:ts.find(x=>semanticLexicon().temporal.includes(x))||null,challenge,correction,denialAct};
if(challenge||correction)meaning.speechAct="correction";
if(meaning.address&&ts.length<=3)meaning.speechAct="address";
if(affectionStmt&&!possession&&!friendPossession){meaning.speechAct="affection_statement";meaning.affection=true;meaning.target="you";}
if(possession||friendPossession){meaning.speechAct="possession_statement";meaning.possession=true;}
if(has("desire"))meaning.speechAct="desire";
if(has("solitude")&&has("desire"))meaning.speechAct="desire_solitude";
if(meaning.mood&&meaning.speechAct==="statement")meaning.speechAct="mood_statement";
return meaning;
}
function semanticCompose(meaning,style,memory){
const used=new Set((memory||[]).filter(x=>x.role==="assistant").map(x=>clean(x.text)));
const pools={
address:[["جانم","بگو."],["جانم","در خدمتم."],["آره عزیزم","بگو ببینم."]],
mood_negative:[["می‌فهمم","گاهی آدم واقعاً حوصله نداره."],["می‌فهمم","به نظر میاد امروز حال و حوصله‌ات کم بوده."],["آره","این حس گاهی پیش میاد؛ اگه خواستی بگو چی شده."]],
mood_positive:[["خوبه","خوشحالم حالت خوبه."],["چه خوب","خوشحالم که حالت خوبه."]],
greeting:[["سلام","خوش اومدی."],["سلام","چه خبر؟"],["درود","خوشحالم می‌بینمت."]],
thanks:[["خواهش می‌کنم","قربونت."],["خواهش می‌کنم","در خدمتم."]],
desire_solitude:[["باشه عزیزم","اگه می‌خوای تنها باشی، بهت فضا می‌دم."],["باشه","اگه الان تنهایی می‌خوای، مزاحمت نمی‌شم؛ هر وقت خواستی من اینجام."]],
desire:[["باشه","بگو دقیقاً چی می‌خوای تا با هم پیش بریم."],["حتماً","بذار منظورت رو از همین حرفت دربیارم."]],
affection_statement:[["منم","از شنیدن این حرفت خوشحال شدم."],["می‌فهمم","حست رو گرفتم؛ محبتت برام ارزشمنده."],["چه خوب","منم از این صمیمیت خوشحال می‌شم."]],
possession_statement:[["چه خوب","پس یک نفر یا چیزی برات مهمه."],["آهان","متوجه شدم؛ داری درباره چیزی که داری یا کسی که می‌شناسی حرف می‌زنی."],["خوبه","اگه بخوای می‌تونی بیشتر درباره‌ش بگی."]]
};
let key=meaning.speechAct;
if(key==="address"||meaning.affection)key="address";
else if(key==="mood_statement")key=meaning.moodPolarity==="negative"?"mood_negative":"mood_positive";
else if(key==="desire_solitude")key="desire_solitude";
else if(key==="desire")key="desire";
else if(key==="affection_statement")key="affection_statement";
else if(key==="possession_statement")key="possession_statement";
const candidates=(pools[key]||[]).map(parts=>compose(parts.join("، "),style)).filter(x=>!used.has(clean(x)));
return candidates.length?candidates[(memory||[]).length%candidates.length]:null;
}
function wordCompose(intent,st,memory){
const pool={
wellbeing:{open:["خوبم","خوبم که","فعلاً خوبم"],address:["رفیق","عزیزم"],middle:["مرسی که پرسیدی","ممنون که پرسیدی","دمت گرم که پرسیدی"],close:["تو چطوری؟","تو خوبی؟","خودت چطوری؟"]},
greeting:{open:["سلام","سلام و علیک","درود"],address:["رفیق","عزیزم"],middle:["خوش اومدی","در خدمتم","اینجام"],close:["","🙂",""]},
thanks:{open:["خواهش می‌کنم","قربونت","فدات"],address:["رفیق","عزیزم"],middle:["مرسی که گفتی","در خدمتم","چیزی نیست"],close:["❤️","😄",""]}
};
const p=pool[intent];if(!p)return null;
const used=(memory||[]).filter(x=>x.role==="assistant").map(x=>clean(x.text));
const candidates=[];
for(const o of p.open)for(const d of p.address)for(const m of p.middle)for(const q of p.close){
 let parts=[o];if(d&&o!=="سلام داش")parts.push(d);if(m)parts.push(m);if(q)parts.push(q);let s=parts.filter(Boolean).join("، ").replace(/، ([؟!])/g,"$1");if(st.warmth<2)s=s.replace(" عزیزم","").replace("❤️","");if(!used.includes(clean(s)))candidates.push(s);
}
if(!candidates.length)return null;
let idx=(memory||[]).length%candidates.length;return candidates[idx];
}
function extractEntities(n){
 const out=[];
 const relation=/^(?:من|ما|او|اون|تو|شما)\s+(?:یک|یه|دو|سه|چند)?\s*([^،؟!?]+?)\s+(?:دارم|داری|داره|داریم|دارید|دارند|داشت|داشتم|داشتی|داشتیم|داشتید|داشتند)$/;
 const m=n.match(relation);
 if(m)out.push({kind:"possession",value:m[1].trim()});
 const name=n.match(/^(?:من\s+)?(?:اسمم|نامم|اسم من|نام من)\s*(?:هست|است|می‌باشد|میشه|:)\s*(.+)$/);
 if(name)out.push({kind:"name",value:name[1].trim()});
 return out;
}
function resolveReference(n,memory){
 const users=(memory||[]).filter(x=>x.role==="user");
 const previous=users.at(-1)?.text||"";
 const prev=clean(previous);
 const referents=[];
 const pronouns=["اون","او","این","همون","همین","اون رو","این رو","همونو","اینو"];
 if(pronouns.some(p=>tokens(n).includes(p))||/\b(?:اون|او|این|همون|همین)\b/.test(n)){
   const entities=extractEntities(prev);
   if(entities.length)referents.push(...entities);
   else {
     const t=tokens(prev).filter(x=>!["من","تو","ما","شما","را","رو","به","از","در","برای","با","است","هست","بود","شد"].includes(x));
     if(t.length)referents.push({kind:"topic",value:t.sort((a,b)=>b.length-a.length)[0]});
   }
 }
 return referents;
}
function semanticMemory(memory){
 const out={facts:[],entities:[],topics:[]};
 for(const m of memory||[]){
   if(m.role!=="user")continue;
   const n=clean(m.text);
   out.facts.push(...facts([m]));
   out.entities.push(...extractEntities(n));
   const t=topic(n); if(t)out.topics.push(t);
 }
 return out;
}
function understand(message,memory){
const n=clean(message),users=(memory||[]).filter(x=>x.role==="user"),assistants=(memory||[]).filter(x=>x.role==="assistant"),last=users.at(-1);
const previousAssistant=assistants.at(-1)?.text||null;
const semanticMem=semanticMemory(memory);
const references=resolveReference(message,memory);
const repeatedUser=users.slice(0,-1).some(x=>clean(x.text)===n);
return{text:message,normalized:n,tokens:tokens(n),intent:intent(n),topic:topic(n),facts:facts(memory),style:style(memory),semantic:semanticMeaning(n),lastUser:last?.text||null,previousUser:users.length>1?users.at(-2).text:null,previousAssistant,repeatedUser,semanticMemory:semanticMem,references}
}
function previousKnowledge(message,memory){
const users=(memory||[]).filter(x=>x.role==="user");
if(users.length<2)return null;
const n=clean(message),prev=clean(users.at(-2).text);
if(/^(?:پس|بنابراین|یعنی|خب پس|پس چرا)\b/.test(n)||/^(?:چرا|چطور|چه جوری|چجوری)\s+(?:شب|روز|این|اون|همین)/.test(n)){
 const k=retrieve(prev); if(k)return k;
}
return null;
}
function stem(x){return x.replace(/ها$|ان$/,"").trim()}
function logicAnswer(n){
let m=n.match(/اگر\s+همه\s+(.+?)\s+(?:هستند|هستن|هست)\s+و\s+(.+?)\s+یک\s+(.+?)\s+(?:است|هست)/);
if(m&&stem(m[1])===stem(m[3]))return m[2].trim()+" هم "+m[1].trim()+" است.";
m=n.match(/(.+?)\s+از\s+(.+?)\s+بلندقدتره\s+و\s+(.+?)\s+از\s+(.+?)\s+بلندقدتره/);
if(m&&stem(m[2])===stem(m[3]))return m[4].trim()+" از همه کوتاه‌تره.";
return null;
}
function relativeDay(n){
if(!/فردا/.test(n))return null;
const days=["یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه","شنبه"];
const d=new Date();d.setDate(d.getDate()+1);return "فردا "+days[d.getDay()]+" است.";
}
function respond(message,memory=[]){const original=String(message??""),n=normalizeAffectionVocative(clean(original));if(!n)return{ok:false,reply:"پیام خالی است."};const frame=understand(original,memory);let a=null,source="core";const f=frame.facts.find(x=>x.type==="name");
if(frame.semantic.speechAct==="correction" || (frame.semantic.denialAct && frame.previousAssistant)){
 const prev=clean(frame.previousAssistant||"");
 const prevAsked=prev && /[؟?]$/.test(prev);
 const currentRejectsQuestion=frame.semantic.challenge || frame.semantic.correction || frame.semantic.denialAct;
 if(prevAsked && currentRejectsQuestion){
   a="متوجه شدم؛ سؤال یا فرضی که در پاسخ قبلی اضافه کردم موردنظر تو نبود. از اینجا خودِ منظورت رو دنبال می‌کنم.";
 } else if(frame.previousAssistant){
   a="متوجه شدم؛ پاسخ قبلی با منظورت جور نبود. این بار معنای حرفت رو مبنا می‌گیرم.";
 } else {
   a="متوجه شدم؛ منظورت رو اصلاح کردم.";
 } 
}
if(/^(?:من کیم|من کی هستم|اسمم چیه|اسم من چیه|نامم چیه|منو می‌شناسی)$/.test(n))a=f?"تو "+f.value+" هستی ❤️":"هنوز اسمت رو از خودت نگفتی؛ اگه بگی، توی همین گفت‌وگو یادت می‌مونه.";
if(!a&&/[a-zA-Z]/.test(original)){const z=normalize(original);if(z!==original.toLowerCase().trim())a="منظورت رو این‌طور فهمیدم: «"+z+"»؛ ادامه بده."}
if(!a){const x=arithmetic(n);if(x!=null)a="حاصلش می‌شه: "+(Math.round(x*1e10)/1e10)}
if(!a){const l=logicAnswer(n);if(l)a=l}
if(!a){const rd=relativeDay(n);if(rd)a=rd}
if(!a&&frame.references.length&&/^(?:اون|او|این|همون|همین|اون رو|این رو|همونو|اینو)/.test(n)){
 const ref=frame.references[0].value;
 if(/(?:چیه|چیست|کیه|کیست|کجاست|کجایی|چطوره|چطوری)/.test(n))
   a="اگر منظورت «"+ref+"» است، سؤال را به همان مورد وصل کردم؛ دقیق‌تر بگو درباره‌اش چه می‌خواهی بدانم.";
 else
   a="منظورت را به «"+ref+"» وصل کردم و از همان زمینه ادامه می‌دهم.";
 source="semantic-context";
}
if(!a){const pk=previousKnowledge(original,memory);if(pk){a=pk.answer;source="context-knowledge"}}
if(!a&&/^(?:اون|این|همون|همین|این موضوع|اون موضوع)\s*(?:چیه|چی بود|چطور|چطوره)?$/.test(n)&&frame.previousUser)a="اگه منظورت حرف قبلیه، به «"+frame.previousUser+"» برمی‌گردم؛ دقیقاً بگو کدوم بخشش رو می‌خوای.";
if(!a&&/^(?:چرا|چطور|چه جوری|چجوری)\s+(?:این|اون|همین|اونطوری|اینطوری)/.test(n)&&frame.previousUser)a="این رو به حرف قبلیت وصل می‌کنم: «"+frame.previousUser+"». حالا علت یا روشش رو از همین زمینه بررسی می‌کنم.";
if(!a&&/^نه\b/.test(n))a="باشه، پس گزاره قبلی رو رد کردی؛ حرف جدیدت رو مبنا می‌گیرم.";
if(!a){const sm=semanticMeaning(n);if(sm.speechAct==="address"||sm.affection||sm.speechAct==="mood_statement"||sm.speechAct==="affection_statement"||sm.speechAct==="possession_statement"||sm.speechAct==="desire"||sm.speechAct==="desire_solitude"){const generated=semanticCompose(sm,frame.style,memory);if(generated)a=generated;}}
if(!a && frame.previousAssistant && frame.semantic.speechAct==="question" && frame.semantic.denialAct){
 a="باشه، سؤال قبلی رو کنار می‌ذارم و به حرف اصلی خودت توجه می‌کنم.";
}
if(!a && frame.semantic.speechAct==="greeting"){
 const greeting="سلام، خوش اومدی.";
 if(frame.repeatedUser) a="سلام دوباره.";
 else a=greeting;
}
if(!a&&frame.intent==="greeting"){
 if(frame.repeatedUser){
  const greetings=["سلام دوباره.","سلام 🙂","آره، سلام.","سلام، اینجام."];
  const prior= new Set((memory||[]).filter(x=>x.role==="assistant").map(x=>clean(x.text)));
  const pick=greetings.find(x=>!prior.has(clean(x)));
  a=pick||"سلام دوباره.";
 } else a=wordCompose("greeting",frame.style,memory)||"سلام 😄";
}
if(!a&&frame.intent==="thanks")a=wordCompose("thanks",frame.style,memory)||"قربونت ❤️";if(!a&&frame.intent==="wellbeing")a=wordCompose("wellbeing",frame.style,memory)||"خوبم، مرسی که پرسیدی. تو چطوری؟";if(!a){const k=retrieve(n);if(k){a=k.answer;source="knowledge"}}
if(!a&&frame.intent==="what")a="می‌فهمم درباره «"+(frame.topic||"این موضوع")+"» می‌پرسی؛ برای جواب دقیق باید دانش مرتبط با همون مفهوم رو داشته باشم.";
if(!a&&frame.intent==="why")a="برای اینکه دقیق جواب بدم، موضوعی که می‌خوای علتش رو بررسی کنم مشخص کن.";
if(!a&&frame.intent==="how")a="روش انجامش رو می‌تونم مرحله‌به‌مرحله بررسی کنم؛ دقیقاً چه کاری منظورت هست؟";
if(!a&&frame.intent==="question")a="سؤالت رو گرفتم؛ برای جواب قطعی باید داده یا دانش مرتبطش رو از هسته پیدا کنم.";
if(!a)a="منظورت رو گرفتم، ولی برای پاسخ دقیق هنوز داده کافی درباره این موضوع ندارم.";
return{ok:true,reply:compose(a,frame.style),frame,source,engine:{name:"powerful-language-engine",version:VERSION}}}
return{VERSION,normalize,understand,respond,knowledge,semanticMeaning,semanticCompose,lexeme,lexicalAnalysis,morphologicalAnalysis,semanticRelations,grammarFrame,semanticMemory,resolveReference,extractEntities};
});