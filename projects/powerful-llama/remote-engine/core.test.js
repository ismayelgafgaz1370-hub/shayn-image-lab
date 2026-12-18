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