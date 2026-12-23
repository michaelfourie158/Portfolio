const title=document.getElementById('offline-title'),copy=document.getElementById('offline-copy')
const query=new URLSearchParams(location.search)
if(query.has('daily')){
 title.textContent='Daily needs an internet connection'
 copy.textContent='This daily challenge is ranked and can only be opened online. Your Practice season remains saved on this device.'
}else if(location.hash.startsWith('#xi=')){
 title.textContent='Friend challenges need an internet connection'
 copy.textContent='The invite has not been opened or saved. You can continue in Practice without changing its ranked or saved state.'
}
if(query.get('reason')==='cache'){
 title.textContent='Offline Practice files need repair'
 copy.textContent='Reconnect to the internet, then open Practice and choose Retry setup. This app shell is incomplete; no season data was removed.'
 document.querySelector('.primary').href='/cricket/sa20/'
 document.querySelector('.primary').textContent='Open Practice when connected'
 document.querySelector('.help').textContent='If you are already connected, the Practice page will check and repair its offline files.'
}
