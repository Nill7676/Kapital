import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {Script} from 'node:vm'
const read=name=>readFileSync('dist/'+name,'utf8')
test('Клиент и версия ресурсов',()=>{
  const html=read('index.html')
  const version=html.match(/name="kapital-build" content="([a-f0-9]{10})"/)[1]
  assert(!html.includes('__REV__'))
  for (const [,file,id] of html.matchAll(/(?:src|href)="\/([^"]+)\?v=(\w+)"/g)){
    assert.equal(id,version)
    assert(read(file).length)
  }
  for(const name of readdirSync('dist').filter(x=>x.endsWith('.js')))new Script(read(name),{filename:name})
})
test('Установка и размеры иконок',()=>{
  const m=JSON.parse(read('manifest.webmanifest'))
  assert.equal(m.display,'standalone')
  assert.equal(m.start_url,'/')
  assert(read('install.html').includes('manifest.webmanifest'))
  for(const icon of m.icons){
    const data=readFileSync('dist'+icon.src)
    assert.equal(icon.sizes,data.readUInt32BE(16)+'x'+data.readUInt32BE(20))
  }
})
test('Обновление ждёт закрытия формы и окончания синхронизации',async()=>{
  let reloads=0, apply
  const ui={getElementById:()=>null,hidden:false,querySelector:()=>({content:'1111111111'}),querySelectorAll:()=>[{}],addEventListener(){}}
  const ctx={document:ui,window:{addEventListener(){}},navigator:{},AbortSignal,
    matchMedia:()=>({matches:false}),location:{reload(){reloads++}},
    setInterval(fn,ms){if(ms===2000)apply=fn},
    fetch:async()=>({ok:true,text:async()=>''}),
    DOMParser:class{parseFromString(){return {querySelector:()=>({content:'2222222222'})}}},
    pending:false,sending:false,reading:false,problem:''}
  new Script(read('updates.js')).runInNewContext(ctx)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(reloads,0)
  ctx.pending=true
  ui.querySelectorAll=()=>[]
  apply()
  assert.equal(reloads,0)
  ctx.pending=false
  apply()
  apply()
  assert.equal(reloads,1)
})

import './offline.test.cjs'
