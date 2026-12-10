import { shaynNeuralSuperResolution, shaynSuperResolutionCapabilities } from './shaynImageSuperResolution.js?v=2';
// Shayn Core local image generation.
// Local-first browser inference: WebGPU when available, experimental WASM fallback otherwise.
// No image API, agent, Replicate, Cloudflare or Pollinations request is used for inference.
let clientPromise = null;
let loaded = false;
let activeBackend = null;
let activeModel = null;
let activeQualityTier = null;

const WASM_PATHS = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const MODEL_BASE_URLS = [
  'https://huggingface.co/schmuell/sd-turbo-ort-web/resolve/main',
  'https://hf-mirror.com/schmuell/sd-turbo-ort-web/resolve/main'
];

async function getClient(){
  if(!clientPromise){
    clientPromise = import('https://esm.sh/web-txt2img@0.3.1')
      .then(mod => ({
        detect: () => mod.detectCapabilities(),
        load: (model, options={}, onProgress) => mod.loadModel(model,{
          ...options,
          onProgress
        }),
        unload: () => mod.unloadModel(),
        generate: (params, onProgress) => ({
          promise: mod.generateImage({...params,onProgress}),
          abort: () => {}
        })
      }));
  }
  return clientPromise;
}

function blobToDataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result||''));
    reader.onerror=()=>reject(reader.error||new Error('نتوانستم تصویر داخلی را بخوانم.'));
    reader.readAsDataURL(blob);
  });
}

function getResolutionProfile(deviceTier, options={}){
  const requested=String(options.resolution||'auto').toLowerCase();
  if(requested==='standard') return {label:'standard',width:512,height:512,scale:1};
  if(requested==='high') return deviceTier==='ultra'||deviceTier==='high'
    ? {label:'high',width:1024,height:1024,scale:2}
    : {label:'high-compatible',width:768,height:768,scale:1.5};
  if(requested==='ultra' && deviceTier==='ultra')
    return {label:'ultra',width:1536,height:1536,scale:3};
  if(deviceTier==='ultra') return {label:'ultra',width:1536,height:1536,scale:3};
  if(deviceTier==='high') return {label:'high',width:1024,height:1024,scale:2};
  if(deviceTier==='balanced') return {label:'balanced',width:768,height:768,scale:1.5};
  return {label:'standard',width:512,height:512,scale:1};
}

async function resizeBlobToTarget(blob, target){
  if(target.scale===1) return blob;
  const bitmap=await createImageBitmap(blob);
  const canvas=document.createElement('canvas');
  canvas.width=target.width;
  canvas.height=target.height;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx){bitmap.close();return blob;}
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(bitmap,0,0,target.width,target.height);
  bitmap.close();
  return await new Promise((resolve,reject)=>{
    canvas.toBlob(out=>out?resolve(out):reject(new Error('تغییر اندازه خروجی انجام نشد.')),'image/png',0.95);
  });
}


const MODEL_CACHE_NAME = 'web-txt2img-v1';
const RESUMABLE_CHUNK_SIZE = 32 * 1024 * 1024;
const RESUMABLE_MAX_RETRIES = 3;

function chunkRequest(url, index){
  return new Request(url + (url.includes('?')?'&':'?') + '__shayn_chunk=' + index);
}

async function probeRange(url){
  const res=await fetch(url,{headers:{Range:'bytes=0-0'},cache:'no-store'});
  if(res.status!==206) return {supported:false,response:res};
  const range=res.headers.get('content-range')||'';
  try{await res.body?.cancel();}catch{}
  const match=range.match(/^bytes\\s+0-0\\/(\\d+)$/i);
  const total=match?Number(match[1]):Number(res.headers.get('content-length')||0);
  return {supported:Number.isFinite(total)&&total>0,response:res,total};
}

async function downloadChunkWithRetry(url,start,end,onBytes){
  let lastError=null;
  for(let attempt=1;attempt<=RESUMABLE_MAX_RETRIES;attempt++){
    try{
      const res=await fetch(url,{headers:{Range:'bytes='+start+'-'+end},cache:'no-store'});
      if(res.status!==206) throw new Error('سرور دانلود تکه‌ای را نپذیرفت (HTTP '+res.status+').');
      const buf=await res.arrayBuffer();
      const expected=end-start+1;
      if(buf.byteLength!==expected) throw new Error('تکهٔ دریافتی ناقص بود: '+buf.byteLength+' از '+expected+' بایت.');
      onBytes?.(buf.byteLength);
      return new Response(buf,{status:200,headers:{'Content-Type':'application/octet-stream','Content-Length':String(buf.byteLength)}});
    }catch(error){
      lastError=error;
      if(attempt<RESUMABLE_MAX_RETRIES) await new Promise(resolve=>setTimeout(resolve,700*attempt));
    }
  }
  throw lastError||new Error('دانلود تکه ناموفق بود.');
}

async function ensureResumableModelAsset(url,modelId,assetName,onProgress,grandOffset,grandTotal){
  const cache=await caches.open(MODEL_CACHE_NAME);
  const finalReq=new Request(url);
  const existing=await cache.match(finalReq);
  if(existing){
    const size=Number(existing.headers.get('content-length')||0);
    onProgress?.({phase:'download',asset:assetName,bytesDownloaded:grandOffset+size,totalBytesExpected:grandTotal,pct:Math.min(100,Math.round(((grandOffset+size)/grandTotal)*100)),message:'فایل '+assetName+' از Cache آماده است.'});
    return size;
  }

  const probe=await probeRange(url);
  if(!probe.supported){
    const res=probe.response;
    const fallback=res.status===200?res:await fetch(url,{cache:'no-store'});
    if(!fallback.ok) throw new Error('دانلود '+assetName+' ناموفق بود: HTTP '+fallback.status);
    const total=Number(fallback.headers.get('content-length')||0)||await fallback.clone().arrayBuffer().then(b=>b.byteLength);
    await cache.put(finalReq,fallback.clone());
    onProgress?.({phase:'download',asset:assetName,bytesDownloaded:grandOffset+total,totalBytesExpected:grandTotal,pct:Math.min(100,Math.round(((grandOffset+total)/grandTotal)*100)),message:'فایل '+assetName+' کامل دریافت و Cache شد.'});
    return total;
  }

  const total=probe.total;
  const chunkCount=Math.ceil(total/RESUMABLE_CHUNK_SIZE);
  let completedBytes=0;
  for(let i=0;i<chunkCount;i++){
    const req=chunkRequest(url,i);
    const start=i*RESUMABLE_CHUNK_SIZE;
    const end=Math.min(total-1,start+RESUMABLE_CHUNK_SIZE-1);
    const chunkSize=end-start+1;
    if(await cache.match(req)){
      completedBytes+=chunkSize;
      onProgress?.({
        phase:'download',asset:assetName,
        bytesDownloaded:grandOffset+completedBytes,
        totalBytesExpected:grandTotal,
        pct:Math.min(100,Math.round(((grandOffset+completedBytes)/grandTotal)*100)),
        message:'بخش ذخیره‌شدهٔ '+assetName+' آماده است — بخش '+(i+1)+' از '+chunkCount
      });
      continue;
    }
    let receivedForChunk=0;
    const chunk=await downloadChunkWithRetry(url,start,end,loaded=>{
      receivedForChunk+=loaded;
      const currentBytes=Math.min(total,completedBytes+receivedForChunk);
      onProgress?.({
        phase:'download',asset:assetName,
        bytesDownloaded:grandOffset+currentBytes,
        totalBytesExpected:grandTotal,
        pct:Math.min(100,Math.round(((grandOffset+currentBytes)/grandTotal)*100)),
        message:'دانلود تکه‌ای '+assetName+' — بخش '+(i+1)+' از '+chunkCount
      });
    });
    await cache.put(req,chunk);
    completedBytes+=chunkSize;
  }

  const stream=new ReadableStream({
    async start(controller){
      try{
        for(let i=0;i<chunkCount;i++){
          const response=await cache.match(chunkRequest(url,i));
          if(!response) throw new Error('بخش '+(i+1)+' از '+chunkCount+' پیدا نشد.');
          const reader=response.body?.getReader();
          if(!reader) throw new Error('خواندن بخش '+(i+1)+' ممکن نیست.');
          while(true){
            const part=await reader.read();
            if(part.done) break;
            if(part.value) controller.enqueue(part.value);
          }
        }
        controller.close();
      }catch(error){controller.error(error);}
    }
  });
  await cache.put(finalReq,new Response(stream,{status:200,headers:{
    'Content-Type':'application/octet-stream',
    'Content-Length':String(total),
    'Cache-Control':'public, max-age=31536000'
  }}));
  for(let i=0;i<chunkCount;i++) await cache.delete(chunkRequest(url,i));
  onProgress?.({phase:'download',asset:assetName,bytesDownloaded:grandOffset+total,totalBytesExpected:grandTotal,pct:Math.min(100,Math.round(((grandOffset+total)/grandTotal)*100)),message:'فایل '+assetName+' کامل شد و در Cache اصلی قرار گرفت.'});
  return total;
}

async function prepareResumableModelCache(base,onProgress){
  if(typeof caches==='undefined') return {supported:false,bytes:0,total:0};
  const assets=[
    {url:base+'/unet/model.onnx',name:'UNet'},
    {url:base+'/text_encoder/model.onnx',name:'Text Encoder'},
    {url:base+'/vae_decoder/model.onnx',name:'VAE Decoder'}
  ];
  let sizes=[];
  for(const asset of assets){
    const cached=await caches.open(MODEL_CACHE_NAME).then(cache=>cache.match(new Request(asset.url)));
    if(cached){
      sizes.push(Number(cached.headers.get('content-length')||0));
      continue;
    }
    try{
      const probe=await probeRange(asset.url);
      sizes.push(probe.supported?probe.total:0);
    }catch{sizes.push(0);}
  }
  const knownTotal=sizes.reduce((a,b)=>a+b,0);
  let offset=0;
  for(const asset of assets){
    const estimatedTotal=knownTotal||2398*1024*1024;
    const size=await ensureResumableModelAsset(asset.url,'sd-turbo',asset.name,onProgress,offset,estimatedTotal);
    offset+=size;
  }
  return {supported:true,bytes:offset,total:knownTotal||offset};
}

async function getModelCacheStatus(model='sd-turbo'){
  if(typeof caches==='undefined') return {supported:false,entries:0,bytes:0};
  try{
    const cache=await caches.open('web-txt2img-v1');
    const requests=await cache.keys();
    let entries=0,bytes=0;
    for(const request of requests){
      if(!request.url.includes('/sd-turbo-ort-web/') || request.url.includes('__shayn_chunk=')) continue;
      entries++;
      const response=await cache.match(request);
      const size=Number(response?.headers?.get('content-length')||0);
      if(Number.isFinite(size)&&size>0) bytes+=size;
    }
    return {supported:true,model,entries,bytes};
  }catch(error){
    return {supported:false,entries:0,bytes:0,error:error?.message||String(error)};
  }
}

function makeError(message, endpoint='local-model'){
  const e=new Error(message);
  e.provider='Shayn Core Local Image Engine';
  e.status=0;
  e.endpoint=endpoint;
  return e;
}

async function detectBackends(client){
  const caps=await client.detect();
  return {
    webgpu:!!caps?.webgpu,
    wasm:!!caps?.wasm,
    shaderF16:!!caps?.shaderF16
  };
}

function getDeviceProfile(caps){
  const cores=Math.max(1,Number(navigator.hardwareConcurrency||2));
  const memory=Math.max(0,Number(navigator.deviceMemory||0));
  const strongGpu=!!caps.webgpu && !!caps.shaderF16;
  const score=(strongGpu?5:0)+(caps.webgpu?3:0)+(memory>=8?3:memory>=4?2:1)+(cores>=12?3:cores>=8?2:cores>=4?1:0);

  if(score>=10) return {
    tier:'ultra',
    model:'janus-pro-1b',
    promptSuffix:'high detail, refined lighting, realistic materials, intricate details, professional image quality'
  };
  if(score>=7) return {
    tier:'high',
    model:'sd-turbo',
    promptSuffix:'high detail, refined lighting, realistic materials, crisp professional image'
  };
  if(score>=4) return {
    tier:'balanced',
    model:'sd-turbo',
    promptSuffix:'detailed, clean lighting, sharp subject'
  };
  return {
    tier:'compatibility',
    model:'sd-turbo',
    promptSuffix:'clear subject, clean composition'
  };
}

function getGenerationProfile(profile, options={}){
  const requested=String(options.quality||'auto').toLowerCase();
  if(requested==='low') return {tier:'compatibility',suffix:'clear subject, clean composition'};
  if(requested==='high' && profile.tier==='compatibility') return {tier:'compatibility',suffix:'detailed, clean lighting, sharp subject'};
  return {tier:profile.tier,suffix:profile.promptSuffix};
}

async function loadModel(client, caps, profile, onProgress){
  const preferred=profile.model;
  const attempts=preferred==='janus-pro-1b' ? ['janus-pro-1b','sd-turbo'] : ['sd-turbo'];
  let lastReason='unknown';

  for(const model of attempts){
    if(model==='janus-pro-1b' && !caps.webgpu) continue;
    const preferences=model==='janus-pro-1b'
      ? ['webgpu']
      : (caps.webgpu ? ['webgpu','wasm'] : ['wasm']);

    let load=null;
    let lastNetworkError='unknown';
    for(const modelBaseUrl of MODEL_BASE_URLS){
      try{
        onProgress?.({phase:'download',model,modelBaseUrl,pct:0,bytesDownloaded:0,totalBytesExpected:null,message:'در حال دریافت مدل تصویر…'});
        load=await client.load(model,{
          backendPreference:preferences,
          modelBaseUrl,
          wasmPaths:WASM_PATHS,
          wasmNumThreads:Math.max(1,Math.min(4,Number(navigator.hardwareConcurrency||2))),
          wasmSimd:true
        },progress=>onProgress?.({...progress,phase:progress?.phase||'download',model,modelBaseUrl}));
      }catch(error){
        lastNetworkError=error?.message||String(error);
        load={ok:false,message:lastNetworkError};
      }
      if(load?.ok) break;
      lastNetworkError=load?.message||load?.reason||lastNetworkError;
      try{ await client.unload(); }catch{}
    }

    if(load?.ok){
      activeModel=model;
      activeQualityTier=model==='janus-pro-1b' ? 'ultra' : profile.tier;
      activeBackend=load?.backendUsed || (model==='janus-pro-1b' ? 'webgpu' : (caps.webgpu ? 'webgpu' : 'wasm'));
      loaded=true;
      onProgress?.({phase:'loaded',model,pct:100,bytesDownloaded:load?.bytesDownloaded,totalBytesExpected:load?.totalBytesExpected,message:'مدل با موفقیت بارگذاری شد.'});
      return;
    }
    if(model!==attempts[attempts.length-1]){
      try{ await client.unload(); }catch{}
    }
    lastReason=load?.message||load?.reason||lastNetworkError||lastReason;
  }

  throw makeError(
    caps.webgpu || caps.wasm
      ? 'مدل تصویر داخلی شاین بارگذاری نشد. منابع مدل و شبکه بررسی شدند: '+lastReason
      : 'این دستگاه نه WebGPU قابل استفاده دارد و نه WASM مناسب برای اجرای مدل تصویر شاین.',
    'local-backend'
  );
}

export async function shaynLocalImageGeneration(prompt, options={}){
  const cleanPrompt=String(prompt||'').trim();
  if(!cleanPrompt) throw makeError('برای تولید تصویر باید توضیح تصویر وارد شود.','input');

  const client=await getClient();

  if(!loaded){
    const cacheStatusBefore=await getModelCacheStatus('sd-turbo');
    if(cacheStatusBefore.entries===0){
      try{
        options.onProgress?.({phase:'download',pct:0,bytesDownloaded:0,totalBytesExpected:null,message:'دانلود تکه‌ای مدل شروع می‌شود؛ بخش‌های کامل برای ادامهٔ بعدی نگه داشته می‌شوند.'});
        await prepareResumableModelCache(MODEL_BASE_URLS[0],options.onProgress);
      }catch(error){
        options.onProgress?.({phase:'download',pct:0,message:'دانلود تکه‌ای کامل نشد؛ مسیر دانلود معمولی کتابخانه ادامه پیدا می‌کند: '+(error?.message||String(error))});
      }
    }
    options.onProgress?.({
      phase:cacheStatusBefore.entries>0?'cache':'download',
      pct:cacheStatusBefore.entries>0?100:0,
      bytesDownloaded:cacheStatusBefore.bytes||0,
      totalBytesExpected:cacheStatusBefore.bytes||null,
      cacheHit:cacheStatusBefore.entries>0,
      message:cacheStatusBefore.entries>0
        ? 'فایل‌های مدل در Cache مرورگر پیدا شد؛ دانلود مجدد انجام نمی‌شود مگر Cache ناقص باشد.'
        : 'مدل در Cache پیدا نشد؛ دریافت اولیه شروع می‌شود.'
    });
    const caps=await detectBackends(client);
    const profile=getDeviceProfile(caps);
    if(!caps.webgpu && !caps.wasm){
      throw makeError('این دستگاه هیچ backend قابل استفاده‌ای برای اجرای محلی مدل تصویر شاین ندارد.','local-backend');
    }
    await loadModel(client,caps,profile,options.onProgress);
  }

  const cacheStatusAfter=await getModelCacheStatus(activeModel==='sd-turbo'?'sd-turbo':activeModel);
  options.onProgress?.({
    phase:cacheStatusAfter.entries>0?'cache':'download',
    pct:cacheStatusAfter.entries>0?100:0,
    bytesDownloaded:cacheStatusAfter.bytes||0,
    totalBytesExpected:cacheStatusAfter.bytes||null,
    cacheHit:cacheStatusAfter.entries>0,
    message:cacheStatusAfter.entries>0
      ? 'مدل در Cache مرورگر موجود است و برای دفعات بعد از همان Cache استفاده می‌شود.'
      : 'Cache مدل هنوز کامل شناسایی نشد.'
  });

  const caps=await detectBackends(client);
  const profile=getDeviceProfile(caps);
  const generationProfile=getGenerationProfile(profile,options);
  const resolutionProfile=getResolutionProfile(generationProfile.tier,options);
  const qualityPrompt=generationProfile.suffix
    ? cleanPrompt+', '+generationProfile.suffix
    : cleanPrompt;

  const seed=Number.isFinite(Number(options.seed))
    ? Number(options.seed)
    : Math.floor(Math.random()*2147483647);

  options.onProgress?.({phase:'generation',pct:0,message:'مدل آماده شد؛ تولید تصویر شروع می‌شود.'});
  const {promise}=client.generate(
    {model:activeModel,prompt:qualityPrompt,seed},
    progress=>options.onProgress?.({...progress,phase:progress?.phase||'generation'}),
    {busyPolicy:'queue',debounceMs:0}
  );

  const result=await promise;

  if(!result?.ok || !result.blob){
    const reason=result?.message||result?.reason||'unknown';
    throw makeError(
      'موتور تصویر داخلی شاین تصویر تولید نکرد: '+reason,
      'local-model'
    );
  }

  let finalBlob=result.blob;
  let superResolution=null;
  let superResolutionWarning=null;
  if(resolutionProfile.scale>1){
    try{
      const enhanced=await shaynNeuralSuperResolution(result.blob,{
        maxOutputPixels:generationProfile.tier==='compatibility'?6000000:12000000
      });
      finalBlob=await resizeBlobToTarget(enhanced.blob,resolutionProfile);
      superResolution={
        applied:true,
        model:enhanced.model,
        scale:enhanced.scale,
        timeMs:enhanced.timeMs
      };
    }catch(error){
      superResolutionWarning=error?.message||String(error);
      finalBlob=await resizeBlobToTarget(result.blob,resolutionProfile);
      superResolution={applied:false,model:'Real-ESRGAN-general-x4v3',fallback:'high-quality canvas resize'};
    }
  }
  const dataUrl=await blobToDataUrl(finalBlob);

  options.onProgress?.({phase:'complete',pct:100,message:'تولید تصویر کامل شد.'});
  return {
    id:'shayn_core_image_'+Date.now(),
    status:'succeeded',
    provider:'Shayn Core Local Image Engine',
    model:activeModel,
    qualityTier:activeQualityTier,
    requestedQuality:String(options.quality||'auto'),
    deviceTier:generationProfile.tier,
    resolution:resolutionProfile.label,
    outputWidth:resolutionProfile.width,
    outputHeight:resolutionProfile.height,
    superResolution,
    superResolutionWarning,
    backend:activeBackend,
    output:[dataUrl],
    urls:[dataUrl],
    local:true,
    timeMs:result.timeMs||0,
    cacheStatus:cacheStatusAfter
  };
}

export async function shaynLocalImageCapabilities(){
  try{
    const client=await getClient();
    const caps=await detectBackends(client);
    return {
      providers:['Shayn Core Local Image Engine'],
      primary:'Shayn Core Local Image Engine',
      fallback:['WASM local inference'],
      ready:caps.webgpu||caps.wasm,
      webgpu:caps.webgpu,
      wasm:caps.wasm,
      shaderF16:caps.shaderF16,
      activeBackend:activeBackend,
      activeModel:activeModel,
      qualityTier:activeQualityTier,
      superResolution:await shaynSuperResolutionCapabilities()
    };
  }catch(error){
    return {
      providers:['Shayn Core Local Image Engine'],
      primary:'Shayn Core Local Image Engine',
      fallback:['WASM local inference'],
      ready:false,
      webgpu:false,
      wasm:false,
      activeBackend:null,
      activeModel:null,
      qualityTier:null,
      error:error?.message||String(error)
    };
  }
}
