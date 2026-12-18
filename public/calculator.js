function calculator(start='0'){
 let value=start,previous=null,op='',replace=true,history=''
 const format=n=>Number.isFinite(n)&&Math.abs(n)<1e15?String(+n.toFixed(10)):'Ошибка'
 function press(key){
  if(key==='AC'||value==='Ошибка'){
   value='0';previous=null;op='';replace=true;history=''
   if(key==='AC'||!/^\d$/.test(key))return
  }
  if(/^\d$/.test(key)||key===','){
   if(replace){value='0';replace=false;if(!op)history=''}
   if(key===','){if(!value.includes('.'))value+='.'}
   else if(value.replace(/\D/g,'').length<15)value=value==='0'?key:value+key
  }else if(key==='⌫'){
   value=value.slice(0,-1)
   if(!value||value==='-'||value.includes('e'))value='0'
   if(!op)history=''
   replace=false
  }else if(key==='±'){
   value=format(-Number(value));replace=false
   if(!op)history=''
  }else if(key==='%'){
   value=format(Number(value)*((op==='+'||op==='−')?previous:1)/100)
   replace=false
  }else if(['+','−','×','÷','='].includes(key)){
   const n=Number(value)
   if(op&&!replace){
    history=previous+' '+op+' '+value+' ='
    value=format(op==='+'?previous+n:op==='−'?previous-n:op==='×'?previous*n:previous/n)
    if(value==='Ошибка'){previous=null;op='';replace=true;return}
   }else if(key==='='&&op)return
   op=key==='='?'':key
   previous=op?Number(value):null
   if(op)history=value+' '+op
   replace=true
  }
 }
 return {press,get value(){return value},get history(){return history}}
}
const calcDialog=document.createElement('dialog')
calcDialog.className='calculator'
calcDialog.setAttribute('aria-label','Калькулятор')
document.body.append(calcDialog)
let currentCalc=null
function openCalc(target){
 const c=calculator(target?.value||currentCalc?.value||'0')
 currentCalc=c
 const keys=['AC','⌫','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','±','0',',','=']
 calcDialog.innerHTML='<div class="title"><h2>Калькулятор</h2><button aria-label="Закрыть калькулятор" class="dismiss">'+icon('close')+'</button></div><div class="screen"><small></small><output aria-live="polite"></output></div><div class="keypad">'+keys.map(k=>'<button type="button" class="'+(k==='='?'equal':/^\d$/.test(k)||k===','?'digit':'action')+'">'+k+'</button>').join('')+'</div><p role="status"></p><button class="primary apply">'+(target?'Подставить сумму':'Скопировать результат')+'</button>'
 const find=s=>calcDialog.querySelector(s),msg=find('p'),apply=find('.apply')
 function draw(){
  find('small').textContent=c.history.replaceAll('.',',')
  const output=find('output')
  output.textContent=c.value.replace('.',',')
  output.style.fontSize=c.value.length>13?'1.35rem':c.value.length>10?'1.7rem':'2.1rem'
  msg.textContent=''
  apply.disabled=!Number.isFinite(Number(c.value))
  if(apply.disabled)msg.textContent='Деление на ноль или слишком большое число.'
 }
 function input(k){c.press(k);draw()}
 find('.dismiss').onclick=()=>calcDialog.close()
 for(const b of calcDialog.querySelectorAll('.keypad button'))b.onclick=()=>input(b.textContent)
 calcDialog.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const k=({Enter:'=',Backspace:'⌫',Delete:'AC',Escape:null,'-':'−','*':'×','/':'÷','.':','})[e.key]||e.key
  if(keys.includes(k)){e.preventDefault();input(k)}
 }
 apply.onclick=async()=>{
  if(target){
   const amount=Math.sign(+c.value)*Math.round((Math.abs(+c.value)+Number.EPSILON)*100)/100
   if(amount<Number(target.min||0)||amount>Number(target.max)){msg.textContent='Сумма вне допустимого диапазона поля.';return}
   target.value=String(amount)
   target.dispatchEvent(new Event('input',{bubbles:true}))
   calcDialog.close();target.focus()
  }else{
   try{await navigator.clipboard.writeText(c.value.replace('.',','));msg.textContent='Результат скопирован'}
   catch{msg.textContent='Выделите результат и скопируйте вручную.'}
  }
 }
 draw();calcDialog.showModal()
}
calcDialog.addEventListener('close',()=>{calcDialog.innerHTML='';calcDialog.onkeydown=null})
