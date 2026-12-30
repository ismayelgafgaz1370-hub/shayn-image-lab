// Tests the Kotlin<->JS contract of web/engine.js (stateless structured API).
const fs=require("fs"),path=require("path"),assert=require("assert");
const el=()=>({appendChild(){},scrollTop:0,scrollHeight:0,value:"",focus(){},className:"",textContent:""});
global.window=global;global.document={querySelector:el,createElement:el};
global.PowerfulLanguageCore=require("../web/core/language-core.js");
(0,eval)(fs.readFileSync(path.join(__dirname,"../web/engine.js"),"utf8"));
const call=(fn,...a)=>JSON.parse(window[fn](...a));
const hist=(...m)=>JSON.stringify(m.map((t,i)=>({role:i%2?"assistant":"user",text:t})));
let r=call("quorionRespondEx","من اسماعیل هستم",hist("اسم من چیست؟","هنوز اسمت رو نگفتی"));assert.ok(r.ok&&r.reply.includes("اسماعیل"));
r=call("quorionRespondEx","من کی هستم؟",hist("من اسماعیل هستم","باشه"));assert.ok(r.reply.includes("اسماعیل"));
r=call("quorionRespondEx","من کی هستم؟",hist("سلام","سلام"));assert.ok(!r.reply.includes("اسماعیل"));
assert.strictEqual(call("quorionRespondEx","پایتخت فرانسه چیست?","[]").needsKnowledge,true);
assert.strictEqual(call("quorionRespondEx","سلام","[]").needsKnowledge,false);
for(const h of ["not json{","null",undefined,"{}",`[1,2,{"role":"x"}]`]){const x=call("quorionRespondEx","سلام",h);assert.ok(x.ok)}
assert.strictEqual(call("quorionRespondEx","",null).ok,false);
assert.strictEqual(call("quorionRespondWithEvidenceEx",null,undefined,undefined).ok,false);
const big="الف ".repeat(20000);assert.doesNotThrow(()=>window.quorionRespondEx(big,"[]"));
const ev="x\nنتایج جستجو:\n- قیمت دلار | S | https://s\n  قیمت دلار امروز ۶۰ هزار تومان است.\n- دیگر | T | https://t\n  متن بی‌ربط درباره هوا و آب و خاک زمین.\n";
r=call("quorionRespondWithEvidenceEx","قیمت دلار امروز چنده؟",ev,"[]");assert.ok(r.reply.includes("۶۰ هزار"),r.reply);
// Persian identity, wellbeing, and remembered-location regression tests.
assert.ok(global.PowerfulLanguageCore.normalize("اسم من آرش است").includes("آرش"),"fuzzy normalization must preserve names after identity markers");
let coreReply=global.PowerfulLanguageCore.respond("اسم من آرش است",[]);
assert.ok(coreReply.reply.includes("آرش"),"name statement should be extracted: "+coreReply.reply);
const identityHistory=[{role:"user",text:"اسم من آرش است"},{role:"assistant",text:coreReply.reply}];
coreReply=global.PowerfulLanguageCore.respond("اسم من چیه؟",identityHistory);
assert.ok(coreReply.reply.includes("آرش"),"name question should use conversation context: "+coreReply.reply);
coreReply=global.PowerfulLanguageCore.respond("تو خوبی؟",[]);
assert.strictEqual(coreReply.needsKnowledge,false,"wellbeing question must not fall through to knowledge fallback");
assert.ok(!coreReply.reply.includes("داده کافی"),"wellbeing response should be conversational: "+coreReply.reply);
coreReply=global.PowerfulLanguageCore.respond("من در تهران زندگی می‌کنم",identityHistory);
assert.strictEqual(coreReply.needsKnowledge,false,"new location statement should be acknowledged without neural fallback");
assert.ok(coreReply.reply.includes("تهران"),"location statement should be acknowledged: "+coreReply.reply);
const locationHistory=[...identityHistory,{role:"user",text:"من در تهران زندگی می‌کنم"}];
coreReply=global.PowerfulLanguageCore.respond("من کجا زندگی می‌کنم؟",locationHistory);
assert.ok(coreReply.reply.includes("تهران"),"remembered location should be available: "+coreReply.reply);
console.log("ENGINE API PASS");