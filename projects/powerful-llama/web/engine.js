const chat=document.querySelector("#chat"),form=document.querySelector("#form"),input=document.querySelector("#message"),status=document.querySelector("#status");
const memory=[];
const knowledge=[
 {text:"پایتخت ایران تهران است.",tags:["ایران","پایتخت","تهران"]},
 {text:"آب در فشار معمولی در حدود ۱۰۰ درجه سلسیوس به جوش می‌آید.",tags:["آب","جوش","دما"]},
 {text:"زمین به دور خورشید حرکت می‌کند و یک دور آن تقریباً یک سال طول می‌کشد.",tags:["زمین","خورشید","سال"]},
 {text:"سلام یک آغاز رایج برای گفتگو است.",tags:["سلام","گفتگو"]}
];
const normalize=s=>s.trim().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/\s+/g," ");
const tokenize=s=>normalize(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
function understand(text){
 const n=normalize(text), t=tokenize(n), set=new Set(t);
 let intent="statement";
 if(!t.length) intent="unknown";
 else if(["سلام","درود","hello","hi"].some(x=>set.has(x))&&t.length<6) intent="greeting";
 else if(["خداحافظ","بدرود","فعلا","فعلاً","bye"].some(x=>set.has(x))) intent="farewell";
 else if(n.endsWith("?")||["آیا","چرا","چگونه","چطور","چی","چه","کجا","کی","کیست","کدام","چند"].some(x=>set.has(x))) intent="question";
 else if(["بگو","توضیح","انجام","کن","بده","بساز","بررسی","حساب","پیدا"].some(x=>set.has(x))) intent="command";
 let kind="none";
 if(set.has("چرا"))kind="why"; else if(set.has("چگونه")||set.has("چطور"))kind="how";
 else if(set.has("کجا"))kind="where"; else if(set.has("کی")||set.has("چهوقت")||set.has("چه‌وقت"))kind="when";
 else if(set.has("کیست"))kind="who"; else if(set.has("چی")||set.has("چه")||set.has("کدام")||set.has("چند"))kind="what";
 else if(set.has("آیا"))kind="yes_no";
 const stop=new Set(["آیا","چرا","چگونه","چطور","چی","چه","کجا","کی","کیست","کدام","چند"]);
 const topic=t.filter(x=>!stop.has(x)).sort((a,b)=>b.length-a.length)[0]||null;
 return {text:n,tokens:t,intent,kind,topic};
}
function retrieve(frame){
 return knowledge.map(k=>({k,score:k.tags.reduce((s,tag)=>s+(frame.tokens.some(x=>x===tag||tag.includes(x)||x.includes(tag))?10:0),0)}))
 .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.k);
}
function reason(frame,items){
 const hit=items[0]?.text;
 if(hit)return hit;
 if(frame.kind==="why")return "برای پاسخ به «چرا» باید علت‌ها و روابط مرتبط با موضوع از دانش موتور بازیابی شوند.";
 if(frame.kind==="how")return "برای پاسخ به «چگونه» باید مراحل و وابستگی‌های مرتبط با موضوع بررسی شوند.";
 return null;
}
function respond(text){
 const frame=understand(text); const items=retrieve(frame); const conclusion=reason(frame,items);
 let answer;
 if(frame.intent==="greeting")answer="سلام! هسته زبان آماده آزمایش است.";
 else if(frame.intent==="farewell")answer="خداحافظ.";
 else if(frame.intent==="question")answer=conclusion||"سؤال را فهمیدم، اما هنوز دانش کافی برای پاسخ دقیق به آن در موتور ثبت نشده است.";
 else if(frame.intent==="command")answer="درخواست دستوری تشخیص داده شد؛ مرحله بعدی می‌تواند اتصال فرمان به ابزارهای داخلی باشد.";
 else if(frame.intent==="statement")answer="پیامت را دریافت کردم و موضوع آن را در زمینه گفتگو نگه می‌دارم.";
 else answer="لطفاً درخواستت را کمی دقیق‌تر بیان کن.";
 memory.push({role:"user",text,frame});
 memory.push({role:"engine",text:answer});
 return {answer,frame,items};
}
function add(text,cls){const d=document.createElement("div");d.className="msg "+cls;d.textContent=text;chat.appendChild(d);chat.scrollTop=chat.scrollHeight}
form.addEventListener("submit",e=>{e.preventDefault();const text=input.value.trim();if(!text)return;add(text,"user");const r=respond(text);add(r.answer,"engine");status.textContent="Engine: "+r.frame.intent+" / "+r.frame.kind+(r.frame.topic?" / topic: "+r.frame.topic:"");input.value="";input.focus()});
add("هسته آزمایشی آماده است. یک سؤال یا جمله فارسی بنویس.","engine");
