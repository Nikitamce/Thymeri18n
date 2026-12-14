import { createRequire } from 'node:module'
import rows from '../registry/strings.json' with { type: 'json' }
import config from '../plugin/locale.json' with { type: 'json' }

const require = createRequire(import.meta.url)
const ids = new Map(rows.map((r) => [r.area + '\0' + r.key, r.id]))
const available = new Map(Object.keys(config.names).map(code => [code.toLowerCase(), code]))
const loaded = new Map()

function catalog(locale) {
  const tag = String(locale).toLowerCase()
  const code = available.get(tag) ?? available.get(tag.split('-')[0]) ??
    (/^zh(?:-(?:cn|sg|hans)(?:-|$)|$)/.test(tag) ? 'zh-Hans' : undefined)
  if (!code || code === config.defaultLocale) return
  // Paths are selected only by registered locale IDs, not user input.
  if (!loaded.has(code)) {
    const read = name => require('../locales/' + code + '/' + name + '.json')
    loaded.set(code, {
      editor: read('editor'), desktop: read('desktop'), extra: config[code],
      rules: read('rules'), plural: new Intl.PluralRules(code),
    })
  }
  return loaded.get(code)
}

// Pass original template arguments, including positions outside HTML fragments.
export function translate(
  key,
  { locale = 'en', area = 'editor', context, args = [] } = {},
) {
  const entry = catalog(locale)
  const dict = area === 'editor' || area === 'desktop' ? entry?.[area] : undefined
  const id = ids.get(area + '\0' + key)
  const rules = dict && entry.rules
  const forms = rules?.plurals?.[id]
  const variants = rules?.contexts?.[area]?.[key]
  let text = key
  if (dict && Object.hasOwn(dict, key)) text = dict[key]
  else if (dict && Object.hasOwn(entry.extra, key)) text = entry.extra[key]
  if (forms && Number.isFinite(args[forms.index]))
    text = forms[entry.plural.select(args[forms.index])] ?? forms.other
  if (variants && Object.hasOwn(variants, context)) text = variants[context]
  const omit = rules?.omit?.[id]
  const result = text.replace(/\$\{(\d+)\}/g, (token, index) => {
    if (omit?.includes(Number(index))) return ''
    return args[index] ?? token
  })
  return omit ? result.trimEnd() : result
}
