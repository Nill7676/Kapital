import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
const html=readFileSync('index.template.html','utf8')
const hash=createHash('sha256').update(html)
mkdirSync('dist',{recursive:true})
for (const name of readdirSync('public').sort()) {
  if(!/^[a-z0-9-]+\.(js|css|html|png|webmanifest)$/.test(name)) throw Error(name)
  hash.update(name).update(readFileSync('public/'+name))
  copyFileSync('public/'+name,'dist/'+name)
}
const revision=hash.digest('hex').slice(0,10)
writeFileSync('dist/index.html',html.replaceAll('__REV__',revision))
console.log('Капитал',revision)
