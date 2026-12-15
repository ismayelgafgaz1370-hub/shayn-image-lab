const chat=document.querySelector("#chat"),form=document.querySelector("#form"),input=document.querySelector("#message"),status=document.querySelector("#status");
const memory=[];
const knowledge=[
 {text:"پایتخت ایران تهران است.",tags:["ایران","پایتخت","تهران"]},
 {text:"آب در فشار معمولی در حدود ۱۰۰ درجه سلسیوس به جوش می‌آید.",tags:["آب","جوش","دما"]},
 {text:"زمین به دور خورشید حرکت می‌کند و یک دور آن تقریباً یک سال طول می‌کشد.",tags:["زمین","خورشید","سال"]}
];

const vocabularySeeds = `
آب هوا زمین خورشید ماه ستاره آسمان دریا رودخانه کوه جنگل درخت گل گیاه خاک سنگ آتش باد باران برف ابر نور تاریکی گرما سرما بهار تابستان پاییز زمستان روز شب صبح عصر زمان سال هفته امروز فردا دیروز ساعت دقیقه ثانیه انسان آدم کودک جوان بزرگسال زن مرد خانواده پدر مادر برادر خواهر دوست همکار معلم دانش‌آموز پزشک مهندس کارگر مدیر نویسنده هنرمند دانشمند شهر روستا کشور جهان ایران تهران خانه اتاق مدرسه دانشگاه بیمارستان فروشگاه بازار اداره شرکت کارخانه خیابان جاده خودرو ماشین اتوبوس قطار هواپیما کشتی دوچرخه موتور تلفن رایانه گوشی اینترنت شبکه پیام نامه کتاب دفتر کاغذ قلم مداد تصویر عکس فیلم موسیقی صدا زبان واژه جمله متن داستان شعر خبر سؤال پاسخ نظر فکر ایده مفهوم معنی دلیل علت نتیجه مشکل راه حل هدف برنامه کار شغل پول قیمت خرید فروش کالا محصول خدمت غذا نان برنج گوشت مرغ ماهی سبزی میوه سیب پرتقال موز انگور چای قهوه شیر آبمیوه صبحانه ناهار شام سلامت بیماری دارو درمان بدن سر قلب مغز چشم گوش دست پا خون پوست نفس خواب زندگی مرگ تولد عشق دوست داشتن شادی غم ترس امید خشم آرامش اعتماد احترام آزادی عدالت قانون حق مسئولیت امنیت قدرت دولت حکومت جامعه فرهنگ تاریخ علم دانش آموزش پژوهش آزمایش فناوری انرژی برق آب‌وهوا اقتصاد تجارت بانک حساب سیاست هنر ادبیات فلسفه ریاضی فیزیک شیمی زیست‌شناسی جغرافیا روان‌شناسی مهارت تجربه حافظه یادگیری تمرین آزمون تصمیم انتخاب تغییر رشد توسعه ساختن خراب کردن باز کردن بستن رفتن آمدن دیدن شنیدن گفتن نوشتن خواندن خوردن نوشیدن خوابیدن بیدار شدن نشستن ایستادن دویدن ساختار سیستم بخش مرکز اطراف داخل خارج بالا پایین چپ راست نزدیک دور اول آخر جدید قدیمی بزرگ کوچک زیاد کم خوب بد سریع آهسته ساده سخت آسان مهم لازم ممکن واقعی درست غلط
`.trim().split(/\\s+/).filter(Boolean);

const vocabulary = [];
const seenWords = new Set();
const forms = ["", "‌ها", "‌ی", "‌مند", "‌دار", "‌محور"];
for (const root of vocabularySeeds) {
  for (const suffix of forms) {
    const word = root + suffix;
    if (!seenWords.has(word)) {
      seenWords.add(word);
      vocabulary.push({word, root});
    }
    if (vocabulary.length >= 1000) break;
  }
  if (vocabulary.length >= 1000) break;
}
const vocabularyIndex = new Map(vocabulary.map(x => [x.word, x.root]));

const definitions = {
  "کتاب":"اثر نوشتاری یا چاپی برای انتقال اطلاعات، دانش یا داستان.",
  "دانش":"مجموعه اطلاعات و آگاهی‌هایی که از یادگیری، تجربه یا پژوهش به دست می‌آید.",
  "علم":"شناخت منظم و قابل بررسی درباره پدیده‌ها و روابط میان آن‌ها.",
  "زبان":"سامانه‌ای از واژه‌ها و قواعد برای ارتباط و بیان اندیشه.",
  "حافظه":"توانایی نگهداری و بازیابی اطلاعات و تجربه‌ها.",
  "فکر":"فرایند ذهنی بررسی، ترکیب یا ارزیابی اطلاعات و ایده‌ها.",
  "ایده":"یک تصور یا پیشنهاد ذهنی برای توضیح، ساختن یا انجام کاری.",
  "هدف":"نتیجه یا مقصدی که فرد یا سیستم برای رسیدن به آن تلاش می‌کند.",
  "سؤال":"درخواستی برای دریافت اطلاعات، توضیح یا تصمیم.",
  "پاسخ":"اطلاعات یا توضیحی که در واکنش به یک سؤال یا درخواست ارائه می‌شود.",
  "دلیل":"عامل یا توضیحی که چرایی یک رویداد یا تصمیم را بیان می‌کند.",
  "نتیجه":"پیامد یا حاصل یک رویداد، فرایند یا استدلال.",
  "سیستم":"مجموعه‌ای از اجزای مرتبط که با همکاری یکدیگر یک کار یا فرایند را انجام می‌دهند.",
  "رایانه":"دستگاهی برای پردازش، ذخیره و انتقال اطلاعات.",
  "اینترنت":"شبکه‌ای جهانی از شبکه‌های به‌هم‌پیوسته برای تبادل اطلاعات و خدمات.",
  "انسان":"موجودی دارای توانایی‌های زیستی، شناختی، اجتماعی و زبانی.",
  "خانه":"محل زندگی و سکونت یک فرد یا خانواده.",
  "مدرسه":"محیطی برای آموزش و یادگیری سازمان‌یافته.",
  "دانشگاه":"مرکز آموزش عالی و پژوهش در رشته‌های مختلف.",
  "پول":"وسیله‌ای برای سنجش ارزش و مبادله کالا و خدمات.",
  "زمان":"مقیاسی برای ترتیب و فاصله میان رویدادها.",
  "زمین":"سیاره‌ای که انسان روی آن زندگی می‌کند و به دور خورشید می‌گردد.",
  "خورشید":"ستاره‌ای که مرکز منظومه شمسی و منبع اصلی نور و انرژی زمین است.",
  "آب":"ماده‌ای ضروری برای زندگی که از هیدروژن و اکسیژن تشکیل شده است.",
  "سلامت":"وضعیتی که در آن بدن و ذهن در شرایط مناسب عملکردی قرار دارند.",
  "بیماری":"اختلال یا وضعیت نامطلوبی که عملکرد طبیعی بدن یا ذهن را تغییر می‌دهد.",
  "دوست":"فردی که با شخص دیگر رابطه‌ای مبتنی بر صمیمیت و اعتماد دارد.",
  "عشق":"احساس عمیق علاقه، دلبستگی و توجه به فرد، موجود یا موضوعی دیگر."
};
\nconst normalize=s=>s.trim().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/\s+/g," ");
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
 const knowledgeHits=knowledge
  .map(k=>({k,score:k.tags.reduce((s,tag)=>s+(frame.tokens.some(x=>x===tag||tag.includes(x)||x.includes(tag))?1:0),0)}))
  .filter(x=>x.score>0)
  .sort((a,b)=>b.score-a.score)
  .map(x=>x.k);
 const vocabularyHits=frame.tokens
  .map(x=>vocabularyIndex.get(x))
  .filter(Boolean);
 return {knowledgeHits,vocabularyHits};
}

function respond(text){
 const frame=understand(text),retrieved=retrieve(frame),conversation=findConversation(text);
 const definitionKey=frame.tokens.find(x=>definitions[x]);
 let answer;
 if(frame.intent==="greeting")answer="سلام! آماده‌ام باهات گفتگو کنم.";
 else if(frame.intent==="farewell")answer="خداحافظ! هر وقت خواستی ادامه می‌دهیم.";
 else if(conversation)answer=conversation.answer;
 else if(definitionKey)answer=definitions[definitionKey];
 else if(retrieved.knowledgeHits[0])answer=retrieved.knowledgeHits[0].text;
 else if(frame.kind==="why")answer="برای پاسخ به «چرا» باید علت‌ها و روابط مرتبط با موضوع را بررسی کنم.";
 else if(frame.kind==="how")answer="برای پاسخ به «چگونه» باید مراحل و وابستگی‌های مرتبط با موضوع را بررسی کنم.";
 else if(frame.intent==="command")answer="درخواستت را فهمیدم. مسیر مناسب برای اجرای آن باید در هسته انتخاب شود.";
 else if(frame.intent==="question")answer=retrieved.vocabularyHits.length?"واژه‌های مرتبط با این سؤال را شناختم، اما تعریف یا دانش کافی برای پاسخ کامل هنوز ثبت نشده است.":"سؤالت را فهمیدم، اما هنوز دانش مرتبط با آن در این نسخه ثبت نشده است.";
 else if(frame.intent==="statement")answer="متوجه شدم. این پیام به عنوان زمینه گفتگو در حافظه موقت نگه داشته شد.";
 else answer="لطفاً پیامت را کمی دقیق‌تر بنویس.";
 memory.push({role:"user",text,frame},{role:"engine",text:answer});
 return{answer,frame,vocabularySize:vocabulary.length};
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
