const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const root='https://demo.com',html=fs.readFileSync('dist/index.html','utf8')
const events={},store=new Map()
const cache={
 addAll:async requests=>{for(let r of requests){const u=new URL(r.url);store.set(u.pathname+u.search,new Response(fs.readFileSync('dist'+u.pathname)))}},
 put:(k,v)=>store.set(k,v),
 match:async k=>{const u=new URL(k.url||k,root);return store.get(u.pathname+u.search)?.clone()}
}
let offline=false
const RequestLocal=class extends Request{constructor(path,options){super(new URL(path,root),options)}}
vm.runInNewContext(fs.readFileSync('public/sw.js','utf8'),{Request:RequestLocal,Response,URL,AbortSignal,
 self:{location:new URL(root+'/sw.js?build='+html.match(/name="kapital-build" content="([a-f0-9]{10})"/)[1]),addEventListener:(key,handler)=>events[key]=handler,skipWaiting(){},clients:{claim(){}}},
 caches:{open:async()=>cache,keys:async()=>[]},fetch:async()=>{if(offline)throw Error('offline');return new Response(html)}})
require('node:test').test('Автономный запуск и исключение API из кэша',async()=>{
 let work
 for(const name of ['install','activate']){events[name]({waitUntil(p){work=p}});await work}
 offline=true
 async function get(path,mode){let response;events.fetch({request:{mode,method:'GET',url:root+path},respondWith(p){response=p}});return response}
 assert.equal(await (await get('/','navigate')).text(),html)
 for(const [,path] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g))assert((await get(path)).ok,path)
 assert.equal(await get('/api/vault'),undefined)
 assert.equal(await get('/api/rates'),undefined)
 assert.equal(await get('/api/package'),undefined)
 console.log('PASS offline shell and resources, API excluded',store.size)
})
