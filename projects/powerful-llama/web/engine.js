const chat=document.querySelector("#chat"),input=document.querySelector("#message"),status=document.querySelector("#status"),memory=[];

function add(t,r){const e=document.createElement("div");e.className="msg "+r;e.textContent=t;chat.appendChild(e);chat.scrollTop=chat.scrollHeight}

function respondWithQuorion(text){
  const r=PowerfulLanguageCore.respond(String(text||"").trim(),memory);
  memory.push({role:"user",text:String(text||"").trim()},{role:"assistant",text:r.reply});
  return r.reply;
}

function resetQuorion(){
  memory.length=0;
}

function sendMessage(){
  const text=input.value.trim();
  if(!text)return false;
  add(text,"user");
  try{
    const reply=respondWithQuorion(text);
    add(reply,"engine");
    status.textContent="کوریون: آماده";
  }catch(e){
    add("خطای هسته زبان: "+e.message,"engine");
    status.textContent="هسته: خطای runtime";
    console.error(e);
  }
  input.value="";
  input.focus();
  return true;
}

window.quorionRespond=function(text){return respondWithQuorion(text)};
window.quorionReset=function(){resetQuorion()};
window.quorionRespondWithEvidence=function(text,evidence){
  const prompt=String(text||"").trim();
  const r=PowerfulLanguageCore.respondWithEvidence(prompt,memory,String(evidence||""));
  const lastUser=memory.filter(x=>x.role==="user").at(-1)?.text||"";
  if(lastUser!==prompt) memory.push({role:"user",text:prompt});
  memory.push({role:"assistant",text:r.reply});
  return r.reply;
};
window.PowerfulEngineReady=true;
window.sendMessage=sendMessage;
add("سلام! اینجا می‌توانی مستقیماً با هسته واحد زبان هوشمند گفتگو کنی.","engine");