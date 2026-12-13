import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { parse } from 'acorn'
import { ancestor } from 'acorn-walk'
const secondary = [],
  rows = new Map(),
  dir = process.argv[2] || '.work'
for (const file of fs
  .readdirSync(dir)
  .filter((x) =>
    /^(app-[\w-]+\.js|main\.js|[\w-]*preload\.js|\w+\.html)$/.test(x),
  )
  .sort()) {
  const area = file.startsWith('app-') ? 'editor' : 'desktop',
    src = fs.readFileSync(dir + '/' + file, 'utf8')
  function add(key, context, pos) {
    key = key.trim()
    if (!/[A-Za-z]/.test(key) || key.length > 1700) return
    const id = area + '\0' + key
    if (!rows.has(id)) rows.set(id, { area, key, refs: [] })
    rows.get(id).refs.push({ file, pos, context })
  }
  function html(s, pos) {
    for (const m of s
      .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .matchAll(
        /(?:placeholder|title|aria-label|alt)=("([^"]*)"|'([^']*)')|>([^<>]+)</gi,
      )) {
      const v = m[2] ?? m[3] ?? m[4]
      if (v.includes('${') && /[A-Za-z]{2}/.test(v) && !/[;=]/.test(v))
        secondary.push(() => add(v, 'template', pos))
      if (!v.includes('${') && !/[;=]\s*[\w.]+\(/.test(v))
        add(v, m[4] ? 'text' : 'attribute', pos)
    }
  }
  if (file.endsWith('.html')) {
    html(src, 0)
    continue
  }
  function visit(n, _, a) {
    const s =
      n.type === 'Literal'
        ? n.value
        : n.quasis
            .map((q, i) => (i ? '${' + (i - 1) + '}' : '') + q.value.cooked)
            .join('')
    if (typeof s !== 'string' || !/[a-zA-Z]/.test(s)) return
    if (/<\/?[a-zA-Z][\w-]*(?:\s|>)/.test(s)) {
      html(s, n.start)
      return
    }
    const p = a.at(-2),
      field =
        p.key?.name ||
        p.left?.property?.name ||
        p.callee?.property?.name ||
        p.callee?.name ||
        p.type
    if (
      (/^[A-Z][A-Za-z' -]{1,60}[.!?…:]?$/.test(s) && !/[a-z][A-Z]/.test(s)) ||
      (/^[A-Z][a-z]+.{1,140}\$\{\d+\}/.test(s) && !/[=;<>]/.test(s))
    )
      secondary.push(() => add(s, field, n.start))
    const ui =
      /^(label|title|text|hint|description|message|detail|placeholder|inputPlaceholder|tooltip|name|textContent|innerText|confirm|alert|subtitle|caption|buttonText|defaultName|emptyText|ariaLabel|checkboxLabel|showToast|setText|setTitle|setTooltip|setPlaceholder)$/i.test(
        field,
      )
    if (
      /^(?:https?:|data:|[.#@/]|ti-|--|[a-z]+:\/)|[\\\x00]|[a-z]_[a-z]|^[\w.-]+\.[\w.-]+$/.test(
        s,
      ) ||
      /^(tag|className|icon|log|debug|warn|error|querySelector|addEventListener|style|id|type|key|category|value|code|action|event|classList|test|includes|startsWith|endsWith)$/.test(
        field,
      )
    )
      return
    if (
      (ui &&
        /^[A-Z]|[a-z] [a-z]/i.test(s) &&
        !(/^[a-z][\w-]*$/.test(s) && field === 'name')) ||
      (/^[A-Z][a-z]+[ ,!?…:]/.test(s) &&
        !/[;{}=]|=>/.test(s.replace(/\$\{\d+\}/g, ''))) ||
      (/^[A-Z][a-z]{2,}$/.test(s) &&
        ![
          'BinaryExpression',
          'SwitchCase',
          'MemberExpression',
          'ImportDeclaration',
        ].includes(field))
    )
      add(s, field, n.start)
  }
  ancestor(
    parse(src, {
      ecmaVersion: 'latest',
      sourceType: 'module',
      allowReturnOutsideFunction: true,
    }),
    { Literal: visit, TemplateLiteral: visit },
  )
}
for (const fn of secondary) fn()
const registry = JSON.parse(fs.readFileSync('registry/strings.json'))
const stable = new Map(registry.map((r) => [r.area + '\0' + r.key, r.id]))
let next = Math.max(...stable.values())
if (!rows.size) throw Error('No interface candidates found')
const list = [...rows.entries()].map(([k, r]) => ({
  id: stable.get(k) ?? ++next,
  ...r,
}))
const output = dir + '/candidates.json'
fs.writeFileSync(output + '.tmp', JSON.stringify(list))
fs.renameSync(output + '.tmp', output)
const excluded = new Set(JSON.parse(fs.readFileSync('registry/excluded.json')))
const fresh = list.filter((r) => {
  const key = r.area + '\0' + r.key
  return !stable.has(key) && !excluded.has(createHash('sha256').update(key).digest('hex'))
})
const batches = Array.from({ length: Math.ceil(fresh.length / 100) }, (_, i) =>
  fresh.slice(i * 100, i * 100 + 100),
)
fs.writeFileSync(dir + '/batches.json', JSON.stringify(batches, null, 2))
console.log({
  candidates: list.length,
  review: fresh.length,
  notSeen: registry.filter((r) => !rows.has(r.area + '\0' + r.key)).length,
})
