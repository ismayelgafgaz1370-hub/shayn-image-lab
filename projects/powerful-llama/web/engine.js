const chat=document.querySelector("#chat"),form=document.querySelector("#form"),input=document.querySelector("#message"),status=document.querySelector("#status");
const memory=[];
const conversationStyle={
  register:"neutral",
  warmth:0,
  emoji:0,
  humor:0,
  brevity:"normal",
  address:"none"
};

function updateConversationStyle(text){
  const n=normalize(text);
  const casual=/(داداش|داش|رفیق|عشقم|نفسم|گلم|جونم|جانم|عزیزم|لوکی|گلم|دمت گرم|فدات|مرسی|خوبه|خوبی|چخبر|چه خبرا)/.test(n);
  const formal=/(لطفاً|خواهشمندم|می‌فرمایید|بفرمایید|سپاسگزارم|احتراماً|درخواست دارم|ممکن است)/.test(n);
  const warm=/(عشقم|نفسم|گلم|جونم|جانم|عزیزم|فدات|قربونت|لوکی)/.test(n);
  const funny=/(😂|🤣|😄|😅|خخ|هه|شوخی|باحال|خفن)/.test(text);
  const emojiCount=(text.match(/[\u{1F300}-\u{1FAFF}]/gu)||[]).length;
  if(casual) conversationStyle.register="casual";
  else if(formal) conversationStyle.register="formal";
  if(warm) conversationStyle.warmth=Math.min(3,conversationStyle.warmth+1);
  if(funny) conversationStyle.humor=Math.min(2,conversationStyle.humor+1);
  if(emojiCount) conversationStyle.emoji=Math.min(2,conversationStyle.emoji+1);
  if(text.length<18) conversationStyle.brevity="short";
  else if(text.length>90) conversationStyle.brevity="detailed";
  if(warm) conversationStyle.address="warm";
  else if(casual) conversationStyle.address="casual";
}

function adaptReply(answer){
  if(!answer) return answer;
  answer=answer.replace(/(?:متوجه شدم؛|متوجه شدم که|پیامت را در ارتباط با).{0,180}(?:حافظه|ذخیره|ثبتش کردم|نگه می‌دارم|در زمینه گفتگو).*/g,"").trim();
  if(!answer) answer="بگو داش، گوش می‌دم.";
  let out=answer;
  if(conversationStyle.register==="casual"){
    const replacements=[
      [/اگر بخوای/g,"اگه بخوای"],
      [/اگر خواستی/g,"اگه خواستی"],
      [/اگر دوست داری/g,"اگه دوست داری"],
      [/اگر می‌خواهی/g,"اگه می‌خوای"],
      [/می‌توانم/g,"می‌تونم"],
      [/می‌تونیم/g,"می‌تونیم"],
      [/می‌توانیم/g,"می‌تونیم"],
      [/می‌گویم/g,"می‌گم"],
      [/می‌گویی/g,"می‌گی"],
      [/درباره/g,"راجع به"],
      [/برای پاسخ دقیق/g,"برای اینکه دقیق جواب بدم"],
      [/لطفاً/g,"لطفاً"]
    ];
    for(const [a,b] of replacements) out=out.replace(a,b);
  }
  if(conversationStyle.register==="formal"){
    out=out.replace(/اگه/g,"اگر").replace(/می‌تونم/g,"می‌توانم").replace(/می‌تونیم/g,"می‌توانیم").replace(/می‌گی/g,"می‌گویید").replace(/می‌گم/g,"می‌گویم").replace(/راجع به/g,"درباره");
  }
  if(conversationStyle.brevity==="short" && out.length>150){
    const parts=out.split(/[.!؟]/).map(x=>x.trim()).filter(Boolean);
    if(parts.length>1) out=parts.slice(0,2).join("؛ ")+"؟";
  }
  if(conversationStyle.warmth>=2 && conversationStyle.register==="casual" && !/[❤️😊😄]/.test(out) && !/متأسفم|نگران/.test(out)){
    out+=" ❤️";
  }
  if(conversationStyle.emoji>=1 && conversationStyle.register==="casual" && !/[❤️😊😄😂]/.test(out) && conversationStyle.warmth===0){
    out+=" 😊";
  }
  return out;
}

const knowledge=[
 {text:"پایتخت ایران تهران است.",tags:["ایران","پایتخت","تهران"]},
 {text:"آب در فشار معمولی در حدود ۱۰۰ درجه سلسیوس به جوش می‌آید.",tags:["آب","جوش","دما"]},
 {text:"زمین به دور خورشید حرکت می‌کند و یک دور آن تقریباً یک سال طول می‌کشد.",tags:["زمین","خورشید","سال"]}
];

const vocabularySeeds = `
آب هوا زمین خورشید ماه ستاره آسمان دریا رودخانه کوه جنگل درخت گل گیاه خاک سنگ آتش باد باران برف ابر نور تاریکی گرما سرما بهار تابستان پاییز زمستان روز شب صبح عصر زمان سال هفته امروز فردا دیروز ساعت دقیقه ثانیه انسان آدم کودک جوان بزرگسال زن مرد خانواده پدر مادر برادر خواهر دوست همکار معلم دانش‌آموز پزشک مهندس کارگر مدیر نویسنده هنرمند دانشمند شهر روستا کشور جهان ایران تهران خانه اتاق مدرسه دانشگاه بیمارستان فروشگاه بازار اداره شرکت کارخانه خیابان جاده خودرو ماشین اتوبوس قطار هواپیما کشتی دوچرخه موتور تلفن رایانه گوشی اینترنت شبکه پیام نامه کتاب دفتر کاغذ قلم مداد تصویر عکس فیلم موسیقی صدا زبان واژه جمله متن داستان شعر خبر سؤال پاسخ نظر فکر ایده مفهوم معنی دلیل علت نتیجه مشکل راه حل هدف برنامه کار شغل پول قیمت خرید فروش کالا محصول خدمت غذا نان برنج گوشت مرغ ماهی سبزی میوه سیب پرتقال موز انگور چای قهوه شیر آبمیوه صبحانه ناهار شام سلامت بیماری دارو درمان بدن سر قلب مغز چشم گوش دست پا خون پوست نفس خواب زندگی مرگ تولد عشق دوست داشتن شادی غم ترس امید خشم آرامش اعتماد احترام آزادی عدالت قانون حق مسئولیت امنیت قدرت دولت حکومت جامعه فرهنگ تاریخ علم دانش آموزش پژوهش آزمایش فناوری انرژی برق آب‌وهوا اقتصاد تجارت بانک حساب سیاست هنر ادبیات فلسفه ریاضی فیزیک شیمی زیست‌شناسی جغرافیا روان‌شناسی مهارت تجربه حافظه یادگیری تمرین آزمون تصمیم انتخاب تغییر رشد توسعه ساختن خراب کردن باز کردن بستن رفتن آمدن دیدن شنیدن گفتن نوشتن خواندن خوردن نوشیدن خوابیدن بیدار شدن نشستن ایستادن دویدن ساختار سیستم بخش مرکز اطراف داخل خارج بالا پایین چپ راست نزدیک دور اول آخر جدید قدیمی بزرگ کوچک زیاد کم خوب بد سریع آهسته ساده سخت آسان مهم لازم ممکن واقعی درست غلط
`.trim().split(/\s+/).filter(Boolean);



const colloquialSeeds = `
آره اره نه نه‌نه باشه خب خوبه خوب بد نیست عالی خیلی خیلی‌خوب اوکی اوکیه باشه‌باشه حتماً حتما حتماً نه‌بابا آخه یعنی چی چیه چی شد چی میگی چی‌میگی مگه مگه‌نه مگه‌می‌شه چرا خب چراکه نه چطوری خوبی خوبین حالت حالت‌چطوره چطوره چطوریه چه‌خبر چه‌خبره خبری خبرها خبر‌چیه کجایی کجایی‌الان کجا هستی کجا‌رفتی کجا‌می‌ری کی میای کی‌میای کی‌رسیدی کی‌می‌رسی چی‌کار می‌کنی چیکار می‌کنی چه‌کار می‌کنی چیکار داری چی‌داری چی‌می‌خوای چی‌می‌خوایم چی‌می‌خواد می‌خوام می‌خوامش نمی‌خوام می‌خای می‌خوای می‌خایم می‌خوایم می‌خواد نمی‌خواد دارم داری داره داریم دارید دارن بودم بودی بود بودیم بودن شدم شدی شد شدیم شدن می‌شه میشه نمی‌شه نمیشه می‌تونم میتونم نمی‌تونم نمیتونم می‌تونی میتونی می‌تونه میتونه می‌تونیم میتونیم می‌تونید میتونید می‌تونن میتونن بیا بیای بیاین برو بره بریم بریم‌دیگه بزن بگو بگم بگو‌دیگه بگید بگیر بگیری بگیرش بده بده‌من بده‌ش بفرست فرستادم فرستادی دیدم دیدی دیدمش ببین ببینم ببینید شنیدم شنیدی شنیدم گفتم گفتی گفت گفتیم گفتن میگم میگی میگه میگن می‌دونم میدونم می‌دونی میدونی می‌دونه می‌دونیم نمیدونم نمی‌دونم فهمیدم فهمیدی فهمیدم نفهمیدم یادم رفت یادم‌نیست یادته یادته‌چی شد یادم‌اومد یادش‌رفته صبر کن وایسا وایسید یکم یه‌کم یه کم یه‌ذره یه ذره اصلاً اصلا ابداً ابدن واقعاً واقعا جدی جدی‌میگی جدی؟ شوخی شوخی‌کردم شوخی‌میکنی شوخی‌نکن خسته‌ام خستم خوابم‌میاد گرسنمه تشنمه حوصله ندارم حوصله‌م‌نیست حال ندارم حال‌ندارم عجله دارم وقت ندارم وقت‌دارم دیر شده زوده زود باش دیر نکن منتظر باش منتظرم صبرم کن راه بیفت راه‌بیفتیم رسیدم رسیدی رسیدیم رسیدن می‌رسم می‌رسم‌الان برمی‌گردم برگرد برگردیم برو جلو بیا جلو عقب برو عقب کنار بکش ولش کن ولش ولش‌کن بی‌خیال بیخیال مهم نیست مهمه مهم نیستش فرقی نداره فرق داره چه‌فرقی داره هرچی هر‌چی هرطور هرجور هرکدوم یکی دوتا چندتا یه‌چیزی یه‌نفر هیچ‌کس همه‌چی هیچی چیزی کسی خودم خودت خودش خودمون خودتون خودشون من تو اون این ما شما اونا ایشون طرف رفیق رفیقم رفیقت رفیق‌هام دوست رفیق‌باز داداش آبجی آقا خانم بچه بابا مامان عمو دایی خاله عمه پسر دختر همسر شوهر زن
دمت گرم مرسی ممنون ممنونم قربونت لطف داری خواهش میکنم خواهش‌می‌کنم قابلی نداره سلامت باشی زنده باشی خدا‌نگهدار فعلاً فعلا خدافظ خداحافظ بدرود سلام سلامتی سلام‌علیک سلام‌علیکُم صبح‌به‌خیر شب‌بخیر روز‌بخیر خسته‌نباشی خسته‌نباشید خوش‌اومدی خوش‌اومدین مبارکه مبارک باشه تبریک میگم تسلیت میگم ببخشید ببخش منو معذرت می‌خوام معذرت‌می‌خوام شرمنده شرمندم ببخشید‌دیگه اشکال نداره ایرادی نداره بیخیال
پول نقد کارت کارت‌به‌کارت واریز برداشت حساب موجودی قیمت چنده چند‌درمیاد گرونه ارزونه مفت گرون‌تر ارزون‌تر تخفیف تخفیف‌داره حراج خرید کردم می‌خرم بخر بخرش بفروش فروختم سفارش سفارش‌دادم ارسال ارسال‌شده رسید مرسوله بسته آدرس شماره تماس زنگ بزن زنگ‌بزن پیام بده پیام‌دادم جواب بده جواب‌داد جواب نداد آنلاین آفلاین نت اینترنت وای‌فای وایفای شارژ باتری گوشی موبایل لپتاپ کامپیوتر برنامه اپ اپلیکیشن سایت لینک رمز پسورد کد اکانت حساب کاربری ورود خروج لاگین ثبت‌نام نصب حذف پاک کن باز کن ببند روشن خاموش روشنش کن خاموشش کن
کار دارم سرم شلوغه بیکارم مشغولم وقت دارم وقت ندارم گیرم گرفتاری دردسر مشکل خراب خرابه درست درستش کن اوکی شد حل شد نشد جواب داد جواب نداد کار کرد کار نکرد هنگ کرد هنگه گیر کرد قطع شد وصل شد وصل نمیشه قطع و وصل کند شده سریع شده عالیه افتضاحه داغونه بدک نیست معمولیه توپ خفنه باحاله جالبه عجیب غریبه باورنکردنی عجیبه مسخره‌ست خنده‌داره بامزه‌ست باحال باحال‌تر جذابه خسته‌کننده حوصله‌سربر
بخور بخورم خوردی خوردیم می‌خورم می‌خوری می‌خوره غذا چایی چای قهوه صبحونه ناهار شام گرسنه تشنه سیر شدم سیرم خوشمزه خوش‌مزه بد مزه بد‌مزه تنده شیرینه شور تلخه داغه سرده گرم سرد نوش جون نوش‌جان
میام میای میاد میایم میاین میان رفتم رفتی رفت رفتیم رفتن میرم میری میره میریم میرن اومدم اومدی اومد اومدیم اومدن میام میای میاد نشستم نشستی نشست نشستیم نشستند می‌شینم میشینی می‌شینه وایسادم وایسادی وایستاد ایستادم ایستادی دویدم دویدی افتادم افتادی گرفتم گرفتی گرفت دادم دادی داد گرفتم گرفتم گذاشتم گذاشتی گذاشت برداشتم برداشتی آوردم آوردی بردم بردی
فکر کنم فکر‌نکنم شاید احتمالاً احتمالا حتماً معلومه معلوم‌نیست نمیدونم شاید‌هم درست میگی راست میگی راستش دروغه شوخی‌بود جدی‌بود باورم‌شد باورم‌نشد به‌نظرم به نظرم حس می‌کنم احساس می‌کنم یادمه یادم‌نیست فکرش‌رو‌بکن بی‌خیالش ولش‌بابا بابا‌ولش
خوشحالم خوشحال ناراحتم ناراحتم عصبانیم عصبانی نگرانم نگرانی می‌ترسم ترسیدم می‌ترسم دوست دارم دوستت دارم دوستش دارم متنفرم عاشقشم حال‌خوب حال‌بد حالم خوبه حالم بده دلم می‌خواد دلم‌نمی‌خواد دلم‌تنگه دلم‌تنگ‌شده دلم‌قرصه خیالم راحته خیالم‌راحت‌شد خیالم‌راحت‌نیست نگران نباش نگران‌نباش نترس آروم باش آروم آرومم کن کمکم کن کمک لازم دارم کمک می‌خوام کمکم‌می‌کنی
`.trim().split(/\s+/).filter(Boolean);

const colloquialVocabulary = [...colloquialSeeds];
const vocabulary = [];
const seenWords = new Set();
const forms = ["", "‌ها", "‌ی", "‌مند", "‌دار", "‌محور"];
for (const root of [...vocabularySeeds, ...colloquialVocabulary]) {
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

const typoMap={
 "ثطری":"طوری","چطثری":"چطوری","چطوریی":"چطوری","چطوري":"چطوری",
 "چیکار":"چیکار","چکار":"چیکار","چیکارا":"چیکار",
 "میکنی":"می‌کنی","ميکنی":"می‌کنی","میکنم":"می‌کنم","میکنه":"می‌کنه",
 "خوبیی":"خوبی","خوبين":"خوبین","حالتچطوره":"حالت چطوره"
};
const normalize=s=>{
 let n=s.trim().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/ـ/g,"").replace(/\s+/g," ");
 for(const [a,b] of Object.entries(typoMap)) n=n.replaceAll(a,b);
 return n;
};
const tokenize=s=>normalize(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const intentPhrases=[];
function matchIntentPhrase(text){ return null; }

const addressLexicon=new Set(["عشقم","نفسم","جانم","عزیزم","عمرم","زندگیم","گلم","ماهم","ماه‌من","دلبرم","دل‌من","جونم","جونی","داداش","داش","رفیق","رفیقم","آبجی","بچه‌جون","عزیز"]);
const isAddressToken=token=>addressLexicon.has(token);
const extractAddressTokens=frame=>frame.tokens.filter(isAddressToken);

const conversationReplies=[
 {patterns:["خوبی","خوب هستی","حالت چطوره","حالت چطور است","چطوری","چطور هستی"],answers:["ممنون داش، خوبم. تو چطوری؟","خوبم رفیق؛ مرسی که پرسیدی. خودت خوبی؟","خوبم و آماده‌ام باهات حرف بزنم. تو چه خبر؟"]},
 {patterns:["چه خبر","خبری هست"],answers:["فعلاً خبر خاصی ندارم؛ تو چه خبر؟","همه‌چیز آماده است برای گفتگو. تو چه خبر داری؟","فعلاً اینجام و گوش می‌دم؛ چه خبر از تو؟"]},
 {patterns:["مرسی","ممنون","دمت گرم"],answers:["خواهش می‌کنم.","قربانت، خوشحالم که کمک کردم.","خواهش می‌کنم رفیق."]}
];

const healthPatterns=[
 {state:"pain",patterns:[/دلم\\s+(?:خیلی\\s+|یکم\\s+|یه\\s+)?درد\\s*(?:می ?کنه|میکنه|می ?کرد|میکرد|کرده|داره)/,/درد\\s+(?:دارم|داره|داشت|داشتم)/,/(?:سرم|شکمم|دستم|پام|قلبم|گردنم|کمرم|گوشم|چشمم)\\s+(?:درد\\s*می ?کنه|درد\\s*میکنه|درد\\s*می ?کرد|درد\\s*داره|درد\\s*دارم)/],answer:"متوجه شدم که از درد بدنی حرف می‌زنی. اگر درد ادامه دارد یا شدید است، بهتر است آن را جدی بگیری؛ اگر خواستی بگو کجایت درد می‌کند و از کی شروع شده."},
 {state:"sleep",patterns:[/خوابم\\s*(?:نمی ?بره|نمیبره)/,/خواب\\s+ندارم/],answer:"متوجه شدم که درباره خواب مشکل داری. اگر خواستی بگو از کی شروع شده و چه حالتی داری."}
];

function matchHealthState(text){
 const n=cleanSemanticText(text);
 for(const item of healthPatterns){
  if(item.patterns.some(p=>p.test(n))) return item;
 }
 return null;
}

const emotionalPatterns=[
 {state:"sad",patterns:["ناراحتم","ناراحتی","ناراحنه","حالم بده","حالم بد است","حالم خوب نیست","خوشحال نیستم","غمگینم","دلم گرفته","دلم گرفته است"],answers:["متأسفم که حالت خوب نیست. اگر دوست داری بگو چی شده؛ گوش می‌دم.","می‌فهمم؛ ناراحتی سخته. اگه خواستی درباره‌اش حرف بزنیم، من گوش می‌دم.","متأسفم که امشب حالت خوب نیست. دوست داری بگی چی ناراحتت کرده؟"]},
 {state:"happy",patterns:["خوشحالم","خوشحالی","حالم خوبه","حالم خوب است","خیلی خوشحالم","راضی‌ام","راضی هستم"],answers:["چه خوب! خوشحالم که حالت خوبه. چی باعث شده خوشحال باشی؟","عالیه! 😄 چه اتفاق خوبی افتاده؟","چه خبر خوبی! دوست داری برام تعریف کنی چی خوشحالت کرده؟"]},
 {state:"angry",patterns:["عصبانی‌ام","عصبانی ام","عصبانی‌ام","عصبانی هستم","کلافه‌ام","کلافه ام","حرصم گرفته"],answers:["می‌فهمم؛ عصبانیت می‌تونه خیلی سنگین باشه. اگه دوست داری بگو چی عصبانی‌ات کرده.","حق داری ناراحت یا عصبانی باشی. می‌خوای درباره چیزی که اتفاق افتاده حرف بزنیم؟"]},
 {state:"worried",patterns:["نگرانم","نگران هستم","استرس دارم","می‌ترسم","می ترسم","دلشوره دارم","نگرانم کرده"],answers:["می‌فهمم که نگرانی. اگر دوست داری بگو نگرانی‌ات درباره چیه تا با هم بررسیش کنیم.","نگران بودن طبیعیه. بگو چی ذهنت رو درگیر کرده؛ با هم نگاهش می‌کنیم."]}
];

function matchEmotionalState(text){
 const n=normalize(text).replace(/[؟?!.،]+/g,"");
 for(const item of emotionalPatterns){
  if(item.patterns.some(p=>n===p||n.includes(p))) return item;
 }
 return null;
}

function variedAnswer(item){
 const answers=item.answers||[item.answer];
 if(!answers.length)return "";
 const previous=memory.slice(-8).filter(x=>x.role==="engine").map(x=>x.text);
 const unused=answers.filter(x=>!previous.includes(x));
 const pool=unused.length?unused:answers;
 return pool[Math.floor(Math.random()*pool.length)];
}

const semanticPatterns=[
 {intent:"desire",type:"desire"},
 {intent:"emotion",type:"emotion"}
];

// Semantic frame: instead of matching a list of complete sentences, the engine
// extracts the speaker's intention, modality, action/state and target from the
// sentence. This lets unseen sentences with the same grammatical structure work too.
function cleanSemanticText(text){
 return normalize(text).replace(/[؟?!.،]+/g," ").replace(/\s+/g," ").trim();
}

// ===== Semantic Understanding Core =====
// The goal is to represent meaning, not memorize complete sentences.
const semanticLexicon={
  time:{
    past:["دیشب","دیروز","قبلا","قبل","پیش","صبح","ظهر","عصر","شب"],
    present:["امروز","الان","امشب","این لحظه","فعلا","فعلاً"],
    future:["فردا","بعدا","بعداً","بعد","پسفردا"]
  },
  stateVerbs:["بود","هست","شد","شدم","دارم","داره","داشت","داشتم","می‌شود","میشه","می‌کرد","می‌کنه","می‌کردم"],
  relationWords:["من","تو","اون","او","این","آن","ما","شما","اونا","آنها"],
  body:["سر","شکم","دل","دست","پا","قلب","کمر","گردن","چشم","گوش","گلو","سینه"],
  sensation:["درد","دردناک","تب","سرگیجه","تهوع","خستگی","گرسنگی","تشنگی","خواب"],
  emotion:["ناراحت","خوشحال","عصبانی","نگران","ترسیده","غمگین","آروم","مضطرب"],
  actions:["رفتن","آمدن","خوردن","خوابیدن","دیدن","گفتن","شنیدن","کار کردن","حرف زدن","صحبت کردن"]
};

function semanticConcepts(n){
  const concepts=[];
  const add=(type,value)=>{ if(!concepts.some(x=>x.type===type&&x.value===value)) concepts.push({type,value}); };
  for(const x of semanticLexicon.time.past)if(n.includes(x))add("time","past");
  for(const x of semanticLexicon.time.present)if(n.includes(x))add("time","present");
  for(const x of semanticLexicon.time.future)if(n.includes(x))add("time","future");
  for(const x of semanticLexicon.body)if(n.includes(x))add("body",x);
  for(const x of semanticLexicon.sensation)if(n.includes(x))add("sensation",x);
  for(const x of semanticLexicon.emotion)if(n.includes(x))add("emotion",x);
  return concepts;
}

function buildMeaning(text){
  const n=cleanSemanticText(text);
  const tokens=tokenize(n);
  const concepts=semanticConcepts(n);
  const meaning={raw:text,normalized:n,tokens,concepts,act:null,state:null,topic:null,time:null,polarity:"affirmative",modality:null,references:[],confidence:0};

  if(/(?:نمی|نیست|نبود|ندارم|نداره|نمیشه|نمی‌شه|نکردم|نکرد|نخوابیدم|نخوابید)/.test(n)) meaning.polarity="negative";
  if(/(?:می‌خوام|میخوام|دلم می‌خواد|دوست دارم|نیاز دارم)/.test(n)) meaning.modality="desire";
  if(/(?:میشه|می‌شه|میتونی|می‌تونی|لطفا|لطفاً)/.test(n)) meaning.modality="request";

  const body=concepts.find(x=>x.type==="body"), sensation=concepts.find(x=>x.type==="sensation");
  const emotion=concepts.find(x=>x.type==="emotion"), time=concepts.find(x=>x.type==="time");
  if(body) meaning.topic=body.value;
  if(time) meaning.time=time.value;
  const temporalWord=n.match(/(?:^|\s)(پریشب|دیشب|دیروز|امروز|امشب|الان|فردا|پسفردا)(?=\s|$)/);
  if(temporalWord) meaning.time=temporalWord[1];

  const pain=/(?:درد|دردم|دردناک)/.test(n);
  const sleep=/(?:خواب|خوابید|خوابم|خوابیدن)/.test(n) && /(?:نمی|نخواب|ندارم|نداشتم|نتونستم|نتوانستم|بد|کم|کافی نیست|کافی نبود)/.test(n);
  const unwell=/(?:حالم|حال من|وضعم|وضع من).*(?:خوب نیست|خوب نبود|بد بود|خوب نبوده)/.test(n);
  const well=/(?:حالم|حال من|وضعم|وضع من).*(?:خوبه|خوب است|خوبم|خوب بود)/.test(n);

  if(pain){
    meaning.act="experience"; meaning.state={type:"physical_state",value:"pain",target:body?.value||(/دل|شکم/.test(n)?"abdomen":null)}; meaning.confidence+=3;
  } else if(sleep){
    meaning.act="experience"; meaning.state={type:"physical_state",value:"sleep_problem",target:"sleep"}; meaning.confidence+=3;
  } else if(unwell){
    meaning.act="experience"; meaning.state={type:"wellbeing_state",value:"unwell"}; meaning.confidence+=3;
  } else if(well){
    meaning.act="experience"; meaning.state={type:"wellbeing_state",value:"well"}; meaning.confidence+=3;
  } else if(sensation){
    meaning.act="experience"; meaning.state={type:"physical_state",value:sensation.value,target:body?.value||null}; meaning.confidence+=2;
  } else if(emotion){
    meaning.act="experience"; meaning.state={type:"emotional_state",value:emotion.value}; meaning.confidence+=2;
  } else if(/(?:رفتم|می‌رم|میرم|اومدم|میام|آمدم|خوابیدم|می‌خوابم|خوردم|می‌خورم|نوشیدم|می‌نوشم)/.test(n)){
    meaning.act="action"; meaning.confidence+=1;
  }

  if(/(?:^|\s)(?:چی|چه|چیه|چرا|چطور|چجوری|کجا|کی|چه کسی|آیا|مگه|مگر)(?:\s|$)/.test(n)){
    meaning.act="question"; meaning.modality="question"; meaning.confidence+=2;
    meaning.references.push({type:"active_context",scope:"conversation"});
  }
  meaning.confidence=Math.min(1,meaning.confidence/5);
  return meaning;
}
function mergeContextMeaning(meaning){
  if(!meaning) return meaning;
  const previous=memory.slice(-8).reverse()
    .filter(x=>x.role==="user"&&x.frame&&x.frame.meaning)
    .map(x=>x.frame.meaning);
  const active=previous.find(x=>x.state||x.topic||x.act);
  if(!active)return meaning;
  if(meaning.references.some(x=>x.type==="active_context")){
    meaning.context=active;
    if(!meaning.state&&active.state)meaning.state={...active.state};
    if(!meaning.topic&&active.topic)meaning.topic=active.topic;
    if(!meaning.time&&active.time)meaning.time=active.time;
  } else if(meaning.time && !meaning.state && !meaning.topic){
    meaning.context=active;
  }
  return meaning;
}

function extractQuestionFrame(text){
 const n=cleanSemanticText(text);
 if(!n)return null;
 const frame={intent:"question",modality:"question",action:null,target:null,state:null,raw:n,kind:"what",time:null};
 const temporal=n.match(/^(پریشب|دیشب|دیروز|امروز|امشب|الان|فردا|پسفردا)\s+(.+)$/);
 let qtext=temporal?temporal[2]:n;
 if(temporal) frame.time=temporal[1];
 qtext=qtext.replace(/^(?:سلامتی|خب|خوب|راستی)\s+/,'').trim();
 qtext=qtext.replace(/^(?:عشقم|نفسم|جانم|عزیزم|عمرم|زندگیم|گلم|ماهم|ماه‌من|دلبرم|دل‌من|جونم|جونی|داداش|داش|رفیق|رفیقم|آبجی|عزیز)\s+/,'').trim();
 if(/^(?:کجا|کجایی|کجا هستی|کجا بودی|کجا میری|کجا می‌ری|کجا رفتی)\b/.test(qtext)){ frame.kind="where"; frame.state="location_question"; return frame; }
 if(/^(?:کی|چه وقت|چه‌وقت|چه زمانی|کی میای|کی می‌ری|کی رسیدی|کی می‌رسی)\b/.test(qtext)){ frame.kind="when"; frame.state="time_question"; return frame; }
 if(/^(?:من\s+(?:کی هستم|کیم|کی‌ام)|کی هستی|کی بود|چه کسی|کیه)\b/.test(qtext)){ frame.kind="who"; frame.state="identity_question"; return frame; }
 if(/^(?:چرا|به چه دلیل|برای چی|برای چه)\b/.test(qtext)){ frame.kind="why"; frame.state="cause_question"; return frame; }
 if(/^(?:چطور|چگونه|چه جوری|چجوری|به چه صورت)\b/.test(qtext)){ frame.kind="how"; frame.state="method_question"; return frame; }
 if(/^(?:آیا|مگر|مگه|نکنه)\b/.test(qtext)){ frame.kind="yes_no"; frame.state="boolean_question"; return frame; }
 if(/^(?:چیکار|چکار|چه کار|چه‌کار)(?:\s+|$)/.test(qtext)){ frame.kind="what"; frame.state="activity_question"; frame.action=qtext.replace(/^(?:چیکار|چکار|چه کار|چه‌کار)\s*/,"").trim()||null; return frame; }
 if(/^(?:خوبی|حالت چطوره|چطوری)\b/.test(qtext)){ frame.kind="how"; frame.state="wellbeing_question"; return frame; }
 if(/^(?:چی|چه|چیه|چه چیزی|کدام|کدوم|چند|چقدر)\b/.test(qtext)){ frame.kind="what"; frame.state="information_question"; return frame; }
 if(/[؟?]$/.test(qtext)){ frame.kind="what"; frame.state="generic_question"; return frame; }
 return null;
}
function extractSemanticFrame(text){
 const n=cleanSemanticText(text);
 const frame={intent:"statement",modality:null,action:null,target:null,state:null,raw:n,kind:"none",meaning:null};
 if(!n)return frame;
 const meaning=buildMeaning(text);
 frame.meaning=meaning;
 const question=extractQuestionFrame(n);
 if(question){
  question.meaning=meaning;
  // Address terms are part of the utterance frame, not standalone facts.
  const addressTerms=[...addressLexicon];
  const tokens=tokenize(n);
  question.address=tokens.filter(x=>addressTerms.includes(x));
  return question;
 }

 // The semantic meaning layer is authoritative for state detection.
 if(meaning.state){
  frame.intent="state";
  frame.modality="statement";
  frame.state=meaning.state.value;
  frame.target=meaning.state.target||meaning.topic||null;
  return frame;
 }

 const desireMatch=n.match(/^(?:من|من که)?\s*(دوست دارم|دلم می ?خواد|دلم می‌خواد|می ?خوام|می‌خوام|نیاز دارم|ترجیح می ?دم|ترجیح می‌دم)\s+(.+)$/);
 if(desireMatch){
  frame.intent="desire"; frame.modality=desireMatch[1]; frame.action=desireMatch[2].trim();
  const clause=frame.action;
  if(/(?:تنها|خلوت|تنهایی)/.test(clause)) frame.state="solitude";
  else if(/(?:حرف بزن|صحبت کن|گپ بزن|درد دل|گفتگو)/.test(clause) && /(?:با تو|باهات|با شما|باهاش|با من)/.test(clause)) frame.state="conversation_desire";
  else if(/(?:بر(?:م|وم)|بیرون|سفر|بخواب|استراحت|بازی|کار|ورزش|خرید|بگرد)/.test(clause)) frame.state="activity_desire";
  else frame.state="general_desire";
  frame.target=clause; return frame;
 }

 const emotionalMatch=n.match(/^(?:الان |امشب |امروز |این روزها |واقعاً |خیلی |یه کم |یکم )*(ناراحت(?:م|م هستم|هستم)?|غمگین(?:م|هستم)?|خوشحال(?:م|هستم)?|عصبانی(?:م|هستم)?|کلافه(?:م|هستم)?|نگران(?:م|هستم)?|دلشوره دارم|استرس دارم|می ?ترسم|می‌ترسم|حالم (?:خوب|بد) است|حالم (?:خوبه|بده|خوب نیست|بد نیست))(.{0,80})$/);
 if(emotionalMatch){
  frame.intent="emotion"; const s=emotionalMatch[1];
  if(/ناراحت|غمگین|حالم بد|خوب نیست/.test(s)) frame.state="sad";
  else if(/خوشحال|حالم خوب/.test(s)) frame.state="happy";
  else if(/عصبانی|کلافه/.test(s)) frame.state="angry";
  else if(/نگران|دلشوره|استرس|می ?ترسم|می‌ترسم/.test(s)) frame.state="worried";
  frame.target=emotionalMatch[2]?.trim()||null; return frame;
 }
 return frame;
}
function semanticResponse(frame){
 const answers={
  solitude:[
   "می‌فهمم؛ به نظر می‌رسه الان بیشتر به خلوت و کمی فاصله نیاز داری. اگر بخوای، مزاحمت نمی‌شم و هر وقت آماده بودی اینجام.",
   "باشه. از حرفت می‌فهمم که فعلاً ترجیح می‌دی تنها باشی. هر وقت خواستی دوباره حرف بزنیم، من هستم."
  ],
  conversation_desire:[
   "حتماً. از حرفت می‌فهمم که دوست داری وارد گفتگو بشی. از هر موضوعی که راحت‌تری شروع کن.",
   "حتماً، من آماده‌ام. موضوعی که دوست داری درباره‌اش حرف بزنیم رو بگو."
  ],
  activity_desire:[
   "فهمیدم؛ داری یک خواسته یا کاری که دوست داری انجام بدی رو بیان می‌کنی. اگر بخوای می‌تونیم خودِ اون کار رو هم بررسی کنیم.",
   "متوجه شدم؛ این جمله درباره یک خواسته و یک عمله. اگر بگی دقیقاً چه کاری مدنظرت هست، می‌تونیم ادامه بدیم."
  ],
  general_desire:[
   "متوجه شدم؛ داری یک خواسته یا ترجیح شخصی رو بیان می‌کنی. اگر بخوای، درباره دلیل یا جزئیاتش هم حرف می‌زنیم.",
   "فهمیدم که این جمله بیان یک خواسته است. اگر دوست داری، بیشتر درباره‌اش بگو."
  ],
  pain:[
   "متوجه شدم که دلت درد می‌کنه. اگر خواستی بگو دقیقاً کجای بدنت درد می‌کنه و از کی شروع شده.",
   "فهمیدم؛ الان از درد بدنی حرف می‌زنی. اگر درد شدیده یا ادامه‌داره، بهتره جدی گرفته بشه. می‌تونی بگی درد کجاست و از چه زمانی شروع شده؟"
  ],
  sleep_problem:[
   "فهمیدم؛ از حرفت برداشت می‌کنم که دیشب خواب کافی نداشتی. اگر خواستی بگو چرا نتونستی بخوابی.",
   "متوجه شدم که خوابت به‌هم خورده. اگر دوست داری بگو چه چیزی باعث شد دیشب نخوابی."
  ],
  unwell:[
   "فهمیدم؛ داری می‌گی حالت خوب نبوده. اگر دوست داری بگو چه چیزی باعث شد حالت بد بشه.",
   "متوجه شدم که دیشب حالت خوب نبوده. اگر بخوای می‌تونیم بررسی کنیم چه اتفاقی افتاده."
  ],
  well:[
   "خوبه؛ از حرفت می‌فهمم که حالت خوب بوده. اگر دوست داری بگو چه خبر بوده."
  ],
  sad:["می‌فهمم که امشب حالت خوب نیست. اگر دوست داری بگو چه چیزی باعث این حس شده؛ گوش می‌دم.","متأسفم که امشب حالت خوب نیست. اگر خواستی، می‌تونی درباره چیزی که اذیتت کرده با من حرف بزنی."],
  happy:["چه خوب که حالت خوبه! اگر دوست داری بگو چه چیزی خوشحالت کرده.","عالیه؛ خوشحالم که حس خوبی داری. دوست داری درباره دلیلش حرف بزنیم؟"],
  angry:["می‌فهمم که عصبانی یا کلافه‌ای. اگر بخوای، بگو چه اتفاقی افتاده تا با هم بررسیش کنیم.","به نظر می‌رسه چیزی حسابی اذیتت کرده. اگر دوست داری، از اول برام تعریف کن."],
  worried:["می‌فهمم که نگرانی. اگر بگی نگرانی‌ات دقیقاً درباره چیه، می‌تونیم مرحله‌به‌مرحله بررسیش کنیم.","نگرانی قابل درکه. موضوعی که ذهنت رو درگیر کرده رو بگو تا با هم نگاهش کنیم."]
 };
 const pool=answers[frame.state]||answers.general_desire;
 const previous=memory.slice(-8).filter(x=>x.role==="engine").map(x=>x.text);
 const unused=pool.filter(x=>!previous.includes(x));
 return (unused.length?unused:pool)[Math.floor(Math.random()*(unused.length?unused.length:pool.length))];
}

function findConversation(text){
 const n=cleanSemanticText(text);
 const semantic=extractSemanticFrame(n);
 if(semantic.intent==="desire"||semantic.intent==="emotion"||semantic.intent==="state") return {answer:semanticResponse(semantic),intent:semantic.intent,state:semantic.state,semantic};
 const normalized=normalize(text).replace(/[؟?!.،]+$/g,"");
 const item=conversationReplies.find(x=>x.patterns.some(p=>normalized===p||normalized.includes(p)));
 if(item) return {answer:variedAnswer(item),intent:"conversation"};
 return null;
}

function understand(text){
 const n=normalize(text),t=tokenize(n),set=new Set(t),semantic=extractSemanticFrame(n);
 let intent="statement";
 if(!t.length)intent="unknown";
 else if(["سلام","درود","hello","hi"].some(x=>set.has(x))&&t.length<6)intent="greeting";
 else if(["خداحافظ","بدرود","فعلا","فعلاً","bye"].some(x=>set.has(x)))intent="farewell";
 else if(semantic.intent!=="statement")intent=semantic.intent;
 else if(findConversation(n))intent="conversation";
 else if(n.endsWith("?")||n.endsWith("؟"))intent="question";
 else if(["بگو","توضیح","انجام","کن","بده","بساز","بررسی","حساب","پیدا"].some(x=>set.has(x)))intent="command";
 let kind=semantic.kind||"none";
 if(kind==="none"){
  if(set.has("چرا"))kind="why";
  else if(set.has("چگونه")||set.has("چطور"))kind="how";
  else if(set.has("کجا"))kind="where";
  else if(set.has("کی")||set.has("چهوقت")||set.has("چه‌وقت"))kind="when";
  else if(set.has("کیست"))kind="who";
  else if(set.has("چی")||set.has("چه")||set.has("کدام")||set.has("چند"))kind="what";
  else if(set.has("آیا"))kind="yes_no";
 }
 const stop=new Set(["آیا","چرا","چگونه","چطور","چی","چه","کجا","کی","کیست","کدام","چند"]);
 const topic=t.filter(x=>!stop.has(x)).sort((a,b)=>b.length-a.length)[0]||null;
 return{tokens:t,intent,kind,topic,semantic};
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
 updateConversationStyle(text);
 const frame=understand(text),retrieved=retrieve(frame),conversation=findConversation(text),semantic=frame.semantic;
 let deepResult=null;\n try{\n  deepResult=(typeof PowerfulIntelligence!=="undefined"&&PowerfulIntelligence.run)?PowerfulIntelligence.run(text,frame,memory):null;\n }catch(error){\n  console.error("PowerfulIntelligence error:",error);\n  status.textContent="هسته: لایه هوش خطا داد؛ پاسخ پایه فعال شد";\n }
 mergeContextMeaning(frame.meaning);
 const definitionKey=frame.tokens.find(x=>definitions[x]);
 let answer;
 if(deepResult?.handled) answer=deepResult.answer;
 else if(frame.intent==="greeting"){
  const address=extractAddressTokens(frame);
  const warm=address.length>0 || conversationStyle.warmth>0;
  const greetings=warm
    ? ["سلام عشقم ❤️ خوش اومدی؛ خوبی؟","سلام داش ❤️ چه خبر؟","سلام رفیق، خوش اومدی 😊"]
    : ["سلام! خوش اومدی 😊","سلام! خوبی؟","سلام رفیق، چه خبر؟","سلام! آماده‌ام باهات حرف بزنم.","سلام! بگو ببینم امروز چه خبر داری."];
  const previous=memory.slice(-8).filter(x=>x.role==="engine").map(x=>x.text);
  const unused=greetings.filter(x=>!previous.includes(x)); const pool=unused.length?unused:greetings;
  answer=pool[Math.floor(Math.random()*pool.length)];
 } else if(frame.intent==="farewell") answer="خداحافظ! هر وقت خواستی ادامه می‌دهیم.";
 else if(semantic && semantic.intent==="question"){
  const q=semantic;
  if(q.state==="location_question") answer=conversationStyle.register==="casual" ? "همین‌جام داش ❤️ داخل همین گفت‌وگو کنارتم." : "همین‌جا هستم و از داخل همین محیط گفتگو در دسترسم.";
  else if(q.state==="activity_question") answer=conversationStyle.register==="casual" ? variedAnswer({answers:["دارم باهات گپ می‌زنم داش 😄 پیام تو رو می‌خونم و جواب می‌دم.","الان مشغول حرف‌زدن با توام؛ بگو ببینم چه خبر.","همین الان دارم روی حرفت تمرکز می‌کنم و باهات گپ می‌زنم."]}) : variedAnswer({answers:["الان مشغول پاسخ‌دادن به پیام تو هستم.","دارم پیام تو را بررسی می‌کنم و پاسخ مناسب می‌سازم."]});
  else if(q.state==="wellbeing_question") answer=variedAnswer({answers:["ممنون، خوبم و آماده‌ام باهات حرف بزنم.","خوبم رفیق؛ بگو ببینم چه خبر؟","خوبم، مرسی که پرسیدی. تو چطوری؟"]});
  else if(q.state==="identity_question") answer="تو همون کاربری هستی که داری با من گفتگو می‌کنی؛ اگر منظورت اسم یا اطلاعات شخصیته، هنوز اون اطلاعات رو ازت ندارم.";
  else if(q.kind==="why") answer="سؤال تو درباره علت یک موضوعه. برای پاسخ دقیق، باید خودِ موضوع و رابطه علت و معلولش رو بررسی کنم.";
  else if(q.kind==="how") answer="سؤال تو درباره روش یا چگونگی انجام یک کاره. موضوعش رو بگو تا مراحلش رو بررسی کنم.";
  else if(q.kind==="when") answer="سؤال تو درباره زمانه. اگر رویداد یا موضوعش رو مشخص کنی، می‌تونم دقیق‌تر بررسیش کنم.";
  else if(q.kind==="who") answer="سؤال تو درباره هویت یا شخص مربوط به موضوعه. موضوع رو مشخص کن تا دقیق‌تر پاسخ بدم.";
  else if(q.kind==="yes_no") answer="سؤال تو از نوع بله یا خیر است؛ برای پاسخ دقیق باید موضوعش را بررسی کنم.";
  else answer="سؤال تو را به‌عنوان یک درخواست اطلاعاتی فهمیدم. موضوعش را مشخص کن تا پاسخ دقیق‌تری بسازم.";
 } else if(semantic && semantic.intent==="question" && semantic.address?.length){
  if(semantic.state==="wellbeing_question") answer="ممنون عشقم ❤️ خوبم؛ تو چطوری؟";
  else answer="آره عشقم، بگو ببینم دقیقاً چی می‌خوای بدونی؟";
 }
 else if(extractAddressTokens(frame).length>0 && frame.intent==="statement"){
  const address=extractAddressTokens(frame);
  const warm=address.some(x=>["عشقم","نفسم","جانم","عزیزم","عمرم","زندگیم","گلم","ماهم","ماه‌من","دلبرم","دل‌من","جونم"].includes(x));
  answer=warm ? "جان دلم ❤️ بگو، گوش می‌دم." : "جان داش ❤️ بگو ببینم چی شده.";
onst chat=document.querySelector("#chat"),form=document.querySelector("#form"),input=document.querySelector("#message"),status=document.querySelector("#status");
const memory=[];
const knowledge=[
 {text:"پایتخت ایران تهران است.",tags:["ایران","پایتخت","تهران"]},
 {text:"آب در فشار معمولی در حدود ۱۰۰ درجه سلسیوس به جوش می‌آید.",tags:["آب","جوش","دما"]},
 {text:"زمین به دور خورشید حرکت می‌کند و یک دور آن تقریباً یک سال طول می‌کشد.",tags:["زمین","خورشید","سال"]}
];

const vocabularySeeds = `
آب هوا زمین خورشید ماه ستاره آسمان دریا رودخانه کوه جنگل درخت گل گیاه خاک سنگ آتش باد باران برف ابر نور تاریکی گرما سرما بهار تابستان پاییز زمستان روز شب صبح عصر زمان سال هفته امروز فردا دیروز ساعت دقیقه ثانیه انسان آدم کودک جوان بزرگسال زن مرد خانواده پدر مادر برادر خواهر دوست همکار معلم دانش‌آموز پزشک مهندس کارگر مدیر نویسنده هنرمند دانشمند شهر روستا کشور جهان ایران تهران خانه اتاق مدرسه دانشگاه بیمارستان فروشگاه بازار اداره شرکت کارخانه خیابان جاده خودرو ماشین اتوبوس قطار هواپیما کشتی دوچرخه موتور تلفن رایانه گوشی اینترنت شبکه پیام نامه کتاب دفتر کاغذ قلم مداد تصویر عکس فیلم موسیقی صدا زبان واژه جمله متن داستان شعر خبر سؤال پاسخ نظر فکر ایده مفهوم معنی دلیل علت نتیجه مشکل راه حل هدف برنامه کار شغل پول قیمت خرید فروش کالا محصول خدمت غذا نان برنج گوشت مرغ ماهی سبزی میوه سیب پرتقال موز انگور چای قهوه شیر آبمیوه صبحانه ناهار شام سلامت بیماری دارو درمان بدن سر قلب مغز چشم گوش دست پا خون پوست نفس خواب زندگی مرگ تولد عشق دوست داشتن شادی غم ترس امید خشم آرامش اعتماد احترام آزادی عدالت قانون حق مسئولیت امنیت قدرت دولت حکومت جامعه فرهنگ تاریخ علم دانش آموزش پژوهش آزمایش فناوری انرژی برق آب‌وهوا اقتصاد تجارت بانک حساب سیاست هنر ادبیات فلسفه ریاضی فیزیک شیمی زیست‌شناسی جغرافیا روان‌شناسی مهارت تجربه حافظه یادگیری تمرین آزمون تصمیم انتخاب تغییر رشد توسعه ساختن خراب کردن باز کردن بستن رفتن آمدن دیدن شنیدن گفتن نوشتن خواندن خوردن نوشیدن خوابیدن بیدار شدن نشستن ایستادن دویدن ساختار سیستم بخش مرکز اطراف داخل خارج بالا پایین چپ راست نزدیک دور اول آخر جدید قدیمی بزرگ کوچک زیاد کم خوب بد سریع آهسته ساده سخت آسان مهم لازم ممکن واقعی درست غلط
`.trim().split(/\s+/).filter(Boolean);



const colloquialSeeds = `
آره اره نه نه‌نه باشه خب خوبه خوب بد نیست عالی خیلی خیلی‌خوب اوکی اوکیه باشه‌باشه حتماً حتما حتماً نه‌بابا آخه یعنی چی چیه چی شد چی میگی چی‌میگی مگه مگه‌نه مگه‌می‌شه چرا خب چراکه نه چطوری خوبی خوبین حالت حالت‌چطوره چطوره چطوریه چه‌خبر چه‌خبره خبری خبرها خبر‌چیه کجایی کجایی‌الان کجا هستی کجا‌رفتی کجا‌می‌ری کی میای کی‌میای کی‌رسیدی کی‌می‌رسی چی‌کار می‌کنی چیکار می‌کنی چه‌کار می‌کنی چیکار داری چی‌داری چی‌می‌خوای چی‌می‌خوایم چی‌می‌خواد می‌خوام می‌خوامش نمی‌خوام می‌خای می‌خوای می‌خایم می‌خوایم می‌خواد نمی‌خواد دارم داری داره داریم دارید دارن بودم بودی بود بودیم بودن شدم شدی شد شدیم شدن می‌شه میشه نمی‌شه نمیشه می‌تونم میتونم نمی‌تونم نمیتونم می‌تونی میتونی می‌تونه میتونه می‌تونیم میتونیم می‌تونید میتونید می‌تونن میتونن بیا بیای بیاین برو بره بریم بریم‌دیگه بزن بگو بگم بگو‌دیگه بگید بگیر بگیری بگیرش بده بده‌من بده‌ش بفرست فرستادم فرستادی دیدم دیدی دیدمش ببین ببینم ببینید شنیدم شنیدی شنیدم گفتم گفتی گفت گفتیم گفتن میگم میگی میگه میگن می‌دونم میدونم می‌دونی میدونی می‌دونه می‌دونیم نمیدونم نمی‌دونم فهمیدم فهمیدی فهمیدم نفهمیدم یادم رفت یادم‌نیست یادته یادته‌چی شد یادم‌اومد یادش‌رفته صبر کن وایسا وایسید یکم یه‌کم یه کم یه‌ذره یه ذره اصلاً اصلا ابداً ابدن واقعاً واقعا جدی جدی‌میگی جدی؟ شوخی شوخی‌کردم شوخی‌میکنی شوخی‌نکن خسته‌ام خستم خوابم‌میاد گرسنمه تشنمه حوصله ندارم حوصله‌م‌نیست حال ندارم حال‌ندارم عجله دارم وقت ندارم وقت‌دارم دیر شده زوده زود باش دیر نکن منتظر باش منتظرم صبرم کن راه بیفت راه‌بیفتیم رسیدم رسیدی رسیدیم رسیدن می‌رسم می‌رسم‌الان برمی‌گردم برگرد برگردیم برو جلو بیا جلو عقب برو عقب کنار بکش ولش کن ولش ولش‌کن بی‌خیال بیخیال مهم نیست مهمه مهم نیستش فرقی نداره فرق داره چه‌فرقی داره هرچی هر‌چی هرطور هرجور هرکدوم یکی دوتا چندتا یه‌چیزی یه‌نفر هیچ‌کس همه‌چی هیچی چیزی کسی خودم خودت خودش خودمون خودتون خودشون من تو اون این ما شما اونا ایشون طرف رفیق رفیقم رفیقت رفیق‌هام دوست رفیق‌باز داداش آبجی آقا خانم بچه بابا مامان عمو دایی خاله عمه پسر دختر همسر شوهر زن
دمت گرم مرسی ممنون ممنونم قربونت لطف داری خواهش میکنم خواهش‌می‌کنم قابلی نداره سلامت باشی زنده باشی خدا‌نگهدار فعلاً فعلا خدافظ خداحافظ بدرود سلام سلامتی سلام‌علیک سلام‌علیکُم صبح‌به‌خیر شب‌بخیر روز‌بخیر خسته‌نباشی خسته‌نباشید خوش‌اومدی خوش‌اومدین مبارکه مبارک باشه تبریک میگم تسلیت میگم ببخشید ببخش منو معذرت می‌خوام معذرت‌می‌خوام شرمنده شرمندم ببخشید‌دیگه اشکال نداره ایرادی نداره بیخیال
پول نقد کارت کارت‌به‌کارت واریز برداشت حساب موجودی قیمت چنده چند‌درمیاد گرونه ارزونه مفت گرون‌تر ارزون‌تر تخفیف تخفیف‌داره حراج خرید کردم می‌خرم بخر بخرش بفروش فروختم سفارش سفارش‌دادم ارسال ارسال‌شده رسید مرسوله بسته آدرس شماره تماس زنگ بزن زنگ‌بزن پیام بده پیام‌دادم جواب بده جواب‌داد جواب نداد آنلاین آفلاین نت اینترنت وای‌فای وایفای شارژ باتری گوشی موبایل لپتاپ کامپیوتر برنامه اپ اپلیکیشن سایت لینک رمز پسورد کد اکانت حساب کاربری ورود خروج لاگین ثبت‌نام نصب حذف پاک کن باز کن ببند روشن خاموش روشنش کن خاموشش کن
کار دارم سرم شلوغه بیکارم مشغولم وقت دارم وقت ندارم گیرم گرفتاری دردسر مشکل خراب خرابه درست درستش کن اوکی شد حل شد نشد جواب داد جواب نداد کار کرد کار نکرد هنگ کرد هنگه گیر کرد قطع شد وصل شد وصل نمیشه قطع و وصل کند شده سریع شده عالیه افتضاحه داغونه بدک نیست معمولیه توپ خفنه باحاله جالبه عجیب غریبه باورنکردنی عجیبه مسخره‌ست خنده‌داره بامزه‌ست باحال باحال‌تر جذابه خسته‌کننده حوصله‌سربر
بخور بخورم خوردی خوردیم می‌خورم می‌خوری می‌خوره غذا چایی چای قهوه صبحونه ناهار شام گرسنه تشنه سیر شدم سیرم خوشمزه خوش‌مزه بد مزه بد‌مزه تنده شیرینه شور تلخه داغه سرده گرم سرد نوش جون نوش‌جان
میام میای میاد میایم میاین میان رفتم رفتی رفت رفتیم رفتن میرم میری میره میریم میرن اومدم اومدی اومد اومدیم اومدن میام میای میاد نشستم نشستی نشست نشستیم نشستند می‌شینم میشینی می‌شینه وایسادم وایسادی وایستاد ایستادم ایستادی دویدم دویدی افتادم افتادی گرفتم گرفتی گرفت دادم دادی داد گرفتم گرفتم گذاشتم گذاشتی گذاشت برداشتم برداشتی آوردم آوردی بردم بردی
فکر کنم فکر‌نکنم شاید احتمالاً احتمالا حتماً معلومه معلوم‌نیست نمیدونم شاید‌هم درست میگی راست میگی راستش دروغه شوخی‌بود جدی‌بود باورم‌شد باورم‌نشد به‌نظرم به نظرم حس می‌کنم احساس می‌کنم یادمه یادم‌نیست فکرش‌رو‌بکن بی‌خیالش ولش‌بابا بابا‌ولش
خوشحالم خوشحال ناراحتم ناراحتم عصبانیم عصبانی نگرانم نگرانی می‌ترسم ترسیدم می‌ترسم دوست دارم دوستت دارم دوستش دارم متنفرم عاشقشم حال‌خوب حال‌بد حالم خوبه حالم بده دلم می‌خواد دلم‌نمی‌خواد دلم‌تنگه دلم‌تنگ‌شده دلم‌قرصه خیالم راحته خیالم‌راحت‌شد خیالم‌راحت‌نیست نگران نباش نگران‌نباش نترس آروم باش آروم آرومم کن کمکم کن کمک لازم دارم کمک می‌خوام کمکم‌می‌کنی
`.trim().split(/\s+/).filter(Boolean);

const colloquialVocabulary = [...colloquialSeeds];
const vocabulary = [];
const seenWords = new Set();
const forms = ["", "‌ها", "‌ی", "‌مند", "‌دار", "‌محور"];
for (const root of [...vocabularySeeds, ...colloquialVocabulary]) {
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

const typoMap={
 "ثطری":"طوری","چطثری":"چطوری","چطوریی":"چطوری","چطوري":"چطوری",
 "چیکار":"چیکار","چکار":"چیکار","چیکارا":"چیکار",
 "میکنی":"می‌کنی","ميکنی":"می‌کنی","میکنم":"می‌کنم","میکنه":"می‌کنه",
 "خوبیی":"خوبی","خوبين":"خوبین","حالتچطوره":"حالت چطوره"
};
const normalize=s=>{
 let n=s.trim().replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/ـ/g,"").replace(/\s+/g," ");
 for(const [a,b] of Object.entries(typoMap)) n=n.replaceAll(a,b);
 return n;
};
const tokenize=s=>normalize(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const intentPhrases=[];
function matchIntentPhrase(text){ return null; }

const addressLexicon=new Set(["عشقم","نفسم","جانم","عزیزم","عمرم","زندگیم","گلم","ماهم","ماه‌من","دلبرم","دل‌من","جونم","جونی","داداش","داش","رفیق","رفیقم","آبجی","بچه‌جون","عزیز"]);
const isAddressToken=token=>addressLexicon.has(token);
const extractAddressTokens=frame=>frame.tokens.filter(isAddressToken);

const conversationReplies=[
 {patterns:["خوبی","خوب هستی","حالت چطوره","حالت چطور است","چطوری","چطور هستی"],answers:["ممنون داش، خوبم. تو چطوری؟","خوبم رفیق؛ مرسی که پرسیدی. خودت خوبی؟","خوبم و آماده‌ام باهات حرف بزنم. تو چه خبر؟"]},
 {patterns:["چه خبر","خبری هست"],answers:["فعلاً خبر خاصی ندارم؛ تو چه خبر؟","همه‌چیز آماده است برای گفتگو. تو چه خبر داری؟","فعلاً اینجام و گوش می‌دم؛ چه خبر از تو؟"]},
 {patterns:["مرسی","ممنون","دمت گرم"],answers:["خواهش می‌کنم.","قربانت، خوشحالم که کمک کردم.","خواهش می‌کنم رفیق."]}
];

const healthPatterns=[
 {state:"pain",patterns:[/دلم\\s+(?:خیلی\\s+|یکم\\s+|یه\\s+)?درد\\s*(?:می ?کنه|میکنه|می ?کرد|میکرد|کرده|داره)/,/درد\\s+(?:دارم|داره|داشت|داشتم)/,/(?:سرم|شکمم|دستم|پام|قلبم|گردنم|کمرم|گوشم|چشمم)\\s+(?:درد\\s*می ?کنه|درد\\s*میکنه|درد\\s*می ?کرد|درد\\s*داره|درد\\s*دارم)/],answer:"متوجه شدم که از درد بدنی حرف می‌زنی. اگر درد ادامه دارد یا شدید است، بهتر است آن را جدی بگیری؛ اگر خواستی بگو کجایت درد می‌کند و از کی شروع شده."},
 {state:"sleep",patterns:[/خوابم\\s*(?:نمی ?بره|نمیبره)/,/خواب\\s+ندارم/],answer:"متوجه شدم که درباره خواب مشکل داری. اگر خواستی بگو از کی شروع شده و چه حالتی داری."}
];

function matchHealthState(text){
 const n=cleanSemanticText(text);
 for(const item of healthPatterns){
  if(item.patterns.some(p=>p.test(n))) return item;
 }
 return null;
}

const emotionalPatterns=[
 {state:"sad",patterns:["ناراحتم","ناراحتی","ناراحنه","حالم بده","حالم بد است","حالم خوب نیست","خوشحال نیستم","غمگینم","دلم گرفته","دلم گرفته است"],answers:["متأسفم که حالت خوب نیست. اگر دوست داری بگو چی شده؛ گوش می‌دم.","می‌فهمم؛ ناراحتی سخته. اگه خواستی درباره‌اش حرف بزنیم، من گوش می‌دم.","متأسفم که امشب حالت خوب نیست. دوست داری بگی چی ناراحتت کرده؟"]},
 {state:"happy",patterns:["خوشحالم","خوشحالی","حالم خوبه","حالم خوب است","خیلی خوشحالم","راضی‌ام","راضی هستم"],answers:["چه خوب! خوشحالم که حالت خوبه. چی باعث شده خوشحال باشی؟","عالیه! 😄 چه اتفاق خوبی افتاده؟","چه خبر خوبی! دوست داری برام تعریف کنی چی خوشحالت کرده؟"]},
 {state:"angry",patterns:["عصبانی‌ام","عصبانی ام","عصبانی‌ام","عصبانی هستم","کلافه‌ام","کلافه ام","حرصم گرفته"],answers:["می‌فهمم؛ عصبانیت می‌تونه خیلی سنگین باشه. اگه دوست داری بگو چی عصبانی‌ات کرده.","حق داری ناراحت یا عصبانی باشی. می‌خوای درباره چیزی که اتفاق افتاده حرف بزنیم؟"]},
 {state:"worried",patterns:["نگرانم","نگران هستم","استرس دارم","می‌ترسم","می ترسم","دلشوره دارم","نگرانم کرده"],answers:["می‌فهمم که نگرانی. اگر دوست داری بگو نگرانی‌ات درباره چیه تا با هم بررسیش کنیم.","نگران بودن طبیعیه. بگو چی ذهنت رو درگیر کرده؛ با هم نگاهش می‌کنیم."]}
];

function matchEmotionalState(text){
 const n=normalize(text).replace(/[؟?!.،]+/g,"");
 for(const item of emotionalPatterns){
  if(item.patterns.some(p=>n===p||n.includes(p))) return item;
 }
 return null;
}

function variedAnswer(item){
 const answers=item.answers||[item.answer];
 if(!answers.length)return "";
 const previous=memory.slice(-8).filter(x=>x.role==="engine").map(x=>x.text);
 const unused=answers.filter(x=>!previous.includes(x));
 const pool=unused.length?unused:answers;
 return pool[Math.floor(Math.random()*pool.length)];
}

const semanticPatterns=[
 {intent:"desire",type:"desire"},
 {intent:"emotion",type:"emotion"}
];

// Semantic frame: instead of matching a list of complete sentences, the engine
// extracts the speaker's intention, modality, action/state and target from the
// sentence. This lets unseen sentences with the same grammatical structure work too.
function cleanSemanticText(text){
 return normalize(text).replace(/[؟?!.،]+/g," ").replace(/\s+/g," ").trim();
}

// ===== Semantic Understanding Core =====
// The goal is to represent meaning, not memorize complete sentences.
const semanticLexicon={
  time:{
    past:["دیشب","دیروز","قبلا","قبل","پیش","صبح","ظهر","عصر","شب"],
    present:["امروز","الان","امشب","این لحظه","فعلا","فعلاً"],
    future:["فردا","بعدا","بعداً","بعد","پسفردا"]
  },
  stateVerbs:["بود","هست","شد","شدم","دارم","داره","داشت","داشتم","می‌شود","میشه","می‌کرد","می‌کنه","می‌کردم"],
  relationWords:["من","تو","اون","او","این","آن","ما","شما","اونا","آنها"],
  body:["سر","شکم","دل","دست","پا","قلب","کمر","گردن","چشم","گوش","گلو","سینه"],
  sensation:["درد","دردناک","تب","سرگیجه","تهوع","خستگی","گرسنگی","تشنگی","خواب"],
  emotion:["ناراحت","خوشحال","عصبانی","نگران","ترسیده","غمگین","آروم","مضطرب"],
  actions:["رفتن","آمدن","خوردن","خوابیدن","دیدن","گفتن","شنیدن","کار کردن","حرف زدن","صحبت کردن"]
};

function semanticConcepts(n){
  const concepts=[];
  const add=(type,value)=>{ if(!concepts.some(x=>x.type===type&&x.value===value)) concepts.push({type,value}); };
  for(const x of semanticLexicon.time.past)if(n.includes(x))add("time","past");
  for(const x of semanticLexicon.time.present)if(n.includes(x))add("time","present");
  for(const x of semanticLexicon.time.future)if(n.includes(x))add("time","future");
  for(const x of semanticLexicon.body)if(n.includes(x))add("body",x);
  for(const x of semanticLexicon.sensation)if(n.includes(x))add("sensation",x);
  for(const x of semanticLexicon.emotion)if(n.includes(x))add("emotion",x);
  return concepts;
}

function buildMeaning(text){
  const n=cleanSemanticText(text);
  const tokens=tokenize(n);
  const concepts=semanticConcepts(n);
  const meaning={raw:text,normalized:n,tokens,concepts,act:null,state:null,topic:null,time:null,polarity:"affirmative",modality:null,references:[],confidence:0};

  if(/(?:نمی|نیست|نبود|ندارم|نداره|نمیشه|نمی‌شه|نکردم|نکرد|نخوابیدم|نخوابید)/.test(n)) meaning.polarity="negative";
  if(/(?:می‌خوام|میخوام|دلم می‌خواد|دوست دارم|نیاز دارم)/.test(n)) meaning.modality="desire";
  if(/(?:میشه|می‌شه|میتونی|می‌تونی|لطفا|لطفاً)/.test(n)) meaning.modality="request";

  const body=concepts.find(x=>x.type==="body"), sensation=concepts.find(x=>x.type==="sensation");
  const emotion=concepts.find(x=>x.type==="emotion"), time=concepts.find(x=>x.type==="time");
  if(body) meaning.topic=body.value;
  if(time) meaning.time=time.value;
  const temporalWord=n.match(/(?:^|\s)(پریشب|دیشب|دیروز|امروز|امشب|الان|فردا|پسفردا)(?=\s|$)/);
  if(temporalWord) meaning.time=temporalWord[1];

  const pain=/(?:درد|دردم|دردناک)/.test(n);
  const sleep=/(?:خواب|خوابید|خوابم|خوابیدن)/.test(n) && /(?:نمی|نخواب|ندارم|نداشتم|نتونستم|نتوانستم|بد|کم|کافی نیست|کافی نبود)/.test(n);
  const unwell=/(?:حالم|حال من|وضعم|وضع من).*(?:خوب نیست|خوب نبود|بد بود|خوب نبوده)/.test(n);
  const well=/(?:حالم|حال من|وضعم|وضع من).*(?:خوبه|خوب است|خوبم|خوب بود)/.test(n);

  if(pain){
    meaning.act="experience"; meaning.state={type:"physical_state",value:"pain",target:body?.value||(/دل|شکم/.test(n)?"abdomen":null)}; meaning.confidence+=3;
  } else if(sleep){
    meaning.act="experience"; meaning.state={type:"physical_state",value:"sleep_problem",target:"sleep"}; meaning.confidence+=3;
  } else if(unwell){
    meaning.act="experience"; meaning.state={type:"wellbeing_state",value:"unwell"}; meaning.confidence+=3;
  } else if(well){
    meaning.act="experience"; meaning.state={type:"wellbeing_state",value:"well"}; meaning.confidence+=3;
  } else if(sensation){
    meaning.act="experience"; meaning.state={type:"physical_state",value:sensation.value,target:body?.value||null}; meaning.confidence+=2;
  } else if(emotion){
    meaning.act="experience"; meaning.state={type:"emotional_state",value:emotion.value}; meaning.confidence+=2;
  } else if(/(?:رفتم|می‌رم|میرم|اومدم|میام|آمدم|خوابیدم|می‌خوابم|خوردم|می‌خورم|نوشیدم|می‌نوشم)/.test(n)){
    meaning.act="action"; meaning.confidence+=1;
  }

  if(/(?:^|\s)(?:چی|چه|چیه|چرا|چطور|چجوری|کجا|کی|چه کسی|آیا|مگه|مگر)(?:\s|$)/.test(n)){
    meaning.act="question"; meaning.modality="question"; meaning.confidence+=2;
    meaning.references.push({type:"active_context",scope:"conversation"});
  }
  meaning.confidence=Math.min(1,meaning.confidence/5);
  return meaning;
}
function mergeContextMeaning(meaning){
  if(!meaning) return meaning;
  const previous=memory.slice(-8).reverse()
    .filter(x=>x.role==="user"&&x.frame&&x.frame.meaning)
    .map(x=>x.frame.meaning);
  const active=previous.find(x=>x.state||x.topic||x.act);
  if(!active)return meaning;
  if(meaning.references.some(x=>x.type==="active_context")){
    meaning.context=active;
    if(!meaning.state&&active.state)meaning.state={...active.state};
    if(!meaning.topic&&active.topic)meaning.topic=active.topic;
    if(!meaning.time&&active.time)meaning.time=active.time;
  } else if(meaning.time && !meaning.state && !meaning.topic){
    meaning.context=active;
  }
  return meaning;
}

function extractQuestionFrame(text){
 const n=cleanSemanticText(text);
 if(!n)return null;
 const frame={intent:"question",modality:"question",action:null,target:null,state:null,raw:n,kind:"what",time:null};
 const temporal=n.match(/^(پریشب|دیشب|دیروز|امروز|امشب|الان|فردا|پسفردا)\s+(.+)$/);
 const qtext=temporal?temporal[2]:n;
 if(temporal) frame.time=temporal[1];
 if(/^(?:کجا|کجایی|کجا هستی|کجا بودی|کجا میری|کجا می‌ری|کجا رفتی)\b/.test(qtext)){
  frame.kind="where"; frame.state="location_question"; return frame;
 }
 if(/^(?:کی|چه وقت|چه‌وقت|چه زمانی|کی میای|کی میای|کی می‌ری|کی رسیدی|کی می‌رسی)\b/.test(qtext)){
  frame.kind="when"; frame.state="time_question"; return frame;
 }
 if(/^(?:کی هستی|کی بود|چه کسی|کیه)\b/.test(qtext)){
  frame.kind="who"; frame.state="identity_question"; return frame;
 }
 if(/^(?:چرا|به چه دلیل|برای چی|برای چه)\b/.test(qtext)){
  frame.kind="why"; frame.state="cause_question"; return frame;
 }
 if(/^(?:چطور|چگونه|چه جوری|چجوری|به چه صورت)\b/.test(qtext)){
  frame.kind="how"; frame.state="method_question"; return frame;
 }
 if(/^(?:آیا|مگر|مگه|نکنه)\b/.test(qtext)){
  frame.kind="yes_no"; frame.state="boolean_question"; return frame;
 }
 if(/^(?:چی|چه|چیه|چه چیزی|کدام|کدوم|چند|چقدر)\b/.test(qtext)){
  frame.kind="what"; frame.state="information_question"; return frame;
 }
 if(/^(?:چیکار|چکار|چه کار|چه‌کار)(?:\s+|$)/.test(qtext)){
  frame.kind="what"; frame.state="activity_question";
  frame.action=qtext.replace(/^(?:چیکار|چکار|چه کار|چه‌کار)\s*/,"").trim()||null;
  return frame;
 }
 if(/^(?:خوبی|حالت چطوره|چطوری)\b/.test(qtext)){
  frame.kind="how"; frame.state="wellbeing_question"; return frame;
 }
 if(/[؟?]$/.test(qtext)){ frame.kind="what"; frame.state="generic_question"; return frame; }
 return null;
}

function extractSemanticFrame(text){
 const n=cleanSemanticText(text);
 const frame={intent:"statement",modality:null,action:null,target:null,state:null,raw:n,kind:"none",meaning:null};
 if(!n)return frame;
 const meaning=buildMeaning(text);
 frame.meaning=meaning;
 const question=extractQuestionFrame(n);
 if(question){
  question.meaning=meaning;
  // Address terms are part of the utterance frame, not standalone facts.
  const addressTerms=["عشقم","داداش","داش","رفیق","عزیزم","آبجی","جانم"];
  const tokens=tokenize(n);
  question.address=tokens.filter(x=>addressTerms.includes(x));
  return question;
 }

 // The semantic meaning layer is authoritative for state detection.
 if(meaning.state){
  frame.intent="state";
  frame.modality="statement";
  frame.state=meaning.state.value;
  frame.target=meaning.state.target||meaning.topic||null;
  return frame;
 }

 const desireMatch=n.match(/^(?:من|من که)?\s*(دوست دارم|دلم می ?خواد|دلم می‌خواد|می ?خوام|می‌خوام|نیاز دارم|ترجیح می ?دم|ترجیح می‌دم)\s+(.+)$/);
 if(desireMatch){
  frame.intent="desire"; frame.modality=desireMatch[1]; frame.action=desireMatch[2].trim();
  const clause=frame.action;
  if(/(?:تنها|خلوت|تنهایی)/.test(clause)) frame.state="solitude";
  else if(/(?:حرف بزن|صحبت کن|گپ بزن|درد دل|گفتگو)/.test(clause) && /(?:با تو|باهات|با شما|باهاش|با من)/.test(clause)) frame.state="conversation_desire";
  else if(/(?:بر(?:م|وم)|بیرون|سفر|بخواب|استراحت|بازی|کار|ورزش|خرید|بگرد)/.test(clause)) frame.state="activity_desire";
  else frame.state="general_desire";
  frame.target=clause; return frame;
 }

 const emotionalMatch=n.match(/^(?:الان |امشب |امروز |این روزها |واقعاً |خیلی |یه کم |یکم )*(ناراحت(?:م|م هستم|هستم)?|غمگین(?:م|هستم)?|خوشحال(?:م|هستم)?|عصبانی(?:م|هستم)?|کلافه(?:م|هستم)?|نگران(?:م|هستم)?|دلشوره دارم|استرس دارم|می ?ترسم|می‌ترسم|حالم (?:خوب|بد) است|حالم (?:خوبه|بده|خوب نیست|بد نیست))(.{0,80})$/);
 if(emotionalMatch){
  frame.intent="emotion"; const s=emotionalMatch[1];
  if(/ناراحت|غمگین|حالم بد|خوب نیست/.test(s)) frame.state="sad";
  else if(/خوشحال|حالم خوب/.test(s)) frame.state="happy";
  else if(/عصبانی|کلافه/.test(s)) frame.state="angry";
  else if(/نگران|دلشوره|استرس|می ?ترسم|می‌ترسم/.test(s)) frame.state="worried";
  frame.target=emotionalMatch[2]?.trim()||null; return frame;
 }
 return frame;
}
function semanticResponse(frame){
 const answers={
  solitude:[
   "می‌فهمم؛ به نظر می‌رسه الان بیشتر به خلوت و کمی فاصله نیاز داری. اگر بخوای، مزاحمت نمی‌شم و هر وقت آماده بودی اینجام.",
   "باشه. از حرفت می‌فهمم که فعلاً ترجیح می‌دی تنها باشی. هر وقت خواستی دوباره حرف بزنیم، من هستم."
  ],
  conversation_desire:[
   "حتماً. از حرفت می‌فهمم که دوست داری وارد گفتگو بشی. از هر موضوعی که راحت‌تری شروع کن.",
   "حتماً، من آماده‌ام. موضوعی که دوست داری درباره‌اش حرف بزنیم رو بگو."
  ],
  activity_desire:[
   "فهمیدم؛ داری یک خواسته یا کاری که دوست داری انجام بدی رو بیان می‌کنی. اگر بخوای می‌تونیم خودِ اون کار رو هم بررسی کنیم.",
   "متوجه شدم؛ این جمله درباره یک خواسته و یک عمله. اگر بگی دقیقاً چه کاری مدنظرت هست، می‌تونیم ادامه بدیم."
  ],
  general_desire:[
   "متوجه شدم؛ داری یک خواسته یا ترجیح شخصی رو بیان می‌کنی. اگر بخوای، درباره دلیل یا جزئیاتش هم حرف می‌زنیم.",
   "فهمیدم که این جمله بیان یک خواسته است. اگر دوست داری، بیشتر درباره‌اش بگو."
  ],
  pain:[
   "متوجه شدم که دلت درد می‌کنه. اگر خواستی بگو دقیقاً کجای بدنت درد می‌کنه و از کی شروع شده.",
   "فهمیدم؛ الان از درد بدنی حرف می‌زنی. اگر درد شدیده یا ادامه‌داره، بهتره جدی گرفته بشه. می‌تونی بگی درد کجاست و از چه زمانی شروع شده؟"
  ],
  sleep_problem:[
   "فهمیدم؛ از حرفت برداشت می‌کنم که دیشب خواب کافی نداشتی. اگر خواستی بگو چرا نتونستی بخوابی.",
   "متوجه شدم که خوابت به‌هم خورده. اگر دوست داری بگو چه چیزی باعث شد دیشب نخوابی."
  ],
  unwell:[
   "فهمیدم؛ داری می‌گی حالت خوب نبوده. اگر دوست داری بگو چه چیزی باعث شد حالت بد بشه.",
   "متوجه شدم که دیشب حالت خوب نبوده. اگر بخوای می‌تونیم بررسی کنیم چه اتفاقی افتاده."
  ],
  well:[
   "خوبه؛ از حرفت می‌فهمم که حالت خوب بوده. اگر دوست داری بگو چه خبر بوده."
  ],
  sad:["می‌فهمم که حالت خوب نیست. اگر دوست داری بگو چه چیزی باعث این حس شده؛ گوش می‌دم.","متأسفم که ناراحتی. اگر خواستی، می‌تونی درباره چیزی که اذیتت کرده با من حرف بزنی."],
  happy:["چه خوب که حالت خوبه! اگر دوست داری بگو چه چیزی خوشحالت کرده.","عالیه؛ خوشحالم که حس خوبی داری. دوست داری درباره دلیلش حرف بزنیم؟"],
  angry:["می‌فهمم که عصبانی یا کلافه‌ای. اگر بخوای، بگو چه اتفاقی افتاده تا با هم بررسیش کنیم.","به نظر می‌رسه چیزی حسابی اذیتت کرده. اگر دوست داری، از اول برام تعریف کن."],
  worried:["می‌فهمم که نگرانی. اگر بگی نگرانی‌ات دقیقاً درباره چیه، می‌تونیم مرحله‌به‌مرحله بررسیش کنیم.","نگرانی قابل درکه. موضوعی که ذهنت رو درگیر کرده رو بگو تا با هم نگاهش کنیم."]
 };
 const pool=answers[frame.state]||answers.general_desire;
 const previous=memory.slice(-8).filter(x=>x.role==="engine").map(x=>x.text);
 const unused=pool.filter(x=>!previous.includes(x));
 return (unused.length?unused:pool)[Math.floor(Math.random()*(unused.length?unused.length:pool.length))];
}

function findConversation(text){
 const n=cleanSemanticText(text);
 const semantic=extractSemanticFrame(n);
 if(semantic.intent==="desire"||semantic.intent==="emotion"||semantic.intent==="state") return {answer:semanticResponse(semantic),intent:semantic.intent,state:semantic.state,semantic};
 const normalized=normalize(text).replace(/[؟?!.،]+$/g,"");
 const item=conversationReplies.find(x=>x.patterns.some(p=>normalized===p||normalized.includes(p)));
 if(item) return {answer:variedAnswer(item),intent:"conversation"};
 return null;
}

function understand(text){
 const n=normalize(text),t=tokenize(n),set=new Set(t),semantic=extractSemanticFrame(n);
 let intent="statement";
 if(!t.length)intent="unknown";
 else if(["سلام","درود","hello","hi"].some(x=>set.has(x))&&t.length<6)intent="greeting";
 else if(["خداحافظ","بدرود","فعلا","فعلاً","bye"].some(x=>set.has(x)))intent="farewell";
 else if(semantic.intent!=="statement")intent=semantic.intent;
 else if(findConversation(n))intent="conversation";
 else if(n.endsWith("?")||n.endsWith("؟"))intent="question";
 else if(["بگو","توضیح","انجام","کن","بده","بساز","بررسی","حساب","پیدا"].some(x=>set.has(x)))intent="command";
 let kind=semantic.kind||"none";
 if(kind==="none"){
  if(set.has("چرا"))kind="why";
  else if(set.has("چگونه")||set.has("چطور"))kind="how";
  else if(set.has("کجا"))kind="where";
  else if(set.has("کی")||set.has("چهوقت")||set.has("چه‌وقت"))kind="when";
  else if(set.has("کیست"))kind="who";
  else if(set.has("چی")||set.has("چه")||set.has("کدام")||set.has("چند"))kind="what";
  else if(set.has("آیا"))kind="yes_no";
 }
 const stop=new Set(["آیا","چرا","چگونه","چطور","چی","چه","کجا","کی","کیست","کدام","چند"]);
 const topic=t.filter(x=>!stop.has(x)).sort((a,b)=>b.length-a.length)[0]||null;
 return{tokens:t,intent,kind,topic,semantic};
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
 const frame=understand(text),retrieved=retrieve(frame),conversation=findConversation(text),semantic=frame.semantic;
 mergeContextMeaning(frame.meaning);
 const deepResult=(typeof PowerfulIntelligence!=="undefined"&&PowerfulIntelligence.run)?PowerfulIntelligence.run(text,frame,memory):null;
 const definitionKey=frame.tokens.find(x=>definitions[x]);
 let answer;
 if(deepResult?.handled){
  answer=deepResult.answer;
 } else if(frame.intent==="greeting"){
  const addressTerms=["عشقم","داداش","داش","رفیق","عزیزم","آبجی","جانم"];
  const address=frame.tokens.filter(x=>addressTerms.includes(x));
  const warm=address.length>0;
  const greetings=warm
    ? ["سلام عشقم ❤️ خوش اومدی؛ خوبی؟","سلام داش ❤️ چه خبر؟","سلام رفیق، خوش اومدی 😊"]
    : ["سلام! خوش اومدی 😊","سلام! خوبی؟","سلام رفیق، چه خبر؟","سلام! آماده‌ام باهات حرف بزنم.","سلام! بگو ببینم امروز چه خبر داری."];
  const previous=memory.slice(-8).filter(x=>x.role==="engine").map(x=>x.text);
  const unused=greetings.filter(x=>!previous.includes(x)); const pool=unused.length?unused:greetings;
  answer=pool[Math.floor(Math.random()*pool.length)];
 } else if(frame.intent==="farewell") answer="خداحافظ! هر وقت خواستی ادامه می‌دهیم.";
 else if(semantic && semantic.intent==="question"){
  const q=semantic;
  if(q.state==="location_question") answer="من مکان فیزیکی مشخصی ندارم؛ داخل همین محیط گفتگو در دسترسم.";
  else if(q.state==="activity_question") answer=variedAnswer({answers:["الان دارم پیامت رو تحلیل می‌کنم و بر اساس معنی و زمینه‌اش پاسخ می‌سازم.","الان مشغول فهمیدن پیام تو و آماده‌کردن پاسخ مناسبم.","الان دارم روی همین گفت‌وگو کار می‌کنم؛ پیامت رو بررسی می‌کنم."]});
  else if(q.state==="wellbeing_question") answer=variedAnswer({answers:["ممنون، خوبم و آماده‌ام باهات حرف بزنم.","خوبم رفیق؛ بگو ببینم چه خبر؟","خوبم، مرسی که پرسیدی. تو چطوری؟"]});
  else if(q.state==="identity_question") answer="من هسته زبان هوشمند Powerful LLaMA هستم و برای فهم و پاسخ‌دادن به گفت‌وگو ساخته شده‌ام.";
  else if(q.kind==="why") answer="سؤال تو درباره علت یک موضوعه. برای پاسخ دقیق، باید خودِ موضوع و رابطه علت و معلولش رو بررسی کنم.";
  else if(q.kind==="how") answer="سؤال تو درباره روش یا چگونگی انجام یک کاره. موضوعش رو بگو تا مراحلش رو بررسی کنم.";
  else if(q.kind==="when") answer="سؤال تو درباره زمانه. اگر رویداد یا موضوعش رو مشخص کنی، می‌تونم دقیق‌تر بررسیش کنم.";
  else if(q.kind==="who") answer="سؤال تو درباره هویت یا شخص مربوط به موضوعه. موضوع رو مشخص کن تا دقیق‌تر پاسخ بدم.";
  else if(q.kind==="yes_no") answer="سؤال تو از نوع بله یا خیر است؛ برای پاسخ دقیق باید موضوعش را بررسی کنم.";
  else answer="سؤال تو را به‌عنوان یک درخواست اطلاعاتی فهمیدم. موضوعش را مشخص کن تا پاسخ دقیق‌تری بسازم.";
 } else if(semantic && semantic.intent==="question" && semantic.address?.length){
  if(semantic.state==="wellbeing_question") answer="ممنون عشقم ❤️ خوبم؛ تو چطوری؟";
  else answer="آره عشقم، بگو ببینم دقیقاً چی می‌خوای بدونی؟";
 }
 else if(extractAddressTokens(frame).length>0 && frame.intent==="statement"){
  answer=frame.tokens.includes("عشقم") ? "جان دلم ❤️ بگو، گوش می‌دم." : "جان داش ❤️ بگو ببینم چی شده.";
 }
 else if(semantic && (semantic.intent==="desire"||semantic.intent==="emotion"||semantic.intent==="state")) answer=semanticResponse(semantic);
 else if(conversation) answer=conversation.answer;
 else if(definitionKey) answer=definitions[definitionKey];
 else if(frame.intent==="question" && retrieved.knowledgeHits[0]) answer=retrieved.knowledgeHits[0].text;
 else if(frame.intent==="command") answer="درخواستت را فهمیدم. مسیر مناسب برای اجرای آن باید در هسته انتخاب شود.";
 else if(frame.intent==="question"){
  const recentState=memory.slice(-8).reverse().find(x=>x.role==="user" && x.frame && x.frame.meaning && x.frame.meaning.state);
  if(semantic && semantic.meaning && semantic.meaning.references.some(x=>x.type==="active_context") && recentState){
    const s=recentState.frame.meaning.state;
    const desc=s.value==="pain"?"درد بدنی":s.value==="sleep_problem"?"مشکل خواب":s.value==="unwell"?"حال خوب نبودن":s.value==="well"?"حال خوب":"یک وضعیت یا تجربه شخصی";
    answer="پیامت را در ارتباط با حرف قبلیت می‌فهمم؛ موضوع قبلی درباره "+desc+" بود. اگر منظورت ادامه همان موضوع است، جزئیاتش را بگو تا دقیق‌تر پاسخ بدهم.";
  } else {
    answer="سؤالت را فهمیدم، اما هنوز دانش مرتبط با آن در این نسخه ثبت نشده است.";
  }
 }
 else if(frame.intent==="statement" && frame.meaning?.time && !frame.meaning?.state){
  const t=frame.meaning.time;
  answer="فهمیدم؛ داری به بازه زمانی «"+t+"» اشاره می‌کنی. اگر منظورت ادامه حرف قبلیه، همون زمینه رو در نظر می‌گیرم.";
}
else if(frame.intent==="statement" && frame.meaning?.state){
  const s=frame.meaning.state;
  if(s.type==="physical_state") answer="فهمیدم؛ داری یک وضعیت بدنی را بیان می‌کنی"+(s.target?" و به "+s.target+" مربوطه":"")+".";
  else if(s.type==="emotional_state") answer="فهمیدم؛ داری وضعیت احساسی خودت را بیان می‌کنی.";
  else answer="فهمیدم؛ این پیام یک وضعیت یا تجربه را بیان می‌کند.";
}
else if(frame.intent==="statement"){
  if(conversationStyle.register==="casual") answer=conversationStyle.warmth>0 ? "آره عشقم، گرفتم چی می‌گی ❤️" : "آره داش، گرفتم چی می‌گی.";
  else answer="متوجه شدم.";
}
 else answer="لطفاً پیامت را کمی دقیق‌تر بنوی.";
 answer=adaptReply(answer);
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

function sendMessage(){
 const text=input.value.trim();
 if(!text)return false;
 add(text,"user");
 try{
  const r=respond(text);
  add(r.answer,"engine");
  status.textContent="هسته: "+r.frame.intent+(r.frame.kind!=="none"?" / "+r.frame.kind:"")+(r.frame.topic?" / "+r.frame.topic:"");
 }catch(error){
  add("خطا در پردازش پیام. دوباره تلاش کن.","engine");
  status.textContent="هسته: خطای پردازش";
  console.error(error);
 }
 input.value="";
 input.focus();
 return true;
}

const sendButton=form.querySelector("button");

form.addEventListener("submit",e=>{
 e.preventDefault();
 sendMessage();
});

sendButton.addEventListener("click",e=>{
 e.preventDefault();
 sendMessage();
});

input.addEventListener("keydown",e=>{
 if(e.key==="Enter"&&!e.shiftKey){
  e.preventDefault();
  sendMessage();
 }
});

add("سلام! اینجا می‌توانی مستقیماً با نمونه اولیه هسته زبان هوشمند گفتگو کنی.","engine");
input.focus();
\nwindow.sendMessage=sendMessage;\n