(() => {
  const selector='meta[name="kapital-build"]'
  const version=document.querySelector(selector).content
  let next='', message='', busy=false, loading=false
  const standalone=matchMedia('(display-mode: standalone)').matches || navigator.standalone
  window.kapitalControls=()=>`<section class="stack" style="border-block:1px solid var(--line);padding:16px 0">
    <strong>Капитал · версия ${version}</strong>
    ${standalone?'':'<a style="color:var(--blue)" href="/install.html">Установить приложение</a>'}
    <button class="secondary" id="check-build" onclick="checkKapital()">${next?'Обновить сейчас':'Проверить обновления'}</button>
    <small id="offline-state">${offlineSummary()}</small>
    <small role="status" id="build-status">${message||'Обновления устанавливаются автоматически.'}</small></section>`
  function status(s){
    message=s
    const node=document.getElementById('build-status')
    if(node)node.textContent=s
    const btn=document.getElementById('check-build')
    if(btn)btn.textContent=next?'Обновить сейчас':'Проверить обновления'
  }
  function apply(manual=false){
    if(!next||loading||document.hidden)return
    if(pending||sending||problem||reading){
      status('Обновление готово. Ждём завершения синхронизации.')
      return
    }
    const dialogs=[...document.querySelectorAll('dialog[open]')]
    if(dialogs.some(d=>!manual||!d.querySelector('#check-build'))){
      status('Обновление готово. Закройте открытые окна или нажмите «Обновить сейчас».')
      return
    }
    loading=true
    location.reload()
  }
  async function check(manual=false){
    if(navigator.onLine===false)return status('Проверка обновлений доступна при подключении к сети.')
    if(next)return apply(manual)
    if(busy||document.hidden)return
    busy=true
    if(manual)status('Проверяем обновления…')
    try{
      const response=await fetch('/',{cache:'no-store',signal:AbortSignal.timeout(12000)})
      if(!response.ok)throw Error()
      const head=(await response.text()).split('</head>')[0]
      const build=new DOMParser().parseFromString(head,'text/html').querySelector(selector)?.content
      if(!build||!/^[a-f0-9]{10}$/.test(build))throw Error()
      if(build!==version){
        next=build
        apply()
      }else if(manual||message)status('Установлена последняя версия.')
    }catch{status('Не удалось проверить обновления. Повторите попытку.')}
    finally{busy=false}
  }
  window.checkKapital=()=>check(true)
  document.addEventListener('visibilitychange',()=>check())
  window.addEventListener('online',()=>check())
  setInterval(()=>check(),60000)
  setInterval(()=>{if(next)apply()},2000)
  check()
})()
