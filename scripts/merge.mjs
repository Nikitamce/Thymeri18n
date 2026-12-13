// Produce a review snapshot outside the published catalogs. Never change existing IDs.
import { read, check, validate } from './validate.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
validate()
const dir = process.argv[2] || '.work',
  dest = dir + '/review.json'
const src = read(dir + '/candidates.json'),
  existing = read('registry/strings.json')
const old = new Map(existing.map((r) => [r.id, r]))
const saved = fs.existsSync(dest) ? read(dest) : []
const pending = new Map(src.map((r) => [r.id, r]))
assert.equal(pending.size, src.length)
const additions = new Map()
function add(id, v, key, area) {
  const r = pending.get(id)
  assert(
    r && r.key === key && r.area === area && !old.has(id),
    'Unknown or already translated ID ' + id,
  )
  check(r, v)
  assert(!additions.has(id) || additions.get(id) === v, 'Conflicting ID ' + id)
  additions.set(id, v)
}
for (const { id, key, area, ru } of saved) add(id, ru, key, area)
for (const file of process.argv.slice(3)) {
  const batch = read(file)
  for (const [id, v] of Object.entries(batch)) {
    const r = pending.get(+id)
    assert(r && String(r.id) === id, 'Unknown ID ' + id)
    add(r.id, v, r.key, r.area)
  }
}
const result = src
  .filter((r) => additions.has(r.id))
  .map((r) => ({ ...r, ru: additions.get(r.id) }))
fs.writeFileSync(dest + '.tmp', JSON.stringify(result, null, 2) + '\n')
fs.renameSync(dest + '.tmp', dest)
console.log('New entries ready for review:', result.length)
