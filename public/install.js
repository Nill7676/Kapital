(() => {
  const build=document.querySelector('meta[name="kapital-build"]')?.content
  if ('serviceWorker' in navigator && build) {
    navigator.serviceWorker.register('/sw.js?build='+build,{updateViaCache:'none'})
      .then(()=>navigator.serviceWorker.ready).then(()=>offlineStatus()).catch(()=>offlineStatus())
    navigator.serviceWorker.addEventListener('controllerchange',()=>offlineStatus())
  } else if ('serviceWorker' in navigator && !build) {
    navigator.serviceWorker.getRegistration().then(r=>r||navigator.serviceWorker.register('/sw.js')).catch(()=>{})
  }
  const button = document.getElementById('install-app')
  if (!button) return
  const hint = document.getElementById('install-hint')
  let prompt
  const installed = () => {
    button.hidden = true
    hint.textContent = 'Приложение установлено. Откройте «Капитал» с главного экрана или из меню «Пуск».'
  }
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) installed()
  window.addEventListener('appinstalled', installed)
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    prompt = e
    button.hidden = false
  })
  button.onclick = async () => {
    if (!prompt) return
    const action = prompt
    prompt = null
    button.hidden = true
    try {
      await action.prompt()
      if ((await action.userChoice).outcome === 'accepted') installed()
    } catch { hint.textContent = 'Установите приложение через меню браузера.' }
  }
})()
