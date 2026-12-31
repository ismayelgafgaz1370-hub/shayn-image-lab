/* Powerful Language Engine — Unified Core */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.PowerfulLanguageCore=factory();})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const VERSION="1.5.13";
const PersianLexicon=(typeof globalThis!=="undefined"&&globalThis.PowerfulPersianLexicon)?globalThis.PowerfulPersianLexicon:null;
function lexicalEntry(w){if(!PersianLexicon)return null;const q=clean(w);return PersianLexicon.entries.find(e=>e.word===q)||PersianLexicon.entries.find(e=>e.synonyms&&e.synonyms.includes(q))||null}
function morphologicalAnalysis(w){const q=clean(w),m=PersianLexicon&&PersianLexicon.morphology;if(!m)return{surface:q,base:q,prefixes:[],suffixes:[],features:[]};let base=q,prefixes=[],suffixes=[];for(const p of [...m.prefixes].sort((a,b)=>b.length-a.length))if(base.startsWith(p)&&base.length>p.length+1){prefixes.push(p);base=base.slice(p.length);break}for(const s of [...m.suffixes].sort((a,b)=>b.length-a.length))if(base.endsWith(s)&&base.length>s.length+1){suffixes.push(s);base=base.slice(0,-s.length);break}const e=lexicalEntry(base)||lexicalEntry(q);return{surface:q,base:e?e.word:base,prefixes,suffixes,features:[...(prefixes.some(x=>m.verbPrefixes.includes(x))?["verb-prefix"]:[]),...(suffixes.some(x=>m.plural.includes(x))?["plural"]:[]),...(suffixes.some(x=>m.comparative.includes(x))?["comparison"]:[])]}}
function lexicalAnalysis(n){const ts=tokens(n);return ts.map(w=>{const e=lexicalEntry(w),m=morphologicalAnalysis(w);return{word:w,base:m.base,pos:e?.pos||((/^می|^نمی|^ب/.test(w))?"verb":"unknown"),meaning:e?.meaning||null,root:e?.root||m.base,synonyms:e?.synonyms||[],antonyms:e?.antonyms||[],concepts:e?.concepts||[],morphology:m}})}
function semanticRelations(words){const out=[];for(const x of words){if(x.synonyms.length||x.antonyms.length||x.concepts.length)out.push({word:x.word,synonyms:x.synonyms,antonyms:x.antonyms,concepts:x.concepts})}return out}
function grammarFrame(n,lex){const ts=tokens(n),g=PersianLexicon?.grammar;let neg=!!(g&&g.negation.some(x=>ts.includes(x)||n.includes(x)));let question=!!(g&&g.question.some(x=>ts.includes(x)))||/[؟?]$/.test(n);let condition=ts.includes("اگر");let time=ts.find(x=>["امروز","فردا","دیروز","امشب","دیشب","الان","صبح","شب"].includes(x))||null;let place=ts.find(x=>["کجا","تهران","ایران","مکان","جا"].includes(x))||null;return{wordOrder:g?.wordOrder||["subject","object","verb"],negation,question,condition,time,place,roles:lex.map(x=>x.pos)}}

const F={"salam":"سلام","salamti":"سلامتی","khubi":"خوبی","khobi":"خوبی","chetori":"چطوری","kojayi":"کجایی","che khabar":"چه خبر","chikhabar":"چه خبر","chikar mikoni":"چیکار می‌کنی","man":"من","to":"تو","tu":"تو","ma":"ما","shoma":"شما","oon":"اون","on":"اون","in":"این","esmam":"اسمم","kiam":"کی‌ام","kim":"کیم","chi":"چی","che":"چه","chera":"چرا","chejuri":"چه‌جوری","chejori":"چه‌جوری","mitooni":"می‌تونی","mitoni":"می‌تونی","mikham":"می‌خوام","nemikham":"نمی‌خوام","merci":"مرسی","merc":"مرسی","mamnoon":"ممنون","ok":"اوکی","are":"آره","na":"نه","bale":"بله","lotfan":"لطفاً","farda":"فردا","emrooz":"امروز","alan":"الان","gheymat":"قیمت","dollar":"دلار","toman":"تومان","khobe":"خوبه","khoob":"خوب","chek":"چک","dorost":"درست","kon":"کن","mikonam":"می‌کنم","mikoni":"می‌کنی","mishe":"می‌شه","nemishe":"نمی‌شه","nemidoonam":"نمی‌دونم","fadat":"فدات","eshgh":"عشق"};
function normalize(s){let x=String(s??"").trim().toLowerCase().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[ـ]/g,"");const d={"۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9"};for(const[a,b]of Object.entries(d))x=x.replaceAll(a,b);for(const[k,v]of Object.entries(F).sort((a,b)=>b[0].length-a[0].length)){const e=k.replace(/[.*+?^{}()|[\]\\]/g,"\\$&");x=x.replace(new RegExp("(^|\\s)"+e+"(?=\\s|$)","gi"),"$1"+v)}return fuzzyNormalize(x.replace(/[\u200c\u200f\u202a-\u202e]/g," ").replace(/\s+/g," ").replace(/ ?، ?/g,"، ").replace(/ ?([؟!?])/g,"$1").trim())}
function editDistance(a,b){const x=String(a),y=String(b);if(Math.abs(x.length-y.length)>2)return 99;const d=Array.from({length:x.length+1},(_,i)=>{const r=new Array(y.length+1);r[0]=i;return r});for(let j=1;j<=y.length;j++)d[0][j]=j;for(let i=1;i<=x.length;i++)for(let j=1;j<=y.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(x[i-1]===y[j-1]?0:1));return d[x.length][y.length]}
function fuzzyNormalize(x){
  const parts=x.split(/(\s+)/);
  const vocab=new Set([...Object.keys(F),...semanticLexicon().mood,...semanticLexicon().lowMood,...semanticLexicon().positiveMood,...semanticLexicon().negative,...semanticLexicon().question,...semanticLexicon().address,...semanticLexicon().affection,...semanticLexicon().greeting,...semanticLexicon().thanks,...semanticLexicon().desire,...(PersianLexicon?.entries||[]).flatMap(e=>[e.word,...(e.synonyms||[])])]);
  let prev1="",prev2="";
  const cache=new Map();
  return parts.map(p=>{
    if(!p||/^\s+$/.test(p))return p;
    const preserveName=(prev2==="اسم"||prev2==="نام")&&prev1==="من"||prev1==="اسمم"||prev1==="نامم"||prev2==="من"&&(prev1==="اسمم"||prev1==="نامم");
    if(preserveName||vocab.has(p)){cache.set(p,p);prev2=prev1;prev1=p;return p}
    if(cache.has(p)){const cached=cache.get(p);prev2=prev1;prev1=p;return cached}
    if(p.length<3){prev2=prev1;prev1=p;return p}
    const isLatin=/^[A-Za-z]+$/.test(p),isPersian=/^[\u0600-\u06FF\u200c-]+$/.test(p);
    if(!isLatin&&!isPersian){prev2=prev1;prev1=p;return p}
    let best=p,bd=99;
    for(const v of vocab){
      if(!v||v===p)continue;
      const d=editDistance(p,v),limit=isLatin?(p.length<=4?1:2):1;
      if(d<=limit&&d<bd&&(!isPersian||v.length<=p.length)){bd=d;best=v}
    }
    cache.set(p,best);
    prev2=prev1;prev1=p;return best;
  }).join("");
}
function clean(s){return normalize(s).replace(/[!؟?.,؛:]+$/g,"").trim()} function tokens(s){return clean(s).split(/[^\p{L}\p{N}_]+/u).filter(Boolean)}
const seedKnowledge=[{id:"iran",keys:["ایران","پایتخت","تهران"],answer:"پایتخت ایران تهران است."},{id:"water",keys:["آب","جوش","درجه","سلسیوس"],answer:"آب در فشار معمولی حدود ۱۰۰ درجهٔ سلسیوس به جوش می‌آید."},{id:"earth",keys:["زمین","خورشید","سال"],answer:"زمین به دور خورشید حرکت می‌کند و یک دور آن تقریباً یک سال طول می‌کشد."},{id:"sky",keys:["آسمان","آبی","رنگ","چرا"],answer:"آسمان در روز عمدتاً آبی دیده می‌شود چون نور خورشید در جو زمین پراکنده می‌شود و نور آبی بیشتر در جهات مختلف پخش می‌شود."}];
const shardKnowledge=(typeof globalThis!=="undefined"&&Array.isArray(globalThis.PowerfulKnowledgeShards))?globalThis.PowerfulKnowledgeShards:[];const knowledge=[...shardKnowledge,...seedKnowledge];
const INTERROGATIVES=new Set(["چرا","چی","چیه","چیست","کی","کیه","کیست","کجا","کجاست","کدام","کدوم","چطور","چگونه","چطوره","آیا","چند","چقدر"]);
const RETRIEVE_STOP=new Set(["چرا","چی","چیه","چیست","چه","کی","کیه","کیست","کجا","کجاست","کدام","کدوم","چطور","چگونه","چطوره","آیا","است","هست","هستند","و","در","از","به","را","که","این","آن","اون","یک","یه","با","برای","یا","هم","می","میشه","چند","روی","تا","بر"]);
function retrieve(n,knowledgeSet=knowledge){
  const ts=tokens(n).filter(t=>!RETRIEVE_STOP.has(t)); let best=null,score=0;
  if(!ts.length)return null;
  const need=Math.min(2,ts.length);
  for(const k of knowledgeSet){
    const keys=[...(k.keys||[]),...(k.aliases||[])].map(clean);
    let s=0;const distinct=new Set();
    for(const a of keys) for(const t of ts){
      let m=0;if(t===a)m=4;else if(Math.min(t.length,a.length)>=3&&(t.includes(a)||a.includes(t)))m=2;else if(stem(t)===stem(a)&&t.length>2)m=2;if(m){s+=m;distinct.add(t)}
    }
    if(distinct.size<need)continue;
    if(k.domain&&ts.some(t=>clean(k.domain).includes(t)))s+=1;
    if(k.related&&k.related.some(x=>ts.includes(clean(x))))s+=2;
    if(k.examples&&k.examples.some(x=>ts.some(t=>clean(x).includes(t))))s+=1;
    if(s>score){score=s;best=k}
  }
  return best&&score>=3?best:null;
}
function arithmetic(s){const n=normalize(s);let m=n.match(/([\d.]+)\s*(?:\+|جمع با|به علاوه)\s*([\d.]+)/);if(m)return +m[1]+ +m[2];m=n.match(/([\d.]+)\s*(?:-|منهای)\s*([\d.]+)/);if(m)return +m[1]- +m[2];m=n.match(/([\d.]+)\s*(?:\*|×|ضربدر|ضرب در)\s*([\d.]+)/);if(m)return +m[1]* +m[2];m=n.match(/([\d.]+)\s*(?:\/|÷|تقسیم بر|تقسیم)\s*([\d.]+)/);if(m&&+m[2]!==0)return +m[1]/+m[2];m=n.match(/([\d.]+)\s*(?:درصد|٪)\s*(?:از)?\s*([\d.]+)/);if(m)return +m[1]*+m[2]/100;return null}
function parseNameStatement(input){
  const q=clean(input);
  const stripCopula=v=>String(v||"").trim().replace(/\s+(?:هستم|هست|است|ام|م)$/,"").replace(/است$/,"").trim();
  const valid=v=>{const x=stripCopula(v);return x&&!/^(?:چی|چیه|چیست|کدام|کدوم|کی)$/.test(x)?x:null};
  if(/^(?:اسم|نام)\s+(?:تو|شما)\s*(?:چی|چیه|چیست|کدوم|کدام)\s*[؟?]*$/.test(q))return null;
  if(/^(?:اسم|نام)\s*(?:من|م)\s*(?:چی|چیه|چیست|کدام|کدوم|کی)\s*[؟?]*$/.test(q))return null;
  if(/^(?:اسمم|نامم)\s*(?:چی|چیه|چیست|کدام|کدوم|کی)\s*[؟?]*$/.test(q))return null;
  const patterns=[
    /^من\s+(?:اسمم|نامم)\s+(.+?)\s*[؟?]*$/,
    /^من\s+(.+?)\s+(?:هستم|م)\s*[؟?]*$/,
    /^(?:اسمم|نامم)\s+(.+?)\s*[؟?]*$/,
    /^(?:اسم|نام)\s+(?:من|م)\s+(.+?)\s*[؟?]*$/,
    /^یادت\s+(?:بمونه|باشه)\s+(?:اسم|نام)\s+(?:من\s*)?(.+?)\s*[؟?]*$/
  ];
  for(const pattern of patterns){const m=q.match(pattern);if(m){const v=valid(m[1]);if(v)return v}}
  return null;
}
function isBareNameCandidate(n){const q=clean(n);if(!q||q.length<2||q.length>40)return false;if(/[؟?!.,،؛:]/.test(q))return false;if(/\s/.test(q))return q.split(/\s+/).length<=3;return /^[\p{L}\u200c-]+$/u.test(q)}
function extractNameValue(n){return parseNameStatement(n)}
function facts(memory){const out=[];let prevSelfNameQ=false;for(const e of memory||[]){if(e.role!=="user")continue;const n=clean(e.text);let name=extractNameValue(n);if(!name&&prevSelfNameQ){const mm=n.match(/^من\s+(\S+)\s+هستم$/);if(mm)name=mm[1];else if(isBareNameCandidate(n))name=n.trim()}prevSelfNameQ=/^(?:من کیم|من کی هستم|اسمم چی(?:ه|ست)|اسم من چی(?:ه|ست)|نامم چی(?:ه|ست)|نام من چی(?:ه|ست))\s*[؟?]*$/.test(n);if(!name){const sd=n.match(/^من\s+(\S+)\s+هستم$/);if(sd&&!lexeme(sd[1]).roles.length)out.push({type:"self",value:sd[1]})}if(name)out.push({type:"name",value:name});else if(n==="نه"||n.startsWith("نه ")){const tail=n.replace(/^نه\s*/,"").split(/[,،]/)[0].trim();const candidate=tail.split(/\s+/)[0];if(candidate&&!/^(?:اسمم|نامم|من|تو|اون|این|چیه|چی|پس)$/.test(candidate))out.push({type:"name",value:candidate});}const mm=n.match(/^(?:و\s+|اما\s+|خب\s+)?من\s+(.+?)\s+زندگی\s+(?:می\s+کنم|میکنم)$/);if(mm){const place=mm[1].replace(/^در\s+/,"").trim();if(place&&!/^(?:کجا|کجایی|کدام(?:\s+شهر)?|چه\s+شهری)$/.test(place))out.push({type:"location",value:place})}}return out}
function wellbeingQuestion(n){const ts=tokens(n),status=new Set(["حال","حالت","اوضاع","وضع","وضعیت","احوال","احوالت","شرایط"]),ask=new Set(["چطوره","چطوری","چه‌طوری","چه‌جوری","چه‌طور","چه‌طوره","خوبه","خوبی","خوب هستی","خوب هست"]);const hasStatus=ts.some(x=>status.has(x)||x.startsWith("حال")||x.startsWith("اوضاع")||x.startsWith("احوال"));const hasAsk=ts.some(x=>ask.has(x)||x.startsWith("چطور")||x.startsWith("چه‌طور")||x.startsWith("چه‌جور")||x==="خوبی");return(hasStatus&&hasAsk)||ts.includes("خوبی")||ts.includes("چطوری")||ts.includes("چه‌طوری")||ts.includes("چه‌جوری")}
function socialQuestion(n){const ts=tokens(n),q=clean(n);const news=["خبر","خبری","چه خبر","چه‌خبر","چه خبرا","چه خبرها"];const where=["کجایی","کجا هستی","کجا هستی","کجاست"];return news.some(x=>q===x||q.includes(x))?"news":where.some(x=>q===x||q.includes(x))?"where":null}
function intent(n){if(/^(سلام|درود|صبح بخیر|شب بخیر|سلامتی|خسته نباشی)/.test(n))return"greeting";if(/^(ممنون|مرسی|متشکرم|دمت گرم|فدات)/.test(n))return"thanks";if(wellbeingQuestion(n))return"wellbeing";if(/^(عشق|عزیزم|نفسم|گلم|جونم|رفیق|داداش|داش)$/.test(n))return"affection";if(/^(چرا|به چه دلیل)/.test(n))return"why";if(/^(چطور|چه جوری|چجوری)/.test(n))return"how";if(/^(چی|چه چیزی|چیه|کدوم|کدام)/.test(n))return"what";if(/^(کجا|کجاست|کجایی)/.test(n))return"where";if(/^(کی|چه زمانی|چه موقع)/.test(n))return"when";if(/\?$/.test(n)||/^(آیا|میشه|می‌شه)/.test(n))return"question";if(/^(من|اسمم|نامم)/.test(n))return"self";return"statement"}
function topic(n){const stop=new Set(["من","تو","ما","شما","این","اون","که","را","رو","به","از","در","برای","با","چی","چه","چرا","چطور","کجا","کی","آیا","است","هست","هستم","می","کنم"]);return tokens(n).filter(x=>!stop.has(x)).sort((a,b)=>b.length-a.length)[0]||null}
function style(memory){const n=normalize((memory||[]).filter(x=>x.role==="user").map(x=>x.text).join(" "));return{register:/(داداش|داش|عشقم|نفسم|گلم|رفیق|دمت گرم|فدات)/.test(n)?"casual":"neutral",warmth:/(عشقم|نفسم|گلم|جونم|عزیزم|فدات|قربونت)/.test(n)?2:0}}
function compose(a,st){if(st.register==="casual"){a=a.replace(/اگر/g,"اگه").replace(/می‌توانم/g,"می‌تونم").replace(/می‌توانیم/g,"می‌تونیم").replace(/درباره/g,"راجع به");if(st.warmth>=2&&!/[❤️😊😄]/.test(a))a+=" ❤️"}return a}
function semanticLexicon(){return{address:["عشقم","نفسم","گلم","جونم","عزیزم","رفیق","عزیز","نفسمی","گلمی","جونمی","عشقم"],affection:["عشق","عشقم","نفسم","گلم","جونم","عزیزم","فدات","قربونت"],mood:["حوصله","حال","احساس","خوشحال","ناراحت","خسته","خوب","خوبی"],lowMood:["بد","بده","بدتر","خراب","افتضاح","ناراحتم","ناراحتی","حالم بده","حال بد","ندارم","نداشتم","نداشتی","نداشت","بی‌حوصله","حوصله ندارم","حوصله نداشتم","حال ندارم","حال نداشتم"],positiveMood:["خوبم","خوشحالم","سرحالم","حالم خوبه"],negative:["نه","نیست","نیستم","ندارم","نداشتم","نمی","نشد"],temporal:["امروز","امشب","دیشب","دیروز","الان","فردا","صبح","شب"],self:["من","اسمم","نامم"],question:["چی","چیه","چرا","چطور","چجوری","چه‌جوری","چطوری","کجا","کی","کدوم","آیا","مگه"],desire:["می‌خوام","میخوام","می‌خواهم","میخواهم","می‌خوام که"],solitude:["تنها","تنهایی","تنها باشم","تنها بودن"],thanks:["مرسی","ممنون","متشکرم","دمت گرم","فدات"],affectionStatement:["دوست دارم","دوستت دارم","عاشقتم","عاشق توام","عاشق تو هستم","خیلی دوستت دارم"],greeting:["سلام","درود","صبح بخیر","شب بخیر"]}}
function lexeme(word){const w=clean(word),L=semanticLexicon(),roles=[];for(const[role,items]of Object.entries(L))if(items.some(x=>x===w||w.includes(x)||x.includes(w)))roles.push(role);return{word:w,roles}}
function affectionStatement(n){const ts=tokens(n),joined=ts.join(" "),direct=["دوست دارم","عاشقتم","عاشق توام","عاشق تو هستم","دوستت دارم","خیلی دوستت دارم"];if(direct.some(x=>joined===x||n===x))return true;const hasLove=ts.some(x=>x==="دوست"||x==="عاشق"),hasTarget=ts.some(x=>["ت","تو","تورو","تو رو"].includes(x))||/دوستت|عاشقتم|عاشقتم/.test(n),hasVerb=ts.some(x=>["دارم","داریم","هستم","هست"].includes(x));return(hasLove&&hasVerb)||hasTarget&&hasLove}
function normalizeAffectionVocative(n){const ts=tokens(n);if(ts.length===1){const w=ts[0],forms={نفسمی:"نفسم",گلمی:"گلم",جونمی:"جونم",عشقم:"عشقم"};if(forms[w])return forms[w]}return n}
function semanticMeaning(n,original=n){
const ts=tokens(n),lex=ts.map(lexeme),rich=lexicalAnalysis(n),has=r=>lex.some(x=>x.roles.includes(r)),wellbeing=wellbeingQuestion(n),affectionStmt=affectionStatement(n);const raw=String(original??n).trim();const punctuation={question:/[؟?]\s*$/.test(raw),exclamation:/!\s*$/.test(raw),ellipsis:/(?:\.\.\.|…)(?:\s*)$/.test(raw),mixed:/[؟?].*!\s*$|!\s*[؟?]\s*$/.test(raw),terminal:(raw.match(/[؟?!.…]+\s*$/)||[""])[0].trim()};
const secondPersonDesire=/^(?:اگر|اگه)\s+(?:تو\s+)?(?:می‌خوای|میخوای|می‌خواهی|میخواهی)(?![\u0600-\u06FF\w])/.test(n)||/(?<![\u0600-\u06FF\w])(?:تو\s+)?(?:می‌خوای|میخوای|می‌خواهی|میخواهی)(?![\u0600-\u06FF\w])/.test(n);
const quotedAssistantStyle=/^(?:باشه|خب|اوکی|حتماً|حتما)(?![\u0600-\u06FF\w]).*(?:مزاحمت نمی‌شم|مزاحمت نمیشم|بهت فضا می‌دم|بهت فضا میدم|هر وقت خواستی|هر وقت نیاز داشتی)/.test(n);const possession=/^(?:من|ما|او|اون|تو|شما)\s+(?:یک|یه|دو|سه|چند|یک‌|یه‌)?[^،؟!?]+\s+(?:دارم|داری|داره|داریم|دارید|دارند|داشت|داشتم|داشتی|داشتیم|داشتید|داشتند)$/.test(n);const friendPossession=/(?<![\u0600-\u06FF\w])(?:یک|یه|دو|سه|چند)\s+(?:دوست|رفیق|آشنا|همکار|برادر|خواهر|کتاب|ماشین|خانه|پول|سؤال|مسئله)(?![\u0600-\u06FF\w])/.test(n);const challenge=/^(?:مگه|مگر)(?![\u0600-\u06FF\w])/.test(n)||/(?<![\u0600-\u06FF\w])(?:من)\s+(?:پرسیدم|گفتم|خواستم|نگفتم|نپرسیدم)(?![\u0600-\u06FF\w])/.test(n);const correction=/(?<![\u0600-\u06FF\w])(?:اشتباه|غلط|درست نیست|منظورم این نبود|نپرسیدم|نگفتم|نخواستم)(?![\u0600-\u06FF\w])/.test(n);const denialAct=n==="نه"||n.startsWith("نه ")||n==="نخیر"||n.startsWith("نخیر ")||n==="اصلاً"||n.startsWith("اصلاً ")||n==="ابداً"||n.startsWith("ابداً ");const condition=/^(?:اگر|اگه)(?![\u0600-\u06FF\w])/.test(n);const meaning={tokens:lex,speechAct:wellbeing?"wellbeing":has("question")?"question":has("greeting")?"greeting":has("thanks")?"thanks":has("address")?"address":"statement",address:has("address"),affection:has("affection"),mood:has("mood")||has("lowMood")||has("positiveMood"),moodPolarity:has("lowMood")?"negative":has("positiveMood")?"positive":"unknown",negation:has("negative"),punctuation,condition,time:ts.find(x=>semanticLexicon().temporal.includes(x))||null,challenge,correction,denialAct};if(challenge||correction)meaning.speechAct="correction";if(meaning.address&&ts.length<=3)meaning.speechAct="address";if(affectionStmt&&!possession&&!friendPossession){meaning.speechAct="affection_statement";meaning.affection=true;meaning.target="you"}if(possession||friendPossession){meaning.speechAct="possession_statement";meaning.possession=true}if(has("desire")&&!secondPersonDesire&&!quotedAssistantStyle)meaning.speechAct="desire";
if(has("solitude")&&has("desire")&&!secondPersonDesire&&!quotedAssistantStyle)meaning.speechAct="desire_solitude";
if(secondPersonDesire)meaning.speechAct="addressed_desire";
if(quotedAssistantStyle)meaning.speechAct="assistant_style_statement";if(meaning.mood&&meaning.speechAct==="statement")meaning.speechAct="mood_statement";return meaning}
function semanticCompose(meaning,style,memory){const used=new Set((memory||[]).filter(x=>x.role==="assistant").map(x=>clean(x.text)));const pools={address:[["جانم","بگو."],["جانم","در خدمتم."],["آره عزیزم","بگو ببینم."]],mood_negative:[["می‌فهمم","گاهی آدم واقعاً حوصله نداره."],["می‌فهمم","به نظر میاد امروز حال و حوصله‌ات کم بوده."],["آره","این حس گاهی پیش میاد؛ اگه خواستی بگو چی شده."]],mood_positive:[["خوبه","خوشحالم حالت خوبه."],["چه خوب","خوشحالم که حالت خوبه."]],greeting:[["سلام","خوش اومدی."],["سلام","چه خبر؟"],["درود","خوشحالم می‌بینمت."]],thanks:[["خواهش می‌کنم","قربونت."],["خواهش می‌کنم","در خدمتم."]],desire_solitude:[["باشه عزیزم","اگه می‌خوای تنها باشی، بهت فضا می‌دم."],["باشه","اگه الان تنهایی می‌خوای، مزاحمت نمی‌شم؛ هر وقت خواستی من اینجام."]],desire:[["باشه","بگو دقیقاً چی می‌خوای تا با هم پیش بریم."],["حتماً","بذار منظورت رو از همین حرفت دربیارم."]],affection_statement:[["منم","از شنیدن این حرفت خوشحال شدم."],["می‌فهمم","حست رو گرفتم؛ محبتت برام ارزشمنده."],["چه خوب","منم از این صمیمیت خوشحال می‌شم."]],possession_statement:[["چه خوب","پس یک نفر یا چیزی برات مهمه."],["آهان","متوجه شدم؛ داری درباره چیزی که داری یا کسی که می‌شناسی حرف می‌زنی."],["خوبه","اگه بخوای می‌تونی بیشتر درباره‌ش بگی."]]};let key=meaning.speechAct;if(key==="address"||meaning.affection)key="address";else if(key==="mood_statement")key=meaning.moodPolarity==="negative"?"mood_negative":"mood_positive";const candidates=(pools[key]||[]).map(parts=>compose(parts.join("، "),style)).filter(x=>!used.has(clean(x)));return candidates.length?candidates[(memory||[]).length%candidates.length]:null}
function wordCompose(intent,st,memory){const pool={news:{open:["هیچی خاصی","خبر خاصی نیست","فعلاً چیز خاصی نیست"],address:["رفیق","عشقم"],middle:["اینجام و حواسم به توئه","اینجام و منتظرم ببینم تو چه خبر داری","فعلاً همین‌جا با توام"],close:["تو چه خبر؟","تو بگو چه خبر.","خودت چه خبر؟"]},where:{open:["همین‌جام","اینجام","همین اطرافم"],address:["رفیق","عشقم"],middle:["در دسترسم و دارم باهات حرف می‌زنم","همین‌جا کنار گفت‌وگومونم","آماده‌ام باهات ادامه بدم"],close:["تو کجایی؟","چه خبر از تو؟",""]},wellbeing:{open:["خوبم","خوبم که","فعلاً خوبم"],address:["رفیق","عزیزم"],middle:["مرسی که پرسیدی","ممنون که پرسیدی","دمت گرم که پرسیدی"],close:["تو چطوری؟","تو خوبی؟","خودت چطوری؟"]},greeting:{open:["سلام","سلام و علیک","درود"],address:["رفیق","عزیزم"],middle:["خوش اومدی","در خدمتم","اینجام"],close:["","🙂",""]},thanks:{open:["خواهش می‌کنم","قربونت","فدات"],address:["رفیق","عزیزم"],middle:["مرسی که گفتی","در خدمتم","چیزی نیست"],close:["❤️","😄",""]}};const p=pool[intent];if(!p)return null;const used=(memory||[]).filter(x=>x.role==="assistant").map(x=>clean(x.text)),candidates=[];for(const o of p.open)for(const d of p.address)for(const m of p.middle)for(const q of p.close){let parts=[o];if(d&&o!=="سلام داش")parts.push(d);if(m)parts.push(m);if(q)parts.push(q);let s=parts.filter(Boolean).join("، ").replace(/، ([؟!])/g,"$1");if(st.warmth<2)s=s.replace(" عزیزم","").replace("❤️","");if(!used.includes(clean(s)))candidates.push(s)}if(!candidates.length)return null;return candidates[(memory||[]).length%candidates.length]}
function extractEntities(n){const out=[];const relation=/^(?:من|ما|او|اون|تو|شما)\s+(?:(?:یک|یه|دو|سه|چند)\s+)?(.+?)\s+(?:دارم|داری|داره|داریم|دارید|داشت|داشتم|داشتی|داشتیم|داشتید|داشتند)$/;const m=clean(n).match(relation);if(m){const value=m[1].trim().replace(/^(?:یک|یه|دو|سه|چند)\\s+/,"");if(value)out.push({kind:"possession",value})}const name=parseNameStatement(n);if(name)out.push({kind:"name",value:name});return out}
function resolveReference(n,memory){const query=clean(n),qTokens=tokens(query),pronouns=new Set(["اون","او","این","همون","همین"]),hasPronoun=qTokens.some(x=>pronouns.has(x))||/\b(?:اون|او|این|همون|همین)\b/.test(query);if(!hasPronoun)return[];const users=(memory||[]).filter(x=>x.role==="user");const refs=[];for(let i=users.length-1;i>=0&&refs.length<3;i--){const entities=extractEntities(users[i].text);for(const e of entities){if(!refs.some(r=>r.kind===e.kind&&r.value===e.value))refs.push({...e,fromUserIndex:i})}if(refs.length)break}if(!refs.length){for(let i=users.length-1;i>=0;i--){const t=tokens(users[i].text).filter(x=>![...pronouns,"من","تو","ما","شما","را","رو","به","از","در","برای","با","است","هست","بود","شد","دارم","داری","داره"].includes(x));if(t.length){refs.push({kind:"topic",value:t.sort((a,b)=>b.length-a.length)[0],fromUserIndex:i});break}}}return refs}
function semanticMemory(memory){const out={facts:[],entities:[],topics:[]};for(const m of memory||[]){if(m.role!=="user")continue;const n=clean(m.text);out.facts.push(...facts([m]));out.entities.push(...extractEntities(n));const t=topic(n);if(t)out.topics.push(t)}return out}
function understand(message,memory){const original=String(message??"");const n=clean(original),users=(memory||[]).filter(x=>x.role==="user"),assistants=(memory||[]).filter(x=>x.role==="assistant"),last=users.at(-1);const previousAssistant=assistants.at(-1)?.text||null,semanticMem=semanticMemory(memory),references=resolveReference(message,memory),repeatedUser=users.slice(0,-1).some(x=>clean(x.text)===n);return{text:message,normalized:n,tokens:tokens(n),intent:intent(n),topic:topic(n),facts:facts([...(memory||[]),{role:"user",text:message}]),style:style(memory),semantic:semanticMeaning(n,original),lastUser:last?.text||null,previousUser:users.length>1?users.at(-2).text:null,previousAssistant,repeatedUser,semanticMemory:semanticMemory([...(memory||[]),{role:"user",text:message}]),references}}
function previousKnowledge(message,memory,knowledgeSet=knowledge){const users=(memory||[]).filter(x=>x.role==="user");if(users.length<2)return null;const n=clean(message),prev=clean(users.at(-2).text);if(/^(?:پس|بنابراین|یعنی|خب پس|پس چرا)(?![\u0600-\u06FF\w])/.test(n)||/^(?:چرا|چطور|چه جوری|چجوری)\s+(?:شب|روز|این|اون|همین)/.test(n)){const k=retrieve(prev,knowledgeSet);if(k)return k}return null}
function stem(x){return x.replace(/ها$|ان$/,"").trim()}
function logicAnswer(n){let m=n.match(/اگر\s+همه\s+(.+?)\s+(?:هستند|هستن|هست)\s+و\s+(.+?)\s+یک\s+(.+?)\s+(?:است|هست)/);if(m&&stem(m[1])===stem(m[3]))return m[2].trim()+" هم "+m[1].trim()+" است.";m=n.match(/(.+?)\s+از\s+(.+?)\s+بلندقدتره\s+و\s+(.+?)\s+از\s+(.+?)\s+بلندقدتره/);if(m&&stem(m[2])===stem(m[3]))return m[4].trim()+" از همه کوتاه‌تره.";return null}
function relativeDay(n,memory=[]){
  if(!/فردا/.test(n))return null;
  const days=["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"];
  const users=(memory||[]).filter(x=>x.role==="user").map(x=>clean(x.text)).reverse();
  for(const u of users){
    const m=u.match(/(?:امروز)\s*(?:روز)?\s*(شنبه|یکشنبه|دوشنبه|سه‌شنبه|چهارشنبه|پنجشنبه|جمعه)\s*(?:است|هست)?/);
    if(m){
      const idx=days.indexOf(m[1]);
      return idx>=0?"فردا "+days[(idx+1)%7]+" است.":null;
    }
  }
  const d=new Date();d.setDate(d.getDate()+1);
  const jsDays=["یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه","شنبه"];
  return"فردا "+jsDays[d.getDay()]+" است.";
}

function conversationReasoning(n,frame,memory,knowledgeSet=knowledge){
  const q=clean(n), factsNow=frame.facts||[], allFacts=(frame.semanticMemory&&frame.semanticMemory.facts)||[];
  const dayAnswer=relativeDay(q,memory);
  if(dayAnswer && /فردا/.test(q)) return dayAnswer;
  const nameFacts=allFacts.filter(x=>x.type==="name");
  const locationFacts=allFacts.filter(x=>x.type==="location");
  if(/^(?:(?:من|اسم من)\s+)?(?:کجا\s+زندگی\s+(?:می\s+کنم|میکنم)|کجا\s+ساکنم|کجا\s+زندگی\s+دارم)\s*[؟?]*$/.test(q)&&locationFacts.length){
    return"تو در "+locationFacts[locationFacts.length-1].value+" زندگی می‌کنی.";
  }
  if(/^(?:اسم\s*(?:اول|اولی|اولین)|اولی\s+اسم|اولین\s+اسم|اسم\s+اول)/.test(q)&&nameFacts.length)return"اولین اسمی که گفتی «"+nameFacts[0].value+"» بود.";
  if(/^(?:اون|این|همون|همین)\s*(?:چیه|چیست|چی بود|کیه|کیست)\s*[؟?]*$/.test(q)&&frame.references?.length){
    return"منظورت «"+frame.references[0].value+"» است.";
  }
  if(frame.semantic?.condition){
    const ts=tokens(q);
    const antecedent=q.replace(/^(?:اگر|اگه)\s+/,"").split(/(?:،|,|\s+پس\s+|\s+آنگاه\s+)/)[0].trim();
    const consequent=q.includes("،")?q.split(/،|,/).slice(1).join("،").trim():q.replace(/^(?:اگر|اگه)\s+[^،]+\s*/,"").trim();
    const k=knowledgeSet.find(x=>x.keys?.some(key=>antecedent.includes(key)||key.includes(antecedent))&&x.keys?.some(key=>consequent.includes(key)||key.includes(consequent)));
    if(k)return k.answer;
    const related=knowledgeSet.find(x=>x.keys?.some(key=>antecedent.includes(key)||key.includes(antecedent)));
    if(related&&/(?:خیس|تر|آب|زمین)/.test(consequent)&&/(?:باران|آب)/.test(antecedent))return"بله؛ این نتیجه با رابطه‌ای که در دانش هسته ثبت شده سازگار است: بارش آب به زمین باعث خیس شدن آن می‌شود.";
  }
  const cmp=q.match(/^(.+?)\s+(?:بزرگتر|بزرگ‌تر|کوچکتر|کوچک‌تر|سنگین‌تر|سبک‌تر|بلندتر|کوتاه‌تر)\s*(?:ه|است)?\s*(?:یا|و)\s+(.+?)\s*[؟?]*$/);
  if(cmp){
    const a=cmp[1].trim(),b=cmp[2].trim();
    const k=knowledge.find(x=>Array.isArray(x.keys)&&x.keys.some(z=>z===a)&&x.keys.some(z=>z===b)&&/(?:بزرگ|کوچک|سنگین|سبک|بلند|کوتاه)/.test(x.answer));
    if(k)return k.answer;
  }
  return null;
}
function presenceStatement(n){
  const q=clean(n);
  return /^(?:منم|من هم|منم که|اینجام|من اینجام|منم اینجام)(?:\s|،|$)/.test(q) &&
         /(?:اینجا|کنارت|پیشت|همین‌جام|همین جام)/.test(q);
}
function identityQuestion(n){
  const q=clean(n);
  return /^(?:اسم|نام)\s+(?:تو|شما)\s*(?:چی|چیه|چیست|کدوم|کدام)\s*[؟?]*$/.test(q) ||
         /^(?:تو|شما)\s+(?:کی|کی هستی|چی هستی|چه اسمی داری|اسمت چیه|نامت چیه)\s*[؟?]*$/.test(q);
}
function respond(message,memory=[],knowledgeSet=knowledge){const original=String(message??""),n=normalizeAffectionVocative(clean(original));if(!n)return{ok:false,reply:"پیام خالی است."};const frame=understand(original,memory);let a=null,source="core",needsKnowledge=false;const looksLikeQuestion=/[؟?]\s*$/.test(original.trim());const advancedReasoning=(typeof globalThis!=="undefined"&&globalThis.QuorionReasoning)?globalThis.QuorionReasoning.solve(original,frame,memory,knowledgeSet):null;if(advancedReasoning){a=advancedReasoning.answer;source="quorion-reasoning";}const reasoning=conversationReasoning(n,frame,memory,knowledgeSet);if(!a&&reasoning){a=reasoning;source="reasoning";}const f=[...frame.facts].reverse().find(x=>x.type==="name");
const selfFact=[...frame.facts].reverse().find(x=>x.type==="self");const currentName=f;const justNamed=(()=>{const before=facts(memory||[]);return frame.facts.length>before.length&&frame.facts.at(-1).type==="name"})();const justLocation=(()=>{const before=facts(memory||[]).filter(x=>x.type==="location").length;const current=frame.facts.filter(x=>x.type==="location");return current.length>before?current.at(-1):null})();
if(!a&&identityQuestion(n))a="من کوریونم؛ هسته زبان هوشمند همین گفت‌وگوهام.";
if(!a&&presenceStatement(n))a=frame.style.warmth>=2?"آره عشقم، منم اینجام کنارت ❤️":"آره رفیق، منم اینجام کنارت.";
if(!a&&/چه\s*خبر/.test(n)){const social=socialQuestion(n);if(social==="news"){a=wordCompose("news",frame.style,memory);source="conversation-social";}}
const justSelf=!justNamed&&frame.facts.filter(x=>x.type==="self").length>facts(memory||[]).filter(x=>x.type==="self").length;if(!a&&justSelf)a="باشه، یادم موند که تو "+selfFact.value+" هستی.";if(!a&&justLocation)a="فهمیدم، تو در "+justLocation.value+" زندگی می‌کنی.";if(!a&&currentName&&(parseNameStatement(n)||justNamed))a="باشه، اسمت "+currentName.value+" یادم موند.";
if(!a&&currentName&&(n==="نه"||n.startsWith("نه ")||n==="نخیر"||n.startsWith("نخیر ")))a="باشه، پس اسمت "+currentName.value+" است.";
if(!a&&(frame.semantic.speechAct==="correction"||(frame.semantic.denialAct&&frame.previousAssistant))){const prev=clean(frame.previousAssistant||""),prevAsked=prev&&/[؟?]$/.test(prev),currentRejectsQuestion=frame.semantic.challenge||frame.semantic.correction||frame.semantic.denialAct;if(prevAsked&&currentRejectsQuestion)a="متوجه شدم؛ سؤال یا فرضی که در پاسخ قبلی اضافه کردم موردنظر تو نبود. از اینجا خودِ منظورت رو دنبال می‌کنم.";else if(frame.previousAssistant)a="متوجه شدم؛ پاسخ قبلی با منظورت جور نبود. این بار معنای حرفت رو مبنا می‌گیرم.";else a="متوجه شدم؛ منظورت رو اصلاح کردم."}
if(/^(?:(?:الان|پس|خب)\s+)?(?:من کیم|من کی هستم|اسمم چی(?:ه|ست)|اسم من چی(?:ه|ست)|نامم چی(?:ه|ست)|نام من چی(?:ه|ست)|منو می‌شناسی)$/.test(n))a=f?"تو "+f.value+" هستی ❤️":selfFact&&/^(?:من کیم|من کی هستم)$/.test(n)?"تو "+selfFact.value+" هستی.":"هنوز اسمت رو از خودت نگفتی؛ اگه بگی، توی همین گفت‌وگو یادت می‌مونه.";
if(!a&&/[a-zA-Z]/.test(original)){const z=normalize(original);if(z!==original.toLowerCase().trim())a="منظورت رو این‌طور فهمیدم: «"+z+"»؛ ادامه بده."}
if(!a){const x=arithmetic(n);if(x!=null)a="حاصلش می‌شه: "+(Math.round(x*1e10)/1e10)}
if(!a){const l=logicAnswer(n);if(l)a=l}
if(!a&&frame.references.length&&/^(?:اون|او|این|همون|همین|اون رو|این رو|همونو|اینو)/.test(n)){const ref=frame.references[0].value;if(/(?:چیه|چیست|کیه|کیست|کجاست|کجایی|چطوره|چطوری)/.test(n))a="اگر منظورت «"+ref+"» است، سؤال را به همان مورد وصل کردم؛ دقیق‌تر بگو درباره‌اش چه می‌خواهی بدانم.";else a="منظورت را به «"+ref+"» وصل کردم و از همان زمینه ادامه می‌دهم.";source="semantic-context"}
if(!a){const pk=previousKnowledge(original,memory,knowledgeSet);if(pk){a=pk.answer;source="context-knowledge"}}
if(!a&&/^(?:اون|این|همون|همین|این موضوع|اون موضوع)\s*(?:چیه|چی بود|چطور|چطوره)?$/.test(n)&&frame.previousUser)a="اگه منظورت حرف قبلیه، به «"+frame.previousUser+"» برمی‌گردم؛ دقیقاً بگو کدوم بخشش رو می‌خوای.";
if(!a&&/^(?:چرا|چطور|چه جوری|چجوری)\s+(?:این|اون|همین|اونطوری|اینطوری)/.test(n)&&frame.previousUser)a="این رو به حرف قبلیت وصل می‌کنم: «"+frame.previousUser+"». حالا علت یا روشش رو از همین زمینه بررسی می‌کنم.";
if(!a&&/^نه(?![\u0600-\u06FF\w])/.test(n))a="باشه، پس گزاره قبلی رو رد کردی؛ حرف جدیدت رو مبنا می‌گیرم.";
if(!a){const sm=semanticMeaning(n);const chatOnQuestion=looksLikeQuestion&&sm.speechAct!=="address";if(!chatOnQuestion&&(sm.speechAct==="address"||sm.affection||sm.speechAct==="mood_statement"||sm.speechAct==="affection_statement"||sm.speechAct==="possession_statement"||sm.speechAct==="desire"||sm.speechAct==="desire_solitude")){const generated=semanticCompose(sm,frame.style,memory);if(generated)a=generated}}
if(!a&&frame.previousAssistant&&frame.semantic.speechAct==="question"&&frame.semantic.denialAct)a="باشه، سؤال قبلی رو کنار می‌ذارم و به حرف اصلی خودت توجه می‌کنم.";
if(!a&&frame.semantic.speechAct==="greeting"){if(frame.repeatedUser)a="سلام دوباره.";else a="سلام، خوش اومدی."}
if(!a&&frame.intent==="greeting"){if(frame.repeatedUser){const greetings=["سلام دوباره.","سلام 🙂","آره، سلام.","سلام، اینجام."],prior=new Set((memory||[]).filter(x=>x.role==="assistant").map(x=>clean(x.text)));a=greetings.find(x=>!prior.has(clean(x)))||"سلام دوباره."}else a=wordCompose("greeting",frame.style,memory)||"سلام 😄"}
if(!a&&frame.intent==="thanks")a=wordCompose("thanks",frame.style,memory)||"قربونت ❤️";if(!a&&frame.intent==="wellbeing")a=wordCompose("wellbeing",frame.style,memory)||"خوبم، مرسی که پرسیدی. تو چطوری؟";if(!a){const social=socialQuestion(n);if(social==="news")a=wordCompose("news",frame.style,memory);else if(social==="where")a=wordCompose("where",frame.style,memory)}
if(!a){const k=retrieve(n,knowledgeSet);if(k&&(looksLikeQuestion||frame.tokens.some(t=>INTERROGATIVES.has(t))||["question","what","why","how","when"].includes(frame.intent))){a=k.answer;source="knowledge"}}
if(!a&&frame.intent==="what"){a="می‌فهمم درباره «"+(frame.topic||"این موضوع")+"» می‌پرسی؛ برای جواب دقیق باید دانش مرتبط با همون مفهوم رو داشته باشم.";needsKnowledge=true}
if(!a&&frame.intent==="why"){a="برای اینکه دقیق جواب بدم، موضوعی که می‌خوای علتش رو بررسی کنم مشخص کن.";needsKnowledge=true}
if(!a&&frame.intent==="how"){a="روش انجامش رو می‌تونم مرحله‌به‌مرحله بررسی کنم؛ دقیقاً چه کاری منظورت هست؟";needsKnowledge=true}
if(!a&&frame.intent==="question"){a="سؤالت رو گرفتم؛ برای جواب قطعی باید داده یا دانش مرتبطش رو از هسته پیدا کنم.";needsKnowledge=true}
if(!a){a="منظورت رو گرفتم، ولی برای پاسخ دقیق هنوز داده کافی درباره این موضوع ندارم.";needsKnowledge=true}
return{ok:true,reply:compose(a,frame.style),frame,source,needsKnowledge,engine:{name:"powerful-language-engine",version:VERSION}}}
function evidenceEntries(evidence){
  const text=String(evidence??"");
  const section=text.includes("نتایج جستجو:")?text.split("نتایج جستجو:").pop():"";
  const lines=section.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const out=[];let current=null;
  for(const line of lines){
    if(line.startsWith("- ")){if(current)out.push(current);const parts=line.slice(2).trim().split(" | ");current={title:(parts[0]||"").trim(),source:(parts[1]||"").trim(),text:parts.slice(3).join(" | ").trim()};}
    else if(current)current.text=(current.text+" "+line.replace(/^[-•]\s*/,"")).trim();
  }
  if(current)out.push(current);
  return out.map(x=>({title:x.title,source:x.source,text:x.text||x.title})).filter(x=>x.text.length>=12).slice(0,12);
}
function evidenceSentences(t){return String(t).split(/(?<=[.!؟?۔])\s+|\n+/).map(x=>x.trim()).filter(x=>x.length>=8)}
function composeFromEvidence(query,entries){
  const q=new Set(tokens(query).filter(w=>w.length>=2)),cand=[];
  entries.forEach((e,ei)=>evidenceSentences(e.text).forEach((sent,si)=>{const overlap=tokens(sent).filter(w=>q.has(w)).length;cand.push({sent,ei,si,score:overlap+(/[0-9۰-۹]/.test(sent)?0.5:0)+0.25/(1+ei)})}));
  cand.sort((a,b)=>b.score-a.score);const picked=[],seen=new Set();
  for(const c of cand){const kk=clean(c.sent);if(seen.has(kk))continue;seen.add(kk);picked.push(c);if(picked.length>=2)break}
  picked.sort((a,b)=>a.ei-b.ei||a.si-b.si);return picked.map(x=>x.sent).join(" ").slice(0,500);
}
function respondWithEvidence(message,memory=[],evidence=""){
  const base=respond(message,memory),entries=evidenceEntries(evidence);
  if(!base.ok||!entries.length)return base;
  const ownAnswer=!base.needsKnowledge&&base.source!=="knowledge";
  if(ownAnswer)return base;
  const picked=composeFromEvidence(message,entries);if(!picked)return base;
  return{...base,reply:compose("بر اساس منابعی که شاین بررسی کرد: "+picked,base.frame.style),source:"shayn-evidence",needsKnowledge:false};
}
return{VERSION,normalize,understand,respond,respondWithEvidence,knowledge,semanticMeaning,semanticCompose,lexeme,lexicalAnalysis,morphologicalAnalysis,semanticRelations,grammarFrame,semanticMemory,resolveReference,extractEntities};
});