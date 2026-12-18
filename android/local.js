let vault=null,syncText='Профиль',writing=0,pending=false,sending=false,localWrites=Promise.resolve()
const legacy=()=>null
const show=(title,body)=>modal(title,'<div class="stack auth">'+body+'</div>')
const nativeAction=action=>{location.href='kapital:'+action}
const msg='Записи хранятся на телефоне. Для переноса используйте файл JSON в настройках. Облачной синхронизации нет.'
function kapitalControls(){
 return '<strong>Капитал · Android 1.1.0</strong><small>'+msg+'</small><button class="secondary" onclick="nativeAction(\'update\')">Проверить обновления</button>'
}
function label(text){
 syncText=text
 const button=$('#options .demo')
 if(button&&!demo)button.textContent=text
}
function queueSave(){
 const v=vault,data=structuredClone(db)
 writing++
 label('Сохраняю…')
 localWrites=localWrites.then(async()=>{
   const payload=await seal(v,data)
   await deviceKey('book:'+v.owner,'write',payload)
   v.error=false
 }).catch(()=>{v.error=true}).finally(()=>{
   if(!--writing){
     label(v.error?'Ошибка':'Профиль')
     if(v.error)alert('Не удалось записать изменения. Не закрывайте приложение. Сохраните копию через настройки.')
   }
 })
}
async function signOut(){
 await localWrites
 if(!vault||vault.error)return
 localStorage.removeItem('active')
 await deviceKey('key:'+vault.owner,'delete')
 location.reload()
}
function profile(){
 if(vault){
  show('Профиль','<strong>'+esc(vault.name)+'</strong><p>'+msg+'</p>'+
   '<button class="primary" onclick="settings()">Импорт и экспорт</button>'+
   (vault.error?'<button class="primary" onclick="queueSave()">Повторить сохранение</button>':'<button class="secondary" onclick="signOut()">Выйти из профиля</button>'))
  return
 }
 show('Личный учёт','<button class="primary" onclick="nativeAction(\'google\')">Выбрать аккаунт Google</button>'+
 '<small>Android предложит аккаунты на телефоне. Выбранный адрес обозначает местный профиль. Записи защищены паролем.</small>'+
 '<button class="secondary" onclick="selectBook(\'phone\',\'На этом телефоне\')">Продолжить без Google</button>'+
 '<small>'+msg+'</small><button class="link" onclick="migration()">Перенести прежние записи</button><button class="link" onclick="D.close()">Посмотреть пример</button>')
}
function migration(){
 show('Перенос записей','<p>Откройте прежний учёт и выберите «Настройки» → «Экспортировать данные». Вернитесь кнопкой «Назад», выберите профиль и загрузите файл через настройки.</p><small>JSON содержит открытые данные. Храните его в безопасном месте. Загрузка заменит записи выбранного профиля.</small><button class="primary" onclick="nativeAction(\'previous\')">Открыть прежний учёт</button><button class="link" onclick="profile()">Назад</button>')
}
async function androidAccount(email){
 if(!demo||!email)return
 await selectBook('google:'+email.trim().toLowerCase(),email)
}
async function activate(v,data,remember){
 if(remember){
  try{
    await deviceKey('key:'+v.owner,'write',v.key)
    localStorage.setItem('active',JSON.stringify({name:v.name,owner:v.owner}))
  }catch{alert('Пароль потребуется при следующем запуске.')}
 }else{
  localStorage.removeItem('active')
  await deviceKey('key:'+v.owner,'delete')
 }
 vault=v;db=data;demo=false;D.close();D.innerHTML='';go(0)
}
async function selectBook(id,name){
 try{
 const owner=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(id))),x=>x.toString(16).padStart(2,'0')).join('')
 const saved=await deviceKey('book:'+owner)
 show(saved?'Открыть профиль':'Создать профиль','<div class="email">'+esc(name)+'</div><form id="unlock"><label>'+(saved?'Пароль учёта':'Новый пароль учёта')+'<input name="pass" type="password" minlength="4" maxlength="256" required></label>'+
 (saved?'':'<label>Повторите пароль<input type="password" name="again" required></label><small>Придумайте отдельный пароль от 4 символов. Не вводите пароль Google.</small>')+
 '<label class="remember"><input name="remember" type="checkbox" checked>Запомнить на телефоне</label><p class="warn" role="alert"></p><button class="primary">'+(saved?'Открыть':'Создать')+'</button></form><button class="link" onclick="profile()">Назад</button>')
 const f=$('#unlock')
 f.onsubmit=async e=>{
   e.preventDefault()
   const fields=f.elements,pass=fields.pass.value,btn=f.querySelector('button'),err=f.querySelector('.warn')
   if(btn.disabled)return
   if(pass.length<4||(!saved&&pass!==fields.again.value)){err.textContent='Проверьте длину и совпадение паролей.';return}
   btn.disabled=true
   try{
    const salt=saved?bytes(saved.split('.')[1]):random(16)
    const v={name,owner,salt,key:await derive(pass,salt)}
    const data=saved?await unseal(v,saved):{a:[],r:[],g:[]}
    if(!D.open||!f.isConnected)return
    if(!saved)await deviceKey('book:'+owner,'write',await seal(v,data))
    if(D.open&&f.isConnected)await activate(v,data,fields.remember.checked)
   }catch{err.textContent=saved?'Проверьте пароль и доступ к памяти телефона.':'Не удалось сохранить профиль.';btn.disabled=false}
 }
 }catch{alert('Не удалось открыть хранилище. Проверьте Android System WebView.')}
}
async function startLocal(){
 load();render()
 try{
  const {name,owner}=JSON.parse(localStorage.getItem('active'))
  const key=await deviceKey('key:'+owner),payload=await deviceKey('book:'+owner)
  const v={name,owner,key,salt:bytes(payload.split('.')[1])}
  const data=await unseal(v,payload)
  if(demo&&!D.open)await activate(v,data,true)
 }catch{if(demo&&!D.open)profile()}
}
startLocal()
