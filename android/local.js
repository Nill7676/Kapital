let vault=null,syncText='На телефоне',writing=0,pending=false,sending=false,localWrites=Promise.resolve()
const legacy=()=>null
const show=(title,body)=>modal(title,'<div class="stack auth">'+body+'</div>')
const nativeAction=action=>{location.href='kapital:'+action}
const msg='Локальный профиль хранится только на телефоне. Для синхронизации откройте тот же аккаунт, что на компьютере.'
const cloudButton='<button class="primary" onclick="openShared()">Синхронизация с ПК</button>'
function openShared(){
 if(writing||vault?.error)return alert('Сначала завершите сохранение на телефоне.')
 nativeAction('shared')
}
function kapitalControls(){
 return '<strong>Капитал · Android 1.3.0</strong><small>'+msg+'</small><button class="secondary" onclick="nativeAction(\'update\')">Проверить обновления</button>'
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
     label(v.error?'Ошибка':'На телефоне')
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
  show('Локальный профиль','<strong>'+esc(vault.name)+'</strong><p>'+msg+'</p>'+cloudButton+
   '<button class="primary" onclick="migration()">Перенести прежние записи</button><button class="secondary" onclick="settings()">Импорт и экспорт</button>'+
   (vault.error?'<button class="primary" onclick="queueSave()">Повторить сохранение</button>':'<button class="secondary" onclick="signOut()">Выйти из профиля</button>'))
  return
 }
 show('Личный учёт',cloudButton+'<button class="primary" onclick="nativeAction(\'google\')">Выбрать аккаунт Google</button>'+
 '<small>Android предложит аккаунты на телефоне. Выбранный адрес обозначает местный профиль. Записи защищены паролем.</small>'+
 '<button class="secondary" onclick="selectBook(\'phone\',\'На этом телефоне\')">Продолжить без Google</button>'+
 '<small>'+msg+'</small><button class="link" onclick="migration()">Перенести прежние записи</button><button class="link" onclick="D.close()">Посмотреть пример</button>')
}
function migration(){
 if(!vault)return show('Перенос записей','<p>Сначала откройте профиль на телефоне, в который хотите скопировать записи. Затем нажмите «Профиль» → «Перенести прежние записи».</p><button class="primary" onclick="profile()">Выбрать профиль</button>')
 if(writing||vault.error)return alert('Сначала завершите сохранение на телефоне.')
 show('Перенос записей','<p>Куда копируем · <strong>'+esc(vault.name)+'</strong></p><p>Откройте прежний учёт и войдите в него. Проверьте суммы и нажмите «Скопировать». Перед сохранением вы увидите список изменений.</p><button class="primary" onclick="nativeAction(\'transfer\')">Открыть прежний учёт</button><button class="secondary" onclick="document.getElementById(\'file\').click()">Из файла JSON</button><small>Если вход недоступен, экспортируйте данные в настройках прежнего сайта на компьютере. Храните JSON в безопасном месте.</small><button class="link" onclick="D.close()">Отмена</button>')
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
 if(!bookKeys.some(k=>db[k]?.length)&&!sessionStorage.getItem('welcome:'+v.owner)){
   sessionStorage.setItem('welcome:'+v.owner,'1')
   show('Профиль пока пуст',cloudButton+'<p>Это отдельный профиль на телефоне. Чтобы увидеть данные с сайта, перенесите записи один раз.</p><button class="primary" onclick="migration()">Перенести прежние записи</button><button class="secondary" onclick="D.close()">Начать с нуля</button>')
 }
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

const bookKeys=['a','r','g','h','debts']
const bookNames=['Активы','Операции','Цели','История сбережений','Долги']
function previewBook(incoming){
 if(!vault||demo||writing||vault.error)return alert('Откройте профиль на телефоне и завершите сохранение.')
 const current=vault,base=JSON.stringify(db),merged=JSON.parse(base)
 try{
   validateBook(incoming)
   organizeDebts(incoming)
   const counts=[],ids=new Set(bookKeys.flatMap(k=>(db[k]||[]).map(x=>x.id)))
   let skipped=0
   for(const k of bookKeys){
     const rows=(incoming[k]||[]).filter(row=>{
       if(ids.has(row.id)){skipped++;return false}
       return true
     })
     counts.push(rows.length)
     if(rows.length)merged[k]=[...(merged[k]||[]),...rows]
   }
   if(!counts.some(Boolean))return show('Нет новых записей','<p>'+(skipped?'Все записи с этими идентификаторами уже есть на телефоне.':'Выбранный учёт пуст. Проверьте, в какой аккаунт вы вошли.')+'</p><button class="primary" onclick="migration()">Вернуться</button>')
   validateBook(merged)
   if(!bookKeys.some(k=>db[k]?.length)&&Array.isArray(incoming.imports))merged.imports=incoming.imports.filter(x=>typeof x==='string')
   show('Что добавится','<strong>'+esc(vault.name)+'</strong>'+counts.map((n,i)=>'<div class="title"><span>'+bookNames[i]+'</span><b>+'+n+'</b></div>').join('')+
    '<small>Сохранены местные версии совпадающих записей · '+skipped+'. Записи с разными идентификаторами считаются отдельными. В прежнем учёте ничего не изменится.</small><button class="primary" id="mergeBook">Добавить в профиль</button><button class="link" onclick="D.close()">Отмена</button>')
   const btn=$('#mergeBook')
   btn.onclick=async()=>{
      if(btn.disabled||current!==vault||writing||JSON.stringify(db)!==base)return
      btn.disabled=true;btn.textContent='Сохраняю…'
      D.oncancel=e=>e.preventDefault()
      D.querySelectorAll('button').forEach(b=>b.disabled=true)
      writing++
      try{
        const id='book:'+current.owner,old=await deviceKey(id)
        if(!old)throw Error()
        const previous=await unseal(current,old)
        organizeDebts(previous)
        if(JSON.stringify(previous)!==base)throw Error()
        const next=await seal(current,merged)
        if(JSON.stringify(await unseal(current,next))!==JSON.stringify(merged))throw Error()
        await deviceKey(id,'change',stored=>{if(stored!==old)throw Error();return next})
        db=merged
      }catch{
        show('Записи не изменены','<p>Перезапустите приложение, проверьте свободное место и повторите перенос.</p>')
        return
      }finally{writing--;D.oncancel=null}
      D.close();m=now;go(0)
      show('Записи перенесены','<p>Добавлено записей · '+counts.reduce((a,b)=>a+b,0)+'. Для просмотра прошлых месяцев откройте историю.</p><button class="primary" onclick="D.close()">К обзору</button>')
   }
 }catch{show('Перенос остановлен','<p>Формат записей не подходит или они конфликтуют с местными данными. Ничего не изменено.</p><button class="secondary" onclick="migration()">Назад</button>')}
}
$('#file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{
  if(!vault)return alert('Сначала войдите в профиль телефона.')
  previewBook(JSON.parse(await file.text()))
 }catch{alert('Не удалось открыть JSON.')}
 finally{e.target.value=''}
}
