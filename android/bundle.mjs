import {readFileSync as read, writeFileSync as write,copyFileSync,mkdirSync} from 'node:fs'
const root='android/out/assets/'
mkdirSync(root,{recursive:true})
const source=name=>read('dist/'+name,'utf8')
for(const name of ['calculator.js','style.css','goals.js','debts.js','history.js','market.js','manifest.webmanifest','icon180.png','icon192.png','icon512.png','mask512.png'])copyFileSync('dist/'+name,root+name)
write(root+'index.html',source('index.html').replace(/<script src="\/(install|updates|package|device)\.js[^"]*"><\/script>/g,''))
write(root+'app.js',source('app.js').replace('Для синхронизации войдите в личный аккаунт.','Выберите профиль для ведения учёта.'))
write(root+'sync.js',[
 source('sync.js').split('function legacy(')[0],
 source('device.js').split('async function forgetDevice(')[0],
 'function editSummary('+source('package.js').split('function editSummary(')[1].split('async function requestPackage(')[0],
 read('android/local.js','utf8')
].join('\n'))
write(root+'market.js',source('market.js').replace('prices=data.rows;',`prices=[...new Map([...prices,...data.rows].map(p=>[p.symbol+p.day,p])).values()].sort((a,b)=>a.day.localeCompare(b.day));`))
const app=read(root+'app.js','utf8')
const check=app.slice(app.indexOf(',ids=new Set(),dateOK=d=>'),app.indexOf('validateDebts(data,dateOK,ids)')+'validateDebts(data,dateOK,ids)'.length)
if(!check.startsWith(',ids=')||!check.endsWith('validateDebts(data,dateOK,ids)'))throw Error('Missing import validator')
write(root+'app.js',app.slice(0,app.indexOf("$('#file').onchange="))+'\nfunction validateBook(data){let '+check.slice(1)+'\n}\n')
write(root+'cloud.js',read('android/cloud.js','utf8')+'\n'+read(root+'app.js','utf8').split('\nfunction validateBook(').map((s,i)=>i?'function validateBook('+s:'').join(''))
