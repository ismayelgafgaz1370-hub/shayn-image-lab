const chat=document.querySelector("#chat"),input=document.querySelector("#message"),status=document.querySelector("#status"),memory=[];
let neuralModel=null,neuralLoading=null;
function add(t,r){const e=document.createElement("div");e.className="msg "+r;e.textContent=t;chat.appendChild(e);chat.scrollTop=chat.scrollHeight}
async function loadNeuralModel(){if(neuralModel)return neuralModel;if(neuralLoading)return neuralLoading;if(!window.PowerfulTransformer)throw new Error("Transformer runtime failed to load");neuralLoading=fetch("powerful-llama-trained-v4.json?neural=llama-v3",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("model HTTP "+r.status);return r.json()}).then(m=>{if(m.format!==5||m.arch!=="llama")throw new Error("Neural model format is not LLaMA format 5");neuralModel=m;status.textContent="کوریون عصبی: آماده";return m}).finally(()=>{neuralLoading=null});return neuralLoading}
function fallback(text){const r=PowerfulLanguageCore.respond(String(text||"").trim(),memory);memory.push({role:"user",text:String(text||"").trim()},{role:"assistant",text:r.reply});return r.reply}
function cleanNeuralCandidate(reply,prompt,history){
  let r=String(reply||"").replace(/^(?:کاربر|دستیار)\s*:\s*/,"").trim();
  if(!r)return null;
  if(/(?:^|\n)(?:کاربر|دستیار)\s*:/u.test(r))return null;
  if(r.length>1200)return null;
  const previous=new Set((history||[]).filter(x=>x.role==="assistant").map(x=>String(x.text||"").trim()));
  if(previous.has(r))return null;
  if(/^(?:پاسخ مستقیماً از Transformer خام|knowledge not registered|پاسخ ناشناخته)$/i.test(r))return null;
  return r;
}
async function neuralCandidate(prompt,history){
  try{
    const model=await loadNeuralModel();
    // Build the history window in TOKENS, not characters, so the 1024-token\n    // model context is actually respected regardless of Persian BPE tokenization.\n    const tok=model.tokenizer_model;\n    const limit=Math.max(64,Number(model.context)||1024);\n    const all=(history||[]).map(x=>x.role==="user"?"کاربر: "+x.text:"دستیار: "+x.text).join("\n");\n    const q="کاربر: "+prompt+"\nدستیار:";\n    const qTokens=window.PowerfulTransformer.encode(q,tok);\n    const maxHistory=Math.max(0,limit-qTokens.length-1);\n    const hTokens=window.PowerfulTransformer.encode(all,tok);\n    const h=hTokens.length>maxHistory?hTokens.slice(-maxHistory):hTokens;\n    const hText=h.length?window.PowerfulTransformer.decode(h,tok)+"\n":"";\n    const p=hText+q;
    return cleanNeuralCandidate(window.PowerfulTransformer.generate(p,model,80,{temperature:0.62,topK:32,topP:0.9,repetitionPenalty:1.15}),prompt,history);
  }catch(e){console.warn("Neural candidate unavailable",e);return null}
}
async function respondWithQuorion(text){
  const prompt=String(text||"").trim();
  if(!prompt)return "";
  const core=PowerfulLanguageCore.respond(prompt,memory);
  let reply=core.reply;
  // The language/reasoning core is the verifier and first responder.
  // The neural model is an optional candidate only when the core lacks knowledge.
  if(core.needsKnowledge){
    const candidate=await neuralCandidate(prompt,memory);
    if(candidate){
      // Never let the small neural model override a deterministic calculation,
      // contradiction check, identity/context answer, or a known knowledge hit.
      const blocked=/^(?:حاصلش|نه؛|بله؛|دربارهٔ این موضوع تناقض|تو |من کوریونم|باشه، اسمت|هنوز اسمت)/;
      if(!blocked.test(candidate) && candidate.length>=2) reply=candidate;
    }
  }
  memory.push({role:"user",text:prompt},{role:"assistant",text:reply});
  return reply;
}
function historyFrom(s){try{const a=JSON.parse(s||"[]");return Array.isArray(a)?a.filter(x=>x&&typeof x.text==="string").map(x=>({role:x.role==="assistant"?"assistant":"user",text:x.text})):[]}catch(e){return[]}}
function structured(fn){try{const r=fn();return JSON.stringify({ok:r.ok!==false,reply:r.reply,needsKnowledge:!!r.needsKnowledge,frame:r.frame,source:r.source,engine:r.engine})}catch(e){return JSON.stringify({ok:false,error:{code:"ENGINE_ERROR",message:String(e.message||e)}})}}
window.quorionRespond=function(text){return respondWithQuorion(text)};
window.quorionReset=function(){memory.length=0};
window.quorionRespondEx=function(text,historyJson){return structured(()=>PowerfulLanguageCore.respond(String(text||"").trim(),historyFrom(historyJson)))};
window.quorionRespondWithEvidenceEx=function(text,evidence,historyJson){return structured(()=>PowerfulLanguageCore.respondWithEvidence(String(text||"").trim(),historyFrom(historyJson),String(evidence||"")))};
window.quorionRespondWithEvidence=function(text,evidence){const prompt=String(text||"").trim();const r=PowerfulLanguageCore.respondWithEvidence(prompt,memory,String(evidence||""));memory.push({role:"user",text:prompt},{role:"assistant",text:r.reply});return r.reply};

async function sendMessage(){
  const text=input.value.trim();
  if(!text)return false;
  add(text,"user");
  input.value="";
  input.focus();
  status.textContent="کوریون عصبی: در حال فکر...";
  try{
    const reply=await respondWithQuorion(text);
    add(reply||"پاسخی تولید نشد.","engine");
    status.textContent="کوریون عصبی: آماده";
  }catch(e){
    console.error(e);
    const reply=fallback(text);
    add(reply,"engine");
    status.textContent="کوریون: حالت پشتیبان";
  }
  return true;
}
window.PowerfulEngineReady=true;window.PowerfulNeuralQuorionReady=false;window.sendMessage=sendMessage;loadNeuralModel().then(()=>window.PowerfulNeuralQuorionReady=true).catch(()=>{});add("سلام! اینجا مستقیماً با مغز عصبی کوریون گفتگو می‌کنی.","engine");
