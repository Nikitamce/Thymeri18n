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
    '.datepicker-calendar','.autocomplete--option-right','.autocomplete--divider','.autocomplete-divider-heading--slash-tip',
    '.settings-dialog-layout','.settings-dialog-header','.settings-dialog-heading','.modal-dialog',
    '.id--export-dialog','.id--export-options','.id--upload','.mirror-settings-root','.mirror-settings-row','.settings-detail','.settings-dialog-nav',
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
  const grouped='.autocomplete--option-label,.autocomplete--description,.autocomplete-divider-heading'
  function original(node){
    const saved=originals.get(node)?.get(null)
    return saved?.rendered===node.data?saved.src:node.data
  }
  function group(el){
    const walker=document.createTreeWalker(el,4)
    const nodes=[]
    while(walker.nextNode())nodes.push(walker.currentNode)
    const parts=nodes.map(original), source=parts.join('')
    const result=translate(locale,source,true)
    // Keep Thymer's highlight nodes and event targets intact.
    nodes.forEach((node,i)=>{
      const rendered=result===source?parts[i]:i===0?result:''
      if(node.data===rendered)return
      originals.set(node,new Map([[null,{src:parts[i],rendered}]]))
      node.data=rendered
    })
  }
  function calendar(node,src){
    const el=node.parentElement
    if(locale===data.defaultLocale)return src
    if(el.matches('.current-month')){
      return src.replace(/^([A-Za-z]+)(?=\s+\d{4}$)/,m=>translate(locale,m))
    }
    if(el.matches('.datepicker-weekdays .weekday')){
      const days=[...el.parentElement.children]
      const letters=days.map(d=>d.firstChild?original(d.firstChild).trim()[0]:'').join('')
      const start='SMTWTFS'.repeat(2).indexOf(letters)
      if(days.length===7 && start>=0){
        const date=new Date(2023,0,1+start+days.indexOf(el))
        return new Intl.DateTimeFormat(locale,{weekday:'short'}).format(date)
      }
    }
    return translate(locale,src)
  }
  function update(node,attr,allowDynamic){
    const raw=attr?node.getAttribute(attr):node.data
    if(!raw?.trim())return
    const history=originals.get(node)
    const prev=history?.get(attr)
    const src=prev?.rendered===raw?prev.src:raw
    const next=!attr&&node.parentElement.closest('.datepicker-calendar')?calendar(node,src):translate(locale,src,allowDynamic)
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
    const label=el.closest(grouped)
    if(label && !label.querySelector('input,button,[contenteditable],.autocomplete--kbd,.autocomplete--option-label,.autocomplete--option-right'))return group(label)
    update(node,null,local||!!el.closest('.settings-dialog-layout,.modal-dialog,.toast,[role=alert]'))
  }
  function translateAttributes(el){
    if(el.closest(protectedZone))return
    for(const a of attributes)if(el.hasAttribute(a))update(el,a,false)
  }
  function scan(root,force=false){
    if(!force && locale===data.defaultLocale && (root.nodeType!==1 || (!root.matches(nav) && !root.querySelector(nav))))return
    if(root.nodeType===3){if(force||locale!==data.defaultLocale)translateText(root);return}
    if(root.nodeType!==1||root.closest(protectedZone)&&!root.matches('.autocomplete--option[data-guid]'))return
    if(root.matches(nav))mount(root)
    root.querySelectorAll(nav).forEach(mount)
    if(!force&&locale===data.defaultLocale)return
    if(!local&&!root.closest(surfaces)&&!root.matches(surfaceSelector)&&!root.querySelector(surfaceSelector))return
    const visit=el=>{
      if(el.matches('.autocomplete--option[data-guid]')){
        const right=el.querySelector('.autocomplete--option-right')
        const label=el.querySelector('.autocomplete--option-label')
        const source=element=>element?.firstChild?.nodeType===3?original(element.firstChild).trim():''
        const collection=right?.firstElementChild||right
        if(source(collection)==='Examples'){
          if(['Getting Started','Dashboard Example','What is Thymer','Editor'].includes(source(label)))group(label)
          group(collection)
        }
        return
      }
      if(el.matches(protectedZone))return
      if(el.hasAttributes())for(const a of attributes)if(el.hasAttribute(a))update(el,a,false)
      for(const child of el.childNodes){
        if(child.nodeType===1)visit(child)
        else if(child.nodeType===3&&(child.data.trim()||originals.has(child)))translateText(child)
      }
    }
    visit(root)
  }
  let tip
  function hideTip(){tip?.remove();tip=null}
  function showTip(e){
    const row=e.target.closest?.('.autocomplete--option')
    if(!row||locale===data.defaultLocale||row.contains(e.relatedTarget))return
    hideTip()
    const parts=[...row.querySelectorAll('.autocomplete--option-label,.autocomplete--description')]
    if(![row,...parts].some(el=>el.scrollWidth>el.clientWidth+1))return
    tip=document.createElement('div')
    tip.setAttribute('translate','no')
    tip.textContent=parts.map(el=>el.textContent.trim()).filter(Boolean).join(' — ')
    tip.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;max-width:min(420px,85vw);white-space:normal;overflow-wrap:anywhere;padding:8px 12px;border-radius:6px;background:#23272e;color:#fff;border:1px solid #8888;box-shadow:0 3px 12px #0005;font:14px/1.45 system-ui'
    document.body.append(tip)
    const rect=row.getBoundingClientRect()
    tip.style.left=Math.max(4,Math.min(rect.left,window.innerWidth-tip.offsetWidth-6))+'px'
    tip.style.top=(rect.bottom+tip.offsetHeight+6<window.innerHeight?rect.bottom+4:Math.max(4,rect.top-tip.offsetHeight-4))+'px'
  }
  const leave=e=>{if(!e.target.closest?.('.autocomplete--option')?.contains(e.relatedTarget))hideTip()}
  const events={mouseover:showTip,focusin:showTip,mouseout:leave,focusout:hideTip,scroll:hideTip,keydown:hideTip}
  const style=document.createElement('style')
  function applyStyle(){
    const text=translate(locale,'this menu is')
    style.textContent=locale===data.defaultLocale?'':'.autocomplete-divider-heading--slash-tip .autocomplete--option-right::before{content:'+JSON.stringify(text)+' !important}'
  }
  applyStyle()
  document.head.append(style)
  for(const [name,fn] of Object.entries(events))document.addEventListener(name,fn,true)
  function change(next){
    hideTip()
    if(next===locale||!Object.hasOwn(data.names,next))return
    locale=next
    applyStyle()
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
  return { dispose() { change(data.defaultLocale); observer.disconnect();style.remove(); document.querySelectorAll(picker).forEach(el => el.remove());for(const [name,fn] of Object.entries(events))document.removeEventListener(name,fn,true) } }
}

