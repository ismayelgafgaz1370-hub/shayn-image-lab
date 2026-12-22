"""Chat-format corpus = corpus_v8 (capped) + synthetic conversation data (quality=synthetic).

General fixes, no per-question runtime rules:
* every row uses the exact prompt format the runtime sends (chat_format.py);
* canned replies are capped per target string and grammar-gloss intents are capped, so no
  generic sentence dominates the gradient;
* greetings / identity / knowledge / context / repeated-turn data are composed from slots;
  a hash holds out whole combinations, which become the unseen tests.
"""
import argparse,glob,hashlib,itertools,json,random,subprocess,sys
from collections import Counter,defaultdict
from pathlib import Path
import skills_gen as sg
from corpus_v8 import norm_key
from chat_format import prompt,from_text
HERE=Path(__file__).parent
def h(*p): return int(hashlib.sha256("|".join(map(str,p)).encode()).hexdigest()[:8],16)

HELLO=["سلام","درود","سلام علیکم","وقت بخیر","روز بخیر","هی","سلام سلام","salam","slm"]
ADDR=[""," دوست من"," رفیق"," کوریون"," جان"," عزیز"]
TAIL=["","!","."," 👋","،"]
HELLO_R=["سلام! خوش اومدی. چطور می‌تونم کمکت کنم؟","سلام! خوشحالم که اینجایی.","درود! در خدمتم."]
AGAIN_R=["سلام دوباره! چی تو ذهنته؟","دوباره سلام! بگو از چی حرف بزنیم.","بازم سلام! من گوش می‌دم."]
HOW=["خوبی؟","حالت چطوره؟","چطوری؟","اوضاع چطوره؟","روبه‌راهی؟","احوالت چطوره؟","khobi?","خوب هستی؟"]
HOW_R=["خوبم، ممنون. تو چطوری؟","ممنون، خوبم. حال تو چطوره؟"]
PRE=["","راستی ","بگو ببینم ","یه سؤال، ","می‌خواستم بپرسم "]
IDENT=[(["اسمت چیه؟","نامت چیست؟","اسم تو چیه؟","تو رو چی صدا کنم؟","esmet chie?"],"اسم من کوریون است."),
 (["تو کی هستی؟","تو چی هستی؟","خودت رو معرفی کن.","شما کی هستید؟","با کی حرف می‌زنم؟"],"من کوریون هستم، یک مدل زبانی کوچک."),
 (["تو انسان هستی؟","آدم هستی؟","تو یک آدم واقعی هستی؟","ربات هستی؟"],"من انسان نیستم؛ یک مدل زبانی کوچک هستم.")]
MISC=[(["ممنون","مرسی","متشکرم","دستت درد نکنه","سپاس","mersi"],["خواهش می‌کنم.","قابلی نداشت."]),
 (["خداحافظ","فعلا","بعدا می‌بینمت","شب بخیر","من دیگه می‌رم"],["خداحافظ! مراقب خودت باش.","به امید دیدار."]),
 (["منم خوبم","خوبم مرسی","من هم خوبم","عالی‌ام"],["خوشحالم که خوبی.","چه خوب! خوشحالم."]),
 (["حالم خوب نیست","امروز ناراحتم","خسته‌ام","دلم گرفته"],["متأسفم که این‌طوره. دوست داری بگی چی شده؟"])]
CAPITALS=dict(x.split(":") for x in "ایران:تهران فرانسه:پاریس ژاپن:توکیو ایتالیا:رم آلمان:برلین اسپانیا:مادرید روسیه:مسکو چین:پکن مصر:قاهره ترکیه:آنکارا عراق:بغداد افغانستان:کابل هند:دهلی‌نو انگلستان:لندن یونان:آتن اتریش:وین کانادا:اتاوا برزیل:برازیلیا ارمنستان:ایروان قطر:دوحه لبنان:بیروت سوریه:دمشق اردن:امان تاجیکستان:دوشنبه آذربایجان:باکو سوئد:استکهلم نروژ:اسلو لهستان:ورشو پرتغال:لیسبون کوبا:هاوانا".split())
CAP_T=["پایتخت {} چیست؟","پایتخت {} کجاست؟","پایتخت کشور {} چه شهری است؟","مرکز {} کدام شهر است؟","پایتخت {} چیه؟","می‌دونی پایتخت {} کجاست؟"]
FA="۰۱۲۳۴۵۶۷۸۹"
def fa(n): return "".join(FA[int(c)] for c in str(n))
NUM_T=["{}+{} چند می‌شود؟","{} به اضافه {} چند است؟","جمع {} و {} چقدر است؟"]

# Whole wordings below are NEVER trained; they form the test_newwording_* sets.
NEW_CAP=["اگه بخوام اسم پایتخت {} رو بدونم چی می‌گی؟","{} کدوم شهرش پایتخته؟"]
NEW_SUM=["حاصل {} و {} روی هم چقدر می‌شود؟","اگر {} تا داشته باشم و {} تا بگیرم چند تا دارم؟"]
NEW_DIFF=["اگر {} تا داشته باشم و {} تا بدهم چند تا می‌ماند؟"]
NEW_CTX=[("من {} رو صدا می‌زنن.","اسمم یادته؟","اسم شما {} است."),("خونه‌ام توی {} هست.","شهرم کجا بود؟","شما در {} زندگی می‌کنید.")]
SUM_T=NUM_T+["{} و {} با هم چند تا می‌شوند؟","حاصل {} + {} را بگو.","{} بعلاوه {}؟"]
DIFF_T=["{}-{} چند می‌شود؟","{} منهای {} چند است؟","تفاوت {} و {} چقدر است؟","از {} اگر {} تا کم کنیم چند می‌ماند؟"]
ANS=["می‌شود {}.","جواب {} است.","{} می‌شود."]
NAME_A=["سلام","درود"]; NAME_B=["خوش اومدی.","خوشحالم که اینجایی.","خوش اومدی، بفرما.","خوبه که اومدی."]
NAME_C=["چطور می‌تونم کمکت کنم؟","در خدمتم.","از چی حرف بزنیم؟",""]

HELLO=HELLO+["سلاام","سلامم","علیک سلام","صبح بخیر","عصر بخیر","های","هلو","درود بر تو","سلام و درود","سلام و عرض ادب","hi","hello","dorood","خسته نباشی"]
ADDR=ADDR+[" عزیزم"," دوست عزیز"," آقا"," خانم"," همکار"," رفیق قدیمی"," کوریون جان"]
TAIL=["","!"]
HOW=HOW+["حال و احوال؟","خوش می‌گذره؟","سرحالی؟","حالت خوبه؟","اوضاع خوبه؟","چه حال چه خبر؟","امروز چطوری؟","همه چی خوبه؟"]
PRE=PRE+["راستش ","ببخشید، ","یه لحظه، ","اول بگو ","خب بگو "]
CHAT_PARAPHRASES=[
    ("سلام عشقم","سلام! خوشحالم که اومدی."),("سلام نفسم","سلام! خوشحالم که اومدی."),("سلام داداش","سلام! خوش اومدی."),
    ("خوبی نفسم؟","خوبم، ممنون. تو چطوری؟"),("خوبی عشقم؟","خوبم، ممنون. تو چطوری؟"),("حالت خوبه داداش؟","خوبم، ممنون. تو چطوری؟"),
    ("فدات شم","قربانت، خوشحالم که اینجایی."),("دمت گرم","خواهش می‌کنم."),("مرسی داداش","خواهش می‌کنم."),
    ("کجایی؟","من یک مدل زبانی هستم و مکان فیزیکی ندارم."),("الان کجایی؟","من یک مدل زبانی هستم و مکان فیزیکی ندارم."),
    ("تو کجایی زندگی می‌کنی؟","من مکان فیزیکی ندارم؛ یک مدل زبانی هستم."),
]

NEW_IDENT=[("می‌شه اسمتو بهم بگی؟","اسم من کوریون است."),("با چه اسمی باید صدات بزنم؟","اسم من کوریون است."),("افتخار آشنایی با کی رو دارم؟","اسم من کوریون است."),
 ("دقیقا دارم با چه چیزی صحبت می‌کنم؟","من کوریون هستم، یک مدل زبانی کوچک."),("یکم درباره خودت بگو.","من کوریون هستم، یک مدل زبانی کوچک."),
 ("پشت این صفحه یه آدم نشسته؟","من انسان نیستم؛ یک مدل زبانی کوچک هستم.")]

HOW_R=[a+" "+b for a in ("خوبم، ممنون.","ممنون، خوبم.","خوبم، مرسی.","خوبم، سپاس.") for b in ("تو چطوری؟","حال تو چطوره؟","تو خوبی؟")]

def conversation(seed=11):
    rng=random.Random(seed); tr=[]; ev=defaultdict(list)
    hello=lambda k:" ".join(x for x in (NAME_A[h(k,1)%2]+"!",NAME_B[h(k,2)%4],NAME_C[h(k,3)%4]) if x)
    all_hello=[" ".join(x for x in (p+"!",q,r) if x) for p in NAME_A for q in NAME_B for r in NAME_C]
    again=[a+" "+b for a in ("سلام دوباره!","دوباره سلام!","بازم سلام!","سلام مجدد!") for b in ("چی تو ذهنته؟","بگو از چی حرف بزنیم.","من گوش می‌دم.","ادامه بدیم؟")]
    def add(cat,key,turns,target,valid=None,hold=6):
        row={"input":prompt(turns),"target":target,"intent":cat,"quality":"synthetic"}
        if h("hold",cat,*key)%hold==0: row["valid_targets"]=valid or [target]; ev[cat].append(row)
        else: tr.append(row)
    greets=[a+b+c for a in HELLO for b in ADDR for c in TAIL]
    for g in greets: add("greeting",[g],[g],hello(g),all_hello)
    for g in greets:
        for n in (1,2,3):
            turns=[]
            for i in range(n): turns+=[rng.choice(HELLO),rng.choice(all_hello if i==0 else again)]
            add("repeated",[g,n],turns+[g],again[h(g,n)%len(again)],again)
    for p,q in itertools.product(PRE+["سلام، ","خب ","ببینم "],HOW): add("conversation",[p,q],[p+q],HOW_R[h(p,q)%len(HOW_R)],HOW_R)
    for q in HOW:
        for g in HELLO: add("conversation",["h",g,q],[g,hello(g),q],HOW_R[h(g,q)%len(HOW_R)],HOW_R)
    for qs,a in IDENT:
        for p,q,hi in itertools.product(PRE[:8],qs,("","سلام، ","خب، ")): add("identity",[hi,p,q],[hi+p+q],a)
        for q in qs:
            for g in HELLO[:4]: add("identity",["ctx",g,q],[g,hello(g),q],a)
    for us,rs in MISC:
        for u,t,p in itertools.product(us,["","!","."],["","خب ","باشه، "]): add("conversation",[p,u,t],[p+u+t],rs[h(u,p)%len(rs)],rs)
    for c,cap in CAPITALS.items():
        for t,p in itertools.product(CAP_T,["","راستی ","بگو "]): add("knowledge",[c,t,p],[p+t.format(c)],[f"پایتخت {c} {cap} است.",f"{cap} پایتخت {c} است."][h(c,t,p)%2],[f"پایتخت {c} {cap} است.",f"{cap} پایتخت {c} است."],hold=8)
        for t in NEW_CAP: ev["newwording_knowledge"].append({"input":prompt([t.format(c)]),"target":f"پایتخت {c} {cap} است.","intent":"knowledge"})
    # arithmetic: the operand PAIR is held out, so a test sum is never trained under any wording
    digits=[fa,str]
    for op,temps,new in (("sum",SUM_T,NEW_SUM),("diff",DIFF_T,NEW_DIFF)):
        for a,b in itertools.product(range(51),range(51)):
            if op=="diff" and b>a: continue
            res=a+b if op=="sum" else a-b
            held=h("pair",op,a,b)%8==0
            if held:
                t=temps[h(a,b)%len(temps)]
                ev["math_"+op].append({"input":prompt([t.format(fa(a),fa(b))]),"target":ANS[0].format(fa(res)),"intent":"math"})
                for t in new: ev["newwording_math"].append({"input":prompt([t.format(fa(a),fa(b))]),"target":ANS[0].format(fa(res)),"intent":"math"})
            else:
                for k,t in enumerate(rng.sample(temps,min(5,len(temps)))):
                    d=digits[k==3]
                    tr.append({"input":prompt([t.format(d(a),d(b))]),"target":rng.choice(ANS).format(fa(res)),"intent":"math","quality":"synthetic"})
    SLOTS=[(["من {} هستم.","اسمم {} است.","بهم می‌گن {}."],["اسم من چیست؟","اسمم چی بود؟","من کی هستم؟"],"اسم شما {} است.","n"),
           (["من در {} زندگی می‌کنم.","من ساکن {} هستم.","خونه من {} است."],["من کجا زندگی می‌کنم؟","خونه من کجاست؟","ساکن کدام شهرم؟"],"شما در {} زندگی می‌کنید.","c"),
           (["رنگ مورد علاقه من {} است.","من عاشق رنگ {} هستم."],["چه رنگی دوست دارم؟","رنگ مورد علاقه‌ام چی بود؟"],"رنگ {} را دوست دارید.","k")]
    cities=list(CAPITALS.values()); ack=["باشه.","چه خوب!","فهمیدم.","ممنون که گفتی."]
    def fill(kind,pool):
        if kind=="n": return sg.nonce_word(rng) if rng.random()<.6 else rng.choice(sg.entity_pool(pool,sg.NAMES))
        if kind=="c": return sg.nonce_word(rng) if rng.random()<.6 else rng.choice(sg.entity_pool(pool,cities))
        return rng.choice(sg.COLORS)
    for i in range(10000):
        si=rng.randrange(3); ss,qs,t,kind=SLOTS[si]; pool="unseen_entity" if i%12==0 else "train"
        e=fill(kind,pool); turns=[rng.choice(ss).format(e),rng.choice(ack)]
        if rng.random()<.3: turns+=[rng.choice(HOW),rng.choice(HOW_R)]
        if rng.random()<.3:
            # distractor fact of another kind: the model has to pick the right one
            s2,_,_,k2=SLOTS[(si+1+rng.randrange(2))%3]; turns+=[rng.choice(s2).format(fill(k2,pool)),rng.choice(ack)]
        row={"input":prompt(turns+[rng.choice(qs)]),"target":t.format(e),"intent":"context","quality":"synthetic"}
        (ev["context"] if pool!="train" else tr).append(row)
    for i in range(300):
        s0,q,t=NEW_CTX[i%2]; e=sg.nonce_word(rng)
        ev["newwording_context"].append({"input":prompt([s0.format(e),rng.choice(ack),q]),"target":t.format(e),"intent":"context"})
    ev["newwording_identity"]=[{"input":prompt([q]),"target":a,"intent":"identity"} for q,a in NEW_IDENT]
    # Natural colloquial Persian variants: training-only paraphrases, never runtime rules.
    for i,(q,t) in enumerate(CHAT_PARAPHRASES):
        for k in range(8):
            add("conversation_paraphrase",[i,k],[q],t if k%2==0 else t.replace("!","."),[t,t.replace("!","."),t],hold=999999)
    return tr,ev

def loose(s): return norm_key(s)

def main():
    ap=argparse.ArgumentParser(); ap.add_argument("--outdir",required=True); ap.add_argument("--target-cap",type=int,default=4); ap.add_argument("--gloss-cap",type=int,default=100); a=ap.parse_args()
    out=Path(a.outdir); old=out/"v8"
    subprocess.check_call([sys.executable,str(HERE/"corpus_v8.py"),"--outdir",str(old),"--skills-train","9000"],stdout=subprocess.DEVNULL)
    read=lambda p:[json.loads(l) for l in p.read_text(encoding="utf-8").splitlines() if l.strip()]
    rows=read(old/"train.jsonl"); rows.sort(key=lambda r:h("o",r["input"]))
    per_t=Counter(); per_i=Counter(); kept=[]
    for r in rows:
        if "skill" not in r:
            if r["intent"] in("greeting","wellbeing_question","thanks"): continue
            if per_t[r["target"]]>=a.target_cap or (r["intent"] in("grammar","question","semantics") and per_i[r["intent"]]>=a.gloss_cap): continue
            per_t[r["target"]]+=1; per_i[r["intent"]]+=1
        kept.append(r)
    kept=[dict(r,input=from_text(r["input"])) for r in kept]
    ctr,ev=conversation()
    # Add compositional in-context reasoning to TRAIN, not only to evaluation.
    # This is essential: the model must learn a reusable relation/logic procedure,
    # rather than merely see the held-out reasoning tasks at test time.
    skill_train=sg.generate("train",12000,17)
    ctr.extend({"input":prompt([r["input"]]),"target":r["target"],"intent":r["intent"],"quality":"synthetic-reasoning"} for r in skill_train)
    for k in ("unseen_combo","unseen_entity"): ev["reasoning_"+k]=[dict(r,input=from_text(r["input"])) for r in read(old/f"skills_{k}.jsonl")]
    # test keys first; then one training row per loosely-normalised input, never a test input
    test_keys={loose(r["input"]) for v in ev.values() for r in v}
    train=[]; seen=set(); dup=leak=0
    for r in kept+ctr:
        k=loose(r["input"])
        if k in test_keys: leak+=1; continue
        if k in seen: dup+=1; continue
        seen.add(k); train.append(r)
    def dump(n,rs): (out/n).write_text("".join(json.dumps(x,ensure_ascii=False)+"\n" for x in rs),encoding="utf-8")
    dump("train.jsonl",train); val=[]
    for k,v in sorted(ev.items()):
        dump(f"test_{k}.jsonl",v)
        if not k.startswith("newwording"): val+=sorted(v,key=lambda r:h("v",r["input"]))[:40]
    dump("val.jsonl",val)
    tc=Counter(r["target"] for r in train)
    audit={"train":len(train),"duplicates_removed":dup,"rows_removed_for_test_overlap":leak,
           "train_test_overlap":sum(loose(r["input"]) in seen for v in ev.values() for r in v),
           "unique_targets":len(tc),"max_rows_per_target":max(tc.values()),
           "by_intent":dict(Counter(r.get("skill") or r["intent"] for r in train).most_common()),"test":{k:len(v) for k,v in ev.items()}}
    assert audit["train_test_overlap"]==0
    (out/"audit.json").write_text(json.dumps(audit,ensure_ascii=False,indent=1),encoding="utf-8"); print(json.dumps(audit,ensure_ascii=False))
if __name__=="__main__": main()

# Trigger v9 neural retraining after workflow correction.
