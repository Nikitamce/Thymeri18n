// Optional Chromium test. The workspace is an offline fixture, not a live account.
// Requires Playwright and Chromium. No browser dependency is shipped in the plugin.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const manifest = require('./thymer-plugin.json')
const config = require('./locale.json')
const script = fs.readFileSync(path.join(__dirname, manifest.files.js.split('?')[0]), 'utf8')

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    const page = await browser.newPage({ offline: true })
    const errors = [], requests = []
    const url = 'https://workspace.test/'
    page.on('pageerror', error => errors.push(error.message))
    page.on('request', request => { if (request.url() !== url) requests.push(request.url()) })
    await page.route(url, route => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta charset="UTF-8"><aside class="settings-dialog-nav">' +
        '<div class="settings-dialog-nav-search"></div><button title="Settings">Theme</button></aside>' +
        '<div contenteditable="true">Theme</div><div class="page-title"><button>Settings</button></div>' +
        '<div class="toast">Code Block: Python</div><div class="toast">Migrated 2 records</div>',
    }))
    await page.goto(url)
    await page.addScriptTag({ content: 'class AppPlugin {}\n' + script + '\nwindow.plugin = new Plugin()' })
    await page.evaluate(() => window.plugin.onLoad())
    const picker = page.locator('[data-thymer-language] select')
    for (const locale of Object.keys(config.names).filter(l => l !== 'en').concat('en')) {
      await picker.selectOption(locale)
      const dict = require('../locales/' + locale + '/editor.json')
      assert.equal(await page.locator('aside button').innerText(), dict.Theme, locale)
      assert.equal(await page.locator('aside button').getAttribute('title'), dict.Settings, locale)
      assert.equal(await page.locator('[contenteditable]').innerText(), 'Theme')
      assert.equal(await page.locator('.page-title button').innerText(), 'Settings')
      const [code, migrated] = await page.locator('.toast').allTextContents()
      const source = 'Code Block: ${0}'
      assert.equal(code, (config[locale]?.[source] ?? source).replace('${0}', 'Python'), locale)
      if (locale !== 'en') {
        const f = require('../locales/' + locale + '/rules.json').plurals['2617']
        const category = new Intl.PluralRules(locale).select(2)
        assert.equal(migrated, (f[category] ?? f.other).replace('${0}', '2').replace('${1}', ''), locale)
      } else assert.equal(migrated, 'Migrated 2 records')
    }
    await picker.selectOption('ja')
    await page.evaluate(() => {
      const child = document.createElement('button')
      child.id = 'late'
      child.textContent = 'Close'
      document.body.append(child)
    })
    assert.equal(await page.locator('#late').innerText(), require('../locales/ja/editor.json').Close)
    await page.evaluate(() => window.plugin.onUnload())
    assert.equal(await picker.count(), 0)
    assert.equal(await page.locator('#late').innerText(), 'Close')
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
    console.log('Offline Chromium: all languages, attributes, plurals, dynamic DOM and unload passed')
  } finally {
    await browser.close()
  }
})().catch(error => { console.error(error); process.exitCode = 1 })
