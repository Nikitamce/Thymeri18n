import rows from '../registry/strings.json' with { type: 'json' }
import fs from 'node:fs'
for (const area of ['editor', 'desktop']) {
  const ru = JSON.parse(fs.readFileSync('locales/ru/' + area + '.json'))
  const list = rows.filter((r) => r.area === area)
  const ready = list.filter(
    (r) => Object.hasOwn(ru, r.key) && ru[r.key]?.trim(),
  )
  const same = ready.filter((r) => r.key === ru[r.key]).length
  console.log({
    area,
    registered: list.length,
    translated: ready.length - same,
    unchanged: same,
    missing: list.length - ready.length,
  })
}
