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
   const q=action==='read'?devices.get(owner):action==='write'?devices.put(key,owner):devices.delete(owner)
   tx.oncomplete=()=>resolve(q.result)
   tx.onabort=tx.onerror=()=>reject(Error())
  })
 }finally{storage.close()}
}
async function forgetDevice(owner){
 try{await deviceKey(owner,'delete');return true}
 catch{alert('Не удалось удалить ключ. Удалите данные этого сайта в настройках браузера.');return false}
}
async function leaveAccount(out){
 if(pending||sending||!vault)return
 const v=vault
 await forgetDevice(v.owner)
 if(v!==vault)return
 sessionStorage.removeItem('kapital-package')
 lock()
 if(out)window.open(v.logout,'_top')
}
async function openVault(v,data){
 const linked=await connectExistingGoal(data)
 vault=v;db=data;demo=false;syncText='Аккаунт';D.close();D.innerHTML='';m=now;go(0)
 if(sessionStorage.getItem('kapital-package'))return showPackage()
 if(linked)queueSave()
 if(oldPanel())accountPanel()
}
async function tryUnlock(info){
 if(!info.owner||!info.payload)return loginPanel(info)
 let v,data
 try{
  const key=await deviceKey(info.owner)
  if(key){
   v={...info,salt:bytes(info.payload.split('.')[1]),key}
   data=await unseal(v,info.payload)
  }
 }catch{}
 if(!demo||document.querySelector('dialog[open]'))return
 if(data)return openVault(v,data)
 loginPanel(info)
}
