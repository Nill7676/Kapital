const debtSides=['Я должен','Мне должны']
function organizeDebts(data){
 data.debts??=[]
 data.a=data.a.filter(a=>{
  const match=a.t===5&&a.v>0&&/^долг к получению\s*[·:—-]?\s*(.+)$/i.exec(a.name)
  if(!match||data.r.some(r=>r.a===a.id||r.b===a.id))return true
  if(!data.debts.some(x=>x.id===a.id))data.debts.push({id:a.id,name:match[1],v:a.v,d:a.d,side:1,due:'',payments:[]})
  return false
 })
}
const paid=x=>round(sum(x.payments.map(p=>p.v)))
const leftDebt=x=>round(x.v-paid(x))
function validateDebts(data,dateOK,ids){
 if(!('debts' in data))return
 if(!Array.isArray(data.debts))throw 0
 function check(x){
  if(typeof x.id!=='string'||!/^[-a-zA-Z0-9]+$/.test(x.id)||ids.has(x.id)||!dateOK(x.d)||!Number.isFinite(x.v)||x.v<.01||x.v>999999999999||round(x.v)!==x.v)throw 0
  ids.add(x.id)
 }
 for(const x of data.debts){
  check(x)
  if(typeof x.name!=='string'||!x.name.trim()||![0,1].includes(x.side)||!Array.isArray(x.payments)||x.due!==''&&(!dateOK(x.due)||x.due<x.d))throw 0
  for(const p of x.payments){check(p);if(p.d<x.d||p.d>today)throw 0}
  if(leftDebt(x)<0)throw 0
 }
}
function debtCard(x){
 const rest=leftDebt(x),done=paid(x),percent=rest?Math.min(99.9,Math.round(done/x.v*1000)/10):100
 const late=rest>0&&x.due&&x.due<today
 const lines=x.payments.slice().reverse().sort((a,b)=>b.d.localeCompare(a.d)).map(p=>'<button class="row" onclick="payment(this.dataset.debt,this.dataset.id)" data-debt="'+esc(x.id)+'" data-id="'+esc(p.id)+'">'+fmt(p.d)+'<span class="amount">'+money(p.v)+'</span>'+icon('edit',16)+'</button>').join('')
 return '<article class="debtCard"><div class="title"><h3>'+esc(x.name)+'</h3><button aria-label="Изменить долг" data-id="'+esc(x.id)+'" onclick="debt(this.dataset.id)">'+icon('edit',18)+'</button></div><small class="'+(late?'red':'')+'">'+fmt(x.d)+(x.due?' · '+(late?'Просрочен с ':'Срок до ')+fmt(x.due):'')+'</small><div class="title"><strong class="'+(rest?'':'green')+'">'+(rest?'Осталось '+money(rest):'Погашен')+'</strong><b>'+percent.toLocaleString('ru')+'%</b></div><div class="track" role="progressbar" aria-label="Погашено" aria-valuenow="'+percent+'" aria-valuemin="0" aria-valuemax="100"><div style="width:'+percent+'%"></div></div><small>Погашено '+money(done)+' из '+money(x.v)+'</small>'+(rest?'<button class="secondary" data-id="'+esc(x.id)+'" onclick="payment(this.dataset.id)">'+icon('plus',16)+'Отметить платёж</button>':'')+(lines?'<details><summary>История платежей ('+x.payments.length+')</summary>'+lines+'</details>':'')+'</article>'
}
function debtsPanel(){
 return '<p class="chartNote">Долги учитываются отдельно от капитала. Платёж меняет только остаток долга. Нажмите на платёж в истории, чтобы исправить его.</p><div class="debtGrid">'+debtSides.map((title,i)=>{
  const list=db.debts.filter(x=>x.side===i),open=list.filter(x=>leftDebt(x)>0),closed=list.filter(x=>!leftDebt(x))
  return '<section><div class="title"><h2>'+title+'</h2><b class="'+(i?'green':'red')+'">'+money(round(sum(open.map(leftDebt))))+'</b></div>'+(open.map(debtCard).join('')||empty('Нет открытых долгов'))+'<button class="link" onclick="debt(null,'+i+')">'+icon('plus',16)+'Добавить долг</button>'+(closed.length?'<details><summary>Погашенные ('+closed.length+')</summary>'+closed.map(debtCard).join('')+'</details>':'')+'</section>'
 }).join('')+'</div>'
}
function debt(id,side=0){
 const x=db.debts.find(x=>x.id===id)||{name:'',d:today,v:'',due:'',payments:[],side}
 const f=editor(id?'Изменить долг':'Новый долг','debts',id,select('Направление','side',indexed(debtSides),x.side)+field('Имя или организация','name',x.name)+field('Сумма долга, ₽','v',x.v,'number','required min=".01"')+field('Дата возникновения','d',x.d,'date','required max="'+today+'"')+field('Срок возврата (необязательно)','due',x.due,'date',''),o=>{
  if(o.due&&o.due<o.d)return alert('Срок возврата раньше начала долга.')
  if(x.payments.some(p=>p.d<o.d))return alert('Есть платёж до этой даты.')
  if(+o.v<paid(x))return alert('Уже погашено '+money(paid(x)))
  return {...o,side:+o.side,v:+o.v,payments:x.payments}
 })
 if(id)f.querySelector('#remove').onclick=()=>{if(confirm('Удалить долг и всю историю его выплат?')){db.debts=db.debts.filter(y=>y.id!==id);save()}}
}
function payment(id,pid){
 const x=db.debts.find(x=>x.id===id),p=x.payments.find(p=>p.id===pid)
 const max=round(leftDebt(x)+(p?.v||0))
 modal(p?'Изменить платёж':'Отметить платёж','<form><p>'+esc(x.name)+' · '+debtSides[x.side]+'</p>'+field('Сумма платежа, ₽','v',p?.v??'','number','required min=".01"')+'<button class="link" type="button" id="payAll">Погасить полностью · '+money(max)+'</button>'+field('Дата платежа','d',p?.d||today,'date','required min="'+x.d+'" max="'+today+'"')+'<button class="primary">Сохранить</button>'+(p?'<button type="button" id="remove" class="red">Удалить платёж</button>':'')+'</form>')
 const f=$('dialog form')
 f.elements.v.max=max
 $('#payAll').onclick=()=>{f.elements.v.value=max}
 f.onsubmit=e=>{
  e.preventDefault()
  const v=+f.elements.v.value,d=f.elements.d.value
  if(!(v>0&&v<=max)||d<x.d||d>today)return alert('Проверьте сумму и дату платежа.')
  if(p)Object.assign(p,{v,d})
  else x.payments.push({id:uid(),v,d})
  save()
 }
 if(p)$('#remove').onclick=()=>{if(confirm('Удалить платёж и восстановить остаток долга?')){x.payments=x.payments.filter(y=>y.id!==pid);save()}}
}
