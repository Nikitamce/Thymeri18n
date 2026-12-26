class Plugin extends AppPlugin {
  onLoad() {
    this.life = new AbortController()
    this.cache = new Map()
    this.size = 300
    this.crop = 750
    try {
      const n = Number(localStorage.getItem('thymer_preview_size'))
      if (n >= 180 && n <= 800) this.size = n
      const c = Number(localStorage.getItem('thymer_capture_crop'))
      if (this.cropHeights.includes(c)) this.crop = c
    } catch {}
    this.ui.addCommandPaletteCommand({
      label: 'Insert Website (Link or Screenshot) · Ссылка или скриншот',
      icon: 'ti-camera', onSelected: () => this.open()
    })
    this.ui.addCommandPaletteCommand({
      label: 'Website Screenshots · Снимки на странице',
      icon: 'ti-photo', onSelected: () => this.browse()
    })

    const listen = (type, fn) => document.addEventListener(type, fn, {capture:true, signal:this.life.signal})
    const link = node => node?.closest?.('a[href]')
    for (const type of ['pointerover', 'focusin']) {
      listen(type, e => {
        const a = link(e.target)
        if (!a || this.dialog || e.pointerType === 'touch' || link(e.relatedTarget) === a) return
        this.hide()
        if (!/^https?:$/.test(a.protocol)) return
        this.ticket = a
        this.timer = setTimeout(() => this.showPreview(a).catch(() => {}), 250)
      })
    }
    for (const type of ['pointerout', 'focusout']) {
      listen(type, e => {
        if (link(e.target) === this.ticket && link(e.relatedTarget) !== this.ticket) this.hide()
      })
    }
    for (const type of ['scroll', 'pointerdown', 'keydown']) listen(type, () => this.hide())
    window.addEventListener('resize', () => this.hide(), {signal:this.life.signal})
  }

  hide() {
    clearTimeout(this.timer)
    this.ticket = this.preview = null
    this.hover?.remove()
    this.hover = null
  }

  // A panel under the pointer need not be the focused one in a split workspace.
  context(a) {
    const active = this.ui.getActivePanel()
    const panels = this.ui.getPanels?.() || []
    const panel = panels.find(p => p.getElement?.()?.contains(a)) || active
    const root = panel?.getElement?.() || document
    if (!root.contains(a)) return null
    const record = panel?.getActiveRecord()
    return record?.guid ? {root, record} : null
  }

  linkURL(value) {
    if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return null
    try { return new URL(value).href } catch { return null }
  }

  // Keep plain links in the candidate list. Otherwise an ordinary link could
  // borrow an image from a different line that happens to use the same URL.
  links(items, href) {
    const matches = []
    for (const item of items) {
      const props = item.props
      const saved = props?.fileguid && this.linkURL(props.webscren_url) === href ? props : null
      if (!Array.isArray(item.segments)) {
        if (saved) matches.push({item, saved, label:''})
        continue
      }
      for (const {type, text} of item.segments) {
        const url = type === 'linkobj' ? text?.link : type === 'link' ? text : null
        if (url === href || this.linkURL(url) === href) {
          matches.push({item, saved, label:type === 'linkobj' ? text.title : text})
        }
      }
    }
    return matches
  }

  matchPreview(a, root, items) {
    const matches = this.links(items, a.href)
    if (!matches.some(m => m.saved)) return null

    // DOM attributes are optional hints, never a reason to fetch another page.
    for (let node = a; node && node !== root; node = node.parentElement) {
      const id = node.dataset?.lineGuid || node.dataset?.lineItemGuid || node.dataset?.itemGuid
      const guid = id || node.dataset?.guid
      if (!guid) continue
      const item = items.find(row => row.guid === guid)
      if (item) return matches.find(m => m.item === item)?.saved || null
      if (id) return null
    }

    const clean = text => String(text || '').replace(/\s+/g,' ').trim()
    const sameLabel = (match, el) => clean(match.label) === clean(el.textContent)
    const byLabel = matches.filter(m => sameLabel(m, a))
    const visible = Array.from(root.querySelectorAll('a[href]')).filter(el => el.href === a.href)
    if (byLabel.length === 1 && clean(a.textContent) &&
        visible.filter(el => sameLabel(byLabel[0], el)).length === 1) return byLabel[0].saved

    // Identical captions: follow document order only for a complete set.
    // A folded outline or a partially rendered page must not shift the index.
    if (visible.length !== matches.length) return null
    if (matches.length === 1 && !matches[0].label) return matches[0].saved
    if (!matches.every((m, i) => sameLabel(m, visible[i]))) return null
    return matches[visible.indexOf(a)]?.saved || null
  }

  previewWidth(value) { return Math.min(800, Math.max(180, Number(value) || 300)) }

  async showPreview(a) {
    const ctx = this.context(a)
    if (!ctx || this.ticket !== a) return
    const {root, record} = ctx
    const href = a.href
    const token = this.preview = {}
    const current = () => this.preview === token && a.href === href && a.isConnected && root.contains(a) &&
      this.context(a)?.record.guid === record.guid
    const items = await record.getLineItems(false)
    if (!current()) return
    const props = this.matchPreview(a, root, items)
    if (!props) return
    const guid = props.fileguid
    const src = await this.previewSource(guid, current)
    if (!src || !current() || this.matchPreview(a, root, items)?.fileguid !== guid) return

    const img = document.createElement('img')
    img.alt = 'Снимок страницы'
    img.src = src
    // Measure before showing. Sizing the box first and fixing it on load
    // briefly drew a letterboxed, misplaced frame around tall or wide shots.
    try { await img.decode() } catch { return }
    if (!current() || this.ticket !== a) return
    const rect = a.getBoundingClientRect()
    const below = innerHeight - rect.bottom >= rect.top
    const space = (below ? innerHeight - rect.bottom : rect.top) - 14
    if (space < 32) return
    const {width, height} = this.fitBox(img.naturalWidth, img.naturalHeight,
      Math.min(this.previewWidth(props.webscren_size), innerWidth - 16), Math.min(space, innerHeight * .55))
    img.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;border-radius:8px;' +
      'box-shadow:0 4px 18px #0006;background:Canvas;max-width:none;max-height:none'
    img.style.width = width + 'px'
    img.style.height = height + 'px'
    img.style.left = Math.max(8, Math.min(rect.left, innerWidth - width - 8)) + 'px'
    if (below) img.style.top = rect.bottom + 6 + 'px'
    else img.style.bottom = innerHeight - rect.top + 6 + 'px'
    this.hover?.remove()
    document.body.append(img)
    this.hover = img
  }

  // Largest size with the image's own proportions inside maxWidth × maxHeight.
  fitBox(naturalWidth, naturalHeight, maxWidth, maxHeight) {
    if (!naturalWidth || !naturalHeight) return {width:Math.round(maxWidth), height:Math.round(maxHeight)}
    const k = Math.min(maxWidth / naturalWidth, maxHeight / naturalHeight)
    return {width:Math.max(1, Math.round(naturalWidth * k)), height:Math.max(1, Math.round(naturalHeight * k))}
  }

  // Cache only the decoded attachment by GUID, not URL, caption or width.
  async previewSource(guid, current) {
    if (this.cache.has(guid)) {
      const src = this.cache.get(guid)
      this.cache.delete(guid)
      this.cache.set(guid, src)
      return src
    }
    const file = await this.data.getBlobFromPropertyFileValue({guid})
    if (!file || !current() || file.fileSize > 8388608 || !/^image\/(png|jpeg)$/.test(file.contentType)) return
    const bytes = await file.download()
    if (!current() || !bytes?.byteLength || bytes.byteLength > 8388608) return
    const blob = new Blob([bytes], {type:file.contentType})
    const src = await this.decode(blob, new Image(), current)
    if (!src) return
    if (!current()) { URL.revokeObjectURL(src); return }
    this.cacheImage(guid, src)
    return src
  }

  cacheImage(guid, src) {
    if (this.cache.has(guid)) {
      URL.revokeObjectURL(this.cache.get(guid))
      this.cache.delete(guid)
    }
    this.cache.set(guid, src)
    if (this.cache.size > 10) {
      const oldest = this.cache.keys().next().value
      URL.revokeObjectURL(this.cache.get(oldest))
      this.cache.delete(oldest)
    }
  }

  onUnload() {
    // Thymer can discard an installation draft before onLoad runs.
    this.life?.abort()
    this.life = null
    this.closeDialog?.()
    this.hide()
    if (this.cache) {
      for (const src of this.cache.values()) URL.revokeObjectURL(src)
      this.cache.clear()
    }
  }

  address(value, external) {
    const raw = value.trim()
    if (!raw || raw.length>2048 || /[\s\\]/.test(raw)) throw Error('Введите адрес сайта без пробелов.')
    let url
    try {
      const explicit = /^[a-z][\w+.-]*:/i.test(raw) && !/^(?:[\w.-]+\.[\w-]+|localhost):\d+(?:[/?#]|$)/i.test(raw)
      url = new URL(explicit ? raw : 'https://' + raw)
    }
    catch { throw Error('Проверьте адрес сайта.') }
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password)
      throw Error('Нужна ссылка HTTP или HTTPS без логина и пароля.')
    const host = url.hostname.replace(/\.$/,'')
    if (external && (!host.includes('.') || /^[\d.]+$/.test(host) ||
        /\.(local|internal|localhost|lan|home|test|invalid|onion)$/i.test(host) || url.port || url.hash))
      throw Error('Для снимка нужен публичный домен без нестандартного порта и фрагмента #.')
    return url.href
  }

  // Thum.io renders a 1200 px wide viewport and by default keeps 1200 px of
  // height, a square that is mostly below the fold. Ask for the chosen height.
  captureURL(href, {crop = 750, fresh = false} = {}) {
    const height = this.cropHeights.includes(Number(crop)) ? Number(crop) : 750
    return 'https://image.thum.io/get/noanimate/width/1200/crop/' + height + '/' + (fresh ? 'maxAge/1/' : '') + href
  }

  get cropHeights() { return [675, 750, 900, 1200] }

  async capture(href, signal, options) {
    const response = await fetch(this.captureURL(href, options), {
      signal:AbortSignal.any([signal,AbortSignal.timeout(30000)]),
      credentials:'omit', referrerPolicy:'no-referrer', redirect:'error'
    })
    if (!response.ok) throw Error('Thum.io вернул ошибку '+response.status+'. Повторите позже.')
    const blob = await response.blob()
    if (!/^image\/(png|jpeg)$/.test(blob.type) || !blob.size || blob.size>8*1024*1024)
      throw Error('Сервис не вернул PNG или JPEG размером до 8 МБ.')
    return blob
  }

  active() { return this.ui.getActivePanel()?.getActiveRecord() }

  async insert(record, href, label, blob, signal, hiddenSize) {
    const check = () => {
      signal.throwIfAborted()
      if (this.active()?.guid !== record.guid) throw Error('Страница изменилась. Откройте команду заново.')
    }
    check()
    let file
    if (blob) {
      file = await this.data.uploadBlob(new File([blob],new URL(href).hostname+(blob.type==='image/png'?'.png':'.jpg'),{type:blob.type}))
      check()
      if (!file?.guid) throw Error('Не удалось загрузить изображение в Thymer.')
    }
    const items = await record.getLineItems(false)
    const visited = new Set()
    let after = items.at(-1) || null
    while (after) {
      if (visited.has(after.guid)) throw Error('Не удалось определить конец страницы.')
      visited.add(after.guid)
      const parent = await after.getParent()
      if (parent?.guid === record.guid) break
      if (!parent?.getParent || parent.guid === after.guid) throw Error('Не удалось определить конец страницы.')
      after = parent
    }
    check()
    if(file && hiddenSize){
      const segments=[{type:'linkobj',text:{link:href,title:label||href}}]
      const line=await record.createLineItem(null,after,'text',segments,null)
      if(!line)throw Error('Не удалось создать ссылку.')
      try{
        check()
        if(!await line.setMetaProperties({fileguid:file.guid,filename:file.fileName,filesize:file.fileSize,
          webscren_url:href,webscren_size:hiddenSize}))throw Error('Не удалось сохранить снимок.')
      }catch(error){
        if(!await line.delete().catch(()=>false))throw Error('Ссылка осталась без снимка. Проверьте страницу.')
        throw error
      }
      return file.guid
    }
    const anchor = document.createElement('a')
    anchor.href = href
    anchor.textContent = label || href
    let image
    try {
      if (file) {
        image = await record.createLineItem(null,after,'image',null,null)
        check()
        if (!image || !await image.setBlob(file)) throw Error('Не удалось прикрепить снимок.')
      }
      check()
      if (!await record.insertFromHTML(anchor.outerHTML,null,image || after))
        throw Error('Thymer не смог вставить ссылку. Проверьте права на изменение страницы.')
    } catch (error) {
      if (image && !await image.delete().catch(()=>false)) throw Error('Проверьте страницу. Вставка прервалась, но блок изображения остался.')
      throw error
    }
  }

  async decode(blob, img, current) {
    // Metadata alone is not a reliable file type or size check.
    if (!blob?.size || blob.size > 8388608 || !/^image\/(png|jpeg)$/.test(blob.type))
      throw Error('Выберите PNG или JPEG размером до 8 МБ.')
    const bytes = new Uint8Array(await blob.slice(0, 8).arrayBuffer())
    const magic = blob.type === 'image/png' ? [137,80,78,71,13,10,26,10] : [255,216,255]
    if (!magic.every((byte, i) => byte === bytes[i])) throw Error('Файл не соответствует формату PNG или JPEG.')
    if (!current()) return
    const src = URL.createObjectURL(blob)
    try {
      img.src = src
      await img.decode()
      if (!current()) { URL.revokeObjectURL(src); return }
      const {naturalWidth:w, naturalHeight:h} = img
      if (!w || !h || w > 16384 || h > 16384 || w * h > 24000000)
        throw Error('Снимок слишком большой. Используйте до 24 Мп и до 16 384 px по каждой стороне.')
      return src
    } catch (error) {
      URL.revokeObjectURL(src)
      if (error.name === 'EncodingError') throw Error('Не удалось прочитать изображение.')
      throw error
    }
  }

  // Selection is always an integer rectangle in *source* pixels. CSS scale,
  // devicePixelRatio and viewport changes never enter the exported image.
  selection(form, img, status) {
    const {aspect, scale} = form.elements
    const stage = form.querySelector('[data-stage]')
    const frame = form.querySelector('[data-frame]')
    const readout = form.querySelector('[data-pixels]')
    const trim = form.querySelector('[data-trim]')
    const width = img.naturalWidth, height = img.naturalHeight
    const clamp = (n, low, high) => Math.min(high, Math.max(low, Math.round(n)))
    let rect, drag, ratio
    const set = (x, y, w, h) => {
      w = clamp(w, 1, width)
      h = clamp(h, 1, height)
      x = clamp(x, 0, width - w)
      y = clamp(y, 0, height - h)
      rect = {x, y, w, h}
      frame.hidden = aspect.value === 'full'
      Object.assign(frame.style, {
        left:x / width * 100 + '%', top:y / height * 100 + '%',
        width:w / width * 100 + '%', height:h / height * 100 + '%'
      })
      readout.textContent = w + ' × ' + h + ' px'
      form.querySelector('[data-scale]').hidden = frame.hidden
      scale.value = Math.max(w / width, h / height) * 100
    }
    const fit = (r, part) => {
      const w = Math.min(width, height * r) * part
      return {w, h:w / r}
    }
    const ratios = {'16:9':16/9, '4:3':4/3, '1:1':1}
    const locked = () => !!ratios[aspect.value]
    // A page screenshot reads from the top: its header and first screen say
    // what the site is. Vertical crops start there; horizontal ones centre.
    const preset = () => {
      drag = null
      ratio = ratios[aspect.value] || width / height
      const {w,h} = fit(ratio, aspect.value === 'free' ? .75 : 1)
      set((width - w) / 2, aspect.value === 'free' ? (height - h) / 2 : 0, w, h)
    }
    // Rectangle from a fixed corner to the pointer, inside the image and, for
    // a preset, with its exact proportions. Used by drawing and every handle.
    const span = (ax, ay, px, py) => {
      const dx = px - ax, dy = py - ay
      const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1
      const maxW = sx > 0 ? width - ax : ax, maxH = sy > 0 ? height - ay : ay
      let w, h
      if (locked()) {
        w = Math.min(Math.max(Math.abs(dx), Math.abs(dy) * ratio), maxW, maxH * ratio)
        w = Math.max(w, Math.min(8, maxW, maxH * ratio))
        h = w / ratio
      } else {
        w = Math.max(Math.min(Math.abs(dx), maxW), Math.min(8, maxW))
        h = Math.max(Math.min(Math.abs(dy), maxH), Math.min(8, maxH))
        ratio = w / h
      }
      set(sx > 0 ? ax : ax - w, sy > 0 ? ay : ay - h, w, h)
    }
    aspect.value = 'full'
    aspect.onchange = preset
    preset()
    scale.oninput = () => {
      const {x,y,w,h} = rect
      const next = fit(ratio, Number(scale.value) / 100)
      set(x + (w - next.w) / 2, y + (h - next.h) / 2, next.w, next.h)
    }
    const point = e => {
      const box = img.getBoundingClientRect()
      return {
        x:clamp((e.clientX - box.left) * width / box.width, 0, width),
        y:clamp((e.clientY - box.top) * height / box.height, 0, height)
      }
    }
    stage.onpointerdown = e => {
      if (e.button !== 0 || drag || aspect.matches(':disabled')) return
      e.preventDefault()
      stage.focus({preventScroll:true})
      stage.setPointerCapture?.(e.pointerId)
      const p = point(e)
      const corner = e.target.getAttribute?.('data-resize')
      const mode = corner ? 'resize' : frame.contains(e.target) && !frame.hidden ? 'move' : 'draw'
      const {x,y,w,h} = rect
      // The corner opposite the grabbed one stays where it is.
      const anchor = corner ? {x:corner.includes('w') ? x + w : x, y:corner.includes('n') ? y + h : y} : p
      drag = {id:e.pointerId, mode, start:p, from:rect, anchor, moved:false}
    }
    stage.onpointermove = e => {
      if (drag?.id !== e.pointerId || aspect.matches(':disabled')) return
      const p = point(e)
      const {mode, start, anchor, from:{x,y,w,h}} = drag
      const dx = p.x - start.x, dy = p.y - start.y
      if (mode === 'move') set(x + dx, y + dy, w, h)
      else if (mode === 'resize') span(anchor.x, anchor.y, p.x, p.y)
      else {
        if (!drag.moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return
        drag.moved = true
        if (!locked()) aspect.value = 'free'
        span(anchor.x, anchor.y, p.x, p.y)
      }
    }
    stage.onpointerup = e => {
      // A click outside a preset frame moves the frame there.
      if (drag?.id === e.pointerId && drag.mode === 'draw' && !drag.moved && locked())
        set(drag.start.x - rect.w/2, drag.start.y - rect.h/2, rect.w, rect.h)
      if (drag?.id === e.pointerId) drag = null
    }
    stage.onlostpointercapture = stage.onpointercancel = e => {
      if (drag?.id === e.pointerId) drag = null
    }
    stage.onkeydown = e => {
      const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
      if (!delta || frame.hidden || aspect.matches(':disabled')) return
      e.preventDefault()
      const step = e.shiftKey ? 10 : 1
      const {x,y,w,h} = rect
      if (!e.altKey) return set(x + delta[0] * step, y + delta[1] * step, w, h)
      // Alt + arrows resize from the top left corner.
      if (locked()) {
        const nw = w + (delta[0] || -delta[1]) * step
        span(x, y, x + nw, y + nw / ratio)
      } else span(x, y, x + w + delta[0] * step, y + h + delta[1] * step)
    }
    trim.onclick = () => {
      const from = frame.hidden ? {x:0, y:0, w:width, h:height} : rect
      const box = this.contentBox(img, from)
      if (!box) { status.textContent = 'Пустых полей не найдено.'; return }
      aspect.value = 'free'
      ratio = box.w / box.h
      set(box.x, box.y, box.w, box.h)
      status.textContent = 'Рамка подогнана под содержимое. Проверьте её перед вставкой.'
    }
    return () => rect
  }

  // Bounding box of everything that differs from the background colour shared
  // by the corners, in source pixels. Null when there are no margins to cut.
  contentBox(img, rect) {
    const {x, y, w, h} = rect
    const k = Math.min(1, 480 / Math.max(w, h))
    const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k))
    const canvas = document.createElement('canvas')
    let data
    try {
      canvas.width = cw
      canvas.height = ch
      const ctx = canvas.getContext('2d', {willReadFrequently:true})
      if (!ctx) return null
      ctx.drawImage(img, x, y, w, h, 0, 0, cw, ch)
      data = ctx.getImageData(0, 0, cw, ch).data
    } catch { return null }
    finally { canvas.width = canvas.height = 0 }
    const at = (i, j) => (j * cw + i) * 4
    const near = (a, b) => Math.abs(data[a] - data[b]) + Math.abs(data[a+1] - data[b+1]) +
      Math.abs(data[a+2] - data[b+2]) + Math.abs(data[a+3] - data[b+3]) <= 36
    const corners = [at(0, 0), at(cw - 1, 0), at(0, ch - 1), at(cw - 1, ch - 1)]
    let bg = corners[0], best = 0
    for (const c of corners) {
      const n = corners.filter(o => near(c, o)).length
      if (n > best) { bg = c; best = n }
    }
    if (best < 2) return null
    // Allow a few stray pixels: scrollbars, antialiasing, JPEG noise.
    const blank = (i0, i1, j0, j1) => {
      let busy = 0
      const limit = Math.max(1, ((i1 - i0 + 1) * (j1 - j0 + 1)) * .004)
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++)
        if (!near(at(i, j), bg) && ++busy > limit) return false
      return true
    }
    let top = 0, bottom = ch - 1, left = 0, right = cw - 1
    while (top < bottom && blank(0, cw - 1, top, top)) top++
    while (bottom > top && blank(0, cw - 1, bottom, bottom)) bottom--
    while (left < right && blank(left, left, top, bottom)) left++
    while (right > left && blank(right, right, top, bottom)) right--
    const box = {x:left, y:top, w:right - left + 1, h:bottom - top + 1}
    if (box.w * box.h < cw * ch * .02 || box.w * box.h > cw * ch * .97) return null
    const pad = 8
    const x0 = Math.max(x, Math.floor(x + box.x / k) - pad), y0 = Math.max(y, Math.floor(y + box.y / k) - pad)
    const x1 = Math.min(x + w, Math.ceil(x + (box.x + box.w) / k) + pad)
    const y1 = Math.min(y + h, Math.ceil(y + (box.y + box.h) / k) + pad)
    return {x:x0, y:y0, w:x1 - x0, h:y1 - y0}
  }

  render(canvas, img, rect, preview = false) {
    const {x,y,w,h} = rect
    const factor = preview ? Math.min(1, 1200 / Math.max(w,h)) : 1
    canvas.width = Math.max(1, Math.round(w * factor))
    canvas.height = Math.max(1, Math.round(h * factor))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('Не удалось обработать изображение.')
    ctx.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height)
  }

  async cropped(blob, img, rect) {
    if (rect.w === img.naturalWidth && rect.h === img.naturalHeight) return blob
    const canvas = document.createElement('canvas')
    try {
      this.render(canvas, img, rect)
      const result = await new Promise(resolve => canvas.toBlob(resolve, blob.type, .94))
      if (!result?.size || result.size > 8388608)
        throw Error('Не удалось сохранить фрагмент до 8 МБ. Уменьшите область.')
      return result
    } finally { canvas.width = canvas.height = 0 }
  }

  // Shared modal for insertion and for browsing existing hover thumbnails.
  dialogFor(title, content) {
    this.hide()
    const dialog = this.dialog = document.createElement('dialog')
    dialog.setAttribute('data-webscren','')
    dialog.setAttribute('aria-label', title)
    dialog.innerHTML = `<style>
      dialog[data-webscren]{color-scheme:light dark;background:Canvas;color:CanvasText;width:min(490px,94vw);max-width:94vw;max-height:90vh;overflow:auto;padding:0;border:1px solid #8886;border-radius:16px;font:14px/1.45 system-ui;margin:auto;box-shadow:0 18px 70px #0004}
      dialog[data-webscren]::backdrop{background:#12192075}
      dialog[data-webscren][data-wide]{width:min(900px,94vw)}
      [data-webscren] *{box-sizing:border-box;min-width:0}
      [data-webscren] [hidden]{display:none!important}
      [data-webscren] header{font-size:18px;font-weight:650;padding:18px 20px 12px}
      [data-webscren] form{margin:0}
      [data-webscren] fieldset{margin:0;padding:0 20px 16px;border:0}
      [data-webscren] .ws-stack{display:grid;align-content:start;gap:12px}
      [data-webscren] .ws-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      [data-webscren] .ws-columns{display:grid;gap:18px}
      @media(min-width:740px){[data-webscren][data-ready] .ws-columns{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr)}}
      [data-webscren] button,[data-webscren] select,[data-webscren] input:not([type]),[data-webscren] input[type=file]{background:Canvas;color:CanvasText;border:1px solid #8888;border-radius:8px;padding:8px 10px;font:inherit;white-space:normal}
      [data-webscren] select,[data-webscren] input:not([type]),[data-webscren] input[type=file],[data-webscren] input[type=range]{display:block;width:100%;margin:4px 0 0}
      [data-webscren] input{accent-color:#2875ca}
      [data-webscren] button,[data-webscren] select{cursor:pointer}
      [data-webscren] button:hover{border-color:#2875ca}
      [data-webscren] button:disabled{opacity:.52;cursor:default}
      [data-webscren] button[type=submit]{background:#1967c7;color:#fff;border-color:#1967c7;font-weight:600}
      [data-webscren] small,[data-webscren] [data-address]{font-size:13px;overflow-wrap:anywhere;opacity:.85}
      [data-webscren] [data-address]{font-family:monospace}
      [data-webscren] .ws-box{background:#8881;border:1px solid #8883;border-radius:12px;padding:12px}
      [data-webscren] output{font-variant-numeric:tabular-nums;font-weight:600}
      [data-webscren] [data-stage]{justify-self:center;position:relative;max-width:100%;overflow:hidden;cursor:crosshair;touch-action:none;user-select:none;line-height:0;border-radius:5px}
      [data-webscren] [data-stage] img{display:block;max-width:100%;max-height:min(33vh,330px);width:auto;height:auto;pointer-events:none}
      [data-webscren] [data-frame]{position:absolute;cursor:move;box-shadow:0 0 0 9999px #0a142890,inset 0 0 0 2px #fff,inset 0 0 0 3px #105aaf}
      [data-webscren] [data-resize]{position:absolute;width:16px;height:16px;background:#1967c7;border:2px solid #fff;border-radius:4px}
      [data-webscren] [data-resize=nw]{top:0;left:0;cursor:nwse-resize}
      [data-webscren] [data-resize=ne]{top:0;right:0;cursor:nesw-resize}
      [data-webscren] [data-resize=sw]{bottom:0;left:0;cursor:nesw-resize}
      [data-webscren] [data-resize=se]{bottom:0;right:0;cursor:nwse-resize}
      dialog[data-webscren][data-drop]{outline:3px dashed #1967c7;outline-offset:-6px}
      [data-webscren] [data-result]{text-align:center;line-height:0}
      [data-webscren] [data-result]>*{height:auto;max-width:100%;max-height:55vh;object-fit:contain;vertical-align:middle;border-radius:8px;box-shadow:0 4px 18px #0003}
      [data-webscren] footer{background:Canvas;position:sticky;bottom:0;display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:12px 20px;border-top:1px solid #8885}
      [data-webscren] [role=status]{flex:1 1 190px;font-size:13px;overflow-wrap:anywhere}
    </style><form><header></header>` + content + `</form>`
    const q = s => dialog.querySelector(s)
    q('header').textContent = title
    const session = new AbortController()
    const close = this.closeDialog = () => {
      if (session.signal.aborted) return
      session.abort()
      dialog.close()
      dialog.remove()
      this.dialog = this.closeDialog = null
    }
    const form = q('form')
    dialog.oncancel = e => { e.preventDefault(); if (!q('[data-cancel]').disabled) close() }
    q('[data-cancel]').onclick = close
    document.body.append(dialog)
    dialog.showModal()
    return {dialog, q, form, signal:session.signal, close, status:q('[role=status]'), submit:q('[type=submit]')}
  }

  requireRecord() {
    if (this.dialog) return
    const record = this.active()
    if (record?.guid) return record
    this.ui.addToaster({title:'Сначала откройте страницу.',dismissible:true,autoDestroyTime:4000})
  }

  open() {
    const record = this.requireRecord()
    if (!record) return
    const {dialog, q, form, signal, close, status, submit} = this.dialogFor('Добавить в конец страницы', `
      <fieldset class="ws-stack">
        <div class="ws-columns">
          <div class="ws-stack">
            <label>Адрес сайта<input name="site" required autofocus placeholder="https://example.com" maxlength="2048"></label>
            <label>Текст ссылки (необязательно)<input name="caption" maxlength="240"></label>
            <label><input type="checkbox" name="shot"> Добавить скриншот вместе со ссылкой</label>
            <section hidden class="ws-stack ws-box" data-source>
              <label>Источник снимка
                <select name="source"><option value="remote">Снять страницу через Thum.io</option><option value="local">Выбрать файл с устройства</option></select>
              </label>
              <div data-remote class="ws-stack">
                <small>Thum.io получит полный адрес, включая параметры после «?». Используйте только публичные ссылки без личных данных и ключей доступа.</small>
                <div data-address dir="ltr"></div>
                <label>Высота снимка (ширина 1200 px)
                  <select name="crop">
                    <option value="675">Первый экран, 16:9 · 1200 × 675</option>
                    <option value="750">Первый экран, 16:10 · 1200 × 750</option>
                    <option value="900">Больше страницы, 4:3 · 1200 × 900</option>
                    <option value="1200">Квадрат · 1200 × 1200</option>
                  </select>
                </label>
                <label><input type="checkbox" name="fresh"> Свежий снимок: не брать копию Thum.io старше часа</label>
                <button type="button" data-load>Передать адрес Thum.io и получить снимок</button>
              </div>
              <div data-local hidden class="ws-stack">
                <label>PNG или JPEG до 8 МБ<input type="file" name="file" accept="image/png,image/jpeg"></label>
                <small>Без запроса к Thum.io. Можно также вставить изображение из буфера обмена (Ctrl+V) или перетащить файл в это окно. После вставки ссылка и изображение будут доступны участникам страницы в Thymer.</small>
              </div>
            </section>
          </div>
          <section hidden class="ws-stack ws-box" data-editor>
            <div class="ws-row" style="justify-content:space-between"><strong>Область снимка</strong><output data-pixels></output></div>
            <div tabindex="0" role="group" aria-label="Область снимка. Стрелки сдвигают рамку, Shift ускоряет." data-stage>
              <img alt="Исходный снимок" draggable="false">
              <div data-frame hidden><span data-resize="nw"></span><span data-resize="ne"></span><span data-resize="sw"></span><span data-resize="se"></span></div>
            </div>
            <div class="ws-row">
              <label style="flex:1">Формат
                <select name="aspect">
                  <option value="full">Целиком</option><option value="free">Свободно</option>
                  <option value="16:9">16:9</option><option value="4:3">4:3</option><option value="1:1">Квадрат</option>
                </select>
              </label>
              <label data-scale style="flex:1">Размер рамки<input name="scale" type="range" min="1" max="100" step="1"></label>
            </div>
            <button type="button" data-trim>Убрать пустые поля</button>
            <small>Выделите фрагмент мышью или выберите формат. Двигайте рамку мышью или стрелками, тяните за любой синий угол, Alt + стрелки меняют размер. В Thymer попадёт только выбранная область.</small>
          </section>
        </div>
        <div data-options class="ws-stack" hidden>
          <div class="ws-row" style="justify-content:space-between">
            <label><input type="checkbox" name="hoverOnly" checked> Показывать снимок только при наведении</label>
            <button type="button" data-preview>Проверить миниатюру</button>
          </div>
          <div data-width class="ws-stack">
            <label>Ширина миниатюры · <output data-size></output><input type="range" min="180" max="800" step="10" name="size"></label>
            <label><input type="checkbox" name="remember"> Сохранить размер для следующих снимков</label>
          </div>
          <div data-result hidden><canvas aria-label="Итоговый фрагмент"></canvas></div>
        </div>
      </fieldset>
      <footer>
        <div role="status" aria-live="polite"></div>
        <button type="button" data-cancel>Отмена</button><button type="submit">Вставить</button>
      </footer>`)

    const {site,caption,shot,source,file,size,remember,hoverOnly,crop,fresh} = form.elements
    const load = q('[data-load]'), editor = q('[data-editor]'), result = q('[data-result]')
    const preview = q('[data-preview]'), columns = q('.ws-columns'), canvas = q('canvas')
    let request, loaded, busy = false
    const reset = (keepFile = false) => {
      request?.abort()
      request = null
      if (loaded) URL.revokeObjectURL(loaded.src)
      loaded = null
      q('img').removeAttribute('src')
      canvas.width = canvas.height = 0
      editor.hidden = q('[data-options]').hidden = result.hidden = true
      columns.hidden = false
      if (!keepFile) file.value = ''
      dialog.removeAttribute('data-ready')
      dialog.removeAttribute('data-wide')
      status.textContent = ''
      submit.disabled = shot.checked
      load.disabled = false
      q('[data-source]').hidden = !shot.checked
      q('[data-local]').hidden = source.value !== 'local'
      q('[data-remote]').hidden = source.value !== 'remote'
      try { q('[data-address]').textContent = this.address(site.value, true) }
      catch { q('[data-address]').textContent = '' }
    }
    signal.addEventListener('abort', () => reset(), {once:true})
    shot.onchange = source.onchange = () => reset()
    site.oninput = () => {
      if (source.value === 'remote') reset()
      else status.textContent = ''
    }
    size.value = this.size
    crop.value = String(this.crop)
    crop.onchange = () => {
      this.crop = Number(crop.value)
      try { localStorage.setItem('thymer_capture_crop', crop.value) } catch {}
    }
    hoverOnly.onchange = size.oninput = () => {
      q('[data-width]').hidden = !hoverOnly.checked
      q('[data-size]').textContent = size.value + ' px'
      canvas.style.width = hoverOnly.checked ? size.value + 'px' : 'auto'
      preview.textContent = !result.hidden ? 'Вернуться к выбору' : hoverOnly.checked ? 'Проверить миниатюру' : 'Проверить снимок'
    }
    preview.onclick = () => {
      if (!loaded || busy) return
      if (result.hidden) {
        if (!site.reportValidity()) return
        try {
          this.address(site.value, source.value === 'remote')
          this.render(canvas, loaded.img, loaded.rect(), true)
          canvas.style.maxWidth = 'min(100%,' + (55 * canvas.width / canvas.height) + 'vh)'
        } catch (error) { status.textContent = error.message; return }
      }
      result.hidden = !result.hidden
      columns.hidden = !result.hidden
      size.oninput()
      status.textContent = result.hidden ? '' : 'Размер ограничен доступным местом на экране.'
    }
    const receive = async localFile => {
      if (busy) return
      reset(!!localFile)
      const req = request = new AbortController()
      const current = () => request === req && !signal.aborted
      try {
        const href = localFile ? null : this.address(site.value, true)
        load.disabled = true
        status.textContent = localFile ? 'Проверяем файл…' : 'Получаем снимок…'
        const blob = localFile || await this.capture(href, req.signal, {crop:crop.value, fresh:fresh.checked})
        if (!current()) return
        const img = q('img')
        const src = await this.decode(blob, img, current)
        if (!src || !current()) { if (src) URL.revokeObjectURL(src); return }
        loaded = {img, blob, src, href, rect:this.selection(form, img, status)}
        editor.hidden = q('[data-options]').hidden = false
        dialog.setAttribute('data-ready','')
        dialog.setAttribute('data-wide','')
        size.oninput()
        submit.disabled = false
        const box = this.contentBox(img, {x:0, y:0, w:img.naturalWidth, h:img.naturalHeight})
        status.textContent = box && box.w * box.h < img.naturalWidth * img.naturalHeight * .85
          ? 'По краям снимка есть пустые поля. Их убирает кнопка «Убрать пустые поля».'
          : 'Проверьте снимок перед вставкой.'
      } catch (e) {
        if (current()) {
          if (localFile) file.value = ''
          status.textContent = e.name === 'TimeoutError' ? 'Сервис не ответил за 30 секунд. Повторите попытку.' : e.message
        }
      } finally { if (current()) load.disabled = false }
    }
    load.onclick = () => { if (shot.checked && source.value === 'remote') receive(null) }
    file.onchange = () => { if (file.files[0] && shot.checked && source.value === 'local') receive(file.files[0]) }
    // A picture pasted or dropped into the window is a local file: Thum.io is
    // never asked. Text pastes into the fields keep working as usual.
    const picked = list => Array.from(list || []).find(f => /^image\/(png|jpeg)$/.test(f.type))
    const useLocal = picture => {
      if (busy || q('fieldset').disabled) return
      if (!picture) { status.textContent = 'Подойдёт изображение PNG или JPEG.'; return }
      shot.checked = true
      source.value = 'local'
      reset()
      receive(picture)
    }
    dialog.addEventListener('paste', e => {
      const picture = picked(e.clipboardData?.files)
      if (!picture) return
      e.preventDefault()
      e.stopPropagation()
      useLocal(picture)
    }, {signal})
    dialog.addEventListener('dragover', e => {
      if (!Array.from(e.dataTransfer?.types || []).includes('Files')) return
      e.preventDefault()
      dialog.setAttribute('data-drop', '')
    }, {signal})
    dialog.addEventListener('dragleave', e => {
      if (!dialog.contains(e.relatedTarget)) dialog.removeAttribute('data-drop')
    }, {signal})
    dialog.addEventListener('drop', e => {
      if (!e.dataTransfer?.files?.length) return
      e.preventDefault()
      e.stopPropagation()
      dialog.removeAttribute('data-drop')
      useLocal(picked(e.dataTransfer.files))
    }, {signal})
    form.onsubmit = async e => {
      e.preventDefault()
      if (busy || (shot.checked && !loaded)) return
      busy = true
      q('fieldset').disabled = q('[data-cancel]').disabled = submit.disabled = true
      try {
        const href = this.address(site.value, shot.checked && source.value === 'remote')
        if (shot.checked && loaded.href && href !== loaded.href)
          throw Error('Адрес изменился. Получите снимок заново.')
        status.textContent = 'Вставляем…'
        const blob = shot.checked ? await this.cropped(loaded.blob, loaded.img, loaded.rect()) : null
        const width = blob && hoverOnly.checked ? Number(size.value) : null
        const guid = await this.insert(record, href, caption.value.trim(), blob, signal, width)
        if (signal.aborted) return
        if (guid && width) {
          if (remember.checked) {
            this.size = width
            try { localStorage.setItem('thymer_preview_size', size.value) } catch {}
          }
          this.cacheImage(guid, URL.createObjectURL(blob))
        }
        close()
      } catch (err) {
        if (signal.aborted) return
        status.textContent = err.message
        q('fieldset').disabled = q('[data-cancel]').disabled = submit.disabled = false
        busy = false
      }
    }
  }

  // A separate chooser also works without a pointing device and when the
  // document renderer hides the line identity of otherwise identical links.
  async browse() {
    const record = this.requireRecord()
    if (!record) return
    const {dialog, q, form, signal, close, status, submit} = this.dialogFor('Снимки на странице', `
      <fieldset class="ws-stack" hidden>
        <label>Ссылка со скрытой миниатюрой<select name="entry"></select></label>
        <div data-address dir="ltr"></div>
        <div data-result><img hidden alt="Сохранённая миниатюра"></div>
        <label>Ширина миниатюры · <output></output><input type="range" min="180" max="800" step="10" name="size"></label>
      </fieldset>
      <footer>
        <div role="status" aria-live="polite"></div>
        <button type="button" data-cancel>Закрыть</button><button type="submit" disabled>Сохранить ширину</button>
      </footer>`)
    const {entry, size} = form.elements
    const img = q('img')
    img.onload = () => { img.style.maxWidth = 'min(100%,' + (55 * img.naturalWidth / img.naturalHeight) + 'vh)' }
    const onPage = () => !signal.aborted && this.active()?.guid === record.guid
    const changed = 'Страница или снимок изменились. Откройте список заново.'
    status.textContent = 'Ищем снимки…'
    try {
      const items = await record.getLineItems(false)
      if (!onPage()) throw Error(changed)
      const rows = []
      for (const item of items) {
        const {webscren_url:url, fileguid:guid, webscren_size:width} = item.props || {}
        if (!item.guid || !guid || !this.linkURL(url)) continue
        const match = this.links([item], this.linkURL(url))[0]
        if (!match) continue
        const label = match.label || url
        entry.add(new Option((rows.length+1) + '. ' + label, String(rows.length)))
        rows.push({line:item.guid, guid, url, width})
      }
      if (!rows.length) {
        status.textContent = 'На странице нет ссылок со скрытыми миниатюрами.'
        return
      }
      dialog.setAttribute('data-wide','')
      q('fieldset').hidden = false
      let token, selected, busy = false
      size.oninput = () => {
        q('output').textContent = size.value + ' px'
        img.style.width = size.value + 'px'
        submit.disabled = !selected || busy || Number(size.value) === this.previewWidth(selected.width)
      }
      entry.onchange = async () => {
        if (busy) return
        const id = token = {}
        const row = rows[entry.selectedIndex]
        const current = () => id === token && onPage()
        selected = null
        q('[data-address]').textContent = row.url
        img.hidden = true
        size.value = this.previewWidth(row.width)
        size.disabled = true
        size.oninput()
        status.textContent = 'Загружаем из Thymer…'
        try {
          const src = await this.previewSource(row.guid, current)
          if (id !== token || signal.aborted) return
          if (!onPage()) throw Error(changed)
          if (!src) throw Error('Снимок недоступен.')
          img.src = src
          img.hidden = false
          selected = row
          size.disabled = false
          status.textContent = 'Файл останется без изменений.'
        } catch (e) { if (id === token && !signal.aborted) status.textContent = e.message }
      }
      form.onsubmit = async e => {
        e.preventDefault()
        if (!selected || busy || submit.disabled) return
        busy = true
        entry.disabled = size.disabled = submit.disabled = q('[data-cancel]').disabled = true
        try {
          if (!onPage()) throw Error(changed)
          const line = (await record.getLineItems(false)).find(item => item.guid === selected.line)
          if (!onPage() || line?.props?.fileguid !== selected.guid ||
              line.props.webscren_url !== selected.url || line.props.webscren_size !== selected.width ||
              !this.links([line], this.linkURL(selected.url)).length) throw Error(changed)
          const width = Number(size.value)
          if (!await line.setMetaProperty('webscren_size', width)) throw Error('Не удалось изменить ширину.')
          selected.width = width
          status.textContent = 'Ширина сохранена.'
        } catch (err) { status.textContent = err.message }
        finally {
          entry.disabled = size.disabled = q('[data-cancel]').disabled = busy = false
          size.oninput()
        }
      }
      await entry.onchange()
    } catch (error) {
      if (!signal.aborted) status.textContent = error.message
    }
  }
}
