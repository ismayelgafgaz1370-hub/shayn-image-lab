const chat=document.querySelector("#chat"),form=document.querySelector("#form"),input=document.querySelector("#message"),status=document.querySelector("#status");
const memory=[];
const knowledge=[
 {text:"پایتخت ایران تهران است.",tags:["ایران","پایتخت","تهران"]},
 {text:"آب در فشار معمولی در حدود ۱۰۰ درجه سلسیوس به جوش می‌آید.",tags:["آب","جوش","دما"]},
 {text:"زمین به دور خورشید حرکت می‌کند و یک دور آن تقریباً یک سال طول می‌کشد.",tags:["زمین","خورشید","سال"]}
];

const normalize=s=>s.trim().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/\s+/g," ");
const tokenize=s=>normalize(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const conversationReplies=[
 {patterns:["خوبی","خوب هستی","حالت چطوره","حالت چطور است","چطوری","چطور هستی"],answer:"ممنون، خوبم. آماده‌ام باهات گفتگو کنم."},
 {patterns:["چه خبر","خبری هست"],answer:"فعلاً اینجا آماده‌ام باهات گفتگو کنم و درخواستت را بررسی کنم."},
 {patterns:["مرسی","ممنون","دمت گرم"],answer:"خواهش می‌کنم."}
];

function findConversation(text){
 const n=normalize(text).replace(/[؟?!.،]+$/g,"");
 return conversationReplies.find(x=>x.patterns.some(p=>n===p||n.includes(p)))||null;
}

function understand(text){
 const n=normalize(text),t=tokenize(n),set=new Set(t);
 let intent="statement";
 if(!t.length)intent="unknown";
 else if(["سلام","درود","hello","hi"].some(x=>set.has(x))&&t.length<6)intent="greeting";
 else if(["خداحافظ","بدرود","فعلا","فعلاً","bye"].some(x=>set.has(x)))intent="farewell";
 else if(findConversation(n))intent="conversation";
 else if(n.endsWith("?")||n.endsWith("؟")||["آیا","چرا","چگونه","چطور","چی","چه","کجا","کی","کیست","کدام","چند"].some(x=>set.has(x)))intent="question";
 else if(["بگو","توضیح","انجام","کن","بده","بساز","بررسی","حساب","پیدا"].some(x=>set.has(x)))intent="command";
 let kind="none";
 if(set.has("چرا"))kind="why";
 else if(set.has("چگونه")||set.has("چطور"))kind="how";
 else if(set.has("کجا"))kind="where";
 else if(set.has("کی")||set.has("چهوقت")||set.has("چه‌وقت"))kind="when";
 else if(set.has("کیست"))kind="who";
 else if(set.has("چی")||set.has("چه")||set.has("کدام")||set.has("چند"))kind="what";
 else if(set.has("آیا"))kind="yes_no";
 const stop=new Set(["آیا","چرا","چگونه","چطور","چی","چه","کجا","کی","کیست","کدام","چند"]);
 const topic=t.filter(x=>!stop.has(x)).sort((a,b)=>b.length-a.length)[0]||null;
 return{tokens:t,intent,kind,topic};
}

function retrieve(frame){
 return knowledge
  .map(k=>({k,score:k.tags.reduce((s,tag)=>s+(frame.tokens.some(x=>x===tag||tag.includes(x)||x.includes(tag))?1:0),0)}))
  .filter(x=>x.score>0)
  .sort((a,b)=>b.score-a.score)
  .map(x=>x.k);
}

function respond(text){
 const frame=understand(text),items=retrieve(frame),conversation=findConversation(text);
 let answer;
 if(frame.intent==="greeting")answer="سلام! آماده‌ام باهات گفتگو کنم.";
 else if(frame.intent==="farewell")answer="خداحافظ! هر وقت خواستی ادامه می‌دهیم.";
 else if(conversation)answer=conversation.answer;
 else if(items[0])answer=items[0].text;
 else if(frame.kind==="why")answer="برای پاسخ به «چرا» باید علت‌ها و روابط مرتبط با موضوع را بررسی کنم.";
 else if(frame.kind==="how")answer="برای پاسخ به «چگونه» باید مراحل و وابستگی‌های مرتبط با موضوع را بررسی کنم.";
 else if(frame.intent==="command")answer="درخواستت را فهمیدم. مسیر مناسب برای اجرای آن باید در هسته انتخاب شود.";
 else if(frame.intent==="question")answer="سؤالت را فهمیدم، اما هنوز دانش مرتبط با آن در این نسخه ثبت نشده است.";
 else if(frame.intent==="statement")answer="متوجه شدم. این پیام به عنوان زمینه گفتگو در حافظه موقت نگه داشته شد.";
 else answer="لطفاً پیامت را کمی دقیق‌تر بنویس.";
 memory.push({role:"user",text,frame},{role:"engine",text:answer});
 return{answer,frame};
}

function add(text,cls){
 const d=document.createElement("div");
 d.className="msg "+cls;
 d.textContent=text;
 chat.appendChild(d);
 chat.scrollTop=chat.scrollHeight;
}

form.addEventListener("submit",e=>{
 e.preventDefault();
 const text=input.value.trim();
 if(!text)return;
 add(text,"user");
 const r=respond(text);
 add(r.answer,"engine");
 status.textContent="هسته: "+r.frame.intent+(r.frame.kind!=="none"?" / "+r.frame.kind:"")+(r.frame.topic?" / "+r.frame.topic:"");
 input.value="";
 input.focus();
});

add("سلام! اینجا می‌توانی مستقیماً با نمونه اولیه هسته زبان هوشمند گفتگو کنی.","engine");
input.focus();
