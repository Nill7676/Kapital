function estimateNote(rows){
 const row=rows.find(x=>typeof x.asOf==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.asOf))
 if(!row)return ''
 const day=new Date(row.asOf+'T12:00:00').toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'})
 return 'Данные зафиксированы '+day+' На конец месяца точного остатка нет.'
}
function generalSaving(x){return x.scope==='general'||(!x.scope&&x.t===1&&x.name==='Отложено')}
function snapshots(period){
 const rows=(db.h||[]).filter(x=>x.d.startsWith(period))
 const detail=rows.filter(x=>!generalSaving(x))
 return detail.length?detail:rows
}
function covered(a,rows){
 if(rows.some(h=>h.fullSaving===true)&&([1,2,3,4,6,7].includes(a.t)||/отложенн|накопит|[тt][\s.·–—‑-]*инвест/i.test(a.name)))return true
 return rows.some(h=>a.name===h.name || (h.t===1&&(a.t===1||/отложенн|накопит/i.test(a.name))) ||
 (h.t===3||h.t===4)&&a.t===h.t || h.t===5&&/[тt][\s.·–—‑-]*инвест/i.test(a.name))
}
// Keep the measurement separate from booked month-end history.
function positionSource(period){
 const current=snapshots(period)
 if(current.length)return {rows:current,carry:false}
 const last=(db.h||[]).filter(x=>x.d.slice(0,7)<period).map(x=>x.d).sort().at(-1)
 if(!last)return {rows:[],carry:false}
 const rows=snapshots(last.slice(0,7))
 const carry=rows.some(x=>x.fullSaving===true&&typeof x.asOf==='string'&&x.asOf<=period+'-31')
 return {rows:carry?rows:[],carry}
}
function positions(period){
 const {rows,carry}=positionSource(period),end=period+'-31'
 const result=rows.map(x=>({...x}))
 const measured=rows.find(x=>x.fullSaving&&x.asOf)?.asOf
 for(const a of db.a){
  let v=balance(a,end)
  if(covered(a,rows)){
   if(!carry)continue
   v=round(v-balance(a,measured))
   if(!v)continue
   const target=result.find(x=>x.t===a.t&&(a.t!==0||/отложенн|накопит/i.test(a.name)))
   if(target){target.v=round(target.v+v);continue}
  }
  result.push({name:a.name,t:a.t,v,liveId:a.id})
 }
 return result
}
function allocationSource(period){
 const {rows,carry}=positionSource(period)
 const dated=rows.find(x=>x.fullSaving&&typeof x.asOf==='string')
 if(!dated)return ''
 return '<p class="chartNote">'+(carry?'За основу взят замер от '+esc(fmt(dated.asOf))+'. Учтены последующие изменения. Итог за месяц ещё не внесён.':esc(estimateNote(rows)))+'</p>'
}
function historyBlocks(rows,edit){
 return [...new Set(rows.map(x=>x.d))].sort().map(d=>{
  const list=rows.filter(x=>x.d===d),foot=estimateNote(list)
  return '<div class="hist"><div><strong>'+month(d.slice(0,7))+'</strong><b>'+money(sum(list.map(x=>x.v)))+'</b></div>'+list.map(x=>{
   const info=[x.missing?'Нет данных об операциях. Остаток перенесён с прошлого месяца.':'',x.gain!=null?'Заработано '+sign(x.gain):'',x.flow!=null?'Доложено '+sign(x.flow):'',x.rate!=null?(x.fullSaving?'Ставка '+x.rate.toLocaleString('ru'):x.rate.toLocaleString('ru',{minimumFractionDigits:2}))+'%':''].filter(Boolean).join(' · ')
   return (edit?'<button onclick="editSnapshot(this.dataset.id)" data-id="'+esc(x.id)+'">':'<div>')+'<span>'+esc(x.name)+'</span><b>'+money(x.v)+'</b>'+(info?'<small>'+info+'</small>':'')+(edit?'</button>':'</div>')
  }).join('')+(foot?'<p class="estimateNote">'+esc(foot)+'</p>':'')+'</div>'
 }).join('')
}
function historyPanel(){
 const rows=db.h||[],details=rows.filter(x=>!generalSaving(x)),general=rows.filter(generalSaving)
 const detailPanel=details.length?'<section class="historySection"><h2>Активы по месяцам</h2><p>Для приблизительных сумм дата замера указана под списком. Нажмите на актив, чтобы изменить сумму, заработок, взнос или проценты.</p><div class="histGrid">'+historyBlocks(details,true)+'</div></section>':''
 const months=[...new Set([...rows,...db.r.filter(x=>x.summary)].map(x=>x.d.slice(0,7)))].sort().reverse()
 if(!months.length)return detailPanel
 const savedTotals=new Map(months.map(period=>{
  const items=snapshots(period)
  return [period,items.length?round(sum(items.map(x=>x.v))):null]
 }))
 const signedAmount=(v,brackets=false)=>{
  const label=v===0?money(0):sign(v).replace(/^-/,'−')
  return '<b class="'+(v>0?'green':v<0?'red':'neutral')+'">'+(brackets?'('+label+')':label)+'</b>'
 }
 const lines=months.map(period=>{
  const ops=db.r.filter(x=>x.d.startsWith(period)&&x.summary)
  const saved=general.find(x=>x.d.startsWith(period))
  const parts=details.filter(x=>x.d.startsWith(period))
  const known=ops.length||saved?.missing
  const flow=k=>round(sum(ops.filter(x=>x.k===k).map(x=>x.v)))
  const income=flow(0),expense=flow(1)
  const current=savedTotals.get(period),previous=savedTotals.get(shift(period,-1))
  const change=current!=null&&previous!=null?signedAmount(round(current-previous),true):''
  const note=estimateNote(parts)|| (saved?.missing?'Данные утеряны. Остаток перенесён с прошлого месяца.':parts.length?'В капитале учтена разбивка по активам.':'')
  const value=current==null?'—':saved&&!parts.length?'<button class="link" data-id="'+esc(saved.id)+'" onclick="editSnapshot(this.dataset.id)">'+money(current)+'</button>':money(current)
  return '<div class="generalMonth"><button class="link" data-period="'+esc(period)+'" onclick="m=this.dataset.period;go(1)">'+month(period)+'</button>'+
   '<div class="monthMath"><span><small>Доходы</small>'+(known?money(income):'—')+'</span><span class="mathOp">−</span>'+
   '<span><small>Расходы</small>'+(known?money(expense):'—')+'</span><span class="mathOp">=</span>'+
   '<span><small>Остаток</small>'+(known?signedAmount(round(income-expense)):'—')+'</span></div>'+
   '<div><small>Отложено</small><div class="savedChange">'+value+change+'</div></div>'+(note?'<small>'+note+'</small>':'')+'</div>'
 }).join('')
 return detailPanel+'<section class="historySection"><details '+(details.length?'':'open')+'><summary>Общие итоги по месяцам</summary><p>Нажмите на месяц, чтобы открыть журнал. В скобках показано изменение сбережений с прошлого месяца. Если данных для сравнения нет, разница не показана.</p>'+lines+'</details></section>'
}
function editSnapshot(id){
 const x=db.h.find(r=>r.id===id)
 const optional=s=>s===''?null:+s
 editor(esc(x.name),'h',id,'<p>'+month(x.d.slice(0,7))+(x.asOf?' · '+esc(estimateNote([x])):'')+'</p>'+field('Остаток, ₽','v',x.v,'number','required min="0"')+field('Заработано, ₽','gain',x.gain??'','number','')+field('Доложено, ₽','flow',x.flow??'','number','')+field(x.fullSaving?'Ставка, %':'Проценты, %','rate',x.rate??'','number',''),o=>({...x,v:+o.v,gain:optional(o.gain),flow:optional(o.flow),rate:optional(o.rate)}))
}
function mergeSnapshots(pack,base){
 const merged=structuredClone(base)
 merged.h??=[]
 if(pack.replaceEstimate){
  const previous=merged.h.filter(x=>x.d.startsWith(pack.month))
  if(previous.some(x=>!x.asOf||x.asOf>=pack.history[0].asOf))return merged
  merged.h=merged.h.filter(x=>!x.d.startsWith(pack.month)).concat(pack.history)
  return merged
 }
 for(const x of pack.history){
  const period=x.d.slice(0,7)
  const sameMonth=y=>y.d.startsWith(period)
  if(x.asOf&&merged.h.some(y=>sameMonth(y)&&!y.asOf))continue
  if(!x.asOf)merged.h=merged.h.filter(y=>!sameMonth(y)||!y.asOf)
  if(!merged.h.some(y=>y.id===x.id||sameMonth(y)&&y.t===x.t&&generalSaving(y)===generalSaving(x)&&(!x.asOf||y.name===x.name)))merged.h.push({...x,scope:generalSaving(x)?'general':'detail'})
 }
 for(const x of pack.r||[]){
  if(!merged.r.some(y=>y.id===x.id||y.d.slice(0,7)===x.d.slice(0,7)&&y.k===x.k&&y.c===x.c&&(y.summary||x.v===y.v)))merged.r.push(x)
 }
 return merged
}
function showHistory(pack,secret,v){
 const merged=mergeSnapshots(pack,db),fresh=merged.h.filter(x=>!db.h?.some(y=>y.id===x.id))
 const entries=merged.r.slice(db.r.length),count=fresh.length+entries.length
 const clear=()=>sessionStorage.removeItem('kapital-package')
 if(!count&&estimateNote(pack.history)){clear();m=pack.month;go(2);return auth('История сохранена','<p>Записи за этот месяц уже есть. Суммы оставлены без изменений.</p>')}
 if(!count){clear();m=pack.month;go(2);return auth('История уже сохранена','<p>Все записи уже в аккаунте. Подробные суммы находятся в разделе «Активы по месяцам».</p>')}
 auth(pack.r?'Перенос по месяцам':'История сбережений','<div class="email">'+esc(v.email)+'</div><p>'+(pack.replaceEstimate?'Новый замер заменит предыдущий ориентир за этот месяц. Суммы указаны в рублях. Ставки сохранены для справки. Текущие счета и операции сохранятся.':'Проверьте аккаунт и остатки. Они будут учитываться только за указанные месяцы вместо соответствующих активов. Текущие счета и операции сохранятся.')+'</p>'+(pack.r?yearPreview(fresh,entries):historyBlocks(fresh,false))+'<button class="primary" id="acceptPack">Добавить в аккаунт</button><button class="link" id="cancelPack">Отменить перенос</button>')
 D.scrollTop=0
 $('#cancelPack').onclick=()=>{clear();D.close();D.innerHTML=''}
 $('#acceptPack').onclick=async()=>{
  if(pending||sending||v!==vault)return
  sending=true
  $('#acceptPack').textContent='Сохраняю…'
  D.querySelectorAll('button').forEach(x=>x.disabled=true)
  D.oncancel=e=>e.preventDefault()
  try{
   await requestPackage(v,secret,true)
   await put(v,merged)
   db=merged;clear();m=pack.month;go(2)
   auth('История сохранена','<p>Записей добавлено — ' +count+'.</p><button class="primary" onclick="D.close()">Посмотреть сбережения</button>')
  }catch{auth('Проверьте сохранение','<p>Обновите страницу и откройте ссылку повторно. Сохранённые строки будут пропущены.</p>')}
  finally{sending=false;D.oncancel=null}
 }
}
function yearPreview(savings,entries,revision=false){
 const dates=[...new Set([...savings,...entries].map(x=>x.d))].sort()
 return (revision?'<p>Нажмите на месяц, чтобы проверить новые суммы.</p>':'<p>Новые записи по месяцам. Нажмите на месяц для детализации. Совпадающие записи пропущены.</p>')+dates.map(d=>{
  const rows=entries.filter(x=>x.d===d),h=savings.find(x=>x.d===d)
  const totalFor=k=>money(sum(rows.filter(x=>x.k===k).map(x=>x.v)))
  const lines=rows.map(x=>'<div><span>'+esc(x.c)+'</span><b>'+sign(x.k===1?0-x.v:x.v)+'</b></div>').join('')
  return '<details class="yearPreview"><summary>'+month(d.slice(0,7))+'<small>'+(rows.length||h?.missing?'Доходы '+totalFor(0)+' · Расходы '+totalFor(1):'')+(h?'<br>Отложено '+money(h.v):'')+'</small></summary><div class="hist">'+lines+(h?.missing?'<p>Данные утеряны. Сохранён остаток прошлого месяца.</p>':'')+'</div></details>'
 }).join('')
}
function assetLine(a){
 const current=a.liveId!=null,source=current?by(a.liveId):a
 const open=a.t===0&&/^отложенные(?=$|[\s·:—–-])/i.test(a.name.trim())
 const label=open?'Открытый вклад':types[a.t]
 const note=current?(source.sym?decimal(units(source.sym,m+'-31'),8)+' '+instruments[source.sym].unit+' · Автооценка':label+' · с '+fmt(source.d)):label+(a.rate!=null?' · '+(a.fullSaving?'ставка ':'')+a.rate.toLocaleString('ru')+'%':'')+' · '+fmt(a.asOf||a.d)
 return '<button class="row" data-id="'+esc(current?a.liveId:a.id)+'" onclick="'+(current?'account':'editSnapshot')+'(this.dataset.id)">'+badge('wallet',open?'#40b8ee':colors[a.t],colors[a.t]+'1c')+'<span>'+esc(open?'Открытый вклад':a.name)+'<small>'+esc(note)+'</small></span><span class="amount">'+money(a.v)+'</span>'+icon('edit',17)+'</button>'
}
function currentAssets(){
 const list=positions(m).filter(x=>x.v!==0),other=db.a.filter(a=>!list.some(x=>x.liveId===a.id))
 const archive=other.length?'<details class="accountsArchive"><summary>Управление остальными записями ('+other.length+')</summary><p>Здесь доступны исходные счета, которые заменены замером или не имеют остатка в выбранном месяце.</p>'+other.map(a=>assetLine({...a,liveId:a.id,v:balance(a,m+'-31')})).join('')+'</details>':''
 return '<section class="assetList"><div class="title"><h2>Мои активы</h2><b>'+money(total(m))+'</b></div>'+allocationSource(m)+(list.map(assetLine).join('')||empty('Добавьте счёт или другой актив'))+'<div class="filters"><button class="secondary" onclick="operation()">Операция</button><button class="secondary" onclick="operation(null,5)">Переоценка</button></div>'+archive+'</section>'
}
