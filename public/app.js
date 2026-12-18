const $=q=>document.querySelector(q),D=$('dialog'),main=$('main'),paths={
calc:'M5 2h14q1 0 1 1v18q0 1-1 1H5q-1 0-1-1V3q0-1 1-1M8 6h8v3H8zM8 13h.2M12 13h.2M16 13h.2M8 17h.2M12 17h.2M16 17h.2',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
moon:'M20.8 13.2A9 9 0 0 1 10.8 3.2a9 9 0 1 0 10 10Z',
grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
swap:'M3 7h17l-4-4M21 17H4l4 4',wallet:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8M21 12h-5a2 2 0 0 0 0 4h5z',
pie:'M10 3a9 9 0 1 0 11 11H10z M14 2v8h8a9 9 0 0 0-8-8',
target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1',
gear:'M10 2h4l.7 2.4 2 .9 2.3-1.1 2.6 3.4-1.6 2 .3 2.4 2 1.6-1.4 4-2.7-.1-1.7 1.6-.2 2.4h-8l-.4-2.6-1.7-1.5-2.6.1-1.4-4 2-1.6.3-2.4-1.6-2 2.6-3.4 2.3 1.1 1.6-.8z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
calendar:'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16',down:'M6 9l6 6 6-6',plus:'M12 5v14M5 12h14',trend:'M2 18l7-7 4 4 9-10m-7 0h7v7',in:'M19 5L5 19M5 8v11h11',out:'M5 19L19 5M8 5h11v11',bars:'M4 20v-6m7 6V4m7 16V9',close:'M5 5l14 14M19 5L5 19',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',bag:'M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4'}
const icon=(k,n=20)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const pages=['Обзор','Операции','Активы','Цели','Долги'],types=['Банковские счета','Вклады','Золото','Криптоактивы','Игровые предметы','Другие активы','Серебро','Доллар США'],colors=['#3567fa','#24c4ab','#ffb844','#9163f6','#fa7e83','#99acca','#9caec9','#12b878'],kinds=['Доход','Расход','Пополнение','Накопление','Перевод','Переоценка'],cats=['Зарплата','Продукты','Транспорт','Жильё','Развлечения','Здоровье','Подарки','Проценты','Прочее']
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,0),String(d.getDate()).padStart(2,0)].join('-'),today=iso(new Date()),now=today.slice(0,7),date=m=>new Date(m+'-01T12:00:00'),shift=(m,i)=>{let d=date(m);d.setMonth(d.getMonth()+i);return iso(d).slice(0,7)},month=m=>date(m).toLocaleDateString('ru',{month:'long'}).replace(/^./,s=>s.toUpperCase())+' '+m.slice(0,4)
const money=n=>n.toLocaleString('ru',{maximumFractionDigits:2})+' ₽',sign=n=>(n>0?'+':'')+money(n),pct=n=>(n>0?'+':'')+n.toLocaleString('ru',{maximumFractionDigits:2})+'%',esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),uid=()=>crypto.randomUUID()
let page=0,m=now,range=6,filter='',kind='',asset='',all=false,demo=true,db
function sample(){
let a=types.slice(0,6).map((_,i)=>({id:'a'+i,t:i,name:['Основной счёт','Накопительный вклад','Золотые слитки','Криптокошелёк','Инвентарь','Наличные'][i],v:[130000,300000,180000,120000,80000,62400][i],d:shift(now,-11)+'-01'})),r=[]
function add(i,k,v,c,j=0,days=0,b=''){r.push({id:uid(),a:'a'+j,k,v,c,d:i?shift(now,i)+'-12':now+'-'+String(Math.max(1,+today.slice(-2)-days)).padStart(2,'0'),b})}
;[60000,-25000,92000,46000,80000].forEach((v,i)=>add(i-5,5,v,'Изменение стоимости',0))
add(0,2,35000,'Пополнение вклада',1,5);add(0,0,78500,'Зарплата',0,4);add(0,1,41500,'Аренда жилья',0,3);add(0,5,18400,'Рост стоимости золота',2,2);add(0,1,2900,'Продукты',0,1);add(0,2,15000,'Пополнение счёта')
return {a,r,g:[{id:uid(),name:'До армии',v:500000,s:325000,d:shift(now,6)+'-01'}]}}
function load(){db=JSON.parse(localStorage.getItem('kapital'+demo)||'null')||(demo?sample():{a:[],r:[],g:[]})}
function save(){
 D.close()
 if(demo){try{localStorage.setItem('kapitaltrue',JSON.stringify(db))}catch{alert('Не удалось сохранить примеры.')}}
 else queueSave()
 render()
}
const sum=arr=>arr.reduce((a,b)=>a+b,0),by=id=>db.a.find(a=>a.id===id),round=n=>Math.round(n*100)/100
function balance(a,end){if(a.sym)return marketValue(a.sym,end);return round((a.d<=end?a.v:0)+sum(db.r.filter(r=>!r.summary&&r.d<=end).map(r=>r.b===a.id?r.v:r.a===a.id?([1,3,4].includes(r.k)?-r.v:r.v):0)))}
const total=m=>round(sum(positions(m).map(x=>x.v))),monthly=k=>round(sum(db.r.filter(r=>r.k===k&&r.d.startsWith(m)).map(r=>r.v)))
function badge(i,col='#3063f6',bg='#ecf2ff'){return '<span class="ico" style="--fg:'+col+';--bg:'+bg+'">'+icon(i)+'</span>'}
function stats(){
const hist=snapshots(m), amount=(k,key)=>hist.length?sum(hist.map(h=>h[key]??0))+sum(db.r.filter(r=>r.k===k&&r.d.startsWith(m)&&![by(r.a),by(r.b)].some(a=>a&&covered(a,hist))).map(r=>r.v)):monthly(k)
let t=total(m),prev=total(shift(m,-1)),delta=round(t-prev),gain=round(amount(5,'gain')+marketChange(m)),base=prev+sum(db.r.filter(r=>r.sym&&r.k===2&&r.d.startsWith(m)).map(r=>r.v))+sum(db.a.filter(a=>a.d.startsWith(m)&&!covered(a,hist)).map(a=>a.v))
let waves='<svg class="waves" viewBox="0 0 150 180" preserveAspectRatio="none">'+Array.from({length:22},(_,i)=>'<path d="M0 '+(195+i*3)+' C95 '+(140-i*4)+' 66 '+(180-i*5)+' 162 '+(25+i*5)+'" stroke="white" opacity=".14" fill="none"/>').join('')+'</svg>'
let card=(i,l,v,s,cl='',bg='',hero=false)=>'<section class="'+(hero?'hero':'')+'">'+(hero?waves:'')+'<div class="label">'+(hero?'<span class="ico">'+icon(i)+'</span>':badge(i,cl,bg))+l+'</div><div class="value">'+v+'</div><div class="sub">'+s+'</div></section>'
let pill=n=>'<span class="pill '+(n<0?'red':'')+'">'+pct(n)+'</span>'
return '<div class="stats">'+card('wallet','Общий капитал',money(t),(prev>0?pill(delta/prev*100):'')+' '+sign(delta),0,0,true)+card('trend','Доходность','<span class="returnPair"><span>'+(base>0?pct(gain/base*100):'—')+'</span> <span class="returnRub">('+sign(gain)+')</span></span>',base>0?'<b class="'+(gain<0?'red':'green')+'">'+pct(gain/base*1200)+'</b> годовых':'— годовых','#0aa87b','#def8ee')+card('in','Пополнения',delta?'<span class="'+(delta>0?'green':'red')+'">'+sign(delta)+'</span>':money(0),'Разница за месяц','#8152e7','#f1ebff')+card('bars','Изменение стоимости',sign(gain),hist.length?'По заполненным строкам':'Переоценка активов','#ea8c17','#fff2dc')+'</div>'}
let chartFull=false
function chartSeries(end,size,full){
 return Array.from({length:size},(_,i)=>{
  const period=shift(end,i-size+1),rows=snapshots(period)
  const archived=!full&&rows.length>0
  return {period,archived,foot:estimateNote(rows),value:archived?round(sum(rows.map(row=>row.v))):total(period)}
 })
}
function inspectPoint(button){
 const section=button.closest('.capitalChart')
 for(const item of section.querySelectorAll('[data-period]'))item.setAttribute('aria-pressed',String(item.dataset.period===button.dataset.period))
 const caption=section.querySelector('.chartReadout')
 caption.textContent=button.getAttribute('aria-label')
}
function chart(){
const series=chartSeries(m,range,chartFull)
const hasHistory=series.some(row=>snapshots(row.period).length)
const mode=hasHistory?'<div class="segments chartModes"><button class="'+(!chartFull?'active':'')+'" onclick="chartFull=false;render()">По истории</button><button class="'+(chartFull?'active':'')+'" onclick="chartFull=true;render()">Весь капитал</button></div>':''
const note=hasHistory&&!chartFull?'<p class="chartNote">За месяцы с историей показаны сбережения на конец месяца. За остальные — весь капитал.</p>':''
const values=series.map(({period,value,foot})=>'<button data-period="'+period+'" aria-label="'+month(period)+' · '+money(value)+'" onclick="choose(this.dataset.period)"><small>'+month(period).slice(0,3)+' '+period.slice(0,4)+'</small><b>'+money(value)+'</b>'+(foot?'<small>Ориентир*</small>':'')+'</button>').join('')

let ms=series.map(row=>row.period),v=series.map(row=>row.value),max=Math.max(...v,0),min=Math.min(...v),raw=Math.max(1,(max-min)/4),p=10**Math.floor(Math.log10(raw)),step=[1,1.5,2,2.5,3,4,5,6,8,10].find(x=>x*p>=raw)*p,lo=Math.floor(min/step)*step,hi=Math.max(lo+4*step,Math.ceil(max/step)*step),x=i=>100*i/(range-1),y=i=>100*(hi-v[i])/(hi-lo)
let path='M0 '+y(0),labels='',points=''
for(let i=0;i<range;i++){if(i){let mid=(x(i)+x(i-1))/2;path+=' C'+mid+' '+y(i-1)+' '+mid+' '+y(i)+' '+x(i)+' '+y(i)}
let l=['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'][date(ms[i]).getMonth()]
if(range<12||innerWidth>610||i%2)labels+='<span class="tick" style="left:'+x(i)+'%">'+l+'</span>'
points+='<button class="point '+(i<range/2?'first':'')+'" data-period="'+ms[i]+'" aria-pressed="false" aria-label="'+month(ms[i])+' · '+money(v[i])+(series[i].foot?' *':'')+'" style="left:'+x(i)+'%;top:'+y(i)+'%" onclick="inspectPoint(this)" onfocus="inspectPoint(this)"></button>'}
for(let j=0;j<=5&&lo+j*step<=hi+.01;j++){let n=lo+j*step;let pos=100*(hi-n)/(hi-lo),t=Math.abs(n)>=1e6?round(n/1e6)+' млн':Math.abs(n)>=1000?round(n/1000)+' тыс.':n;labels+='<span class="axis" style="top:'+pos+'%">'+String(t).replace(/(\d)\.(\d)/,'$1,$2')+'</span><div class="guide" style="top:'+pos+'%"></div>'}
return '<section class="capitalChart"><div class="title"><h2>Динамика капитала</h2><div class="segments">'+[3,6,12].map(i=>'<button class="'+(range===i?'active':'')+'" onclick="range='+i+';render()">'+i+' мес.</button>').join('')+'</div></div>'+mode+note+'<div class="plot">'+labels+'<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:relative"><defs><linearGradient id="grad" x2="0" y2="1"><stop stop-color="#487eff" stop-opacity=".26"/><stop offset="1" stop-color="#487eff" stop-opacity=".015"/></linearGradient></defs><path d="'+path+' L100 100H0Z" fill="url(#grad)"/><path d="'+path+'" stroke="#3268ff" stroke-width="3" vector-effect="non-scaling-stroke" fill="none"/></svg>'+points+'</div><div class="chartReadout" aria-live="polite"></div><div class="chartValues">'+values+'</div>'+series.filter(x=>x.foot).map(x=>'<p class="estimateNote">* '+month(x.period)+'. '+esc(x.foot)+'</p>').join('')+'</section>'}
function allocation(){
const labels=[...types,'Открытый вклад'],palette=[...colors,'#40b8ee']
const vals=labels.map(()=>0)
for(const entry of positions(m)){
 const openDeposit=entry.t===0&&/^отложенные(?=$|[\s·:—–-])/i.test((entry.name||'').trim())
 vals[openDeposit?types.length:entry.t]+=Math.max(0,entry.v)
}
let s=sum(vals),off=0,ring='',list=''
vals.forEach((v,i)=>{let f=s?v/s*100:0
if(f)ring+='<circle cx="60" cy="60" r="50" fill="none" pathLength="100" stroke="'+palette[i]+'" stroke-width="17" stroke-dasharray="'+(f===100?100:Math.max(f*.6,f-.55))+' 100" stroke-dashoffset="'+(-off)+'"/>'
off+=f;if(!v)return;list+='<div title="'+money(v)+'"><span class="dot" style="background:'+palette[i]+'"></span>'+labels[i]+'<b>'+f.toLocaleString('ru',{maximumFractionDigits:1})+'%</b></div>'})
return '<section><div class="title"><h2>Структура капитала</h2></div><div class="allocation"><div class="ring"><svg viewBox="0 0 120 120" style="transform:rotate(-90deg)">'+(ring||'<circle cx="60" cy="60" r="50" fill="none" stroke="#edf1f8" stroke-width="17"/>')+'</svg><span><small>Всего</small><strong>'+(s?100:0)+'%</strong></span></div><div class="legend">'+(list||empty('Нет активов'))+'</div></div>'+allocationSource(m)+'</section>'}
const opts=(arr,v)=>arr.map(([k,t])=>'<option value="'+esc(k)+'" '+(String(k)===String(v)?'selected':'')+'>'+esc(t)+'</option>').join(''),indexed=arr=>arr.map((t,i)=>[i,t]),empty=t=>'<div class="empty">'+t+'</div>',fmt=d=>d.split('-').reverse().join('.'),link=(i,t)=>'<button class="link" onclick="go('+i+')">'+t+'</button>'
function journal(short){
let rows=db.r.slice().reverse().sort((a,b)=>b.d.localeCompare(a.d)).filter(r=>(!short&&all||r.d.startsWith(m))&&(short||(!filter||r.c===filter)&&(!kind||r.k==kind)&&(!asset||[r.a,r.b].includes(asset))))
let sel=(name,l,arr,val)=>'<select aria-label="'+l+'" onchange="'+name+'=this.value;render()">'+opts([['',l],...arr],val)+'</select>'
return '<section><div class="title"><h2>'+(short?'Последние операции':'Журнал операций')+'</h2>'+(short?link(1,'Все операции'):'<button class="link" onclick="all=!all;render()">'+(all?'За месяц':'За всё время')+'</button>')+'</div>'+(short?'':'<div class="filters">'+sel('kind','Все типы',indexed(kinds),kind)+sel('filter','Все категории',[...new Set(db.r.map(r=>r.c))].map(x=>[x,x]),filter)+sel('asset','Все активы',db.a.map(a=>[a.id,a.name]),asset)+'</div><div class="filters totals">'+[0,1,2,3,5].map(k=>'<span>'+['Доходы','Расходы','Пополнения','Накопления','','Переоценка'][k]+' <b>'+money(round(sum(rows.filter(r=>r.k===k).map(r=>r.v))))+'</b></span>').join('')+'</div>')+((short?rows.slice(0,4):rows).map(r=>{
let transfer=[3,4].includes(r.k),neg=r.k===1?r.v>0:r.v<0
return '<button class="row" onclick="operation(\''+r.id+'\')">'+(neg?badge('bag','#db5d67','#ffebed'):transfer?badge('swap'):r.k===5?badge('trend','#de8b14','#fff1d2'):badge('in','#099d77','#def8ef'))+'<span>'+esc(r.c)+'<small>'+(r.k===1&&r.v<0?'Уменьшение расходов':kinds[r.k])+' · '+(r.summary?'Итог месяца':esc(by(r.a).name))+(r.b?' → '+esc(by(r.b).name):'')+'</small></span><span class="amount '+(transfer?'':neg?'red':'green')+'">'+(transfer?money(r.v):sign(r.k===1?0-r.v:r.v))+'<small>'+fmt(r.d)+'</small></span></button>'}).join('')||empty('Нет операций за этот период'))+'</section>'}
function assets(){return currentAssets()+historyPanel()+marketPanel()}
const mountain='<svg viewBox="0 0 170 110" preserveAspectRatio="none"><path fill="#dbe8ff" d="M0 106L55 52 89 79 141 35 180 72V110H0"/><path stroke="#3560c9" stroke-width="2" d="M101 42V9"/><path fill="#3464f5" d="M102 10l26 7-26 8"/><path fill="#94b7fc" d="M25 108l76-70 69 70"/><path fill="#608ef3" d="M101 38l4 40-28 30h93"/><path fill="white" d="M74 63l27-25 24 24-16-5-7 10-10-10z"/><path fill="#bbd4ff" d="M0 110l50-30 47 30M112 110l58-47v47"/></svg>'
function go(i){page=i;filter=asset=kind='';all=false;render();scrollTo(0,0)}
function choose(v){m=v;all=false;D.close();render()}
function toggleTheme(){
 const root=document.documentElement
 root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
 localStorage.setItem('kapital-theme',root.dataset.theme)
 render()
 $('#theme').focus({preventScroll:true})
}
function render(){
 organizeDebts(db)
 const dark=document.documentElement.dataset.theme==='dark'
 const label=dark?'Включить светлую тему':'Включить тёмную тему'
$('nav').innerHTML=pages.map((t,i)=>'<button class="'+(page===i?'active':'')+'" onclick="go('+i+')">'+icon(['grid','swap','pie','target','wallet'][i],19)+t+'</button>').join('')
$('#options').innerHTML='<button class="demo" onclick="profile()">'+(demo?'Войти':syncText)+'</button>'+'<button title="Калькулятор" aria-label="Калькулятор" onclick="openCalc()">'+icon('calc',23)+'</button><button id="theme" title="'+label+'" aria-label="'+label+'" onclick="toggleTheme()">'+icon(dark?'sun':'moon',22)+'</button><button aria-label="Настройки" onclick="settings()">'+icon('gear',23)+'</button>'
main.innerHTML=(demo?'<div class="notice"><span>Деморежим · Примеры</span><button class="link" onclick="profile()">'+(legacy()?'Перенести записи':'Личный учёт')+'</button></div>':'')+'<div class="head"><h1>'+pages[page]+'</h1><div class="tools">'+(page>=3?'':'<button class="secondary" onclick="period()">'+icon('calendar',18)+(page===1&&all?'Все месяцы':month(m))+icon('down',16)+'</button>')+'<button class="primary" onclick="'+['operation','operation','account','goal','debt'][page]+'()">'+icon('plus')+'Добавить '+['операцию','операцию','актив','цель','долг'][page]+'</button></div></div>'+(page===0?stats()+marketNotice()+'<div class="grid">'+chart()+allocation()+journal(true)+goals(true)+'</div>':page===1?journal(false):page===2?assets():page===3?goals(false):debtsPanel())}
function modal(t,body){D.innerHTML='<div class="title"><h2>'+t+'</h2><button aria-label="Закрыть" onclick="D.close()">'+icon('close')+'</button></div>'+body;D.querySelectorAll('input[type=number]').forEach(input=>{
 const holder=input.parentElement
 holder.classList.add('moneyField')
 const button=document.createElement('button')
 button.type='button';button.className='fieldCalc';button.setAttribute('aria-label','Калькулятор для суммы');button.innerHTML=icon('calc',21)
 button.onclick=e=>{e.preventDefault();openCalc(input)}
 holder.append(button)
 });if(!D.open)D.showModal()}
const field=(l,k,v='',type='text',extra='required')=>'<label>'+l+'<input type="'+type+'" name="'+k+'" value="'+esc(v)+'" '+extra+(type==='number'?' step="0.01" max="999999999999"':' maxlength="70"')+'></label>',select=(l,k,arr,v)=>'<label>'+l+'<select name="'+k+'">'+opts(arr,v)+'</select></label>',day=()=>m===now?today:m+'-01'
function period(){modal('Выберите месяц','<form>'+field('Месяц','m',m,'month','required min="1900-01" max="9998-12"')+'<button class="primary">Показать</button><button type="button" class="link" onclick="choose(now)">Текущий месяц</button></form>');$('dialog form').onsubmit=e=>{e.preventDefault();choose(e.target.m.value)}}
function editor(t,group,id,body,fn){
modal(t,'<form>'+body+'<button class="primary">Сохранить</button>'+(id?'<button type="button" class="red" id="remove">Удалить</button>':'')+'</form>')
let f=$('dialog form'),list=db[group],i=list.findIndex(a=>a.id===id)
f.onsubmit=e=>{e.preventDefault();let data=Object.fromEntries(new FormData(f));for(let k in data)data[k]=data[k].trim()
if(['name','c'].some(k=>k in data&&!data[k]))return alert('Заполните название или категорию')
let obj=fn(data);if(!obj)return;obj.id=id||uid();if(id)list[i]=obj;else list.push(obj);if(group!=='g'&&group!=='debts'){m=obj.d.slice(0,7);filter=asset=kind='';all=false}save()}
if(id)$('#remove').onclick=()=>{if(group==='a'&&db.r.some(r=>[r.a,r.b].includes(id)))return alert('Сначала удалите или перенесите связанные операции.');if(confirm('Удалить запись?')){list.splice(i,1);filter=asset=kind='';save()}}
return f}
function account(id,next){
if(by(id)?.sym)return marketDetail(by(id).sym)
let a=by(id)||{name:'',v:0,t:0,d:day()}
let f=editor(id?'Изменить актив':'Новый актив','a',id,field('Название','name',a.name)+select('Вид актива','t',indexed(types.slice(0,6)),a.t)+field('Начальная стоимость, ₽','v',a.v,'number','required min="0"')+field('Дата начала учёта','d',a.d,'date')+'<p>Для изменения текущей стоимости используйте операцию «Переоценка».</p>',o=>{if(db.r.some(r=>[r.a,r.b].includes(id)&&r.d<o.d))return alert('Есть операции до этой даты.');return {...o,t:+o.t,v:+o.v}})
if(!id&&!next){
 const shortcut=document.createElement('button')
 shortcut.className='link';shortcut.type='button';shortcut.textContent='Золото, серебро или доллар по курсу ЦБ'
 shortcut.onclick=()=>{D.close();go(2)}
 f.prepend(shortcut)
}
if(next){let submit=f.onsubmit;f.onsubmit=e=>{submit(e);if(!D.open)operation(next.editId,next.k,next)}}}
function operation(id,k=0,draft){
if(db.r.some(x=>x.id===id&&x.summary))return editSummary(id)
const deal=db.r.find(x=>x.id===id&&x.sym)
if(deal)return trade(deal.sym,id)
if(!db.a.some(a=>!a.sym))return account(null,{k})
let r=draft||db.r.find(x=>x.id===id)||{k},arr=db.a.filter(a=>!a.sym).map(a=>[a.id,a.name])
let f=editor(id?'Изменить операцию':'Новая операция','r',id,select('Тип','k',indexed(kinds),r.k)+select('Актив','a',arr,r.a)+select('Куда','b',arr,r.b||arr[1]?.[0])+field('Сумма, ₽','v',r.v,'number')+field('Категория','c',r.c,'text','required list="cats"')+'<datalist id="cats">'+opts(indexed(cats).map(([i,c])=>[c,c]))+'</datalist>'+field('Дата','d',r.d||day(),'date')+'<p id="hint"></p><button class="link" type="button" id="newA">Добавить актив</button>',o=>{o.k=+o.k;o.v=+o.v;if(![3,4].includes(o.k))o.b=''
if(o.a===o.b)return alert('Выберите два разных актива.')
if(!o.v)return alert('Сумма должна отличаться от нуля.')
if([o.a,o.b].some(a=>a&&by(a).d>o.d))return alert('Дата операции раньше начала учёта актива.')
return o})
function sync(change){let n=+f.k.value;f.b.parentNode.style.display=[3,4].includes(n)?'grid':'none';f.v.min=n===5?'-999999999999':'.01';f.v.parentNode.firstChild.textContent=n===5?'Изменение стоимости со знаком, ₽':'Сумма, ₽';if(change||!r.c)f.c.value=n<2?'':kinds[n];$('#hint').textContent=['Поступление денег из источника дохода.','Сумма будет списана с актива.','Новые средства извне, не включённые в доходы.','Перевод на отдельный актив для накоплений. Общий капитал не меняется.','Перемещение денег между своими активами.','Введите разницу между новой и прежней стоимостью. При снижении поставьте минус.'][n]}
sync();f.k.onchange=()=>sync(true);$('#newA').onclick=()=>{let data=Object.fromEntries(new FormData(f));account(null,{...data,editId:id})}}
function settings(){modal('Настройки','<div class="stack"><p>'+(demo?'Сейчас открыты примеры. Для синхронизации войдите в личный аккаунт.':'Данные аккаунта защищены паролем. Экспортируемый JSON не зашифрован.')+'</p><button class="primary" id="switch">'+(demo?'Войти в аккаунт':'Мой аккаунт')+'</button>'+kapitalControls()+'<button class="secondary" id="export">Экспортировать данные</button><button class="secondary" onclick="$(\'#file\').click()">Загрузить из файла</button><h3>Как считаются показатели</h3><p>Капитал — сумма остатков на конец выбранного месяца. В синей карточке показан прирост к прошлому месяцу. Доходность — сумма переоценок за месяц, делённая на капитал в начале месяца с учётом начальной стоимости новых активов. Под месячной доходностью показан её пересчёт в годовые проценты без капитализации (за месяц × 12). При нулевой базе процент не рассчитывается.</p><p>В обзоре «Пополнения» — это общий капитал выбранного месяца минус общий капитал предыдущего месяца, включая переоценку. В журнале показана сумма отдельных операций пополнения. Для структуры капитала берутся положительные остатки. Позиции из раздела «Металлы и валюта» оцениваются по последней доступной котировке ЦБ на конец периода. Новые деньги, вложенные в эти позиции, входят в базу доходности. В журнале отображаются покупки, а автоматическая переоценка видна в обзоре. Обычные активы оцениваются вручную.</p></div>')
$('#switch').onclick=profile
$('#export').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.download='kapital-'+(demo?'demo-':'')+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}}
$('#file').onchange=async e=>{try{let data=JSON.parse(await e.target.files[0].text()),ids=new Set(),dateOK=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&iso(new Date(d+'T12:00:00'))===d
for(let k of ['a','r','g',...('h' in data?['h']:[])]){if(!Array.isArray(data[k]))throw 0;for(let x of data[k]){
if(typeof x.id!=='string'||!/^[-a-zA-Z0-9]+$/.test(x.id)||ids.has(x.id)||!Number.isFinite(x.v)||Math.abs(x.v)>999999999999||typeof (k==='r'?x.c:x.name)!=='string'||!(dateOK(x.d)||k==='g'&&x.d===''))throw 0;ids.add(x.id)
if(k==='g'&&x.source!=null&&(typeof x.source!=='string'||x.source&&!/^[ah]:[-a-zA-Z0-9]+$/.test(x.source)))throw 0
if(k==='h'&&(![0,1,2,3,4,5,6,7].includes(x.t)||x.v<0||[x.gain,x.rate,x.flow].some(n=>n!=null&&!Number.isFinite(n))))throw 0
if(x.sym&&(!Object.hasOwn(instruments,x.sym)||k==='a'&&(x.v!==0||data.a.filter(z=>z.sym===x.sym).length!==1)||k==='r'&&(!Number.isFinite(x.qty)||!Number.isFinite(x.price)||x.qty<=0||x.price<=0||![2,4].includes(x.k)||!data.a.some(z=>z.sym===x.sym&&z.id===(x.b||x.a)))))throw 0
if(k==='a'&&(!Number.isInteger(x.t)||!types[x.t]||x.v<0)||k==='g'&&(!Number.isFinite(x.s)||x.s<0||x.v<=0)||k==='r'&&(!Number.isInteger(x.k)||!kinds[x.k]||(x.summary===true?(![0,1].includes(x.k)||x.a!==''):x.summary||!data.a.some(a=>a.id===x.a&&a.d<=x.d))||([3,4].includes(x.k)?!data.a.some(a=>a.id===x.b&&a.id!==x.a&&a.d<=x.d):x.b!=='')))throw 0}}
validateDebts(data,dateOK,ids)
if(confirm('Заменить все записи '+(demo?'деморежима':'личного учёта')+' данными из файла?')){db=data;page=0;save()}}catch{alert('Не удалось прочитать файл учёта.')}e.target.value=''}

