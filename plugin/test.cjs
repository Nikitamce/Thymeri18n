const {JSDOM}=require('jsdom')
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const tick=()=>new Promise(r=>setImmediate(r))
;(async()=>{
 const dom=new JSDOM('<aside class="settings-dialog-nav"><div class="settings-dialog-nav-title">Settings</div><div class="settings-dialog-nav-search"></div><div class="settings-dialog-nav-scroll"><button>Theme</button></div></aside><div contenteditable="true">Settings</div>',{url:'https://example.test',runScripts:'outside-only'})
 const c=dom.getInternalVMContext();c.AppPlugin=class {};vm.runInContext(fs.readFileSync('plugin.js','utf8')+';globalThis.instance=new Plugin()',c)
 c.instance.onLoad();await tick()
 const sel=dom.window.document.querySelector('select')
 const config=require('./locale.json')
 assert.equal(sel.value,'en')
 assert.deepEqual(Array.from(sel.options, o=>o.value),Object.keys(config.names))
 const dynamic=dom.window.document.createElement('div')
 dynamic.className='toast'
 dynamic.textContent='Code Block: Python'
 dom.window.document.body.append(dynamic)
 const nextLocale=async locale=>{
  sel.value=locale
  sel.dispatchEvent(new dom.window.Event('change',{bubbles:true}))
  await tick()
  assert.equal(dom.window.localStorage.getItem('thymer-i18n-language'),locale)
 }
 const source='Code Block: ${0}'
 for(const locale of Object.keys(config.names).filter(l=>l!=='en').concat('en')){
  await nextLocale(locale)
  const dict=require('../locales/'+locale+'/editor.json')
  const extra=config[locale] || {}
  assert.equal(dom.window.document.querySelector('button').textContent,dict.Theme,locale)
  assert.equal(sel.getAttribute('aria-label'),extra['Interface language'] || 'Interface language',locale)
  assert.equal(dynamic.textContent,(extra[source] || source).replace('${0}','Python'),locale)
  assert.equal(dom.window.document.querySelector('[contenteditable]').textContent,'Settings',locale)
 }
 dynamic.remove()
 console.log('Settings, dynamic text and protected content:',sel.options.length,'languages')
 await nextLocale('ru')
 assert.equal(dom.window.document.querySelector('button').textContent,'Тема');assert.equal(dom.window.document.querySelector('[contenteditable]').textContent,'Settings')
 const menu=dom.window.document.createElement('div')
 menu.innerHTML='<div class="autocomplete--option"><span class="autocomplete--option-label">Date <b>or</b> time</span></div><div class="autocomplete--option-label">Code Block: Python</div><div class="autocomplete--option-label">Create "inser" in</div><div class="datepicker-calendar"><span class="current-month">December 2026</span><div class="datepicker-weekdays">'+[...'MTWTFSS'].map(x=>'<div class="weekday">'+x+'</div>').join('')+'</div><span>Set time</span></div>'
 dom.window.document.body.append(menu);await tick()
 assert.equal(menu.children[0].textContent,'Дата или время')
 assert.equal(menu.children[1].textContent,'Блок кода: Python')
 assert.equal(menu.children[2].textContent,'Создать «inser» в')
 assert.equal(menu.querySelector('.current-month').textContent,'Декабрь 2026')
 assert.equal(menu.querySelector('.weekday').textContent,'пн')
 const row=menu.children[0]
 Object.defineProperty(row,'scrollWidth',{value:400})
 row.dispatchEvent(new dom.window.MouseEvent('mouseover',{bubbles:true}))
 assert.equal(dom.window.document.querySelector('[translate=no]').textContent,'Дата или время')
 c.instance.onUnload();assert.equal(dom.window.document.querySelector('button').textContent,'Theme');assert.equal(dom.window.document.querySelector('select'),null)
 assert.equal(row.textContent,'Date or time')
 assert.equal(row.querySelector('b').textContent,'or')
 c.instance.onLoad();await tick();assert.equal(dom.window.document.querySelector('select').value,'ru');c.instance.onUnload();dom.window.close();console.log('Plugin lifecycle and language switching passed')
 const other=new JSDOM('<aside class="settings-dialog-nav"><div class="settings-dialog-nav-search"></div><div class="settings-dialog-nav-scroll"><button>Theme</button><button>Search</button></div></aside>',{url:'https://example.test',runScripts:'outside-only'})
 const ctx=other.getInternalVMContext();ctx.AppPlugin=class {}
 const code=fs.readFileSync('plugin.js','utf8').replace(/^const thymerI18nData = (.*);$/m,(_,json)=>{const data=JSON.parse(json);data.names.fr='Français';data.catalogs.fr={editor:{Theme:'Thème'},desktop:{},extra:{'Interface language':'Langue'},templates:{editor:{},desktop:{}}};return 'const thymerI18nData = '+JSON.stringify(data)+';'})
 vm.runInContext(code+';globalThis.instance=new Plugin()',ctx);ctx.instance.onLoad();await tick()
 const pick=other.window.document.querySelector('select');pick.value='fr';pick.dispatchEvent(new other.window.Event('change',{bubbles:true}));await tick()
 assert.equal(other.window.document.querySelector('button').textContent,'Thème');assert.equal(other.window.document.querySelectorAll('button')[1].textContent,'Search')
 ctx.instance.onUnload();ctx.instance.onLoad();await tick();assert.equal(other.window.document.querySelector('select').value,'fr');ctx.instance.onUnload();other.window.close()
 console.log('Additional locale, fallback and persistence passed')
})().catch(e=>{console.error(e);process.exitCode=1})

