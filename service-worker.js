
const CACHE="guardian-v119-context-coherence-2026-08";
const CORE=[
  "./index.html","./styles.css","./data.js","./app.js",
  "./manifest.json","./icon-192.png","./icon-512.png"
  ,"./guardian-source-knowledge-v1.js"
  ,"./guardian-source-catalog-v1.json"
  ,"./guardian-base-consolidated-v74.json"
  ,"./guardian-base-expansion-v75.json"
];

self.addEventListener("install",event=>{
  event.waitUntil(
    caches.open(CACHE)
      .then(async cache=>{
        const failed=[];
        await Promise.all(CORE.map(async asset=>{
          const absolute=new URL(asset,self.location.href).href;
          try{
            const response=await fetch(new Request(absolute,{cache:"reload",redirect:"follow"}));
            if(!response.ok)throw new Error(`HTTP ${response.status}`);
            const clean=response.redirected
              ?new Response(await response.arrayBuffer(),{status:200,headers:response.headers})
              :response;
            await cache.put(absolute,clean);
          }catch(_){failed.push(asset)}
        }));
        // Never activate a half-installed shell: Safari would appear installed
        // but fail on the first offline navigation.
        if(failed.length)throw new Error(`Offline shell incomplete: ${failed.join(", ")}`);
      })
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);

  if(event.request.mode==="navigate"){
    event.respondWith((async()=>{
      const shellUrl=new URL("./index.html",self.registration.scope).href;
      const cached=await caches.match(shellUrl,{ignoreSearch:true});
      const refresh=fetch(new Request(shellUrl,{cache:"no-store",redirect:"follow",signal:(()=>{const c=new AbortController();setTimeout(()=>c.abort(),2500);return c.signal})()})).then(async response=>{
        if(response.ok && !response.redirected){
          const cache=await caches.open(CACHE);
          await cache.put(shellUrl,response.clone());
        }
        return response;
      }).catch(()=>null);
      // Cache first: Safari entra sin esperar a que una red lenta u offline
      // termine de fallar. La actualización queda en segundo plano.
      if(cached){event.waitUntil(refresh);return cached;}
      const response=await refresh;
      return response||new Response("<!doctype html><meta charset=utf-8><title>GUARDIÁN Offline</title><body style=\"font-family:system-ui;background:#07111f;color:white;padding:24px\"><h1>GUARDIÁN Offline</h1><p>Conéctate una vez para guardar la aplicación en este dispositivo.</p></body>",{headers:{"Content-Type":"text/html;charset=utf-8"}});
    })());
    return;
  }

  // App shell: cache first to guarantee startup offline.
  if(url.origin===self.location.origin && CORE.some(x=>url.pathname.endsWith(x.replace("./","")))){
    event.respondWith(caches.match(event.request).then(hit=>hit||fetch(new Request(event.request,{redirect:"follow"}))));
    return;
  }

  // Other same-origin resources: stale-while-revalidate when online.
  if(url.origin===self.location.origin){
    event.respondWith(
      caches.match(event.request).then(cached=>{
        const network=fetch(new Request(event.request,{redirect:"follow"})).then(resp=>{
          if(resp && resp.ok && !resp.redirected){
            const clone=resp.clone();
            caches.open(CACHE).then(c=>c.put(event.request,clone));
          }
          return resp;
        }).catch(()=>cached||new Response("",{status:503,statusText:"Offline resource unavailable"}));
        return cached||network;
      })
    );
  }
});
