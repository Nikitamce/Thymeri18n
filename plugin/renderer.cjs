module.exports = async function attach(ipc,createLookup,window) {
  const {document,MutationObserver}=window
  const local=window.location.protocol==='file:'
  const state=await ipc.invoke('thymer-i18n:init')
  if(!state)return
  let {locale,data}=state
  const translate=createLookup(data,local?'desktop':'editor')
  const originals=new WeakMap()
  const nav='.settings-dialog-nav'
  const picker='[data-thymer-language]'
  const protectedZone=[
    picker,'script','style','pre','code','textarea','[contenteditable]:not([contenteditable=false])',
    '[role=textbox]','.cm-editor','.monaco-editor','.listview-items','.page-title','.panel-title',
    '.panel-tab--title','.task-title','.workspace-name','.sidebar-item-record','.sidebar-item-collection',
    '.account-name','.account-url','.account-email','.autocomplete-ref-option','.autocomplete--option[data-guid]',
    '.collection-list-card-title','.settings-user-name','.settings-users-detail [data-user-id]',
    '.record-title','.page-prop-pill-choice-group','.editor-choices-section','[data-record-guid]',
    '.text-editor','.markdown-body','[translate=no]'
  ].join(',')
  const surfaces=[
    '.settings-dialog-layout','.settings-dialog-header','.settings-dialog-heading','.modal-dialog',
    '.modal-p','.modal-bottom-bar','.modal-fullscreen-content','.modal-fullscreen-buttons',
    '.dialog-content','.dialog-buttons','.dialog-header','.dialog-body','.dialog-bottom-bar',
    '.autocomplete--option-label','.autocomplete--description','.autocomplete-divider-heading',
    '.autocomplete--empty','.autocomplete--hintline','.autocomplete--btn','.tooltip-element',
    '.sidebar-item-label','.sidebar-item-collsheading','.sidebar-date-group-header','.panel--recent-heading',
    '.panel-content-unavailable','.panel-buttons','.button-label','.button-primary','.button-normal',
    '.button-minimal','.settings-page-title','.form-field-group','.toast','.toast-message',
    '.notification-message','.error-box','label','button','[role=menuitem]','[role=dialog]','[role=alert]',
    '[role=tooltip]','[role=status]','[role=tab]','[role=button]'
  ].join(',')
  const attributes=['placeholder','aria-label','title','data-tooltip']
  const surfaceSelector=surfaces+','+attributes.map(a=>'['+a+']').join(',')
  function refreshPicker(el){
    const select=el.querySelector('select')
    select.value=locale
    const name=translate(locale,'Interface language')
    el.querySelector('span').textContent=name
    select.setAttribute('aria-label',name)
  }
  function mount(aside){
    let el=aside.querySelector(picker)
    if(el){refreshPicker(el);return}
    el=document.createElement('label')
    el.dataset.thymerLanguage=''
    el.style.cssText='display:flex;flex-direction:column;align-items:stretch;gap:5px;padding:10px 0 6px;min-width:0;font-size:13px;line-height:1.35;pointer-events:auto;-webkit-app-region:no-drag'
    const select=document.createElement('select')
    select.style.cssText='box-sizing:border-box;width:100%;min-height:32px;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px;padding:3px 6px;cursor:pointer;appearance:auto;pointer-events:auto;-webkit-app-region:no-drag'
    for(const [code,name] of Object.entries(data.names)){
      const opt=document.createElement('option')
      opt.value=code
      opt.textContent=name
      opt.lang=code
      opt.style.cssText='background:Canvas;color:CanvasText'
      select.append(opt)
    }
    el.append(document.createElement('span'),select)
    const search=aside.querySelector('.settings-dialog-nav-search')
    // Keep the last grid row reserved for Thymer's scrollable list.
    if(search)search.append(el)
    else (aside.querySelector('.settings-dialog-nav-scroll') || aside).prepend(el)
    refreshPicker(el)
    select.addEventListener('keydown',e=>e.stopPropagation())
    select.addEventListener('change',async e=>{
      e.stopPropagation()
      const next=select.value
      select.disabled=true
      try{
        if(!await ipc.invoke('thymer-i18n:set',next))throw Error()
        change(next)
        select.removeAttribute('title')
      }catch{
        select.value=locale
        select.title=translate(locale,'Unable to save language')
        el.querySelector('span').textContent=select.title
      }finally{select.disabled=false}
    })
  }
  function update(node,attr,allowDynamic){
    const raw=attr?node.getAttribute(attr):node.data
    if(!raw?.trim())return
    const history=originals.get(node)
    const prev=history?.get(attr)
    const src=prev?.rendered===raw?prev.src:raw
    const next=translate(locale,src,allowDynamic)
    if(next===raw)return
    const entries=history||new Map()
    originals.set(node,entries)
    entries.set(attr,{src,rendered:next})
    if(attr)node.setAttribute(attr,next)
    else node.data=next
  }
  function translateText(node){
    const el=node.parentElement
    if(!el||el.closest(protectedZone)||(!local&&!el.closest(surfaces)))return
    update(node,null,local||!!el.closest('.settings-dialog-layout,.modal-dialog,.toast,[role=alert]'))
  }
  function translateAttributes(el){
    if(el.closest(protectedZone))return
    for(const a of attributes)if(el.hasAttribute(a))update(el,a,false)
  }
  function scan(root,force=false){
    if(!force && locale===data.defaultLocale && (root.nodeType!==1 || (!root.matches(nav) && !root.querySelector(nav))))return
    if(root.nodeType===3){if(force||locale!==data.defaultLocale)translateText(root);return}
    if(root.nodeType!==1||root.closest(protectedZone))return
    if(root.matches(nav))mount(root)
    root.querySelectorAll(nav).forEach(mount)
    if(!force&&locale===data.defaultLocale)return
    if(!local&&!root.closest(surfaces)&&!root.matches(surfaceSelector)&&!root.querySelector(surfaceSelector))return
    const visit=el=>{
      if(el.matches(protectedZone))return
      if(el.hasAttributes())for(const a of attributes)if(el.hasAttribute(a))update(el,a,false)
      for(const child of el.childNodes){
        if(child.nodeType===1)visit(child)
        else if(child.nodeType===3&&child.data.trim())translateText(child)
      }
    }
    visit(root)
  }
  function change(next){
    if(next===locale||!Object.hasOwn(data.names,next))return
    locale=next
    if(document.documentElement)scan(document.documentElement,true)
  }
  ipc.on('thymer-i18n:changed',(_event,next)=>change(next))
  const observer=new MutationObserver(records=>{
    const dirty=new Set()
    for(const r of records){
      if(r.type==='childList'){
        for(const n of r.addedNodes)if(n.isConnected)dirty.add(n)
      }else if(locale!==data.defaultLocale&&r.target.isConnected){
        if(r.type==='attributes')translateAttributes(r.target)
        else dirty.add(r.target)
      }
    }
    for(const node of dirty)if(!dirty.has(node.parentNode))scan(node)
  })
  observer.observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes})
  if(document.documentElement)scan(document.documentElement)
  return { dispose() { change(data.defaultLocale); observer.disconnect(); document.querySelectorAll(picker).forEach(el => el.remove()) } }
}

