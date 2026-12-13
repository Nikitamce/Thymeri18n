module.exports = function install(electron,store,data,createLookup,refreshMenu) {
  const {ipcMain,dialog}=electron
  const key='interfaceLocale'
  const valid=value=>typeof value==='string' && Object.hasOwn(data.names,value)
  const stored=store.get(key)
  let locale=valid(stored)?stored:data.defaultLocale
  const lookup=createLookup(data,'desktop')
  const t=s=>lookup(locale,s,true)
  const listeners=new Set()
  ipcMain.handle('thymer-i18n:init',event=>{
    if(event.senderFrame!==event.sender.mainFrame) return null
    if(!listeners.has(event.sender)){
      const wc=event.sender
      listeners.add(wc)
      wc.once('destroyed',()=>listeners.delete(wc))
    }
    return {locale,data}
  })
  ipcMain.handle('thymer-i18n:set',(event,value)=>{
    if(!listeners.has(event.sender)||event.senderFrame!==event.sender.mainFrame||!valid(value))return false
    if(locale===value)return true
    store.set(key,value)
    locale=value
    refreshMenu()
    for(const wc of listeners)if(!wc.isDestroyed())wc.send('thymer-i18n:changed',locale)
    return true
  })
  function menu(items){
    return items.map(item=>{
      const copy={...item}
      if(item.label)copy.label=t(item.label)
      else if(locale!==data.defaultLocale && item.role && data.roles[item.role])copy.label=t(data.roles[item.role])
      if(Array.isArray(item.submenu))copy.submenu=menu(item.submenu)
      return copy
    })
  }
  function show(method,args){
    if(locale!==data.defaultLocale){
      const o={...args.at(-1)}
      for(const field of ['title','message','detail','checkboxLabel','buttonLabel'])if(o[field])o[field]=t(o[field])
      if(o.buttons)o.buttons=o.buttons.map(t)
      args[args.length-1]=o
    }
    return dialog[method](...args)
  }
  return {menu,message:(...args)=>show('showMessageBox',args),open:(...args)=>show('showOpenDialog',args)}
}
