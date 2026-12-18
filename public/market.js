const instruments={
 au:{name:'Золото',unit:'г',t:2,code:'Au'},
 ag:{name:'Серебро',unit:'г',t:6,code:'Ag'},
 usd:{name:'Доллар США',unit:'USD',t:7,code:'$'}
}
const moscowDay=()=>new Date(Date.now()+10800000).toISOString().slice(0,10)
let prices=[],busyRates=false,failedRates=false,lastCheck=0
try{prices=JSON.parse(localStorage.getItem('kap-cbr')||'[]').filter(x=>Object.hasOwn(instruments,x.symbol)&&Number.isFinite(x.price)&&x.price>0&&/^\d{4}-\d\d-\d\d$/.test(x.day))}catch{}
const decimal=(n,d=4)=>n.toLocaleString('ru',{maximumFractionDigits:d})
const rateAt=(sym,d)=>prices.findLast(x=>x.symbol===sym&&x.day<=d)
const units=(sym,d)=>sum(db.r.filter(r=>r.sym===sym&&r.d<=d).map(r=>r.qty))
function marketValue(sym,d){
 const q=rateAt(sym,d)
 return round(sum(db.r.filter(r=>r.sym===sym&&r.d<=d).map(r=>q?q.price*r.qty:r.v)))
}
function marketGrowth(sym,period){
 const end=period+'-31',prev=shift(period,-1)+'-31'
 const flow=sum(db.r.filter(r=>r.sym===sym&&r.d.startsWith(period)).map(r=>r.v))
 return round(marketValue(sym,end)-marketValue(sym,prev)-flow)
}
function marketChange(period){
 return round(sum(Object.keys(instruments).map(sym=>marketGrowth(sym,period))))
}
function marketPanel(){
 const end=m+'-31'
 return '<section class="quotes"><div class="title"><h2>Металлы и валюта</h2><button class="link" onclick="fetchRates()" '+(busyRates?'disabled':'')+'>'+(busyRates?'Обновление…':'Обновить')+'</button></div><div class="instruments">'+Object.entries(instruments).map(([sym,it])=>{
 const q=rateAt(sym,end),prev=q&&prices.findLast(x=>x.symbol===sym&&x.day<q.day),u=units(sym,end),delta=prev?(q.price/prev.price-1)*100:null
 return '<article><div class="title"><h3><span style="color:'+colors[it.t]+'">'+it.code+'</span>'+it.name+'</h3>'+(delta===null?'':'<small class="'+(delta<0?'red':'green')+'">'+pct(delta)+'</small>')+'</div><strong>'+(q?decimal(q.price)+' ₽ <small>/ '+it.unit+'</small>':busyRates?'Загрузка…':'Нет цены')+'</strong><small>'+(q?'ЦБ РФ · '+fmt(q.day):'Можно указать цену сделки')+'</small><div class="owned">'+(u?decimal(u,8)+' '+it.unit+' · '+money(marketValue(sym,end))+'<br><button class="link dailyLink" onclick="marketDetail(\''+sym+'\')">За месяц '+sign(marketGrowth(sym,m))+' · По дням</button>':'Нет позиции на эту дату')+'</div><button class="secondary" onclick="trade(\''+sym+'\')">'+icon('plus',17)+(u?'Пополнить':'Добавить покупку')+'</button></article>'
 }).join('')+'</div><small>'+(failedRates?'Котировки не обновились. Проверьте даты. ':'')+'Изменение указано к предыдущей котировке. Если цены за период нет, используется стоимость покупки.</small></section>'
}
async function fetchRates(){
 if(busyRates)return
 busyRates=true;lastCheck=Date.now()
 if(page===2)render()
 try{
  const result=await fetch('/api/rates',{cache:'no-store',signal:AbortSignal.timeout(18000)})
  if(!result.ok)throw Error()
  const data=await result.json()
  if(!data.rows.length)throw Error()
  prices=data.rows;failedRates=data.failed;lastCheck=Date.now()
  try{localStorage.setItem('kap-cbr',JSON.stringify(prices))}catch{}
 }catch{failedRates=true}
 finally{
  busyRates=false
  if(page===0||page===2||page===1)render()
  if($('#marketForm'))$('#marketForm').dispatchEvent(new Event('rates'))
 }
}
function marketDetail(sym){
 const it=instruments[sym],end=m+'-31',quantity=units(sym,end)
 const rows=db.r.filter(r=>r.sym===sym).sort((a,b)=>b.d.localeCompare(a.d))
 modal(it.name,'<div class="stack"><p>'+month(m)+' · '+decimal(quantity,8)+' '+it.unit+' · '+money(marketValue(sym,end))+'</p><button class="primary" onclick="trade(\''+sym+'\')">Добавить покупку</button><h3>Все покупки</h3></div>'+rows.map(r=>'<button class="row" onclick="trade(\''+sym+'\',\''+r.id+'\')"><span>'+decimal(r.qty,8)+' '+it.unit+'<small>'+fmt(r.d)+' · '+decimal(r.price,6)+' ₽ / '+it.unit+'</small></span><span class="amount">'+money(r.v)+'</span>'+icon('edit',17)+'</button>').join('')+dailyValues(sym,m))
}
function trade(sym,id){
 const it=instruments[sym],old=db.r.find(r=>r.id===id),end=m+'-31',msk=moscowDay()
 const d=old?.d||(end<msk?new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7),0)).toISOString().slice(0,10):msk)
 const sources=[['','Новые деньги'],...db.a.filter(a=>!a.sym).map(a=>[a.id,a.name])]
 modal(it.name+' · '+(old?'Изменить покупку':'Покупка'),'<form id="marketForm">'+select('Источник денег','from',sources,old?.b?old.a:'')+field('Дата покупки','d',d,'date','required max="'+msk+'"')+select('Ввести','mode',[['rub','Сумму в рублях'],['qty','Количество, '+it.unit]],'rub')+field('Сумма, ₽','v',old?.v||'','number','required min="0.01"')+'<label>Цена за 1 '+it.unit+', ₽<input type="number" step="any" min="0.000001" max="100000000" name="price" required></label><div class="title"><small id="rateDate"></small><button type="button" class="link" id="useRate">Взять курс ЦБ</button></div><div class="tradeResult"></div><small>Покупка только записывается в журнал. Цена сделки может отличаться от курса ЦБ.</small><button class="primary">Сохранить</button>'+(old?'<button type="button" class="red" id="dropTrade">Удалить покупку</button>':'')+'</form>')
 const f=$('#marketForm'),p=f.elements.price,x=f.elements.v,mode=f.elements.mode,dt=f.elements.d
 let manual=!!old
 function amounts(){
  const price=+p.value,amount=+x.value
  return {price,qty:mode.value==='rub'?amount/price:amount,v:mode.value==='rub'?amount:round(amount*price)}
 }
 function show(){
  const {price,qty,v}=amounts()
  $('.tradeResult').textContent=price>0&&qty>0&&v>0?decimal(qty,8)+' '+it.unit+' · '+money(v):'Укажите сумму и цену сделки'
 }
 function fill(){
  const q=rateAt(sym,dt.value)
  $('#rateDate').textContent=q?'ЦБ РФ · '+fmt(q.day)+' · '+decimal(q.price)+' ₽':'Нет котировки. Введите цену.'
  $('#useRate').disabled=!q
  if(!manual)p.value=q?.price||''
  show()
 }
 if(old)p.value=old.price
 p.oninput=()=>{manual=!!p.value;show()}
 x.oninput=show
 mode.onchange=()=>{
  const rub=mode.value==='rub'
  x.value='';x.min=x.step=rub?'0.01':'0.00000001'
  x.parentElement.firstChild.textContent=rub?'Сумма, ₽':'Количество, '+it.unit
  x.parentElement.querySelector('button').hidden=!rub
  show()
 }
 dt.onchange=()=>{manual=false;fill()}
 $('#useRate').onclick=()=>{manual=false;fill()}
 f.addEventListener('rates',fill);fill()
 f.onsubmit=e=>{
  e.preventDefault()
  const {price,qty,v}=amounts(),src=f.elements.from.value,date=dt.value
  if(!Number.isFinite(qty)||qty<1e-8||qty>1e12||v<.01||v>999999999999)return alert('Проверьте сумму и количество.')
  if(src){
   if(by(src).d>date)return alert('Счёт ещё не открыт на эту дату.')
   const available=round(balance(by(src),date)+(old?.a===src&&old.d<=date?old.v:0))
   if(available<v)return alert('На счёте доступно '+money(available))
  }
  let a=db.a.find(a=>a.sym===sym)
  if(!a){a={id:uid(),sym,t:it.t,name:it.name,d:date,v:0};db.a.push(a)}
  const data={id:id||uid(),c:'Покупка · '+it.name,d:date,k:src?4:2,a:src||a.id,b:src?a.id:'',sym,qty,price,v}
  if(old)Object.assign(old,data);else db.r.push(data)
  finish(date)
 }
 function finish(date){
  const pos=db.a.find(a=>a.sym===sym),first=db.r.filter(r=>r.sym===sym).map(r=>r.d).sort()[0]
  if(first)pos.d=first;else db.a=db.a.filter(a=>a!==pos)
  m=date.slice(0,7);filter=asset=kind='';all=false;save()
 }
 if(old)$('#dropTrade').onclick=()=>{if(confirm('Удалить эту покупку и пересчитать остатки?')){db.r=db.r.filter(r=>r.id!==id);finish(old.d)}}
}
function checkRates(){
 if(!document.hidden&&(Date.now()-lastCheck>(failedRates?300000:1800000)||moscowDay()!==new Date(lastCheck+10800000).toISOString().slice(0,10)))fetchRates()
}
window.addEventListener('load',checkRates)
window.addEventListener('online',checkRates)
document.addEventListener('visibilitychange',checkRates)
setInterval(checkRates,60000)
function marketNotice(){
 const tracked=db.a.filter(a=>a.sym&&a.d<=m+'-31')
 if(!tracked.length)return ''
 const missing=tracked.some(a=>!rateAt(a.sym,m+'-31'))
 return '<div class="marketNote"><span>'+(missing?'Нет части котировок. Используются цены покупки.':failedRates?'Котировки не обновились. Показаны сохранённые цены.':'Автопереоценка за месяц · '+sign(marketChange(m)))+'</span>'+link(2,'Котировки')+'</div>'
}
function dailyValues(sym,period){
 const days=new Date(Date.UTC(+period.slice(0,4),+period.slice(5,7),0)).getUTCDate()
 const rows=[]
 for(let i=days;i>0;i--){
  const day=period+'-'+String(i).padStart(2,'0')
  if(day>moscowDay()||!units(sym,day))continue
  const quote=rateAt(sym,day)
  const previous=new Date(Date.parse(day)-86400000).toISOString().slice(0,10)
  const value=marketValue(sym,day)
  const paid=sum(db.r.filter(r=>r.sym===sym&&r.d===day).map(r=>r.v))
  const gain=round(value-marketValue(sym,previous)-paid)
  rows.push('<div class="row"><span>'+fmt(day)+'<small>'+(quote?decimal(quote.price)+' ₽ / '+instruments[sym].unit:'По цене покупки')+'</small></span><span class="amount">'+money(value)+'<small class="'+(gain>0?'green':gain<0?'red':'')+'">'+sign(gain)+'</small></span></div>')
 }
 return rows.length?'<h3 style="margin-top:20px">Стоимость по дням</h3><small>Изменение без новых покупок</small>'+rows.join(''):''
}
