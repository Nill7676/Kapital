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
