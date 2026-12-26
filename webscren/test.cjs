// Load what Thymer installs, not a second copy of the implementation.
const {JSDOM} = require('jsdom')
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const manifest = require('./thymer-plugin.json')
const source = fs.readFileSync(__dirname + '/' + manifest.files.js, 'utf8')
const href = 'https://example.com/'
const png = Uint8Array.from([137,80,78,71,13,10,26,10])
const tick = () => new Promise(resolve => setImmediate(resolve))

function fixture(t) {
  const {window:w} = new JSDOM('<main></main>', {url:'https://example.org/',runScripts:'outside-only'})
  const doc = w.document, root = doc.querySelector('main')
  const commands = [], sent = [], writes = [], downloads = [], uploads = [], revoked = [], items = []
  w.AppPlugin = class {}
  w.HTMLDialogElement.prototype.showModal = function() { this.open = true }
  w.HTMLDialogElement.prototype.close = function() { this.open = false }
  // jsdom has no image decoder. Actual pixels are checked separately in Chromium.
  w.HTMLImageElement.prototype.decode = async function() {
    Object.defineProperties(this, {naturalWidth:{value:1200,configurable:true}, naturalHeight:{value:720,configurable:true}})
  }
  // jsdom has no 2D canvas either. Tests that read pixels install their own.
  w.HTMLCanvasElement.prototype.getContext = () => null
  let serial = 0
  w.URL.createObjectURL = () => 'blob:' + (++serial)
  w.URL.revokeObjectURL = url => revoked.push(url)
  const picture = () => new w.Blob([png], {type:'image/png'})
  w.fetch = async (url, opts) => { sent.push({url,opts}); return {ok:true,blob:async()=>picture()} }
  const plugin = w.eval(source + '; new Plugin()')
  const record = {
    guid:'page', getLineItems:async () => items,
    insertFromHTML:async html => { writes.push(html); return true },
    createLineItem:async (parent,after,type,segments) => {
      const row = {
        guid:'line' + items.length, type, segments, props:{}, getParent:async()=>record,
        setMetaProperties:async p => { Object.assign(row.props,p); return true },
        setMetaProperty:async (k,v) => { row.props[k] = v; return true },
        setBlob:async file => { row.file = file; return true },
        delete:async () => { items.splice(items.indexOf(row),1); return true }
      }
      items.push(row)
      return row
    }
  }
  const panel = {getActiveRecord:()=>record, getElement:()=>root}
  plugin.ui = {getActivePanel:()=>panel, getPanels:()=>[panel], addCommandPaletteCommand:cmd=>commands.push(cmd)}
  plugin.data = {
    uploadBlob:async file => {
      uploads.push(file)
      return {guid:'photo' + uploads.length,fileName:file.name,fileSize:file.size}
    },
    getBlobFromPropertyFileValue:async ({guid}) => ({
      fileSize:png.length,contentType:'image/png',
      download:async () => { downloads.push(guid); return png.buffer }
    })
  }
  assert.doesNotThrow(()=>plugin.onUnload())
  assert.doesNotThrow(()=>plugin.onUnload())
  plugin.onLoad()
  t.after(() => { plugin.onUnload(); w.close() })
  const add = (guid, caption, fileguid, width=300) => {
    const row = {
      guid, props:fileguid ? {fileguid, webscren_url:href, webscren_size:width} : {},
      segments:[{type:'linkobj', text:{link:href, title:caption}}],
      setMetaProperty:async (key,val) => { row.props[key] = val; return true }
    }
    const a = doc.createElement('a')
    a.href = href
    a.textContent = caption
    root.append(a)
    items.push(row)
    return a
  }
  const open = () => {
    commands[0].onSelected()
    const form = plugin.dialog.querySelector('form')
    form.elements.site.value = 'example.com'
    return form
  }
  return {plugin,w,doc,root,record,panel,picture,commands,add,open,sent,writes,uploads,downloads,revoked,items}
}

test('manifest points to the global plugin and both palette commands', t => {
  const {commands} = fixture(t)
  const config = require('./' + manifest.files.config)
  assert.equal(manifest.id, 'nikitamce.website-screenshot')
  assert.equal(manifest.type,'global')
  assert.match(manifest.version,/^\d+\.\d+\.\d+$/)
  assert.equal(config.name,manifest.name)
  assert.deepEqual(commands.map(c=>c.label.split(' ·')[0]), ['Insert Website (Link or Screenshot)','Website Screenshots'])
})

test('remote capture permits public HTTP(S), not local addresses, credentials or fragments', t => {
  const {plugin} = fixture(t)
  for (const raw of ['javascript:1','javascript:alert(1)','http://localhost','https://user:pass@example.com',
    '127.0.0.1','file:///etc','http://[::1]','https://a.local','https://a.lan','example.com:9000','example.com/#test'])
    assert.throws(()=>plugin.address(raw,true), raw)
  assert.equal(plugin.address('example.com', true),href)
  assert.equal(plugin.address('localhost:9000/page#anchor', false),'https://localhost:9000/page#anchor')
})

test('capture asks for the chosen height, fresh copies on request, and remembers the height', async t => {
  const {plugin,open,sent,w} = fixture(t)
  const base = 'https://image.thum.io/get/noanimate/width/1200/'
  assert.equal(plugin.captureURL(href), base + 'crop/750/' + href)
  assert.equal(plugin.captureURL(href, {crop:'1200', fresh:true}), base + 'crop/1200/maxAge/1/' + href)
  assert.equal(plugin.captureURL(href, {crop:'99999'}), base + 'crop/750/' + href)
  const form = open()
  const {shot,crop,fresh} = form.elements
  shot.click()
  assert.equal(crop.value,'750')
  crop.value = '675'
  crop.onchange()
  fresh.click()
  form.querySelector('[data-load]').click()
  await tick()
  assert.equal(sent[0].url, base + 'crop/675/maxAge/1/' + href)
  assert.equal(w.localStorage.getItem('thymer_capture_crop'),'675')
  plugin.onUnload()
  plugin.onLoad()
  assert.equal(plugin.crop,675)
})

test('ordinary link escapes HTML, without a network request or upload', async t => {
  const {open,writes,sent,uploads} = fixture(t)
  const form = open()
  form.elements.caption.value = '<script>unsafe</script>'
  form.requestSubmit()
  await tick()
  assert.match(writes[0],/&lt;script&gt;/)
  assert.equal(sent.length+uploads.length,0)
})

test('explicit consent, one remote request, saved width and hover-only metadata', async t => {
  const {open,items,writes,sent,plugin,w} = fixture(t)
  const form = open()
  form.elements.site.value = 'example.com/?q=test'
  form.elements.shot.click()
  form.requestSubmit()
  assert.equal(sent.length,0)
  assert.equal(items.length,0)
  form.querySelector('[data-load]').click()
  await tick()
  assert.equal(sent.length,1)
  assert.equal(sent[0].url, 'https://image.thum.io/get/noanimate/width/1200/crop/750/'+href+'?q=test')
  assert.equal(sent[0].opts.credentials,'omit')
  assert.equal(sent[0].opts.referrerPolicy,'no-referrer')
  assert.equal(sent[0].opts.redirect,'error')
  form.elements.size.value = 510
  form.elements.remember.click()
  form.requestSubmit()
  await tick()
  assert.equal(writes.length,0)
  assert.equal(items[0].type,'text')
  assert.equal(items[0].segments[0].text.link,href+'?q=test')
  assert.equal(items[0].props.fileguid,'photo1')
  assert.equal(items[0].props.webscren_size,510)
  assert.equal(w.localStorage.getItem('thymer_preview_size'),'510')
  assert(plugin.cache.has('photo1'))
  assert(!plugin.dialog)
})

test('editing the URL or cancelling invalidates pending requests and stale pictures', async t => {
  const {plugin,open,picture,w,items} = fixture(t)
  const form = open()
  form.elements.shot.click()
  let cancelled = 0
  plugin.capture = (_,signal)=>new Promise(resolve=>signal.addEventListener('abort',()=>{cancelled++;resolve(picture())}))
  form.querySelector('[data-load]').click()
  form.elements.site.value = 'example.net'
  form.elements.site.dispatchEvent(new w.Event('input'))
  await tick()
  assert.equal(cancelled,1)
  assert(form.querySelector('[type=submit]').disabled)
  form.querySelector('[data-load]').click()
  form.querySelector('[data-cancel]').click()
  await tick()
  assert.equal(cancelled,2)
  assert.equal(items.length,0)
  assert.equal(plugin.dialog,null)
})

test('local PNG works with an internal link and never calls Thum.io', async t => {
  const {open,picture,items,sent,uploads} = fixture(t)
  const form = open()
  const {source,file,shot,site} = form.elements
  shot.click()
  source.value = 'local'
  source.onchange()
  Object.defineProperty(file,'files',{value:[picture()]})
  file.onchange()
  await tick()
  site.value = 'http://localhost:3000/#work'
  site.oninput()
  form.requestSubmit()
  await tick()
  assert.equal(sent.length,0)
  assert.equal(uploads.length,1)
  assert.equal(items[0].props.webscren_url, site.value)
})

test('unsupported, mislabeled and oversized images are not accepted', async t => {
  const {plugin,w} = fixture(t)
  for (const blob of [new w.Blob(['text'],{type:'text/html'}), new w.Blob(['text'],{type:'image/png'}),
    new w.Blob([png],{type:'image/jpeg'}), {size:8388609,type:'image/png'}])
    await assert.rejects(plugin.decode(blob,new w.Image(),()=>true))
})

test('presets, keyboard movement, reset and scaling stay in source pixels', async t => {
  const {open,w} = fixture(t)
  const form = open()
  form.elements.shot.click()
  form.querySelector('[data-load]').click()
  await tick()
  const {aspect,scale} = form.elements
  const pixels = () => form.querySelector('[data-pixels]').textContent
  for (const [i,expected] of [[2,'1200 × 675 px'],[3,'960 × 720 px'],[4,'720 × 720 px'],[1,'900 × 540 px'],[0,'1200 × 720 px']]) {
    aspect.selectedIndex = i
    aspect.onchange()
    assert.equal(pixels(),expected)
  }
  aspect.selectedIndex = 4
  aspect.onchange()
  scale.value = 50
  scale.oninput()
  assert.equal(pixels(),'360 × 360 px')
  const left = () => parseFloat(form.querySelector('[data-frame]').style.left)
  const before = left()
  form.querySelector('[data-stage]').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true}))
  assert(Math.abs(left() - before - 10/1200*100)<1e-3)
})

test('presets start at the top of a page screenshot, free selection stays centred', async t => {
  const {open} = fixture(t)
  const form = open()
  form.elements.shot.click()
  form.querySelector('[data-load]').click()
  await tick()
  const {aspect} = form.elements
  const frame = form.querySelector('[data-frame]')
  for (const [value, top, left] of [['16:9','0%',0],['1:1','0%',(1200-720)/2/1200*100],['free',(720-540)/2/720*100+'%',(1200-900)/2/1200*100]]) {
    aspect.value = value
    aspect.onchange()
    assert.equal(frame.style.top, String(top).endsWith('%') ? top : top + '%')
    assert(Math.abs(parseFloat(frame.style.left) - left) < 1e-3, value)
  }
})

test('drawing and every corner handle keep a preset ratio; free drawing and Alt + arrows resize', async t => {
  const {open} = fixture(t)
  const form = open()
  form.elements.shot.click()
  form.querySelector('[data-load]').click()
  await tick()
  const {aspect} = form.elements
  const stage = form.querySelector('[data-stage]'), frame = form.querySelector('[data-frame]')
  stage.querySelector('img').getBoundingClientRect = () => ({left:0, top:0, width:1200, height:720})
  const pixels = () => form.querySelector('[data-pixels]').textContent
  const ev = (x, y, target = stage, extra = {}) => ({button:0, pointerId:1, clientX:x, clientY:y, target, preventDefault(){}, ...extra})
  const drag = (from, to, target) => {
    stage.onpointerdown(ev(...from, target))
    stage.onpointermove(ev(...to, target))
    stage.onpointerup(ev(...to, target))
  }
  aspect.value = '16:9'
  aspect.onchange()
  drag([100,100],[500,200])
  assert.equal(pixels(),'400 × 225 px')
  assert.equal(aspect.value,'16:9')
  drag([0,0],[300,200], frame.querySelector('[data-resize=nw]'))
  assert.equal(pixels(),'222 × 125 px')
  assert(Math.abs(parseFloat(frame.style.left) - 278/1200*100) < 1e-3)
  drag([0,0],[1100,700], frame.querySelector('[data-resize=se]'))
  assert.equal(pixels(),'889 × 500 px')
  // A click outside the frame moves it there without changing its size.
  stage.onpointerdown(ev(600,360))
  stage.onpointerup(ev(600,360))
  assert.equal(pixels(),'889 × 500 px')
  assert(Math.abs(parseFloat(frame.style.left) - 156/1200*100) < 1e-3)
  aspect.value = 'full'
  aspect.onchange()
  drag([10,20],[310,420])
  assert.equal(aspect.value,'free')
  assert.equal(pixels(),'300 × 400 px')
  const key = (k, mods = {}) => stage.dispatchEvent(new form.ownerDocument.defaultView.KeyboardEvent('keydown',{key:k, ...mods}))
  key('ArrowRight',{altKey:true})
  key('ArrowDown',{altKey:true, shiftKey:true})
  assert.equal(pixels(),'301 × 410 px')
})

test('content box trims empty margins and leaves pages without margins alone', async t => {
  const {plugin,open,w} = fixture(t)
  const W = 100, H = 60
  const pixels = (fill) => {
    const data = new Uint8ClampedArray(W * H * 4)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const v = fill(i, j) ? 0 : 255, o = (j * W + i) * 4
      data[o] = data[o+1] = data[o+2] = v
      data[o+3] = 255
    }
    return data
  }
  let data = pixels((i, j) => i >= 20 && i < 60 && j >= 10 && j < 30)
  w.HTMLCanvasElement.prototype.getContext = () => ({drawImage(){}, getImageData:() => ({data})})
  assert.deepEqual({...plugin.contentBox({}, {x:0, y:0, w:W, h:H})}, {x:12, y:2, w:56, h:36})
  assert.deepEqual({...plugin.contentBox({}, {x:100, y:50, w:W, h:H})}, {x:112, y:52, w:56, h:36})
  data = pixels(() => false)
  assert.equal(plugin.contentBox({}, {x:0, y:0, w:W, h:H}), null)
  data = pixels((i, j) => (i + j) % 2)
  assert.equal(plugin.contentBox({}, {x:0, y:0, w:W, h:H}), null)
  // In the dialog: the full 1200 × 720 picture maps through the 480 px sample.
  w.HTMLCanvasElement.prototype.getContext = () => ({drawImage(){}, getImageData:(x, y, cw, ch) => {
    const data = new Uint8ClampedArray(cw * ch * 4).fill(255)
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++)
      if (i >= cw * .2 && i < cw * .6 && j >= ch / 6 && j < ch / 2) data.fill(0, (j * cw + i) * 4, (j * cw + i) * 4 + 3)
    return {data}
  }})
  const form = open()
  form.elements.shot.click()
  form.querySelector('[data-load]').click()
  await tick()
  assert.match(form.querySelector('[role=status]').textContent,/пустые поля/)
  form.querySelector('[data-trim]').click()
  assert.equal(form.elements.aspect.value,'free')
  assert.equal(form.querySelector('[data-pixels]').textContent,'496 × 256 px')
})

test('pasting a picture uses it as a local file without Thum.io; text paste is untouched', async t => {
  const {open,picture,w,sent,uploads,items} = fixture(t)
  const form = open()
  const dialog = form.closest('dialog')
  const paste = files => {
    const e = new w.Event('paste', {bubbles:true, cancelable:true})
    Object.defineProperty(e, 'clipboardData', {value:{files}})
    dialog.dispatchEvent(e)
    return e
  }
  assert(!paste([]).defaultPrevented)
  assert(!form.elements.shot.checked)
  assert(paste([new w.File([png], 'shot.png', {type:'image/png'})]).defaultPrevented)
  await tick()
  assert(form.elements.shot.checked)
  assert.equal(form.elements.source.value,'local')
  assert(!form.querySelector('[type=submit]').disabled)
  form.requestSubmit()
  await tick()
  assert.equal(sent.length,0)
  assert.equal(uploads.length,1)
  assert.equal(items[0].props.fileguid,'photo1')
})

test('each duplicate URL follows its own line; ordinary links stay ordinary', t => {
  const {plugin,add,root,items} = fixture(t)
  const a = add('1','Снимок','old'), plain = add('2','Снимок'), b = add('3','Снимок','new')
  const match = node => plugin.matchPreview(node,root,items)?.fileguid
  assert.deepEqual([match(a),match(plain),match(b)],['old',undefined,'new'])
  plain.remove()
  assert.equal(match(b),undefined) // incomplete DOM order is ambiguous
  b.dataset.lineGuid = '3'
  assert.equal(match(b),'new')
  b.dataset.lineGuid = '2'
  assert.equal(match(b),undefined)
  b.dataset.lineGuid = 'unrelated'
  assert.equal(match(b),undefined)
})

test('unique labels handle folded rows and changed URLs do not reuse old metadata', t => {
  const {plugin,root,items,add} = fixture(t)
  const a = add('a','Версия 1','one')
  add('b','Версия 2','two').remove()
  assert.equal(plugin.matchPreview(a,root,items).fileguid,'one')
  items[0].segments[0].text.link = 'https://example.org/changed'
  assert(!plugin.matchPreview(a,root,items))
})

test('hover after reload reads legacy metadata only from Thymer, then uses the cache', async t => {
  const {plugin,add,w,items,sent,downloads} = fixture(t)
  const a = add('a','Старая ссылка','older')
  delete items[0].segments
  plugin.onUnload()
  plugin.onLoad()
  a.dispatchEvent(new w.Event('pointerover',{bubbles:true}))
  await new Promise(resolve=>setTimeout(resolve,350))
  assert(plugin.hover)
  a.dispatchEvent(new w.Event('pointerout',{bubbles:true}))
  assert(!plugin.hover)
  plugin.ticket = a
  await plugin.showPreview(a)
  assert(plugin.hover)
  // 1200 × 720 at the stored 300 px width keeps its proportions exactly.
  assert.deepEqual([plugin.hover.style.width, plugin.hover.style.height], ['300px','180px'])
  assert.deepEqual({...plugin.fitBox(1200, 2400, 300, 200)}, {width:100, height:200})
  assert.equal(sent.length,0)
  assert.deepEqual(downloads,['older'])
})

test('a late attachment download cannot overwrite another preview or survive unloading', async t => {
  const {plugin,add} = fixture(t)
  const a = add('a','Первый','a'), b = add('b','Второй','b')
  let finish
  const original = plugin.data.getBlobFromPropertyFileValue
  plugin.data.getBlobFromPropertyFileValue = async args => {
    const file = await original(args)
    if (args.guid === 'a') file.download = () => new Promise(resolve=>{finish=resolve})
    return file
  }
  plugin.ticket = a
  const slow = plugin.showPreview(a)
  await tick()
  plugin.hide()
  plugin.ticket = b
  await plugin.showPreview(b)
  finish(png.buffer)
  await slow
  assert(!plugin.cache.has('a'))
  assert.equal(plugin.hover.src,plugin.cache.get('b'))
  plugin.onUnload()
  assert(!plugin.hover)
  assert.equal(plugin.cache.size,0)
})

test('split view resolves the containing panel, not the active panel', async t => {
  const {plugin,panel,doc,add,downloads} = fixture(t)
  const a = add('a','Снимок','wrong-panel')
  const root = doc.createElement('section')
  doc.body.append(root)
  root.append(a)
  const other = {guid:'other', getLineItems:async()=>[{props:{fileguid:'right',webscren_url:href}}]}
  plugin.ui.getPanels = () => [panel,{getElement:()=>root,getActiveRecord:()=>other}]
  plugin.ticket = a
  await plugin.showPreview(a)
  assert.deepEqual(downloads,['right'])
})

test('stored thumbnail chooser updates just one width, not the file or a changed line', async t => {
  const {plugin,commands,items,add,sent,uploads} = fixture(t)
  add('1','Дубль','a')
  add('2','Дубль','b')
  await commands[1].onSelected()
  const form = plugin.dialog.querySelector('form')
  const {entry,size} = form.elements
  entry.selectedIndex = 1
  await entry.onchange()
  size.value = 470
  size.oninput()
  form.requestSubmit()
  await tick()
  assert.deepEqual(items.map(i=>i.props.webscren_size),[300,470])
  items[1].props.fileguid = 'changed'
  size.value = 550
  size.oninput()
  form.requestSubmit()
  await tick()
  assert.match(form.querySelector('[role=status]').textContent,/изменили/)
  assert.equal(items[1].props.webscren_size,470)
  assert.equal(sent.length+uploads.length,0)
})

test('failed inline insertion and failed attachment metadata both roll back', async t => {
  const {plugin,record,items,picture} = fixture(t)
  record.insertFromHTML = async () => false
  await assert.rejects(plugin.insert(record,href,'',picture(),plugin.life.signal), /не смог вставить/)
  assert.equal(items.length,0)
  const create = record.createLineItem
  record.createLineItem = async (...args) => {
    const item = await create(...args)
    item.setMetaProperties = async () => false
    return item
  }
  await assert.rejects(plugin.insert(record,href,'',picture(),plugin.life.signal,350), /сохранить снимок/)
  assert.equal(items.length,0)
})

test('a panel change during upload stops before creating a line', async t => {
  const {plugin,panel,record,picture,items} = fixture(t)
  plugin.data.uploadBlob = async () => {
    panel.getActiveRecord = () => ({guid:'other'})
    return {guid:'upload'}
  }
  await assert.rejects(plugin.insert(record,href,'',picture(),plugin.life.signal,350), /Страница изменилась/)
  assert.equal(items.length,0)
})

test('bounded cache revokes evicted URLs and works on repeated unload', t => {
  const {plugin,revoked} = fixture(t)
  for (let i=0;i<11;i++) plugin.cacheImage('guid'+i,'blob:'+i)
  assert.equal(plugin.cache.size,10)
  assert.deepEqual(revoked,['blob:0'])
  plugin.onUnload()
  plugin.onUnload()
  assert.equal(new Set(revoked).size,11)
})
