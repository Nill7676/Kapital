const enc=new TextEncoder(),dec=new TextDecoder()
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
function b64(arr){let s='';for(let i=0;i<arr.length;i+=8192)s+=String.fromCharCode(...arr.subarray(i,i+8192));return btoa(s)}
const random=n=>crypto.getRandomValues(new Uint8Array(n))
async function derive(password,salt){
 const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(v,data){
 const iv=random(12)
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(v.owner)},v.key,enc.encode(JSON.stringify(data)))
 return ['v1',b64(v.salt),b64(iv),b64(new Uint8Array(encrypted))].join('.')
}
async function unseal(v,payload){
 const [,salt,iv,cipher]=payload.split('.')
 if(salt!==b64(v.salt))throw Error()
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:enc.encode(v.owner)},v.key,bytes(cipher))
 return JSON.parse(dec.decode(raw))
}
function legacy(){
 try{const x=JSON.parse(localStorage.getItem('kapitalfalse'))
 if(x&&['a','r','g'].every(k=>Array.isArray(x[k])&&x[k].every(y=>typeof y.id==='string'&&/^[a-zA-Z0-9-]+$/.test(y.id)))&&(x.a.length+x.r.length+x.g.length))return x
 }catch{}
 return null
}
let vault=null,syncText='Аккаунт',pending=false,sending=false,problem='',reading=false
const endpoint='/api/vault'
async function readVault(){
 const res=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(15000)})
 if(!res.ok&&res.status!==401)throw Error()
 const info=await res.json()
 if(!info.owner&&!info.login)throw Error()
 return info
}
async function put(v,data){
 const payload=await seal(v,data)
 if(payload.length>1750000)throw Error('Размер записей превышает доступный объём. Скачайте копию.')
 const res=await fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json','X-Kapital':'sync'},body:JSON.stringify({version:v.version||null,owner:v.owner,payload}),signal:AbortSignal.timeout(20000)})
 if(res.status===409)throw Error('На другом устройстве уже есть изменения. Чтобы их не затереть, сохранение остановлено.')
 if(!res.ok)throw Error('Не удалось записать данные. Проверьте подключение и вход в аккаунт.')
 v.version=(await res.json()).version
}
function setSyncLabel(s){syncText=s;const b=$('#options .demo');if(b&&!demo)b.textContent=s}
function queueSave(){
 pending=true
 if(!sending&&!problem)flush()
}
async function flush(){
 if(sending||!vault)return
 sending=true;problem='';setSyncLabel('Сохраняю…')
 try{
 while(pending){
 pending=false
 await put(vault,db)
 }
 setSyncLabel('Аккаунт')
 }catch(e){
 pending=true;problem=e.message.startsWith('На другом')||e.message.startsWith('Размер')?e.message:'Сохранение не подтверждено. Проверьте подключение и повторите попытку.'
 setSyncLabel('Не сохранено')
 if(!D.open)profile()
 }finally{sending=false}
}
function lock(){
 if(pending||sending)return
 vault=null;currentCalc=null;calcDialog.close();demo=true;load();D.close();D.innerHTML='';m=now;go(0)
}
async function refresh(){
 if(!vault||sending||pending||document.querySelector('dialog[open]')||reading||document.hidden)return
 const v=vault,old=v.version
 reading=true
 try{
 const info=await readVault()
 if(vault!==v||sending||pending||D.open||v.version!==old)return
 if(info.owner!==v.owner){lock();await forgetDevice(v.owner);return}
 if(info.version!==old){
 const fresh=await unseal(v,info.payload)
 if(vault!==v||sending||pending||D.open||v.version!==old)return
 db=fresh;v.version=info.version;render()
 }
 setSyncLabel('Аккаунт')
 }catch{if(v===vault&&!pending&&!sending)setSyncLabel('Нет связи')}
 finally{reading=false}
}
function copyOld(){
 const old=legacy()
 if(!old||!vault||pending||sending)return
 const merged=structuredClone(db)
 for(let k of ['a','r','g']){
 const ids=new Set(merged[k].map(x=>x.id))
 merged[k].push(...old[k].filter(x=>!ids.has(x.id)))
 }
 if(!confirm('Добавить отсутствующие записи из этого браузера в аккаунт '+vault.email+'? При совпадении идентификаторов останется облачная версия.'))return
 merged.imports=[...new Set([...(merged.imports||[]),localId()])]
 db=merged;page=0;save()
}
function localId(){let id=localStorage.getItem('kapital-migration');if(!id){id=uid();localStorage.setItem('kapital-migration',id)}return id}
function oldPanel(){
 const x=legacy()
 if(!x||db.imports?.includes(localId()))return ''
 return '<p>В этом браузере найдены прежние записи. Активы — '+x.a.length+', операции — '+x.r.length+', цели — '+x.g.length+'. Исходная копия останется в браузере.</p><button class="primary" onclick="copyOld()">Перенести записи в аккаунт</button>'
}
function backup(){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.download='kapital-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function auth(t,body){modal(t,'<div class="stack auth">'+body+'</div>')}
function accountPanel(){
 const signout='<button class="secondary" onclick="leaveAccount(true)">Выйти из аккаунта</button>'
 auth('Мой аккаунт','<div class="email">'+esc(vault.email)+'</div>'+(problem?
 '<p class="warn">'+esc(problem)+' Не закрывайте страницу без копии.</p><button class="primary" onclick="D.close();flush()">Повторить сохранение</button><button class="secondary" onclick="backup()">Скачать копию JSON без шифрования</button><button class="link" onclick="if(confirm(\'Отбросить несохранённые изменения и открыть версию из облака?\')){pending=false;problem=\'\';lock();profile()}">Отбросить местные изменения</button>':
 sending?'<p>Сохраняю изменения…</p>':oldPanel()+(sessionStorage.getItem('kapital-package')?'<button class="primary" onclick="showPackage()">Открыть перенос</button>':'')+'<p>Записи зашифрованы. На другом устройстве войдите с тем же аккаунтом ChatGPT и паролем учёта.</p><button class="secondary" onclick="D.close();refresh()">Обновить данные</button><button class="secondary" onclick="leaveAccount(false)">Заблокировать и забыть устройство</button>'+signout))
}
async function profile(){
 if(vault)return accountPanel()
 auth('Личный учёт','<p id="checking">Проверяю вход…</p>')
 try{const info=await readVault();if(D.open&&$('#checking')){D.close();await tryUnlock(info)}}
 catch{if(D.open&&$('#checking'))auth('Личный учёт','<p>Не удалось подключиться к серверу.</p><button class="primary" onclick="profile()">Повторить</button>')}
}
function loginPanel(info){
 if(!info.owner){
 auth('Личный учёт','<p>Войдите через ChatGPT, чтобы открыть свои записи на любом устройстве. При первом входе создайте отдельный пароль для шифрования.</p>'+(legacy()?'<p>В этом браузере найдены старые данные. После входа выберите «Перенести записи в аккаунт».</p>':'')+'<a class="primary" target="_top" href="'+esc(info.login)+'">Войти через ChatGPT</a><button class="link" onclick="D.close()">Остаться в деморежиме</button>')
 return
 }
 const fresh=!info.payload
 auth(fresh?'Создать личный учёт':'Открыть личный учёт','<div class="email">'+esc(info.email)+'</div><form id="unlock"><label>'+(fresh?'Придумайте пароль учёта (от 4 символов)':'Пароль учёта')+'<input type="password" required minlength="4" maxlength="256" name="pass" autocomplete="'+(fresh?'new':'current')+'-password"></label>'+(fresh?'<label>Повторите пароль<input type="password" name="again" required autocomplete="new-password"></label><small>Это отдельный пароль для ваших записей. Он не передаётся на сервер. Без него восстановить зашифрованные данные нельзя.</small>':'')+'<label class="remember"><input type="checkbox" name="remember" checked>Запомнить на этом устройстве</label><small>Пока вы вошли в ChatGPT, этот браузер сможет открывать учёт без пароля. На общем устройстве снимите галочку.</small><p class="warn" role="alert"></p><button class="primary">'+(fresh?'Создать аккаунт':'Открыть')+'</button></form><a target="_top" class="secondary" href="'+esc(info.logout)+'">Выйти из аккаунта</a>')
 const form=$('#unlock'),err=$('#unlock .warn'),btn=$('#unlock button')
 form.onsubmit=async e=>{
 e.preventDefault()
 if(btn.disabled)return
 if(form.pass.value.length<4){err.textContent="Введите не менее 4 символов";return}
 if(fresh&&form.pass.value!==form.again.value){err.textContent='Пароли не совпадают';return}
 btn.disabled=true;err.textContent='';btn.textContent='Подождите…'
 try{
 const salt=fresh?random(16):bytes(info.payload.split('.')[1])
 const v={...info,salt,key:await derive(form.pass.value,salt)}
 const data=fresh?{a:[],r:[],g:[]}:await unseal(v,info.payload)
 if(!D.open||!form.isConnected)return
 if(fresh)await put(v,data)
 if(!D.open||!form.isConnected)return
 if(form.remember.checked){
  try{await deviceKey(v.owner,'write',v.key)}
  catch{alert('Браузер запретил запоминание. При следующем входе потребуется пароль.')}
 }else await forgetDevice(v.owner)
 if(D.open&&form.isConnected)await openVault(v,data)
 }catch{err.textContent=fresh?'Не удалось создать учёт. Проверьте подключение и повторно откройте вход.':'Пароль не подходит или данные повреждены.';btn.disabled=false;btn.textContent='Повторить'}
 }
}
window.addEventListener('beforeunload',e=>{if(pending||sending){e.preventDefault();e.returnValue=''}})
window.addEventListener('focus',refresh)
document.addEventListener('visibilitychange',refresh)
window.addEventListener('online',()=>pending?flush():refresh())
setInterval(refresh,20000)
load();render()
readVault().then(info=>{if((info.owner||sessionStorage.getItem('kapital-package'))&&demo&&!document.querySelector('dialog[open]')&&page===0)return tryUnlock(info)}).catch(()=>{})
window.addEventListener('pageshow',e=>{if(e.persisted&&!pending&&!sending)location.reload()})
