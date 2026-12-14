import rows from '../registry/strings.json' with { type: 'json' }
import config from '../plugin/locale.json' with { type: 'json' }
import { read } from './validate.mjs'

const scopes = ['editor', 'desktop']
const source = scopes.map(area => rows.filter(r => r.area === area))
const extras = Object.keys(config.ru)
const report = []
for (const locale of Object.keys(config.names)) {
  if (locale === config.defaultLocale) continue
  const entry = { locale, identical: 0, missing: 0 }
  for (const [i, area] of scopes.entries()) {
    const catalog = read('locales/' + locale + '/' + area + '.json')
    const ready = source[i].filter(({ key }) =>
      Object.hasOwn(catalog, key) && typeof catalog[key] === 'string' && catalog[key].trim())
    entry[area] = ready.length + '/' + source[i].length
    entry.missing += source[i].length - ready.length
    entry.identical += ready.filter(({ key }) => catalog[key] === key).length
  }
  const extra = extras.filter(key => config[locale]?.[key]?.trim()).length
  entry.plugin = extra + '/' + extras.length
  entry.missing += extras.length - extra
  if (entry.missing) process.exitCode = 1
  report.push(entry)
}
console.table(report)
console.log('Identical registered values include protected names, shortcuts, units and cognates.')
console.log('Plugin aliases are counted separately; some overlap registered keys.')
