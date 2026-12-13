const {JSDOM}=require('jsdom')
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const tick=()=>new Promise(r=>setImmediate(r))
;(async()=>{
 const dom=new JSDOM('<aside class="settings-dialog-nav"><div class="settings-dialog-nav-title">Settings</div><div class="settings-dialog-nav-search"></div><div class="settings-dialog-nav-scroll"><button>Theme</button></div></aside><div contenteditable="true">Settings</div>',{url:'https://example.test',runScripts:'outside-only'})
 const c=dom.getInternalVMContext();c.AppPlugin=class {};vm.runInContext(fs.readFileSync('plugin.js','utf8')+';globalThis.instance=new Plugin()',c)
 c.instance.onLoad();await tick()
 let sel=dom.window.document.querySelector('select');assert.equal(sel.value,'en');sel.value='ru';sel.dispatchEvent(new dom.window.Event('change',{bubbles:true}));await tick()
 assert.equal(dom.window.document.querySelector('button').textContent,'Тема');assert.equal(dom.window.document.querySelector('[contenteditable]').textContent,'Settings')
 c.instance.onUnload();assert.equal(dom.window.document.querySelector('button').textContent,'Theme');assert.equal(dom.window.document.querySelector('select'),null)
 c.instance.onLoad();await tick();assert.equal(dom.window.document.querySelector('select').value,'ru');c.instance.onUnload();dom.window.close();console.log('Plugin lifecycle and language switching passed')
})().catch(e=>{console.error(e);process.exitCode=1})

