"""Compositional, in-context skill data (synthetic, labelled quality="synthetic").

Why this exists
---------------
The older corpora (v4-v6) teach canned intent->reply mappings and templated
grammar glosses; they contain no negation, comparison, reference resolution,
conditional reasoning or multi-turn context. A model cannot learn what its data
never exercises. This module generates those skills *in context*: every fact
needed for the answer is inside the prompt, so the only way to answer unseen
prompts is to read and combine the prompt (not to recall a memorised pair).

Generalisation is measured with three disjoint pools, decided by a stable hash:
  * train          : entities from the TRAIN pool, combinations not held out
  * unseen_combo   : TRAIN-pool entities in combinations never used in training
  * unseen_entity  : entities that never occur in any training row
No function here knows any test answer; answers are computed from the facts
placed in the prompt by the same generic rule for every pool.
"""
import hashlib,itertools,random

NAMES=["پدرام","ماندانا","فرهاد","یگانه","داریوش","آیدا","کوروش","لیلا","بابک","ژاله","نوید","سمیرا","تورج","غزل","آرش","پگاه","شهاب","نازنین","وحید","مهسا","سعید","زهرا","امیر","فاطمه","جواد","سمانه","کاوه","رؤیا","ایمان","شبنم","علی","رضا","سارا","مریم","حسین","نیلوفر","کامران","پرستو","بهروز","آرزو","مهدی","الهام","سینا","ندا","امید","شیرین","کیان","هانیه","پوریا","مینا"]
ANIMALS=["فیل","مورچه","گربه","سگ","اسب","خرگوش","شیر","موش","گاو","روباه","زرافه","لاک‌پشت","عقاب","ماهی","گرگ","خرس","میمون","قورباغه","پلنگ","بز"]
THINGS=["جاروبرقی","کتری","پنکه","آینه","قاب","کلاه","دستکش","شانه","قیچی","ظرف","بشقاب","چاقو","پتو","فرش","ساک","نقشه","ماسک","سطل","طناب","کتاب","مداد","ماشین","دوچرخه","ساعت","کیف","لپ‌تاپ","چتر","کفش","گلدان","تلفن","میز","صندلی","لیوان","دفتر","کلید","عینک","توپ","چراغ","قلم"]
COLORS=["قرمز","آبی","سبز","زرد","سفید","سیاه"]
ADJ=[("بزرگ","کوچک","بزرگ‌تر","کوچک‌تر"),("سریع","کند","سریع‌تر","کندتر"),("سنگین","سبک","سنگین‌تر","سبک‌تر"),
     ("بلند","کوتاه","بلندتر","کوتاه‌تر"),("گران","ارزان","گران‌تر","ارزان‌تر"),("قوی","ضعیف","قوی‌تر","ضعیف‌تر")]
EVENTS=[("باران ببارد","باران می‌بارد","زمین خیس می‌شود"),("هوا سرد شود","هوا سرد شده است","آب یخ می‌زند"),("چراغ روشن باشد","چراغ روشن است","اتاق روشن است"),
        ("کلید را بزنی","کلید را زدی","در باز می‌شود"),("مطالعه کنی","مطالعه کردی","دانشت بیشتر می‌شود"),("زود بخوابی","زود خوابیدی","صبح سرحال هستی"),
        ("آب بدهی","آب دادی","گل رشد می‌کند"),("آتش روشن شود","آتش روشن شده است","اتاق گرم می‌شود"),
        ("پنجره را باز کنی","پنجره را باز کردی","هوای اتاق تازه می‌شود"),("بیشتر تمرین کنی","بیشتر تمرین کردی","مهارتت بهتر می‌شود"),
        ("برف ببارد","برف می‌بارد","جاده لغزنده می‌شود"),("باتری شارژ باشد","باتری شارژ است","گوشی روشن می‌شود"),
        ("زود راه بیفتی","زود راه افتادی","به موقع می‌رسی"),("غذا را بپزی","غذا را پختی","غذا آماده می‌شود"),
        ("خورشید بتابد","خورشید می‌تابد","هوا گرم می‌شود"),("در را قفل کنی","در را قفل کردی","خانه امن می‌ماند")]

def _h(*parts):
    return int(hashlib.sha256("|".join(map(str,parts)).encode()).hexdigest()[:8],16)

def _reserved_words():
    import re
    txt=" ".join(a+" "+b+" "+c for a,b,c in EVENTS)+" "+" ".join(FILL_A+FILL_U)
    return set(re.split(r"[\s،.؟:]+",txt))

def entity_pool(pool,items):
    res=_reserved_words()
    tr=[x for x in items if _h("ent",x)%4!=0 or x in res]; un=[x for x in items if _h("ent",x)%4==0 and x not in res]
    return tr if pool in("train","unseen_combo") else un

CONS="بپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی"; VOW="ایو"
def nonce_word(rng):
    n=rng.choice([2,3,3,4]); w=""
    for i in range(n):
        w+=rng.choice(CONS)+(rng.choice(VOW) if rng.random()<.7 else "")
    return w if len(w)>=3 else w+rng.choice(CONS)

NONCE_RATE=0.5
def ent(rng,pool,items):
    if pool=="train" and rng.random()<NONCE_RATE: return nonce_word(rng)
    return rng.choice(entity_pool(pool,items))
def ents(rng,pool,items,k):
    out=[]
    while len(out)<k:
        e=ent(rng,pool,items)
        if e not in out: out.append(e)
    return out

def combo_ok(pool,key):
    held=_h("combo",key)%5==0
    return (not held) if pool=="train" else held

def _pick(rng,items,k): return rng.sample(items,k)

def cmp_direct(rng,pool):
    a,b=ents(rng,pool,ANIMALS+THINGS,2); p,o,cp,co=rng.choice(ADJ)
    if rng.random()<.5: a,b=b,a
    ask_pos=rng.random()<.5
    facts=[f"{a} {p} است",f"{b} {o} است"]; rng.shuffle(facts)
    q=f"کدام {cp if ask_pos else co} است؟"; ans=a if ask_pos else b
    return {"input":" و ".join(facts)+". "+q,"target":f"{ans} {cp if ask_pos else co} است.","skill":"comparison"},(a,b,p)

def cmp_relative(rng,pool):
    a,b=ents(rng,pool,ANIMALS+THINGS,2); p,o,cp,co=rng.choice(ADJ); ask_pos=rng.random()<.5
    q_adj=cp if ask_pos else co; ans=a if ask_pos else b
    return {"input":f"{a} از {b} {cp} است. کدام {q_adj} است؟","target":f"{ans} {q_adj} است.","skill":"comparison"},(a,b,p)

def transitive(rng,pool):
    a,b,c=ents(rng,pool,NAMES,3); p,o,cp,co=rng.choice(ADJ); sup_p=cp+"ین"; sup_o=co+"ین"; top=rng.random()<.5
    facts=[f"{a} از {b} {cp} است",f"{b} از {c} {cp} است"]; rng.shuffle(facts)
    q=f"کدام یک {sup_p if top else sup_o} است؟"
    return {"input":". ".join(facts)+". "+q,"target":f"{a if top else c} {sup_p if top else sup_o} است.","skill":"transitive_reasoning"},(a,b,c,p)

def negation(rng,pool):
    x=ent(rng,pool,ANIMALS+THINGS); p,o,cp,co=rng.choice(ADJ); adj=rng.choice([p,o]); other=o if adj==p else p
    state=rng.choice(["pos","neg"]); asked=rng.choice([adj,other]) if rng.random()<.35 else adj
    fact=f"{x} {adj} است" if state=="pos" else f"{x} {adj} نیست"; q=f"آیا {x} {asked} است؟"
    if asked==adj: tgt=("بله" if state=="pos" else "نه")+f"، {x} {adj} "+("است." if state=="pos" else "نیست.")
    else: tgt=f"نه، {x} {asked} نیست." if state=="pos" else "نمی‌توان با قطعیت گفت."
    return {"input":fact+". "+q,"target":tgt,"skill":"negation"},(x,adj,state,asked)

def conditional(rng,pool):
    (P,PA,_),(_,_,Q)=rng.choice(EVENTS),rng.choice(EVENTS); kind=rng.choice(["mp","deny","aff","mt"]); base=f"اگر {P}، {Q}."
    if kind=="mp": inp=f"{base} {PA}. پس چه می‌شود؟"; tgt=f"{Q}."
    elif kind=="deny": inp=f"{base} شرط برقرار نیست. آیا نتیجه قطعاً برقرار است؟"; tgt="نه لزوماً؛ وقتی شرط برقرار نباشد نتیجه قطعی نیست."
    elif kind=="aff": inp=f"{base} نتیجه برقرار است. آیا شرط قطعاً برقرار بوده؟"; tgt="نه لزوماً؛ برقرار بودن نتیجه شرط را ثابت نمی‌کند."
    else: inp=f"{base} نتیجه برقرار نیست. آیا شرط برقرار بوده؟"; tgt="نه؛ اگر شرط برقرار بود نتیجه هم برقرار می‌شد."
    return {"input":inp,"target":tgt,"skill":"conditional_reasoning"},(P,Q)

FILL_A=["خوشحالم.","جالب است.","باشه.","متوجه شدم.","ممنون که گفتی.","خیلی خوب."]
FILL_U=["هوا امروز خوب است.","کمی خسته‌ام.","امروز روز شلوغی بود.","یک سؤال دارم."]
def memory_turn(rng,pool):
    n=ent(rng,pool,NAMES); t=ent(rng,pool,THINGS); kind=rng.choice(["name","like"]); fa=rng.choice(FILL_A); fu=rng.choice([None]+FILL_U)
    mid=f"کاربر: {fu}\nدستیار: {rng.choice(FILL_A)}\n" if fu else ""
    if kind=="name": ctx=f"کاربر: من {n} هستم.\nدستیار: {fa}\n{mid}کاربر: اسم من چیست؟"; tgt=f"اسم شما {n} است."; key=(n,fa,fu,mid)
    else: ctx=f"کاربر: من {t} دوست دارم.\nدستیار: {fa}\n{mid}کاربر: چه چیزی دوست دارم؟"; tgt=f"شما {t} دوست دارید."; key=(t,fa,fu,mid)
    return {"input":ctx,"target":tgt,"skill":"multi_turn_context"},key

def ordinal_ref(rng,pool):
    a,b=ents(rng,pool,THINGS,2); c1,c2=_pick(rng,COLORS,2); first=rng.random()<.5; ref="اولی" if first else "دومی"; col=c1
    return {"input":f"من یک {a} و یک {b} دارم. {ref} {col} است. چه چیزی {col} است?","target":f"{a if first else b} {col} است.","skill":"reference_resolution"},(a,b,first)

def owner_ref(rng,pool):
    p1,p2=ents(rng,pool,NAMES,2); t1,t2=ents(rng,pool,THINGS,2); who=rng.random()<.5; qn,qt=(p1,t1) if who else (p2,t2)
    return {"input":f"{p1} یک {t1} دارد و {p2} یک {t2} دارد. {qn} چه دارد؟","target":f"{qn} یک {qt} دارد.","skill":"entity_binding"},(p1,p2,t1,t2)

GENS=[cmp_direct,cmp_relative,transitive,negation,conditional,memory_turn,ordinal_ref,owner_ref]
SKILLS=[g.__name__ for g in GENS]

def generate(pool,n,seed):
    out=[]; seen=set(); per=max(1,n//len(GENS))
    for g in GENS:
        rng=random.Random(f"{pool}:{seed}:{g.__name__}"); got=0; tries=0
        while got<per and tries<per*60:
            tries+=1; row,key=g(rng,pool)
            if pool!="unseen_entity" or g is conditional:
                if not combo_ok(pool,(g.__name__,)+tuple(sorted(map(str,key)))): continue
            if row["input"] in seen: continue
            seen.add(row["input"]); row.update({"intent":row["skill"],"quality":"synthetic","type":"compositional-in-context"}); out.append(row); got+=1
    return out

if __name__=="__main__":
    import argparse,json
    ap=argparse.ArgumentParser(); ap.add_argument("--pool",default="train"); ap.add_argument("-n",type=int,default=10); ap.add_argument("--seed",type=int,default=0)
    a=ap.parse_args()
    for r in generate(a.pool,a.n,a.seed): print(json.dumps(r,ensure_ascii=False))
