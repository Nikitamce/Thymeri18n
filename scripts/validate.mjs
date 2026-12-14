import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { parseExpressionAt } from 'acorn'
import { simple } from 'acorn-walk'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

export function read(file) {
  const src = fs.readFileSync(file, 'utf8')
  const result = JSON.parse(src)
  simple(parseExpressionAt(src, 0, { ecmaVersion: 'latest' }), {
    ObjectExpression(n) {
      const keys = n.properties.map((p) => p.key.value)
      assert.equal(new Set(keys).size, keys.length, 'Duplicate key: ' + file)
    },
  })
  return result
}
const tokens = (s, source) =>
  (
    (source ? s.replace(/(?<!press )(?<!pressing )\bEnter (?=[a-z])/g, '') : s)
      .replace(/hold shift/g, 'hold Shift')
      .replace(/Shift\+click/g, 'Shift')
      .match(
        /\$\{\d+\}|\n|<\/?[a-zA-Z]+(?:\s[^<>]*)?>|&(?:lt|gt|#\d+|nbsp);|(?:Ctrl|Shift|Alt|Cmd|Meta)\+[\w+]+|\b(?:Shift|Enter|Escape|Backspace|Tab|F\d{1,2})\b/g,
      ) || []
      ).filter((token) =>
        token !== 'Tab' ||
        s.trim() === 'Tab' ||
        /\b(?:press|pressing|key)\s+Tab\b/i.test(s) ||
        /(?:Ctrl|Shift|Alt|Cmd|Meta)\+Tab/.test(s),
      ).sort()
// These are typed commands, confirmation phrases or machine-readable examples.
// Translating them makes the corresponding workflow fail, even with valid JSON.
const literals = [
  'thymer-plugin.json', 'thymer-theme.json', 'team@thymer.com',
  'YYYY-MM-DD', '2026-02-14', '1.2.3', '1.0.15',
  '$ ls /thymer/', '$ query @task NOT @done', 'help ai', 'help shell',
  'help edit', 'help query', 'help thyctl', '@status="Done" OR @lead.Company="Acme"',
]
const confirmations = new Map([
  ["type 'delete' to confirm", ['delete']],
  ["Please type 'delete' to confirm.", ['delete']],
  ["You need to confirm by typing 'close'", ['close']],
  ['The theme base must be basic, simple, or none.', ['basic', 'simple', 'none']],
  ['The plugin type must be "global" or "collection".', ['global', 'collection']],
])
export function check(r, v) {
  assert(
    typeof v === 'string' && v.trim() && !v.includes('\uFFFD'),
    'Empty or invalid: ' + r.id,
  )
  assert.deepEqual(tokens(v, false), tokens(r.key, true), 'Special tokens: ' + r.id)
  for (const text of literals)
    if (r.key.includes(text)) assert(v.includes(text), 'Missing literal ' + text + ': ' + r.id)
  for (const text of confirmations.get(r.key) || [])
    assert(v.includes(text), 'Missing literal ' + text + ': ' + r.id)
  if (r.key.includes("letters 'delete'")) assert(/\bdelete\b/.test(v), 'delete: ' + r.id)
  if (r.key.startsWith('close:') || r.key.includes("letters 'close'"))
    assert(/\bclose\b/.test(v), 'close: ' + r.id)
}
export function validate() {
  const manifest = read('manifest.json')
  assert.equal(new Set(manifest.files).size, manifest.files.length)
  for (const path of manifest.files) {
    assert(
      !path.includes('..') &&
        !path.startsWith('/') &&
        fs.statSync(path).isFile(),
      path,
    )
  }
  const file = 'registry/strings.json'
  assert.equal(
    createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
    manifest.registrySha256,
  )
  const rows = read(file)
  const ids = new Map(rows.map((r) => [r.id, r]))
  const localeConfig = read('plugin/locale.json')
  const { defaultLocale, names } = localeConfig
  const pluginKeys = Object.keys(localeConfig.ru).sort()
  const installed = fs.readdirSync('locales', { withFileTypes: true })
    .filter((e) => e.isDirectory()).map((e) => e.name).sort()
  assert.deepEqual(installed, Object.keys(names).sort(), 'Unregistered or absent locale directory')
  assert(names && names[defaultLocale], 'Default locale must have a display name')
  assert.equal(defaultLocale, 'en', 'English is the source and fallback locale')
  for (const locale of Object.keys(names)) {
    assert(
      /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale),
      'Invalid locale code: ' + locale,
    )
    assert(
      typeof names[locale] === 'string' && names[locale].trim(),
      'Missing display name: ' + locale,
    )
  }
  assert.equal(ids.size, rows.length)
  for (const area of ['desktop', 'editor']) {
    const en = read('locales/en/' + area + '.json')
    const list = rows.filter((r) => r.area === area)
    assert.deepEqual(Object.keys(en).sort(), list.map((r) => r.key).sort())
    for (const r of list) {
      assert(
        Number.isSafeInteger(r.id) &&
          r.id > 0 &&
          r.refs.length &&
          r.refs.every(
            (x) =>
              manifest.sources[x.file] &&
              Number.isInteger(x.pos) &&
              x.pos >= 0 &&
              x.context,
          ),
      )
      assert.equal(en[r.key], r.key)
    }
  }
  assert(rows.every((r) => ['editor', 'desktop'].includes(r.area)))

  for (const locale of Object.keys(names).filter((code) => code !== defaultLocale)) {
    const dir = 'locales/' + locale + '/'
    const rules = read(dir + 'rules.json')
    assert(rules && typeof rules === 'object', 'Invalid rules for ' + locale)
    const extraKeys = new Set(Object.keys(localeConfig[locale] || {}))
    assert.deepEqual([...extraKeys].sort(), pluginKeys, 'Plugin keys: ' + locale)
    for (const area of ['desktop', 'editor']) {
      const translations = read(dir + area + '.json')
      const list = new Map(rows.filter((r) => r.area === area).map((r) => [r.key, r]))
      for (const row of list.values()) {
        assert(Object.hasOwn(translations, row.key), 'Missing ' + locale + '/' + area + ': ' + row.key)
        if (row.invariant) assert.equal(translations[row.key], row.key, 'Protected literal: ' + locale + '/' + row.id)
      }
      for (const [key, value] of Object.entries(translations)) {
        const row = list.get(key)
        assert(row || extraKeys.has(key), `Unknown ${locale}/${area} key: ${key}`)
        check({ id: locale + '/' + (row?.id ?? key), key }, value)
        if (locale === 'ru' && row)
          assert.equal(value === key, !!row.invariant, 'Invariant: ' + row.id)
      }
      for (const [key, variants] of Object.entries(rules.contexts?.[area] || {})) {
        const row = list.get(key)
        assert(row, `Unknown ${locale}/${area} context key: ${key}`)
        assert(variants && typeof variants === 'object')
        for (const value of Object.values(variants)) check(row, value)
      }
      if (locale === 'ru' && area === 'editor')
        for (const [key, value] of Object.entries(read('glossary.json')))
          assert.equal(translations[key], value, 'Glossary: ' + key)
    }
    for (const [id, indexes] of Object.entries(rules.omit || {})) {
      const row = ids.get(+id)
      assert(row, `Unknown ${locale} omit ID: ${id}`)
      assert(Array.isArray(indexes), `Invalid omit indexes: ${locale}/${id}`)
      for (const i of indexes)
        assert(row.key.includes('${' + i + '}'), `Unknown placeholder ${i}: ${locale}/${id}`)
    }
    for (const [id, forms] of Object.entries(rules.plurals || {})) {
      const row = ids.get(+id)
      assert(row, `Unknown ${locale} plural ID: ${id}`)
      assert(Number.isInteger(forms.index) && row.key.includes('${' + forms.index + '}'))
      const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories
      assert(typeof forms.other === 'string', `Missing other plural form: ${locale}/${id}`)
      for (const [category, value] of Object.entries(forms)) {
        if (category === 'index') continue
        assert(categories.includes(category), `Invalid ${locale} plural category: ${category}`)
        check(row, value)
      }
    }
    for (const [key, value] of Object.entries(localeConfig[locale] || {})) {
      const row = { id: 'plugin:' + key, key }
      check(row, value)
    }
  }
  console.log('Validated', rows.length, 'strings and', Object.keys(names).length, 'locales')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  validate()
