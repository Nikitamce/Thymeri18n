const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('fs')
const dom=new JSDOM('<body></body>',{url:'https://example.org',runScripts:'outside-only'})
const w=dom.window
w.AppPlugin=class {}
w.HTMLDialogElement.prototype.showModal=function(){}
w.HTMLDialogElement.prototype.close=function(){}
w.HTMLImageElement.prototype.decode=async()=>{}
w.URL.createObjectURL=()=>'blob:test'
w.URL.revokeObjectURL=()=>{}
const plugin=w.eval(fs.readFileSync(__dirname+'/plugin.js','utf8')+'; new Plugin()')
let writes=[],requests=0,deleted=false
const record={guid:'page',getLineItems:async()=>[],insertFromHTML:async html=>{writes.push(html);return true},createLineItem:async()=>({setBlob:async()=>true,delete:async()=>{deleted=true}})}
plugin.ui={getActivePanel:()=>({getActiveRecord:()=>record}),addCommandPaletteCommand(){}}
plugin.data={uploadBlob:async()=>({guid:'photo',fileName:'page.png',fileSize:4})}
assert.doesNotThrow(()=>plugin.onUnload())
assert.doesNotThrow(()=>plugin.onUnload())
plugin.onLoad()
for(const x of ['javascript:alert(1)','http://localhost','https://user:pass@example.com','127.0.0.1','file:///etc','http://[::1]'])assert.throws(()=>plugin.address(x,true))
const tick=()=>new Promise(r=>setImmediate(r))
;(async()=>{
 plugin.open()
 const f=plugin.dialog.querySelector('form')
 f.elements.site.value='example.com'
 f.elements.caption.value='<script>unsafe</script>'
 f.requestSubmit()
 await tick()
 assert(writes[0].includes('&lt;script&gt;'))
 plugin.open()
 const d=plugin.dialog,form=d.querySelector('form')
 form.elements.site.value='example.com'
 form.elements.shot.click()
 plugin.capture=async()=>{requests++;return new w.Blob(['test'],{type:'image/png'})}
 assert.equal(requests,0)
 d.querySelector('[data-load]').click()
 await tick()
 assert.equal(requests,1)
 const originalCreate=record.createLineItem
 let saved
 record.createLineItem=async(parent,after,type,segments)=>{
   assert.equal(type,'text')
   assert.equal(segments[0].text.link,'https://example.com/')
   return {setMetaProperties:async props=>{saved=props;return true}}
 }
 form.requestSubmit()
 await tick()
 assert.equal(writes.length,1)
 assert.equal(saved.fileguid,'photo')
 assert.equal(plugin.cache.size,1)
 plugin.onUnload()
 plugin.onLoad()
 record.getLineItems=async()=>[{props:saved}]
 plugin.data.getBlobFromPropertyFileValue=async({guid})=>guid==='photo'?{fileSize:4,contentType:'image/png',download:async()=>new ArrayBuffer(4)}:null
 const a=w.document.createElement('a')
 a.href=saved.webscren_url
 w.document.body.append(a)
 a.dispatchEvent(new w.Event('pointerover',{bubbles:true}))
 await new Promise(resolve=>setTimeout(resolve,400))
 assert(plugin.hover)
 assert.equal(requests,1)
 record.getLineItems=async()=>[]
 record.createLineItem=originalCreate
 record.insertFromHTML=async()=>false
 await assert.rejects(plugin.insert(record,'https://example.com','',new w.Blob(),plugin.life.signal))
 assert(deleted)
 plugin.open()
 const next=plugin.dialog
 next.querySelector('[name=site]').value='example.com'
 next.querySelector('[name=shot]').click()
 let canceled=false
 plugin.capture=(_,s)=>new Promise(resolve=>s.addEventListener('abort',()=>{canceled=true;resolve(null)}))
 next.querySelector('[data-load]').click()
 next.querySelector('[data-cancel]').click()
 await tick()
 assert(canceled)
 plugin.onUnload()
 assert.equal(plugin.cache.size,0)
 assert.equal(w.document.querySelector('dialog'),null)
 console.log('OK: URL, link, consent, image, rollback, cancel, unload')
})().catch(err=>{console.error(err);process.exitCode=1})
