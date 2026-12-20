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
for(const h of ["not json{","null",undefined,"{}","[1,2,{"role":"x"}]"]){const x=call("quorionRespondEx","سلام",h);assert.ok(x.ok)}
assert.strictEqual(call("quorionRespondEx","",null).ok,false);
assert.strictEqual(call("quorionRespondWithEvidenceEx",null,undefined,undefined).ok,false);
const big="الف ".repeat(20000);assert.doesNotThrow(()=>window.quorionRespondEx(big,"[]"));
const ev="x\nنتایج جستجو:\n- قیمت دلار | S | https://s\n  قیمت دلار امروز ۶۰ هزار تومان است.\n- دیگر | T | https://t\n  متن بی‌ربط درباره هوا و آب و خاک زمین.\n";
r=call("quorionRespondWithEvidenceEx","قیمت دلار امروز چنده؟",ev,"[]");assert.ok(r.reply.includes("۶۰ هزار"),r.reply);
console.log("ENGINE API PASS");