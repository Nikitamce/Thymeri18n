// Optional offline UI test. Chromium decodes/encodes actual images; the
// workspace, network and command palette are deterministic local test doubles.
const { chromium } = require('playwright')
const { strict: assert } = require('node:assert')
const fs = require('node:fs')
const manifest = require('./thymer-plugin.json')
const js = fs.readFileSync(__dirname + '/' + manifest.files.js, 'utf8')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true })
  const page = await b.newPage({ viewport: { width: 1280, height: 840 }, offline: true })
  const errors = [],
    network = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.message)
  })
  page.on('request', (req) => {
    if (/https?:/i.test(req.url())) network.push(req.url())
  })
  page.setDefaultTimeout(4000)
  try {
    await page.setContent(
      '<!doctype html><html lang="ru"><body style="font:18px system-ui;background:#f7f8fb;padding:70px"><main><h1>Архив проектов</h1></main></body></html>'
    )
    await page.evaluate(() => {
      const root = document.querySelector('main')
      const c = document.createElement('canvas'),
        ctx = c.getContext('2d')
      c.width = 1200
      c.height = 720
      ctx.fillStyle = '#192e43'
      ctx.fillRect(0, 0, 1200, 720)
      ctx.fillStyle = '#ffecc5'
      ctx.fillRect(550, 0, 650, 720)
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 54px system-ui'
      ctx.fillText('Дневник', 55, 280)
      ctx.fillText('путешествий', 55, 350)
      ctx.font = '25px system-ui'
      ctx.fillText('01 — Балтийское побережье', 55, 446)
      ctx.fillStyle = '#ff784e'
      ctx.beginPath()
      ctx.arc(922, 264, 162, 0, 7)
      ctx.fill()
      ctx.fillStyle = '#006d74'
      ctx.beginPath()
      ctx.moveTo(550, 490)
      ctx.quadraticCurveTo(740, 310, 927, 427)
      ctx.lineTo(1200, 512)
      ctx.lineTo(1200, 720)
      ctx.lineTo(550, 720)
      ctx.fill()
      ctx.fillStyle = '#329f94'
      ctx.beginPath()
      ctx.moveTo(550, 582)
      ctx.quadraticCurveTo(874, 642, 1200, 376)
      ctx.lineTo(1200, 720)
      ctx.lineTo(550, 720)
      ctx.fill()
      window.url = c.toDataURL()
      window.jpg = c.toDataURL('image/jpeg')
      window.requests = []
      window.items = []
      window.files = []
      window.commands = []
      window.fetch = async (url, options) => {
        requests.push([url, options.credentials])
        return new Response(await new Promise((r) => c.toBlob(r)), { status: 200 })
      }
      window.record = {
        guid: 'r1',
        getLineItems: async () => items,
        insertFromHTML: async (html) => {
          root.insertAdjacentHTML('beforeend', html)
          return true
        },
        createLineItem: async (parent, after, type, segments) => {
          const id = 'id' + items.length
          const line = {
            guid: id,
            type,
            segments,
            props: {},
            getParent: async () => record,
            setMetaProperties: async (p) => {
              Object.assign(line.props, p)
              const el = document.createElement('p')
              el.dataset.lineGuid = id
              let a = document.createElement('a')
              a.textContent = segments[0].text.title
              a.href = segments[0].text.link
              el.append(a)
              root.append(el)
              return true
            },
            setMetaProperty: async (k, v) => {
              line.props[k] = v
              return true
            },
            setBlob: async (f) => {
              line.img = f.guid
              return true
            }
          }
          items.push(line)
          return line
        }
      }
      const panel = { getElement: () => root, getActiveRecord: () => record }
      window.AppPlugin = class {
        ui = {
          getActivePanel: () => panel,
          getPanels: () => [panel],
          addCommandPaletteCommand: (cmd) => commands.push(cmd)
        }
        data = {
          uploadBlob: async (file) => {
            const f = {
              guid: 'file-' + files.length,
              fileName: file.name,
              fileSize: file.size,
              contentType: file.type,
              file,
              download: async () => file.arrayBuffer()
            }
            files.push(f)
            return f
          },
          getBlobFromPropertyFileValue: async ({ guid }) => files.find((f) => f.guid === guid)
        }
      }
      window.loadedInfo = async (i) => {
        const bitmap = await createImageBitmap(files[i].file)
        const cv = document.createElement('canvas'),
          ctx = cv.getContext('2d')
        cv.width = bitmap.width
        cv.height = bitmap.height
        ctx.drawImage(bitmap, 0, 0)
        return { w: bitmap.width, h: bitmap.height, color: [...ctx.getImageData(0, 0, 1, 1).data] }
      }
    })
    await page.addScriptTag({ content: js + ';window.plugin = new Plugin(); plugin.onLoad()' })
    const open = async () => {
      await page.evaluate(() => commands[0].onSelected())
      await page.waitForSelector('dialog[open]')
    }
    const q = (sel) => page.locator(sel)
    const crop = async () => await q('[data-pixels]').textContent()
    const setRange = async (name, value) =>
      q('[name=' + name + ']').evaluate((el, val) => {
        el.value = val
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    const submit = async () => {
      await q('button[type=submit]').click()
      await page.waitForSelector('dialog', { state: 'detached' })
    }
    await open()
    await q('[name=site]').fill('example.com')
    await q('[name=caption]').fill('Снимок')
    await q('[name=shot]').check()
    assert.equal(await page.evaluate(() => requests.length), 0)
    await q('[data-load]').click()
    await page.waitForSelector('dialog[data-ready]')
    assert.equal(await crop(), '1200 × 720 px')
    await q('[name=aspect]').selectOption({ label: '16:9' })
    assert.equal(await crop(), '1200 × 675 px')
    await q('[name=aspect]').selectOption({ label: '4:3' })
    assert.equal(await crop(), '960 × 720 px')
    await q('[name=aspect]').selectOption({ label: 'Квадрат' })
    assert.equal(await crop(), '720 × 720 px')
    await setRange('scale', 50)
    await setRange('size', 610)
    const box = await q('[data-stage] img').boundingBox(),
      frame = await q('[data-frame]').boundingBox()
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2)
    await page.mouse.down()
    await page.mouse.move(frame.x + frame.width / 2 + box.width * 0.26, frame.y + frame.height / 2, {
      steps: 10
    })
    await page.mouse.up()
    await page.keyboard.press('Shift+ArrowLeft')
    assert.equal(await crop(), '360 × 360 px')
    await q('[data-preview]').click()
    assert.equal(await q('[data-result] canvas').evaluate((el) => el.style.width), '610px')
    await q('[data-preview]').click()
    await submit()
    let data = await page.evaluate(() => loadedInfo(0))
    assert.deepEqual(data, { w: 360, h: 360, color: [255, 236, 197, 255] })
    console.log('OK: presets, scaling, drag, keyboard, exact PNG crop + pixels, preview', data)
    await open()
    await q('[name=site]').fill('example.com')
    await q('[name=caption]').fill('Снимок')
    await q('[name=shot]').check()
    await q('[name=source]').selectOption('local')
    const buf = Buffer.from((await page.evaluate(() => url)).split(',')[1], 'base64')
    await q('[name=file]').setInputFiles({ name: 'original.png', mimeType: 'image/png', buffer: buf })
    await page.waitForSelector('dialog[data-ready]')
    const b2 = await q('[data-stage] img').boundingBox()
    await page.mouse.move(b2.x + b2.width * 0.05, b2.y + b2.height * 0.1)
    await page.mouse.down()
    await page.mouse.move(b2.x + b2.width * 0.3, b2.y + b2.height * 0.9, { steps: 15 })
    await page.mouse.up()
    assert.equal(await q('[name=aspect]').inputValue(), 'free')
    const [w, h] = (await crop()).match(/\d+/g).map(Number)
    assert(Math.abs(w - 300) < 4 && Math.abs(h - 576) < 4)
    await setRange('size', 240)
    await submit()
    data = await page.evaluate(() => loadedInfo(1))
    assert.deepEqual(data, { w, h, color: [25, 46, 67, 255] })
    assert.equal(await page.evaluate(() => requests.length), 1)
    console.log('OK: local PNG, freehand exact crop, no further Thum.io requests', data)
    await page.evaluate(() => {
      plugin.onUnload()
      commands = []
      plugin.onLoad()
    })
    for (const i of [1, 0, 1, 0]) {
      await q('a').nth(i).hover()
      await page.waitForSelector('body > img')
      const preview = await q('body > img').evaluate(async (el) => {
        await el.decode()
        return [parseFloat(el.style.width), parseFloat(el.style.height), el.naturalWidth, el.naturalHeight]
      })
      // Stored width is the upper bound; little room shrinks it, never the proportions.
      const [shownW, shownH, natW, natH] = preview
      assert.deepEqual([natW, natH], i ? [w, h] : [360, 360])
      assert(shownW <= (i ? 240 : 610) && Math.abs(shownW / shownH - natW / natH) < 0.02, String(preview))
      await page.mouse.move(0, 0)
      await page.waitForSelector('body > img', { state: 'detached' })
    }
    console.log('OK: duplicate caption and URLs, hover after reload, cache hits')
    await page.evaluate(() => commands[1].onSelected())
    await q('[name=entry]').selectOption('1')
    await q('[data-result] img').waitFor()
    await setRange('size', 430)
    await q('button[type=submit]').click()
    await page.waitForFunction(() => items[1].props.webscren_size === 430)
    assert.deepEqual(await page.evaluate(() => items.map((l) => l.props.webscren_size)), [610, 430])
    await q('[data-cancel]').click()
    await q('a').nth(1).focus()
    await page.waitForSelector('body > img')
    // The tall picture is limited by height, so it is narrower than 430 px but keeps its proportions.
    const [fw, fh] = await q('body > img').evaluate((el) => [parseFloat(el.style.width), parseFloat(el.style.height)])
    assert(fw <= 430 && Math.abs(fw / fh - w / h) < 0.02, fw + 'x' + fh)
    await page.keyboard.press('Escape')
    await page.waitForSelector('body > img', { state: 'detached' })
    console.log('OK: page chooser, change only second width, keyboard focus + Escape')
    await page.setViewportSize({ width: 360, height: 720 })
    await open()
    await q('[name=site]').fill('http://localhost:3000/#work')
    await q('[name=shot]').check()
    await q('[name=source]').selectOption('local')
    const jpg = Buffer.from((await page.evaluate(() => window.jpg)).split(',')[1], 'base64')
    await q('[name=file]').setInputFiles({ name: 'my.jpg', mimeType: 'image/jpeg', buffer: jpg })
    await page.waitForSelector('dialog[data-ready]')
    await q('[name=aspect]').selectOption({ label: 'Квадрат' })
    await q('[name=hoverOnly]').uncheck()
    assert(await q('dialog').evaluate((el) => el.clientWidth >= el.scrollWidth - 1))
    await submit()
    data = await page.evaluate(() => loadedInfo(2))
    assert.equal(data.w, 720)
    assert.equal(data.h, 720)
    assert.equal(await page.evaluate(() => files[2].contentType), 'image/jpeg')
    assert.equal(await page.evaluate(() => requests.length), 1)
    assert.equal(await page.evaluate(() => items[2].img), 'file-2')
    console.log('OK: 360px, JPEG inline, no service call, local URL')
    await page.evaluate(() => plugin.onUnload())
    assert.deepEqual(errors, [])
    assert.deepEqual(network, [])
    console.log('OK: offline Chromium, no script errors or outgoing requests')
  } finally {
    await b.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
