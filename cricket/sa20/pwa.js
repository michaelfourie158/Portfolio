(()=>{
 const BASE='/cricket/sa20/',container=document.querySelector('main.wrap')
 if(!container)return
 const installed=window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true
 document.documentElement.classList.toggle('installed-app',!!installed)
 const box=document.createElement('section')
 box.className='offline-status panel'
 box.setAttribute('aria-labelledby','offlineStatusTitle')
 box.innerHTML='<div><p class="offline-eyebrow">Offline Practice</p><h2 id="offlineStatusTitle" aria-live="polite">Checking offline game…</h2><p class="offline-copy">The game and your Practice save stay on this device.</p></div><div class="offline-actions"><button type="button" class="edit" data-pwa-retry>Retry setup</button><button type="button" class="edit" data-pwa-update>Check for updates</button></div><details><summary>Install and save help</summary><p>On iPhone, open this page in Safari, tap Share, then choose Add to Home Screen. Open the new icon while online and wait for “Offline Practice is ready” in that installed app before relying on airplane mode.</p><p>Safari and the Home Screen app may have separate offline caches and saves. Continue a season in the same place where you started it.</p><p>Verified app updates install in the background. Open the game again to use the latest screen; your Practice save stays in this browser.</p></details>'
 container.insertBefore(box,container.querySelector('.game-about')||null)
 const title=box.querySelector('#offlineStatusTitle'),copy=box.querySelector('.offline-copy'),retry=box.querySelector('[data-pwa-retry]'),update=box.querySelector('[data-pwa-update]')
 const offlinePractice=new URLSearchParams(location.search).get('offline-practice')==='1'
 const blockedFriend=location.hash.startsWith('#xi=')&&navigator.onLine===false
 if((offlinePractice&&location.hash.startsWith('#xi='))||blockedFriend)copy.textContent='This Friend invite needs an internet connection. It was not opened; this page is Practice only.'
 let registration=null,checking=false,lastUpdateCheck=0
 async function checkConnection(){
  let online=navigator.onLine!==false
  try{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500)
   const response=await fetch(BASE,{method:'HEAD',cache:'no-store',credentials:'same-origin',signal:controller.signal})
   clearTimeout(timer);online=response.ok
  }catch{online=false}
  window.SA20_NETWORK_AVAILABLE=online
  if(!online&&new URLSearchParams(location.search).get('offline-practice')==='1')copy.textContent='You are in Practice offline. Daily, Friend challenges and leaderboards need an internet connection.'
  else if(!online&&location.hash.startsWith('#xi='))copy.textContent='This Friend invite needs an internet connection. No ranked save was made; continue in Practice after reopening this page offline.'
  else if(online&&new URLSearchParams(location.search).get('offline-practice')==='1')copy.textContent='Practice is open. Daily, Friend challenges and leaderboards are available while online.'
  return online
 }
 function paint(kind,message){
  box.dataset.state=kind;title.textContent=message
  retry.hidden=kind==='ready';update.hidden=kind==='unavailable'||kind==='preparing'
 }
 function request(worker,type,timeout=5000){
  return new Promise(resolve=>{
   if(!worker){resolve(null);return}
   const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();resolve(null)},timeout)
   channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();resolve(event.data||null)}
   try{worker.postMessage({type},[channel.port2])}catch{clearTimeout(timer);resolve(null)}
  })
 }
 async function inspect(){
  if(checking)return
  checking=true
  try{
   // On a first visit the page can be controlled by /cricket/sw.js, which doesn't know SA20's files.
   const controller=navigator.serviceWorker?.controller
   const worker=registration?.active||(controller?.scriptURL.endsWith(BASE+'sw.js')?controller:null)
   const result=await request(worker,'SA20_CACHE_STATUS')
   if(result?.ready){paint('ready','Offline Practice is ready on this device.')}
   else if(registration?.waiting){paint('update','A verified offline game update is ready. Reopen this page to use the latest screen; saved teams and seasons stay on this device.')}
   else if(result){paint('unavailable','Some offline game files are missing. Reconnect and retry setup.')}
   else if(registration?.installing||registration?.waiting){paint('preparing','Preparing the offline game…')}
   else paint('unavailable','Offline Practice could not be checked. Reconnect and retry setup.')
   if(registration?.waiting)paint('update','A verified offline game update is ready. Reopen this page to use the latest screen; saved teams and seasons stay on this device.')
  }finally{checking=false}
 }
 async function checkUpdates(){
  if(!registration||!(registration.active||registration.installing||registration.waiting)){await setup();return}
  try{await registration.update();lastUpdateCheck=Date.now()}catch{}
  await inspect()
 }
 async function setup(){
  if(!('serviceWorker'in navigator)){paint('unavailable','Offline Practice is unavailable in this browser.');return}
  paint('preparing','Preparing the offline game…')
  try{
   registration=await navigator.serviceWorker.register(BASE+'sw.js',{scope:BASE,updateViaCache:'none'})
   if(registration.scope!==new URL(BASE,location.href).href)throw new Error('Unexpected service worker scope')
   for(const worker of [registration.installing,registration.waiting,registration.active])if(worker)worker.addEventListener('statechange',()=>inspect())
   registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>inspect())})
   await inspect()
   if(registration.waiting)paint('update','A verified offline game update is ready. Reopen this page to use the latest screen; saved teams and seasons stay on this device.')
  }catch{paint('unavailable','Offline Practice could not be prepared. Reconnect and retry setup.')}
 }
 retry.addEventListener('click',async()=>{
  paint('preparing','Checking and repairing offline files…')
  if(!registration||!(registration.active||registration.installing||registration.waiting)){registration=null;await setup();return}
  const result=await request(registration.active,'SA20_CACHE_REPAIR',15000)
  if(result?.ready){paint('ready','Offline Practice is ready on this device.');return}
  try{await registration.update()}catch{}
  await inspect()
 })
 update.addEventListener('click',checkUpdates)
 navigator.serviceWorker?.addEventListener('controllerchange',inspect)
 window.addEventListener('online',()=>{checkConnection();inspect()})
 window.addEventListener('offline',()=>{checkConnection();inspect()})
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden){checkConnection();inspect();if(Date.now()-lastUpdateCheck>60000)checkUpdates()}
 })
 window.addEventListener('focus',()=>{checkConnection();inspect();if(Date.now()-lastUpdateCheck>60000)checkUpdates()})
 checkConnection()
 setup()
})()
