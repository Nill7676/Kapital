async function deviceKey(owner,action='read',key){
 const storage=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('kapital-local-keys',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('devices')
  request.onsuccess=()=>resolve(request.result)
  request.onerror=request.onblocked=()=>reject(Error())
 })
 try{
  return await new Promise((resolve,reject)=>{
   const tx=storage.transaction('devices',action==='read'?'readonly':'readwrite')
   const devices=tx.objectStore('devices')
   if(action==='change'){
     const get=devices.get(owner)
     get.onsuccess=()=>{
       try{
         const next=key(get.result)
         if(next===null)devices.delete(owner)
         else devices.put(next,owner)
       }catch{tx.abort()}
     }
     tx.oncomplete=()=>resolve()
     tx.onabort=tx.onerror=()=>reject(Error('Копия изменилась в другой вкладке или недоступна.'))
     return
   }
   const q=action==='read'?devices.get(owner):action==='write'?devices.put(key,owner):devices.delete(owner)
   tx.oncomplete=()=>resolve(q.result)
   tx.onabort=tx.onerror=()=>reject(Error())
  })
 }finally{storage.close()}
}
async function forgetDevice(owner){
 try{
  await deviceKey(owner,'delete')
  if(localStorage.getItem('kap-active')===owner)localStorage.removeItem('kap-active')
  await deviceKey('snapshot:'+owner,'change',old=>old?.dirty?old:null)
  return true
 }
 catch{alert('Не удалось удалить ключ. Удалите данные этого сайта в настройках браузера.');return false}
}
async function leaveAccount(out){
 if(pending||sending||!vault)return
 const v=vault
 if(!await forgetDevice(v.owner))return
 if(v!==vault)return
 sessionStorage.removeItem('kapital-package')
 lock()
 displayConnection()
 if(out&&v.logout)window.open(v.logout,'_top')
}
async function openVault(v,data){
 const linked=await connectExistingGoal(data)
 v.rev=v.localRev||null
 pending=!!v.dirty;problem=''
 if(v.remembered){
   try{localStorage.setItem('kap-active',v.owner)}catch{}
 }
 if(!pending)await cacheClean(v)
 vault=v;db=data;demo=false;syncText=pending?'Локально':v.offline?'Офлайн':'Аккаунт';D.close();D.innerHTML='';m=now;go(0)
 offlineStatus();displayConnection()
 if(pending&&navigator.onLine)flush()
 if(!pending&&!v.offline&&sessionStorage.getItem('kapital-package'))return showPackage()
 if(linked)queueSave()
 if(oldPanel())accountPanel()
}
async function tryUnlock(info){
 if(!info.owner||!info.payload)return loginPanel(info)
 let v,data
 try{
  const key=await deviceKey(info.owner)
  if(key){
   v={...info,remembered:true,salt:bytes(info.payload.split('.')[1]),key}
   data=await unseal(v,info.payload)
  }
 }catch{}
 if(!demo||document.querySelector('dialog[open]'))return
 if(data)return openVault(v,data)
 loginPanel(info)
}

function offlineSummary(){
 const ready=navigator.serviceWorker?.controller?.scriptURL.endsWith('?build='+document.querySelector('meta[name="kapital-build"]').content)
 if(!ready)return 'Для запуска без сети откройте приложение онлайн и дождитесь загрузки файлов. Если статус не меняется, проверьте настройки браузера.'
 if(!vault)return 'Для доступа к личным данным без сети войдите и запомните это устройство.'
 if(!vault.remembered)return 'Для входа без сети при следующем входе выберите «Запомнить на этом устройстве».'
 if(!vault.rev||vault.localError)return 'Не удалось сохранить копию. Проверьте свободное место и разрешения браузера.'
 return 'Готово к работе без интернета. '+(pending?'Изменения ждут синхронизации. ':'')+'Котировки без сети остаются на дату последнего обновления.'
}
function offlineStatus(){
 const node=document.getElementById('offline-state')
 if(node)node.textContent=offlineSummary()
}
async function accountInfo(){
 let info
 try{
  if(!navigator.onLine)throw Error()
  info=await readVault()
 }catch{
  const owner=localStorage.getItem('kap-active')
  if(!owner||!await deviceKey(owner))throw Error()
  info={owner,offline:true,email:'Локальная копия'}
 }
 if(!info.owner){
   localStorage.removeItem('kap-active')
   return info
 }
 const snap=await deviceKey('snapshot:'+info.owner).catch(()=>null)
 if(info.offline&&!snap)throw Error()
 if(snap&&(info.offline||snap.dirty)){
   return {...info,...snap,localRev:snap.rev}
 }
 return {...info,localRev:snap?.rev}
}
async function cacheClean(v){
 if(!v.remembered||!v.payload)return
 let rev=crypto.randomUUID()
 try{
  await deviceKey('snapshot:'+v.owner,'change',old=>{
    if(old?.dirty||old&&old.rev!==v.rev&&old.version!==v.version)throw Error()
    if(old?.version===v.version){rev=old.rev;return old}
    return {rev,payload:v.payload,version:v.version,dirty:false}
  })
  v.rev=rev;v.localError=false
 }catch{v.localError=true}
 offlineStatus()
}
