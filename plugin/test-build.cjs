const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const createLookup = require('./runtime.cjs')
const original = path.join(__dirname, '..')
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'thymer-i18n-test-'))
const file = name => path.join(root, 'plugin', name)
const read = name => JSON.parse(fs.readFileSync(file(name), 'utf8'))
function build() {
  execFileSync(process.execPath, [file('build.cjs')])
  return fs.readFileSync(file('plugin.js'), 'utf8')
}
function catalogs(bundle) {
  const line = bundle.split('\n', 1)[0]
  return JSON.parse(line.slice('const thymerI18nData = '.length, -1))
}
try {
  for (const name of ['plugin', 'registry', 'locales'])
    fs.cpSync(path.join(original, name), path.join(root, name), { recursive: true })

  const shipped = fs.readFileSync(file('plugin.js'), 'utf8')
  const manifest = read('thymer-plugin.json')
  assert.equal(manifest.files.js, 'plugin.js?ver=' + manifest.version)
  assert.equal(manifest.files.config, 'plugin.json')
  assert.equal(manifest.id, 'nikitamce.thymer-i18n')
  assert.equal(read('plugin.json').name, manifest.name)
  // Thymer caps JS + CSS + configuration at 5 MiB (registry entry 2692).
  const size = Buffer.byteLength(shipped) + fs.statSync(file('plugin.json')).size
  assert.ok(size <= 5 * 1024 * 1024, 'Bundle exceeds the Thymer download limit')
  assert.ok(build() === shipped, 'Stale plugin.js; run node plugin/build.cjs')
  const data = catalogs(shipped)
  const config = read('locale.json')
  assert.deepEqual(data.names, config.names)
  for (const area of ['editor', 'desktop']) {
    const lookup = createLookup(data, area)
    const keys = Object.keys(read('../locales/en/' + area + '.json'))
    for (const locale of Object.keys(config.names)) {
      if (locale === config.defaultLocale) continue
      const dict = read('../locales/' + locale + '/' + area + '.json')
      assert.deepEqual(data.catalogs[locale][area], dict)
      assert.deepEqual(data.catalogs[locale].extra, config[locale])
      for (const key of keys)
        assert.equal(lookup(locale, key), config[locale][key] ?? dict[key], locale + '/' + key)
    }
  }
  console.log('Shipped dictionaries, runtime lookups and package verified:', size, 'bytes')
  // An isolated draft can fall back even though published locales must be complete.
  config.names['fr-CA'] = 'Français (Canada)'
  config['fr-CA'] = { 'Interface language': 'Langue' }
  fs.writeFileSync(file('locale.json'), JSON.stringify(config))
  const dir = file('../locales/fr-CA')
  fs.mkdirSync(dir)
  for (const [name, json] of Object.entries({ editor: { Theme: 'Thème' }, desktop: {}, rules: {} }))
    fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(json))
  const lookup = createLookup(catalogs(build()), 'editor')
  assert.equal(lookup('fr-CA', 'Theme'), 'Thème')
  assert.equal(lookup('fr-CA', 'Interface language'), 'Langue')
  assert.equal(lookup('fr-CA', 'Search'), 'Search')
  console.log('Additional locale build and fallback passed')
} finally {
  fs.rmSync(root, { recursive: true, force: true })
}
