function goalSources(){
 return positions(now).map(x=>{
  const open=x.t===0&&/^отложенные(?=$|[\s·:—–-])/i.test(x.name.trim())
  const name=open?'Открытый вклад':x.name
  return {key:x.liveId?'a:'+x.liveId:'h:'+x.id,label:name+(x.rate!=null?' · '+x.rate+'%':''),amount:Math.max(0,round(x.v)),open}
 })
}
function goalState(g,sources){
 let item=sources.find(x=>x.key===g.source)
 if(!item&&g.source&&g.openDeposit){
  const matches=sources.filter(x=>x.open)
  if(matches.length===1)item=matches[0]
 }
 return {item,s:item?.amount??g.s}
}
async function connectExistingGoal(){return false}
function goals(short){
 const sources=goalSources()
 const cards=db.g.slice(0,short?1:undefined).map(g=>{
  const {item,s}=goalState(g,sources),f=s>=g.v?100:Math.min(99.9,Math.round(s/g.v*1000)/10)
  const source=item?'Связано с активом · '+esc(item.label):g.source?'Актив недоступен · сохранённая сумма':''
  return '<button class="goal" data-id="'+esc(g.id)+'" onclick="goal(this.dataset.id)">'+mountain+'<h3>'+esc(g.name)+'</h3><b>'+money(s)+'</b> <small>из '+money(g.v)+'</small>'+(source?'<small class="goalSource">'+source+'</small>':'')+'<div class="track"><div style="width:'+f+'%"></div></div><div class="title"><small>'+(s>=g.v?'Цель достигнута':g.d?'До '+fmt(g.d):'Накоплено')+'</small><span class="link">'+f.toLocaleString('ru')+'%</span></div></button>'
 }).join('')
 return '<section><div class="title"><h2>Финансовые цели</h2>'+(short?link(3,'Все цели'):'')+'</div>'+(cards||'<button class="secondary" style="margin-top:16px" onclick="goal()">Создать цель</button>')+'</section>'
}
function goal(id){
 const g=db.g.find(x=>x.id===id)||{name:'',v:'',s:0,d:''}
 const sources=goalSources(),{item,s}=goalState(g,sources)
 const choices=[['','Указывать вручную'],...sources.map(x=>[x.key,x.label+' · '+money(x.amount)])]
 if(g.source&&!item)choices.push([g.source,'Актив недоступен · сохранённая сумма'])
 const f=editor(id?'Прогресс цели':'Новая цель','g',id,
 field('Название','name',g.name)+field('Сумма цели, ₽','v',g.v,'number','required min=".01"')+
 select('Связать с активом','source',choices,item?.key||g.source||'')+
 field('Уже накоплено, ₽','s',s,'number','required min="0"')+
 field('Срок (необязательно)','d',g.d,'date','')+'<p id="goalHelp"></p>',o=>{
  const selected=sources.find(x=>x.key===o.source)
  return {...o,v:+o.v,s:selected?.amount??+o.s,openDeposit:selected?.open??!!(o.source&&g.openDeposit)}
 })
 const selector=f.elements.source,input=f.elements.s
 function update(){
  const selected=sources.find(x=>x.key===selector.value)
  if(selector.value)input.value=selected?.amount??g.s
  input.readOnly=!!selector.value
  input.parentElement.querySelector('button').hidden=input.readOnly
  $('#goalHelp').textContent=selected?'Прогресс обновляется по текущему остатку актива. Деньги остаются на счёте.':selector.value?'Выберите другой актив или перейдите на ручной ввод.':'Можно указать сумму вручную или связать цель с активом.'
 }
 selector.onchange=update;update()
}
