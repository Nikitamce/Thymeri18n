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
const tokens = (s) =>
  (
    s
      .replace(/hold shift/g, 'hold Shift')
      .replace(/(?<!press )(?<!pressing )\bEnter (?=[a-z])/g, '')
      .replace(/Shift\+click/g, 'Shift')
      .match(
        /\$\{\d+\}|\n|<\/?[a-zA-Z]+(?:\s[^<>]*)?>|&(?:lt|gt|#\d+|nbsp);|(?:Ctrl|Shift|Alt|Cmd|Meta)\+[\w+]+|\b(?:Shift|Enter|Escape|Backspace|Tab|F\d{1,2})\b/g,
      ) || []
  ).sort()
export function check(r, v) {
  assert(
    typeof v === 'string' && v.trim() && !v.includes('\uFFFD'),
    'Empty or invalid: ' + r.id,
  )
  assert.deepEqual(tokens(v), tokens(r.key), 'Special tokens: ' + r.id)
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
  const rows = read(file),
    ids = new Map(rows.map((r) => [r.id, r])),
    rules = read('locales/ru/rules.json')
  assert.equal(ids.size, rows.length)
  for (const area of ['desktop', 'editor']) {
    const en = read('locales/en/' + area + '.json'),
      ru = read('locales/ru/' + area + '.json')
    const list = rows.filter((r) => r.area === area)
    assert.deepEqual(Object.keys(en).sort(), list.map((r) => r.key).sort())
    assert.deepEqual(Object.keys(en).sort(), Object.keys(ru).sort())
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
      assert.equal(ru[r.key] === r.key, !!r.invariant, 'Invariant: ' + r.id)
      check(r, ru[r.key])
    }
    for (const [k, variants] of Object.entries(rules.contexts[area] || {})) {
      const r = list.find((r) => r.key === k)
      for (const v of Object.values(variants)) check(r, v)
    }
    if (area === 'editor')
      for (const [k, v] of Object.entries(read('glossary.json')))
        assert.equal(ru[k], v)
  }
  assert(rows.every((r) => ['editor', 'desktop'].includes(r.area)))
  for (const [id, indexes] of Object.entries(rules.omit)) {
    for (const i of indexes) assert(ids.get(+id).key.includes('${' + i + '}'))
  }
  for (const [id, forms] of Object.entries(rules.plurals)) {
    const r = ids.get(+id)
    assert(r.key.includes('${' + forms.index + '}'))
    for (const k of ['one', 'few', 'many', 'other']) check(r, forms[k])
  }
  console.log('Validated', rows.length)
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  validate()
