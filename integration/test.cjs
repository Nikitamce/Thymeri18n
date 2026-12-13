const test=require('node:test')
const {JSDOM}=require('jsdom')
const fs=require('node:fs'),vm=require('node:vm')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {packCatalogs,patch,unpack}=require('./build.cjs')
const data=packCatalogs()
const host=require('./host.cjs'),translate=require('./runtime.cjs')
const tick=()=>new Promise(resolve=>setImmediate(resolve))
const src=fs.readFileSync('../.work/app-3JCVOMCK.js','utf8')
const at=src.indexOf('settings-dialog-header')
const settings=src.slice(src.lastIndexOf(String.fromCharCode(96),at)+1,src.indexOf(String.fromCharCode(96),at))
const mainPath='dist/main/main.js'
const original=fs.existsSync('original/resources/app.asar')?'original/resources/app.asar':'../resources/app.asar'
const archive=unpack(patch(fs.readFileSync(original)))
const main=archive.files.get(mainPath).content.toString()
function setup(stored={}){
  const handlers={}
  let refreshed=0
  const store={get:k=>stored[k],set:(k,v)=>stored[k]=v}
  const electron={ipcMain:{handle:(k,f)=>handlers[k]=f},dialog:{showMessageBox:o=>o,showOpenDialog:o=>o}}
  const api=host(electron,store,data,translate,()=>refreshed++)
  async function render(url,html){
    const dom=new JSDOM(html,{url,runScripts:'outside-only'})
    const sender=new EventEmitter(),ipc=new EventEmitter()
    sender.mainFrame={}
    sender.send=(k,v)=>ipc.emit(k,{},v)
    sender.isDestroyed=()=>false
    ipc.invoke=async (k,v)=>handlers[k]({sender,senderFrame:sender.mainFrame},v)
    const file=url.includes('findbar')?'findbar-preload':'preload'
    const preload=archive.files.get('dist/preload/'+file+'.js').content.toString()
    const ctx=dom.getInternalVMContext()
    ctx.process={isMainFrame:true,platform:'win32'}
    ctx.require=()=>({ipcRenderer:ipc,contextBridge:{exposeInMainWorld(){}}})
    new vm.Script(preload).runInContext(ctx)
    await tick()
    return {doc:dom.window.document,win:dom.window,ipc}
  }
  return {api,render,count:()=>refreshed}
}
test('Real settings template, packaged preload, IPC, desktop menu, restart and rollback',async()=>{
  assert(main.includes('buildFromTemplate(thymerLocaleHost.menu(t))'))
  const saved={}
  const app=setup(saved)
  const {doc,win,ipc}=await app.render('https://example.test/',settings+'<div contenteditable="true"><button>Delete</button></div><div class="sidebar-item-record"><span class="sidebar-item-label">Settings</span></div><input value="Search"><div class="listview-items">Tasks</div>')
  const find=await app.render('file:///findbar.html',fs.readFileSync('../.work/findbar.html','utf8'))
  const choose=async code=>{
    const pick=doc.querySelector('[data-thymer-language] select')
    pick.value=code
    pick.dispatchEvent(new win.Event('change',{bubbles:true}))
    await tick()
  }
  const title=doc.querySelector('.id--settings-title')
  const search=doc.querySelector('.id--settings-filter')
  const findInput=find.doc.querySelector('input')
  assert.equal(title.textContent,'Settings')
  assert.equal(doc.querySelector('select').value,'en')
  assert(doc.querySelector('.settings-dialog-nav-search > [data-thymer-language] select'))
  assert(doc.querySelector('.settings-dialog-nav').lastElementChild.matches('.settings-dialog-nav-scroll'))
  assert.equal(await ipc.invoke('thymer-i18n:set','xx'),false)
  await choose('ru')
  assert.equal(app.count(),1)
  assert.equal(title.textContent,'Настройки')
  assert.equal(search.placeholder,'Поиск настроек…')
  assert.equal(findInput.placeholder,'Найти на странице...')
  assert.equal(doc.querySelector('[contenteditable] button').textContent,'Delete')
  assert.equal(doc.querySelector('.sidebar-item-label').textContent,'Settings')
  assert.equal(doc.querySelector('input[value]').value,'Search')
  assert.equal(doc.querySelector('.listview-items').textContent,'Tasks')
  const list=doc.querySelector('.settings-dialog-nav-list')
  list.innerHTML='<button class="settings-nav-item"><span class="settings-nav-label">Theme</span></button>'
  await tick()
  assert.equal(list.textContent,'Тема')
  assert.equal(app.api.menu([{label:'File',submenu:[{role:'quit'}]}])[0].submenu[0].label,'Выйти')
  assert.equal(app.api.message({title:'No Updates'}).title,'Обновлений нет')
  const second=await setup(saved).render('https://example.test/',settings)
  assert.equal(second.doc.querySelector('select').value,'ru')
  assert.equal(second.doc.querySelector('h1').textContent,'Настройки')
  await choose('en')
  assert.equal(title.textContent,'Settings')
  assert.equal(search.placeholder,'Search settings...')
  assert.equal(list.textContent,'Theme')
  assert.equal(findInput.placeholder,'Find in page...')
  assert.equal(saved.interfaceLocale,'en')
  assert.equal(doc.querySelectorAll('[data-thymer-language]').length,1)
  win.close();second.win.close();find.win.close()
})
test('Mount after startup and translate live changes without replacing elements',async()=>{
  const {win,doc}=await setup({interfaceLocale:'ru'}).render('https://example.test/','<main></main>')
  doc.querySelector('main').innerHTML=settings
  await tick()
  const t=doc.querySelector('.id--settings-title')
  assert.equal(t.textContent,'Настройки')
  t.firstChild.data='Preferences'
  await tick()
  assert.equal(t.textContent,'Параметры')
  assert.equal(doc.querySelector('select').value,'ru')
  win.close()
})
test('English fallback, numeric variants and punctuation',()=>{
  const t=translate(data,'editor')
  assert.equal(t('ru','  Save '),'  Сохранить ')
  assert.equal(t('en','Save'),'Save')
  assert.equal(t('ru','Migrated 21 records',true),'Перенесена 21 запись')
  assert.equal(t('ru','Migrated 22 records',true),'Перенесено 22 записи')
  assert.equal(t('ru','Migrated 25 records',true),'Перенесено 25 записей')
  assert.equal(t('ru','unknown'),'unknown')
})

