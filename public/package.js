function capturePackage(){
 const match=location.hash.match(/^#import=([a-f0-9]{64})$/)
 if(!match)return false
 sessionStorage.setItem('kapital-package',match[1])
 history.replaceState(null,'',location.pathname+location.search)
 return true
}
capturePackage()
window.addEventListener('hashchange',()=>{if(capturePackage())vault?showPackage():profile()})
function editSummary(id){
 const r=db.r.find(x=>x.id===id)
 editor('Итог месяца','r',id,select('Тип','k',indexed(kinds.slice(0,2)),r.k)+field('Категория','c',r.c)+field('Сумма, ₽','v',r.v,'number','required')+ '<small>Для уменьшения расходов укажите отрицательную сумму.</small>'+field('Дата','d',r.d,'date')+'<p>Итог входит в журнал операций. Остатки активов уже указаны отдельно.</p>',o=>{if(!Number.isFinite(+o.v)||(+o.k===0&&+o.v<0))return alert('Проверьте сумму');return {...o,k:+o.k,v:+o.v,a:'',b:'',summary:true}})
}
async function requestPackage(v,secret,claim=false){
 const raw=Uint8Array.from(secret.match(/../g),s=>parseInt(s,16))
 const proof=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('')
 const res=await fetch('/api/package',{method:'POST',headers:{'X-Kapital':proof,'X-Owner':v.owner,'X-Claim':claim?'yes':'no'},signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error(res.status===409?'used':'failed')
 const payload=bytes((await res.json()).payload)
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:payload.slice(0,12)},key,payload.slice(12))
 return JSON.parse(dec.decode(clear))
}
function packageRows(pack,base){
 return ['a','r'].flatMap(group=>pack[group].map(item=>{
  const list=base[group]
  const exists=list.some(x=>x.id===item.id)||group==='a'&&base.debts?.some(x=>x.id===item.id)
  const similar=list.some(x=>group==='a'?x.v===item.v||x.name===item.name:x.k===item.k&&x.d.startsWith(pack.month)&&(x.v===item.v||x.c===item.c))
  return {group,item,exists,similar}
 }))
}
function mergePackage(pack,base,selected){
 const result=structuredClone(base)
 for(const {group,item,exists} of packageRows(pack,base)){
  if(!exists&&selected.has(item.id))result[group].push(item)
 }
 return result
}
async function showPackage(){
 const secret=sessionStorage.getItem('kapital-package'),v=vault
 if(!secret||!v)return
 if(pending||sending)return accountPanel()
 auth('Перенос записей','<p id="packWait">Проверяю записи…</p>')
 try{
  const pack=await requestPackage(v,secret)
  if(v!==vault||!D.open||!$('#packWait'))return
  if(pack.revision)return showRevision(pack,secret,v)
  if(pack.history)return showHistory(pack,secret,v)
  const rows=packageRows(pack,db)
  const clear=()=>sessionStorage.removeItem('kapital-package')
  if(rows.every(x=>x.exists)){
   clear();m=pack.month;go(1);return auth('Записи уже добавлены','<p>Повторные записи не созданы.</p>')
  }
  const lines=rows.map(({group,item,exists,similar},i)=>'<label class="pick"><input type="checkbox" value="'+i+'" '+(exists?'disabled':similar?'':'checked')+'><span>'+esc(item.name||item.c)+'<small>'+(exists?'Уже добавлено':similar?'Возможное совпадение':group==='a'?'Актив':kinds[item.k])+'</small></span><b>'+money(item.v)+'</b></label>').join('')
  auth(month(pack.month),'<div class="email">'+esc(v.email)+'</div><p>Проверьте аккаунт и записи. Итоги месяца отражаются в журнале. Капитал считается по остаткам активов на конец месяца.</p><div>'+lines+'</div><p id="packTotals"></p><button class="primary" id="acceptPack">Добавить в аккаунт</button><button class="link" id="cancelPack">Отменить перенос</button>')
  D.scrollTop=0
  const btn=$('#acceptPack'),inputs=[...D.querySelectorAll('.pick input')]
  const picked=()=>inputs.filter(x=>x.checked&&!x.disabled).map(x=>rows[+x.value].item)
  const update=()=>{
   const selection=picked()
   btn.disabled=!selection.length
   $('#packTotals').textContent=['Активы','Доходы','Расходы'].map((s,i)=>s+' + '+money(sum(selection.filter(x=>i?x.k===i-1:x.k===undefined).map(x=>x.v)))).join(' · ')
  }
  inputs.forEach(input=>input.onchange=update);update()
  $('#cancelPack').onclick=()=>{clear();D.close();D.innerHTML=''}
  btn.onclick=async()=>{
   if(sending||pending||vault!==v)return
   const selected=new Set(picked().map(x=>x.id))
   if(!selected.size)return
   const merged=mergePackage(pack,db,selected)
   btn.disabled=true;btn.textContent='Сохраняю…';sending=true
   D.querySelectorAll('button,input').forEach(x=>x.disabled=true)
   D.oncancel=e=>e.preventDefault()
   try{
    await requestPackage(v,secret,true)
    await put(v,merged)
    db=merged;clear();m=pack.month;go(1)
    auth('Сохранено в аккаунте','<p>Добавлено записей — '+selected.size+'. Существующие записи сохранены.</p><button class="primary" onclick="D.close()">Открыть журнал</button>')
   }catch(e){auth('Проверьте сохранение','<p>Обновите страницу и откройте ссылку повторно. Уже добавленные записи будут пропущены.</p>')}
   finally{sending=false;D.oncancel=null}
  }
 }catch(e){if(v===vault&&D.open)auth('Перенос недоступен','<p>'+(e.message==='used'?'Ссылка уже привязана к другому аккаунту.':'Проверьте подключение и откройте исходную ссылку повторно.')+'</p>')}
}
function reviseSummaries(pack,base){
 if(base.imports?.includes(pack.revision))return null
 const periods=new Set(pack.r.map(x=>x.d.slice(0,7)))
 const previous=base.r.filter(x=>x.summary===true&&[0,1].includes(x.k)&&periods.has(x.d.slice(0,7)))
 const ids=new Set(previous.map(x=>x.id))
 const merged=structuredClone(base)
 merged.r=merged.r.filter(x=>!ids.has(x.id)).concat(pack.r)
 merged.imports=[...(base.imports||[]),pack.revision]
 return {merged,previous}
}
function showRevision(pack,secret,v){
 const result=reviseSummaries(pack,db)
 const clear=()=>sessionStorage.removeItem('kapital-package')
 if(!result){
  clear();m=pack.month;go(1)
  return auth('Итоги уже обновлены','<p>Повторных записей не создано.</p>')
 }
 const {previous,merged}=result
 const old=previous.length?'<details class="yearPreview"><summary>Какие записи будут заменены ('+previous.length+')</summary><div class="hist">'+previous.map(x=>'<div><span>'+month(x.d.slice(0,7))+' · '+esc(x.c)+'</span><b>'+sign(x.k===1?0-x.v:x.v)+'</b></div>').join('')+'</div></details>':''
 auth('Обновить итоги','<div class="email">'+esc(v.email)+'</div><p>Новые суммы заменят все прежние месячные итоги доходов и расходов за перечисленные месяцы, включая дубли. Отдельные операции, активы и сбережения сохранятся.</p>'+old+yearPreview([],pack.r,true)+'<button class="primary" id="acceptPack">Обновить итоги</button><button class="link" id="cancelPack">Отменить</button>')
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
   db=merged;clear();m=pack.month;go(1)
   auth('Итоги обновлены','<p>Доходы и расходы сохранены. Сбережения остались без изменений.</p><button class="primary" onclick="D.close()">Открыть журнал</button>')
  }catch{auth('Проверьте сохранение','<p>Обновите страницу и откройте ссылку повторно. Уже сохранённый перенос не повторится.</p>')}
  finally{sending=false;D.oncancel=null}
 }
}
