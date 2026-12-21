const chat=document.querySelector("#chat"),input=document.querySelector("#message"),status=document.querySelector("#status"),memory=[];

let neuralModel=null;
let neuralLoading=null;

function add(t,r){const e=document.createElement("div");e.className="msg "+r;e.textContent=t;chat.appendChild(e);chat.scrollTop=chat.scrollHeight}

async function loadNeuralModel(){
  if(neuralModel)return neuralModel;
  if(neuralLoading)return neuralLoading;
  if(!window.PowerfulTransformer)throw new Error("Transformer runtime failed to load");
  neuralLoading=fetch("powerful-llama-trained-v4.json?neural=quorion-v2",{cache:"no-store"})
    .then(r=>{if(!r.ok)throw new Error("model HTTP "+r.status);return r.json()})
    .then(m=>{neuralModel=m;status.textContent="کوریون عصبی: آماده";return m})
    .finally(()=>{neuralLoading=null});
  return neuralLoading;
}

function quorionFallback(text){
  const r=PowerfulLanguageCore.respond(String(text||"").trim(),memory);
  memory.push({role:"user",text:String(text||"").trim()},{role:"assistant",text:r.reply});
  return r.reply;
}

async function respondWithQuorion(text){
  const prompt=String(text||"").trim();
  const model=await loadNeuralModel();
  const history=memory.slice(-12).map(x=>x.role+": "+x.text).join("\n");
  const neuralPrompt=history?history+"\nuser: "+prompt+"\nassistant:":"user: "+prompt+"\nassistant:";
  const raw=window.PowerfulTransformer.generate(neuralPrompt,model,80,0);
  let reply=String(raw||"").trim();
  reply=reply.replace(/^(?:user|assistant)\s*:\s*/i,"").trim();
  if(!reply)reply=quorionFallback(prompt);
  memory.push({role:"user",text:prompt},{role:"assistant",text:reply});
  return reply;
}

function resetQuorion(){memory.length=0}

async function sendMessage(){
  const text=input.value.trim();
  if(!text)return false;
  add(text,"user");
  input.value="";input.focus();
  status.textContent="کوریون عصبی: در حال فکر...";
  try{
    const reply=await respondWithQuorion(text);
    add(reply,"engine");
    status.textContent="کوریون عصبی: آماده";
  }catch(e){
    console.error(e);
    try{
      const reply=quorionFallback(text);
      add(reply,"engine");
      status.textContent="کوریون: حالت پشتیبان";
    }catch(f){
      add("خطای هسته زبان: "+e.message,"engine");
      status.textContent="هسته: خطای runtime";
    }
  }
  return true;
}

window.quorionRespond=function(text){return respondWithQuorion(text)};
window.quorionReset=function(){resetQuorion()};
window.quorionRespondWithEvidence=function(text,evidence){
  const prompt=String(text||"").trim();
  const r=PowerfulLanguageCore.respondWithEvidence(prompt,memory,String(evidence||""));
  const lastUser=memory.filter(x=>x.role==="user").at(-1)?.text||"";
  if(lastUser!==prompt)memory.push({role:"user",text:prompt});
  memory.push({role:"assistant",text:r.reply});
  return r.reply;
};
function historyFrom(json){try{const a=JSON.parse(json);return Array.isArray(a)?a.filter(x=>x&&typeof x.text==="string"&&(x.role==="user"||x.role==="assistant")).slice(-40).map(x=>({role:x.role,text:x.text})):[]}catch(_){return[]}}
function structured(fn){try{const r=fn();return JSON.stringify({ok:r.ok!==false,reply:String(r.reply||""),needsKnowledge:!!r.needsKnowledge,source:String(r.source||"")})}catch(err){return JSON.stringify({ok:false,reply:"",needsKnowledge:false,source:"error",error:String(err&&err.message||err)})}}
window.quorionRespondEx=function(text,historyJson){return structured(()=>PowerfulLanguageCore.respond(String(text||"").trim(),historyFrom(historyJson)))};
window.quorionRespondWithEvidenceEx=function(text,evidence,historyJson){return structured(()=>PowerfulLanguageCore.respondWithEvidence(String(text||"").trim(),historyFrom(historyJson),String(evidence||"")))};
window.PowerfulEngineReady=true;
window.PowerfulNeuralQuorionReady=false;
loadNeuralModel().then(()=>{window.PowerfulNeuralQuorionReady=true;status.textContent="کوریون عصبی: آماده"}).catch(e=>{status.textContent="کوریون عصبی: در حال آماده‌سازی";console.warn(e)});
window.sendMessage=sendMessage;
add("سلام! اینجا مستقیماً با مغز عصبی کوریون گفتگو می‌کنی.","engine");