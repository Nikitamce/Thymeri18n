class Plugin extends AppPlugin {
  onLoad() {
    this.life = new AbortController()
    this.cache = new Map()
    this.size = 300
    try {
      const n = Number(localStorage.getItem('thymer_preview_size'))
      if (n >= 180 && n <= 800) this.size = n
    } catch {}
    this.ui.addCommandPaletteCommand({
      label: 'Insert Website (Link or Screenshot) · Ссылка или скриншот',
      icon: 'ti-camera', onSelected: () => this.open()
    })
    const listen = (type, fn) => document.addEventListener(type, fn, {capture:true, signal:this.life.signal})
    listen('pointerover', async e => {
      const a = e.target.closest?.('a[href]')
      if (!a || this.dialog || e.pointerType === 'touch') return
      this.hide()
      const record=this.active()
      if(!record?.guid)return
      const ticket=this.ticket={}
      const key=record.guid+' '+a.href
      let hit=this.cache.get(key)
      if(!hit){
        try {
          await new Promise(resolve=>setTimeout(resolve,300))
          if(ticket!==this.ticket)return
          const items=await record.getLineItems(false)
          const props=items.findLast(item=>item.props?.webscren_url===a.href && item.props.fileguid)?.props
          if(!props || ticket!==this.ticket)return
          const file=await this.data.getBlobFromPropertyFileValue({guid:props.fileguid})
          if(!file || file.fileSize>8388608 || !/^image\/(png|jpeg)$/.test(file.contentType))return
          const bytes=await file.download()
          if(!bytes || bytes.byteLength>8388608 || ticket!==this.ticket || this.active()?.guid!==record.guid)return
          hit={src:URL.createObjectURL(new Blob([bytes],{type:file.contentType})),size:Math.min(800,Math.max(180,Number(props.webscren_size)||300))}
          this.cacheImage(key,hit)
        } catch {return}
      }
      const img = document.createElement('img')
      img.src = hit.src
      img.alt = 'Снимок страницы'
      img.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;max-width:90vw;max-height:55vh;border-radius:8px;box-shadow:0 4px 18px #0006;object-fit:contain'
      img.style.width = hit.size+'px'
      const rect = a.getBoundingClientRect()
      img.style.left = Math.max(0, Math.min(rect.left, innerWidth-hit.size-10))+'px'
      if (rect.bottom < innerHeight*.42) img.style.top = rect.bottom+6+'px'
      else img.style.bottom = innerHeight-rect.top+6+'px'
      document.body.append(img)
      this.hover = img
    })
    for (const type of ['pointerout','scroll','pointerdown','keydown']) listen(type,()=>this.hide())
  }

  hide() { this.ticket=null; this.hover?.remove(); this.hover = null }

  cacheImage(key,hit){
    if(this.cache.has(key)){URL.revokeObjectURL(this.cache.get(key).src);this.cache.delete(key)}
    this.cache.set(key,hit)
    if(this.cache.size>10){
      const oldest=this.cache.keys().next().value
      URL.revokeObjectURL(this.cache.get(oldest).src)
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
      for (const item of this.cache.values()) URL.revokeObjectURL(item.src)
      this.cache.clear()
    }
  }

  address(value, external) {
    const raw = value.trim()
    if (!raw || raw.length>2048 || /[\s\\]/.test(raw)) throw Error('Введите адрес сайта без пробелов.')
    let url
    try { url = new URL(/^[a-z][\w+.-]*:/i.test(raw) ? raw : 'https://'+raw) }
    catch { throw Error('Проверьте адрес сайта.') }
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password)
      throw Error('Нужна ссылка HTTP или HTTPS без логина и пароля.')
    const host = url.hostname.replace(/\.$/,'')
    if (external && (!host.includes('.') || /^[\d.]+$/.test(host) ||
        /\.(local|internal|localhost|lan|home|test|invalid|onion)$/i.test(host) || url.port || url.hash))
      throw Error('Для снимка нужен публичный домен без нестандартного порта и фрагмента #.')
    return url.href
  }

  async capture(href, signal) {
    const response = await fetch('https://image.thum.io/get/noanimate/width/1200/'+href, {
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
      if (!file) throw Error('Не удалось загрузить изображение в Thymer.')
    }
    const items = await record.getLineItems(false)
    let after = items.at(-1) || null
    while (after) {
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
      return
    }
    const anchor = document.createElement('a')
    anchor.href = href
    anchor.textContent = label || href
    let image
    try {
      if (file) {
        image = await record.createLineItem(null,after,'image',null,null)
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

  open() {
    if (this.dialog) return
    const record = this.active()
    if (!record?.guid) return this.ui.addToaster({title:'Сначала откройте страницу для вставки.',dismissible:true,autoDestroyTime:4000})
    this.hide()
    const dialog = this.dialog = document.createElement('dialog')
    dialog.setAttribute('aria-label','Ссылка или скриншот')
    dialog.style.cssText='color-scheme:light dark;background:Canvas;color:CanvasText;width:min(480px,88vw);max-height:85vh;overflow:auto;box-sizing:border-box;padding:20px;border:1px solid #8887;border-radius:14px;font:14px/1.5 system-ui;margin:auto'
    dialog.innerHTML = `<form style="display:grid;gap:12px">
      <strong style="font-size:18px">Добавить в конец страницы</strong>
      <label>Адрес сайта<input name="site" required autofocus placeholder="https://example.com" maxlength="2048"></label>
      <label>Текст ссылки (необязательно)<input name="caption" maxlength="240"></label>
      <label><input type="checkbox" name="shot"> Добавить скриншот вместе со ссылкой</label>
      <section hidden>
        <label><input type="checkbox" name="hoverOnly" checked> Показывать снимок только при наведении</label>
        <p>Thum.io получит полный адрес, включая параметры после «?». Используйте только публичные ссылки без личных данных и ключей доступа.</p>
        <div style="overflow-wrap:anywhere;font-family:monospace" data-address></div>
        <button type="button" data-load>Передать адрес Thum.io и получить снимок</button>
        <p><label>Ширина предпросмотра <output></output><input type="range" min="180" max="800" step="10" name="size" style="width:100%"></label></p>
        <img hidden alt="Предпросмотр снимка" style="max-width:100%;max-height:32vh;object-fit:contain">
        <label><input type="checkbox" name="remember"> Сохранить размер для следующих снимков</label>
      </section>
      <div role="status" aria-live="polite"></div>
      <div style="display:flex;justify-content:flex-end;gap:10px">
        <button type="button" data-cancel>Отмена</button><button type="submit">Вставить</button>
      </div>
    </form>`
    const q=s=>dialog.querySelector(s)
    const form=q('form'), {site,caption,shot,size,remember}=form.elements
    const load=q('[data-load]'), submit=q('[type=submit]'), status=q('[role=status]'), img=q('img')
    for(const el of dialog.querySelectorAll('button,input:not([type])'))
      el.style.cssText='background:Canvas;color:CanvasText;border:1px solid #8888;border-radius:7px;padding:8px;box-sizing:border-box;font:inherit;'+(el.tagName==='INPUT'?'display:block;width:100%':'cursor:pointer')
    submit.style.cssText+=';background:#1967c7;color:white'
    const session=new AbortController()
    let request,blob,src,busy=false
    const reset=()=>{
      request?.abort()
      request=null
      if(src) URL.revokeObjectURL(src)
      src=blob=null
      img.hidden=true
      img.removeAttribute('src')
      status.textContent=''
      submit.disabled=shot.checked
      load.disabled=false
      q('section').hidden=!shot.checked
      try { q('[data-address]').textContent=this.address(site.value,true) }
      catch { q('[data-address]').textContent='' }
    }
    const close=this.closeDialog=()=>{
      session.abort()
      reset()
      dialog.close()
      dialog.remove()
      this.dialog=this.closeDialog=null
    }
    dialog.oncancel=e=>{e.preventDefault();if(!busy)close()}
    q('[data-cancel]').onclick=close
    site.oninput=shot.onchange=reset
    size.value=this.size
    size.oninput=()=>{img.style.width=size.value+'px';q('output').textContent=size.value+' px'}
    size.oninput()
    load.onclick=async()=>{
      reset()
      const req=request=new AbortController()
      try {
        const href=this.address(site.value,true)
        load.disabled=true
        status.textContent='Получаем снимок…'
        const result=await this.capture(href,req.signal)
        if(req!==request)return
        src=URL.createObjectURL(result)
        img.src=src
        await img.decode()
        if(req!==request)return
        blob=result
        img.hidden=false
        submit.disabled=false
        status.textContent='Проверьте снимок перед вставкой.'
      } catch(e) {
        if(req===request)status.textContent=e.name==='TimeoutError'?'Сервис не ответил за 30 секунд. Повторите попытку.':e.message
      } finally { if(req===request)load.disabled=false }
    }
    form.onsubmit=async e=>{
      e.preventDefault()
      if(busy || (shot.checked&&!blob))return
      busy=true
      for(const field of form.elements)field.disabled=true
      try {
        const href=this.address(site.value,shot.checked)
        status.textContent='Вставляем…'
        await this.insert(record,href,caption.value.trim(),blob,session.signal,form.elements.hoverOnly.checked?Number(size.value):null)
        if(session.signal.aborted)return
        if(blob){
          if(remember.checked){
            this.size=Number(size.value)
            try{localStorage.setItem('thymer_preview_size',size.value)}catch{}
          }
          this.cacheImage(record.guid+' '+href,{src,size:Number(size.value)})
          src=null
        }
        close()
      } catch(err) {
        status.textContent=err.message
        for(const field of form.elements)field.disabled=false
        busy=false
      }
    }
    document.body.append(dialog)
    dialog.showModal()
  }
}

