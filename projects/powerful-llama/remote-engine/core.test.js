const core=require("../web/core/language-core.js");
for(const q of ["سلام","سلام","khubi","2+3","پایتخت ایران چیه؟","چرا آسمان آبیه؟"]){
 const r=core.respond(q,[]);
 if(!r.ok||!r.reply)throw Error(q);
 console.log("PASS",q,"=>",r.reply);
}
const memory=[];
function ask(q){
 const r=core.respond(q,memory);
 if(!r.ok||!r.reply)throw Error("no reply: "+q);
 memory.push({role:"user",text:q},{role:"assistant",text:r.reply});
 return r;
}
let r=ask("من یک دوست دارم");
if(r.frame.semantic.speechAct!=="possession_statement")throw Error("possession classification failed");
r=ask("اون چطوره؟");
if(!r.frame.references.length)throw Error("reference resolution failed");
const firstName="سارا";
const secondName="نیما";
r=ask("من اسمم "+firstName+" است");
if(!r.frame.semanticMemory.facts.some(x=>x.type==="name"&&x.value===firstName))throw Error("generic name memory failed");
r=ask("یادت بمونه اسم من "+secondName+" هست");
if(!r.frame.semanticMemory.facts.some(x=>x.type==="name"&&x.value===secondName))throw Error("natural name memory failed");
r=ask("اسمم چیه");
if(!r.reply.includes(secondName))throw Error("latest name recall failed");
r=ask("من یک کتاب دارم");
if(r.frame.semantic.speechAct!=="possession_statement")throw Error("generic possession failed");
console.log("CONTEXT PASS");
console.log("CORE",core.VERSION,"OK");
const assert=require("assert");
function convo(qs){const m=[];let last;for(const q of qs){last=core.respond(q,m);m.push({role:"user",text:q},{role:"assistant",text:last.reply})}return last}
assert.ok(convo(["اسم من چیست؟","من اسماعیل هستم.","من کی هستم؟"]).reply.includes("اسماعیل"));
assert.ok(/هنوز اسمت/.test(core.respond("اسم من چیست؟",[]).reply));
assert.ok(core.respond("پایتخت ایران چیه؟",[]).reply.includes("تهران"));
assert.ok(core.respond("آب در چند درجه می‌جوشد؟",[]).reply.includes("۱۰۰"));
const ice=core.respond("چرا یخ روی آب شناور است؟",[]);
assert.ok(!ice.reply.includes("آسمان"));assert.strictEqual(ice.needsKnowledge,true);
for(const q of["اگر همه گربه‌ها حیوانند و تام گربه است، تام چیست؟","پایتخت فرانسه چیست؟"]){const r=core.respond(q,[]);assert.strictEqual(r.needsKnowledge,true,q);assert.ok(!/جانم|عزیزم/.test(r.reply))}
for(const q of["سلام","سلام عشقم","خوبی؟","ممنون"])assert.strictEqual(core.respond(q,[]).needsKnowledge,false,q);
const ev="حالت پاسخ\nنتایج جستجو:\n- قیمت بیت کوین | CoinGecko | https://cg\n  قیمت بیت‌کوین در حال حاضر ۹۷٬۰۰۰ دلار است. در ۲۴ ساعت گذشته ۲ درصد رشد داشته است.\n- اخبار بازار | Other | https://o\n  روند کلی بازار امروز صعودی گزارش شده و حجم معاملات افزایش یافته است.\n";
const g=core.respondWithEvidence("قیمت بیت کوین الان چنده؟",[],ev);
assert.ok(g.reply.includes("۹۷٬۰۰۰")&&g.source==="shayn-evidence"&&!g.needsKnowledge);
assert.ok(core.respondWithEvidence("۲+۳ چند میشه؟",[],ev).reply.includes("5"));
assert.strictEqual(core.respondWithEvidence("قیمت بیت کوین الان چنده؟",[],"منبعی برنگشت").needsKnowledge,true);
console.log("REGRESSION PASS");

const punctuationCases=[
  ["خوبی؟","question",true],
  ["واقعاً!","exclamation",false],
  ["واقعاً...","ellipsis",false],
  ["واقعاً؟!","mixed",true]
];
for(const [q,key,expected] of punctuationCases){
  const r=core.respond(q,[]);
  assert.strictEqual(!!r.frame.semantic.punctuation[key],expected,"punctuation "+q);
}
const mood=core.respond("امروز حالم بده",[]);
assert.strictEqual(mood.frame.semantic.speechAct,"mood_statement");
assert.strictEqual(mood.frame.semantic.moodPolarity,"negative");
assert.ok(!/خوشحالم حالت خوبه/.test(mood.reply));
const typo=core.respond("حام بده",[]);
assert.strictEqual(typo.frame.normalized,"حال بده");
assert.strictEqual(typo.frame.semantic.moodPolarity,"negative");
const nameMemory=[];
let nr=core.respond("من کیم؟",nameMemory); nameMemory.push({role:"user",text:"من کیم؟"},{role:"assistant",text:nr.reply});
nr=core.respond("ارش",nameMemory); nameMemory.push({role:"user",text:"ارش"},{role:"assistant",text:nr.reply});
const named=core.respond("الان من کیم؟",nameMemory);
assert.ok(named.reply.includes("ارش"),"contextual identity recall failed");
console.log("PUNCTUATION/MOOD/CONTEXT PASS");
