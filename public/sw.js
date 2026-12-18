const build=new URL(self.location.href).searchParams.get('build')||'initial'
const prefix='kapital-shell-'
const cacheName=prefix+build
const assets=['app.js','style.css','device.js','package.js','market.js','history.js','debts.js','goals.js','sync.js','calculator.js','install.js','updates.js']
const icons=['manifest.webmanifest','icon180.png','icon192.png','icon512.png','mask512.png']
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const shell=await fetch('/',{cache:'no-store'})
  const html=await shell.clone().text()
  const version=html.match(/name="kapital-build" content="([a-f0-9]{10})"/)?.[1]
  if(!shell.ok||shell.redirected||!version||build!=='initial'&&version!==build)throw Error('Missing app shell')
  const cache=await caches.open(cacheName)
  const files=[...assets.map(x=>'/'+x+'?v='+version),...icons.map(x=>'/'+x)]
  await cache.addAll(files.map(path=>new Request(path,{cache:'reload',credentials:'same-origin'})))
  await cache.put('/',shell)
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url)
  if(r.method!=='GET'||u.origin!==self.location.origin)return
  if(r.mode==='navigate'&&u.pathname==='/'){
    event.respondWith((async()=>{
      try{
        const res=await fetch(r,{signal:AbortSignal.timeout(6000)})
        if(res.status<500)return res
      }catch{}
      return (await caches.open(cacheName)).match('/').then(x=>x||Response.error())
    })())
  }else if([...assets,...icons].includes(u.pathname.slice(1))){
    event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(r))||fetch(r)))
  }
})
