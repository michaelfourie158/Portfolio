/* Scoped SA20 Practice shell. Bump SHELL_VERSION and its matching asset URLs together. */
const SHELL_VERSION='2027-73'
const CACHE_PREFIX='sa20-practice-shell-'
const CACHE_NAME=CACHE_PREFIX+SHELL_VERSION
const BASE='/cricket/sa20/'
const ASSETS=Object.freeze([
 BASE,
 '/cricket/look.css?v=2027-60',
 '/cricket/avatars.css?v=2027-60',
 '/cricket/match-fx.css?v=2027-69',
 '/cricket/match.css?v=2027-62',
 '/cricket/draft.css?v=2027-69',
 '/cricket/season.css?v=2027-72',
 '/cricket/sa20/screens.css?v=2027-71',
 '/cricket/stats.js?v=1',
 '/cricket/avatars.js?v=2027-69',
 '/cricket/match-fx.js?v=2027-72',
 '/cricket/fonts/barlow-latin-500-normal.woff2',
 '/cricket/fonts/barlow-latin-700-normal.woff2',
 '/cricket/fonts/barlow-condensed-latin-700-normal.woff2',
 '/cricket/fonts/barlow-condensed-latin-900-italic.woff2',
 '/cricket/sa20/game.css?v=2027-73',
 '/cricket/sa20/portraits.js?v=2027-60',
 '/cricket/sa20/phase1-core.js?v=2027-73',
 '/cricket/sa20/match5-core.js?v=2027-73',
 '/cricket/sa20/qr.js',
 '/cricket/sa20/game.js?v=2027-73',
 '/cricket/sa20/pwa.js?v=3',
 '/cricket/sa20/manifest.webmanifest',
 '/cricket/sa20/icon-180.png',
 '/cricket/sa20/icon-192.png',
 '/cricket/sa20/icon-512.png',
 '/cricket/sa20/offline.html',
 '/cricket/sa20/offline.css?v=1',
 '/cricket/sa20/offline-entry.js?v=1',
])
const REQUIRED=['/cricket/draft.css?v=2027-69','/cricket/season.css?v=2027-72','/cricket/sa20/screens.css?v=2027-71','/cricket/look.css?v=2027-60','/cricket/avatars.css?v=2027-60','/cricket/match-fx.css?v=2027-69','/cricket/match.css?v=2027-62','/cricket/avatars.js?v=2027-69','/cricket/match-fx.js?v=2027-72','/cricket/sa20/game.css?v=2027-73','/cricket/sa20/portraits.js?v=2027-60','/cricket/sa20/game.js?v=2027-73','/cricket/sa20/phase1-core.js?v=2027-73','/cricket/sa20/match5-core.js?v=2027-73','/cricket/sa20/pwa.js?v=3']
const TYPES={'/cricket/draft.css?v=2027-69':'text/css','/cricket/season.css?v=2027-72':'text/css','/cricket/sa20/screens.css?v=2027-71':'text/css','/cricket/look.css?v=2027-60':'text/css','/cricket/avatars.css?v=2027-60':'text/css','/cricket/match-fx.css?v=2027-69':'text/css','/cricket/match.css?v=2027-62':'text/css','/cricket/stats.js?v=1':'javascript','/cricket/avatars.js?v=2027-69':'javascript','/cricket/match-fx.js?v=2027-72':'javascript','/cricket/fonts/barlow-latin-500-normal.woff2':'font','/cricket/fonts/barlow-latin-700-normal.woff2':'font','/cricket/fonts/barlow-condensed-latin-700-normal.woff2':'font','/cricket/fonts/barlow-condensed-latin-900-italic.woff2':'font','/cricket/sa20/':'text/html','/cricket/sa20/game.css?v=2027-73':'text/css','/cricket/sa20/portraits.js?v=2027-60':'javascript','/cricket/sa20/phase1-core.js?v=2027-73':'javascript','/cricket/sa20/match5-core.js?v=2027-73':'javascript','/cricket/sa20/qr.js':'javascript','/cricket/sa20/game.js?v=2027-73':'javascript','/cricket/sa20/pwa.js?v=3':'javascript','/cricket/sa20/manifest.webmanifest':'json','/cricket/sa20/icon-180.png':'image/png','/cricket/sa20/icon-192.png':'image/png','/cricket/sa20/icon-512.png':'image/png','/cricket/sa20/offline.html':'text/html','/cricket/sa20/offline.css?v=1':'text/css','/cricket/sa20/offline-entry.js?v=1':'javascript'}
const origin=self.location.origin
const absolute=path=>new URL(path,origin).href
const validResponse=response=>response&&response.ok&&response.type!=='opaque'&&(!response.url||new URL(response.url).origin===origin)
const requestFor=path=>new Request(absolute(path),{method:'GET',credentials:'same-origin',cache:'reload'})
function latestHTML(html){
 return html.includes('/cricket/sa20/game.css?v=')&&html.includes('/cricket/sa20/game.js?v=')&&html.includes('/cricket/sa20/portraits.js?v=')&&html.includes('/cricket/sa20/pwa.js?v=')&&html.includes('/cricket/sa20/manifest.webmanifest')&&html.includes('id=choices')&&html.includes('id=squad')
}
async function onlineShell(response){
 if(!validResponse(response)||!(response.headers?.get('content-type')||'').toLowerCase().includes('text/html'))return false
 const html=await response.clone().text()
 if(!latestHTML(html))return false
 if(REQUIRED.every(path=>html.includes(path)))return true
 const scripts=[...html.matchAll(/(?:src|href)="(\/cricket\/sa20\/(?:game\.js|game\.css|portraits\.js|pwa\.js)\?v=[^"]+)"/g)].map(x=>x[1])
 const required=['game.js','game.css','portraits.js','pwa.js'].map(file=>scripts.find(path=>path.includes('/'+file+'?')))
 if(required.some(path=>!path))return false
 const checks=await Promise.all(required.map(async path=>{
  try{
   const asset=await fetch(requestFor(path));if(!validResponse(asset))return false
   const type=(asset.headers?.get('content-type')||'').toLowerCase();if(!type.includes(new URL(path,origin).pathname.endsWith('.css')?'text/css':'javascript'))return false
   if(path.includes('/game.js?')||path.includes('/game.css?')){const version=new URL(path,origin).searchParams.get('v');return (await asset.clone().text()).includes('SA20-PWA-RELEASE:'+version)}
   return true
  }catch{return false}
 }))
 return checks.every(Boolean)
}
async function validAsset(path,response){
 if(!validResponse(response))return false
 const type=(response.headers?.get('content-type')||'').toLowerCase()
 const expected=TYPES[path]
 if(!expected||!type.includes(expected))return false
 if(path.endsWith('.png')){const bytes=new Uint8Array(await response.clone().arrayBuffer());return bytes.length>8&&bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71}
 if(path.startsWith('/cricket/sa20/game.js?')||path.startsWith('/cricket/sa20/game.css?'))return (await response.clone().text()).includes('SA20-PWA-RELEASE:'+SHELL_VERSION)
 if(path==='/cricket/sa20/manifest.webmanifest'){
  try{const manifest=JSON.parse(await response.clone().text());return manifest.id===BASE&&manifest.scope===BASE&&manifest.start_url==='/cricket/sa20/?offline-practice=1'&&manifest.display==='standalone'&&manifest.icons?.some(icon=>icon.src==='/cricket/sa20/icon-192.png')&&manifest.icons?.some(icon=>icon.src==='/cricket/sa20/icon-512.png')}catch{return false}
 }
 return true
}

async function verify(cache){
 if(!cache)return {ready:false,missing:ASSETS.slice()}
 const missing=[]
 for(const path of ASSETS){const response=await cache.match(absolute(path));if(!await validAsset(path,response))missing.push(path)}
 const shell=await cache.match(absolute(BASE))
 let coherent=false
 if(validResponse(shell)){
  const html=await shell.clone().text()
  coherent=REQUIRED.every(path=>html.includes(path))&&html.includes('/cricket/sa20/manifest.webmanifest')
 }
 return {ready:missing.length===0&&coherent,missing:coherent?missing:[...new Set([...missing,BASE,...REQUIRED])]}
}
async function currentCache(){return caches.open(CACHE_NAME)}
async function installShell(){
 const stagingName=CACHE_PREFIX+'stage-'+SHELL_VERSION+'-'+Date.now().toString(36)
 const staging=await caches.open(stagingName)
 try{
  for(const path of ASSETS){
   const response=await fetch(requestFor(path))
   if(!await validAsset(path,response))throw new Error('Offline shell asset unavailable: '+path)
   await staging.put(absolute(path),response.clone())
  }
  const checked=await verify(staging)
  if(!checked.ready)throw new Error('Offline shell did not pass verification')
  const candidate=await caches.open(CACHE_NAME)
  for(const path of ASSETS){const response=await staging.match(absolute(path));if(!await validAsset(path,response))throw new Error('Staged asset missing: '+path);await candidate.put(absolute(path),response)}
  const finalCheck=await verify(candidate)
  if(!finalCheck.ready)throw new Error('Candidate offline shell is incomplete')
 }catch(error){throw error}
 finally{await caches.delete(stagingName)}
}
async function repairShell(){
 const stagingName=CACHE_PREFIX+'repair-'+SHELL_VERSION+'-'+Date.now().toString(36)
 const staging=await caches.open(stagingName)
 try{
  for(const path of ASSETS){const response=await fetch(requestFor(path));if(!await validAsset(path,response))throw new Error('Could not fetch '+path);await staging.put(absolute(path),response.clone())}
  if(!(await verify(staging)).ready)throw new Error('Repair set failed verification')
  const target=await currentCache()
  for(const path of ASSETS){const response=await staging.match(absolute(path));if(!await validAsset(path,response))throw new Error('Repair asset missing');await target.put(absolute(path),response)}
  return await verify(target)
 }finally{await caches.delete(stagingName)}
}
async function status(){return {type:'SA20_CACHE_STATUS',version:SHELL_VERSION,...await verify(await caches.open(CACHE_NAME))}}

self.addEventListener('install',event=>{
 // A failed shell verification rejects installation, even when activation is requested early.
 event.waitUntil(Promise.all([installShell(),self.skipWaiting()]))
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const checked=await verify(await caches.open(CACHE_NAME))
 if(!checked.ready)throw new Error('Refusing to activate an incomplete SA20 shell')
 await self.clients.claim()
 const names=await caches.keys()
 await Promise.all(names.filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME).map(name=>caches.delete(name)))
})()))
self.addEventListener('message',event=>{
 const reply=value=>{try{event.ports?.[0]?.postMessage(value)}catch{}}
 if(event.data?.type==='SA20_CACHE_STATUS')event.waitUntil(status().then(reply,()=>reply({type:'SA20_CACHE_STATUS',version:SHELL_VERSION,ready:false,missing:ASSETS.slice()})))
 if(event.data?.type==='SA20_CACHE_REPAIR')event.waitUntil(repairShell().then(result=>reply({type:'SA20_CACHE_STATUS',version:SHELL_VERSION,...result}),()=>reply({type:'SA20_CACHE_STATUS',version:SHELL_VERSION,ready:false,missing:ASSETS.slice()})))
})
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url)
 const exact=url.pathname+url.search
 if(request.method!=='GET'||url.origin!==origin||!url.pathname.startsWith(BASE)&&!ASSETS.includes(exact))return
 if(url.pathname==='/cricket/sa20/offline.html'&&url.search==='?reason=cache'&&request.mode==='navigate'){
  event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME),page=await cache.match(absolute('/cricket/sa20/offline.html'));return await validAsset('/cricket/sa20/offline.html',page)?page:new Response('Offline Practice files need repair. Reconnect to continue.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})})())
  return
 }
 if(url.pathname===BASE&&url.search==='?offline-practice=1'&&request.mode==='navigate'){
  event.respondWith((async()=>{try{const response=await fetch(request,{cache:'no-store'});if(await onlineShell(response))return response}catch{}const cache=await caches.open(CACHE_NAME),checked=await verify(cache);if(checked.ready)return await cache.match(absolute(BASE));return Response.redirect(absolute('/cricket/sa20/offline.html?reason=cache'),302)})())
  return
 }
 if(request.mode==='navigate'&&url.pathname===BASE){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request,{cache:'no-store'})
    if(!validResponse(response))throw new Error('Practice page could not be reached')
    if(await onlineShell(response))return response
    const cache=await caches.open(CACHE_NAME)
    return await cache.match(absolute(BASE))||response
   }catch{
    const cache=await caches.open(CACHE_NAME)
    if(url.searchParams.has('daily')||url.search){return await cache.match(absolute('/cricket/sa20/offline.html'))||new Response('Daily and Friend challenges need an internet connection.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
    return Response.redirect(absolute(BASE+'?offline-practice=1'),302)
   }
  })())
  return
 }
 if(!ASSETS.includes(exact))return
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAME)
  const cached=await cache.match(absolute(exact))
  if(await validAsset(exact,cached))return cached
  try{const response=await fetch(request);if(await validAsset(exact,response)){await cache.put(absolute(exact),response.clone());return response}}catch{}
  return new Response('This SA20 asset is not available offline.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})
 })())
})
