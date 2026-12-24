// Runs only on the production dashboard, using its own authenticated vault.
function planTransfer(base,phone){
 const keys=['a','r','g','h','debts'], labels=['Активы','Операции','Цели','История','Долги']
 const choices=[]
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const describe=x=>[x.name||x.c,x.d,money(x.v),x.payments?'погашено '+money(paid(x)):null,x.s!=null?'накоплено '+money(x.s):null].filter(Boolean).join(' · ')
 for(const [i,k] of keys.entries()){
  const known=new Map((base[k]||[]).map(x=>[x.id,x]))
  for(const row of phone[k]||[]){
   const old=known.get(row.id)
   if(same(old,row))continue
   const item={k,row,old,label:labels[i],text:describe(row),prior:old&&describe(old)}
   if(k==='debts'&&old){
    const byId=new Map(old.payments.map(p=>[p.id,p]))
    const extra=row.payments.filter(p=>!byId.has(p.id))
    const combined={...old,payments:old.payments.concat(extra)}
    if(extra.length&&extra.every(p=>p.d>=old.d)&&leftDebt(combined)>=0&&old.side===row.side&&old.name===row.name&&row.payments.every(p=>!byId.has(p.id)||same(byId.get(p.id),p))){
      item.combined=combined
      item.extra=extra.map(p=>p.d+' · '+money(p.v)).join(', ')
    }
   }
   choices.push(item)
  }
 }
 return choices
}
function applyTransfer(base,items,modes){
 const next=structuredClone(base)
 items.forEach(({k,row,old,combined},i)=>{
   const mode=modes[i]
   if(mode==='keep')return
   const value=mode==='combine'?combined:row
   if(!value)throw Error()
   const list=next[k]??=[]
   if(old)list[list.findIndex(x=>x.id===row.id)]=value
   else list.push(value)
 })
 validateBook(next)
 return next
}
function reviewTransfer(phone){
 if(demo||!vault||pending||writing||sending||reading||vault.offline||!navigator.onLine||D.open)return false
 validateBook(phone)
 organizeDebts(phone)
 const current=vault,base=structuredClone(db),version=current.version
 const items=planTransfer(base,phone)
 if(!items.length){alert('Новых записей нет. Теперь ведите учёт в режиме «С ПК».');return true}
 const html=items.map(x=>'<label style="white-space:normal">'+x.label+' · Телефон: '+esc(x.text)+
 (x.old?'<br>ПК: '+esc(x.prior):'')+
 '<select class="transfer-mode">'+(x.old?'':'<option value="add">Добавить</option>')+
 '<option value="keep">'+(x.old?'Оставить версию ПК':'Пропустить')+'</option>'+
 (x.combined?'<option value="combine">Добавить выплаты к версии ПК · '+esc(x.extra)+'</option>':'')+
 (x.old?'<option value="replace">Заменить версией телефона</option>':'')+'</select></label>').join('')
 auth('Сверка с телефоном','<strong>'+esc(current.email)+'</strong><p>Проверьте отличия. Разные идентификаторы могут означать похожие записи. Замена долга заменяет и его выплаты. Локальная копия останется на телефоне.</p>'+html+
 '<button class="primary" id="apply-phone">Сохранить выбранное</button><button class="secondary" onclick="D.close()">Отмена</button>')
 const btn=$('#apply-phone')
 btn.onclick=async()=>{
  if(btn.disabled)return
  const modes=Array.from(D.querySelectorAll('.transfer-mode'),n=>n.value)
  if(modes.every(m=>m==='keep')){D.close();return}
  let next
  try{next=applyTransfer(base,items,modes)}catch{return alert('Проверьте связанные записи, суммы и даты. Изменения не внесены.')}
  btn.disabled=true
  try{
   const info=await readVault()
   if(!btn.isConnected||!D.open)return
   if(current!==vault||pending||sending||writing||current.version!==version||info.owner!==current.owner||info.version!==version||JSON.stringify(base)!==JSON.stringify(db)){
    return alert('Данные изменились. Закройте сверку, обновите данные и повторите.')
   }
   db=next;save()
  }catch{alert('Проверьте соединение и повторите попытку.')}
  finally{btn.disabled=false}
 }
 return true
}
