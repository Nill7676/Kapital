import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const src=file=>fs.readFileSync(file,'utf8')
const cloud=src('android/out/assets/cloud.js')
const debts=src('public/debts.js')
const ctx=vm.createContext({structuredClone,round:n=>Math.round(n*100)/100,sum:xs=>xs.reduce((a,b)=>a+b,0),money:String,today:'2026-12-24',iso:d=>d.toISOString().slice(0,10),types:['bank'],kinds:['income']})
vm.runInContext(debts+'\n'+cloud,ctx)
const d='2026-01-01',debt={id:'d',name:'A',v:500,d,side:1,due:'',payments:[]}
const base={a:[],r:[],g:[],h:[],debts:[{...debt,payments:[{id:'p1',d,v:20}]}]}
const phone={a:[{id:'a',d,v:1,name:'bank',t:0}],r:[{id:'r',v:10,d,k:0,a:'a',b:'',c:'pay'}],g:[{id:'g',name:'goal',s:0,v:10,d}],h:[{id:'h',name:'history',v:500,t:0,d}],debts:[{...debt,payments:[{id:'p2',d,v:35}]},{...debt,id:'d2',side:0}]}
ctx.validateBook(phone)
const plan=ctx.planTransfer(base,phone)
assert.equal(plan.length,6)
const all=ctx.applyTransfer(base,plan,plan.map(x=>x.combined?'combine':'add'))
assert.equal(all.debts[0].payments.length,2)
assert.equal(base.debts[0].payments.length,1)
assert.equal(ctx.planTransfer(all,all).length,0)
assert.deepEqual(ctx.applyTransfer(base,plan,plan.map(()=> 'keep')),base)
assert.throws(()=>ctx.applyTransfer(base,plan,plan.map(x=>x.k==='a'?'keep':'add')))
assert.equal(ctx.planTransfer(base,{...phone,debts:[{...debt,payments:[{id:'p2',d,v:500}]}]}).at(-1).combined,undefined)
let server={owner:'test',version:'1'}
const fetch=async(url,opt)=>{
 assert.equal(url,'/api/vault')
 if(opt.method==='PUT'){
  const body=JSON.parse(opt.body)
  if(body.version!==server.version)return new Response('{}',{status:409})
  server={...server,payload:body.payload,version:String(+server.version+1)}
 }
 return Response.json(server)
}
const sync=src('public/sync.js').split("window.addEventListener('beforeunload'")[0]
const make=()=>{
 let snap
 const context=vm.createContext({crypto,structuredClone,fetch,AbortSignal,TextEncoder,TextDecoder,atob,btoa,navigator:{onLine:true},document:{hidden:false,querySelector:()=>null,getElementById:()=>null},$:()=>null,D:{open:false},deviceKey:async(k,op,fn)=>{snap=fn(snap)},offlineStatus(){},cacheClean(){},render(){},accountPanel(){},base})
 const run=s=>vm.runInContext(s,context)
 run(sync+'accountPanel=()=>{};\nvault={owner:"test",version:"1",remembered:true,rev:null,salt:new Uint8Array(16)};let db=structuredClone(base)')
 return run
}
const pc=make(),mobile=make()
for(const run of [pc,mobile])await run("derive('test',vault.salt).then(k=>vault.key=k)")
const save=async run=>{
 run('queueSave()')
 for(let i=0;i<100&&run('sending||writing||pending&&!problem');i++)await new Promise(r=>setTimeout(r,5))
}
await save(mobile)
await pc('refresh()')
assert.equal(pc('db.debts[0].payments[0].v'),20)
pc('db.debts[0].payments[0].v=30')
await save(pc)
await mobile('refresh()')
assert.equal(mobile('db.debts[0].payments[0].v'),30)
mobile('db=base')
await save(mobile)
await save(pc)
assert(pc('pending&&problem'))
assert.equal(mobile('pending'),false)
mobile('navigator.onLine=false;db.debts=[]')
await save(mobile)
assert(mobile('pending'))
await mobile('navigator.onLine=true;refresh()')
assert.equal(mobile('pending'),false)
assert.equal((await mobile('readVault().then(v=>unseal(vault,v.payload))')).debts.length,0)
console.log('PASS: migration, duplicate IDs, payments, overpayment, linked records, two clients, offline deletion, conflict')
