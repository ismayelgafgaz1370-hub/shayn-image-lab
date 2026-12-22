// Runs web/engine.js against an assembled Pages directory: node web_neural_only.test.js <site> <model.json>
const fs=require("fs"),path=require("path"),assert=require("assert");
const [site,modelPath]=process.argv.slice(2);
const html=fs.readFileSync(path.join(site,"index.html"),"utf8");
for(const m of html.matchAll(/<script src="([^"]+)"/g)){const p=m[1].split("?")[0];assert.ok(!p.startsWith("..")&&!p.startsWith("/"),"path leaves the site: "+p);assert.ok(fs.existsSync(path.join(site,p)),"missing script: "+p)}
const engine=fs.readFileSync(path.join(site,"engine.js"),"utf8");
const T=require(path.resolve(site,"neural/transformer.js")),model=JSON.parse(fs.readFileSync(modelPath,"utf8"));
assert.ok(fs.existsSync(path.join(site,engine.match(/fetch\("([^"?]+)/)[1])),"model file name used by engine.js is not in the site");
async function run(ok){
  const added=[],el=()=>({value:"",textContent:"",className:"",focus(){},appendChild(e){added.push(e)}}),input=el();
  const sent=[],win={PowerfulTransformer:{generate:(p,m,n,o)=>{sent.push(p);return T.generate(p,m,n,o)}},
    PowerfulLanguageCore:{respond(){throw new Error("rule engine used by chat")}}};
  new Function("window","document","fetch","PowerfulLanguageCore","console",engine)(win,
    {querySelector:s=>s==="#message"?input:el(),createElement:el},
    async()=>ok?{ok:true,json:async()=>model}:{ok:false,status:404},win.PowerfulLanguageCore,{warn(){},error(){}});
  for(const q of ["سلام","خوبی؟"]){input.value=q;await win.sendMessage()}
  return {replies:added.filter(e=>/engine|error/.test(e.className)),sent};
}
(async()=>{
  const good=await run(true);
  assert.strictEqual(good.sent.length,2);
  assert.strictEqual(good.sent[0],"کاربر: سلام\nدستیار:");
  assert.ok(good.sent[1].startsWith("کاربر: سلام\nدستیار: ")&&good.sent[1].endsWith("\nکاربر: خوبی؟\nدستیار:"));
  assert.ok(good.replies.every(e=>e.className.includes("engine")));
  const bad=await run(false);
  assert.strictEqual(bad.sent.length,0);
  assert.ok(bad.replies.length===2&&bad.replies.every(e=>e.className.includes("error")),"a failed model load must show an error, not a reply");
  // context trimming keeps the current turn; sampling options stay usable
  const long="کاربر: من در رشت زندگی می‌کنم.\nدستیار: باشه.\n".repeat(30)+"کاربر: من کجا زندگی می‌کنم؟\nدستیار:";
  assert.strictEqual(typeof T.generate(long,model,8),"string");
  assert.strictEqual(typeof T.generate("کاربر: سلام\nدستیار:",model,8,{temperature:.8,topK:20,topP:.9,random:()=>.5}),"string");
  console.log("WEB NEURAL-ONLY PASS");
})().catch(e=>{console.error(e);process.exit(1)});
