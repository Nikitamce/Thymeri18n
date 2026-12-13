import editor from '../locales/ru/editor.json' with { type: 'json' }
import desktop from '../locales/ru/desktop.json' with { type: 'json' }
import rules from '../locales/ru/rules.json' with { type: 'json' }
import rows from '../registry/strings.json' with { type: 'json' }

const ids = new Map(rows.map((r) => [r.area + '\0' + r.key, r.id]))
const plural = new Intl.PluralRules('ru')

// Pass the original template arguments, including positions outside HTML fragments.
export function translate(
  key,
  { locale = 'en', area = 'editor', context, args = [] } = {},
) {
  const dict = { editor, desktop }[area]
  const ru = /^ru(?:-|$)/i.test(locale) && dict && Object.hasOwn(dict, key)
  const id = ids.get(area + '\0' + key)
  const forms = ru && rules.plurals[id]
  const variants = ru && rules.contexts[area]?.[key]
  let text = ru ? dict[key] : key
  if (forms && Number.isFinite(args[forms.index])) {
    text = forms[plural.select(args[forms.index])] ?? forms.other
  }
  if (variants && Object.hasOwn(variants, context)) text = variants[context]
  const result = text
    .replace(/\$\{(\d+)\}/g, (token, index) => {
      if (ru && rules.omit[id]?.includes(Number(index))) return ''
      return args[index] ?? token
    })
  return ru && rules.omit[id] ? result.trimEnd() : result
}
