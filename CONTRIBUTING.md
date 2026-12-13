# Contributing translations

Translations are welcome. You can contribute a complete language or a small set of strings. Any untranslated string falls back to English. Pull requests should target the `plugin` branch; that branch contains the installable plugin and its language files.

## Add a language

1. Fork the repository and create a branch from `plugin`.
2. Pick a BCP 47 language code, such as `fr` or `pt-BR`. Add its display name to `names` in `plugin/locale.json`. Keep `en` as the default. Do not add a locale-specific translation for English itself.
3. Create `locales/<code>/editor.json`, `locales/<code>/desktop.json`, and `locales/<code>/rules.json`. Start the two translation files by copying `locales/en/editor.json` and `locales/en/desktop.json`. The English strings are the keys: keep them byte-for-byte unchanged and translate only their values. You may leave entries out while a translation is in progress; Thymer will show the English source for those entries.
4. Put `{ "contexts": {}, "omit": {}, "plurals": {} }` in `rules.json` to start. Use string IDs from `registry/strings.json` for `omit` and `plurals`. Preserve every `${0}` placeholder, line break, markup token, and keyboard shortcut. Plural categories must match `Intl.PluralRules` for your locale and include `other`. Context variants are used by the standalone translation helper, but are not yet applied by the in-app plugin; use a neutral translation where possible.
5. Add translations for plugin-owned labels in the object named after your locale in `plugin/locale.json` if needed. This object may be empty.

## Validate and build

Install the development dependencies and run the checks:

```sh
npm ci --ignore-scripts
npm test
node plugin/build.cjs
node plugin/test-build.cjs
cd plugin && node test.cjs
```

Include the generated `plugin/plugin.js` in the pull request so the language is available in the installable plugin. Review the diff to make sure it contains only the intended locale files, locale registration, and generated bundle. Do not edit the generated bundle by hand.

## Translation guidelines

- Keep terminology consistent in your locale. For Russian translations, follow the existing terms in `glossary.json`.
- Keep product names, URLs, code samples, and keyboard key names recognizable. Translate the surrounding instructions.
- Retain punctuation and whitespace when they affect rendering. Do not change capitalization in source keys.
- Prefer clear, concise UI wording. Check long labels in the app if possible.
- If a phrase is ambiguous, add a short note in the pull request instead of guessing at a global translation.

## Pull request checklist

- [ ] Target branch is `plugin`.
- [ ] The locale code and native display name are registered in `plugin/locale.json`.
- [ ] The locale has editor, desktop, and rules JSON files.
- [ ] `npm test` and the plugin checks pass.
- [ ] The generated `plugin/plugin.js` is included.
- [ ] The pull request description names the language and any intentionally untranslated areas.

---

# Помощь с переводом

Переводы приветствуются. Можно добавить новый язык целиком или перевести несколько строк. Если перевода нет, плагин показывает английский оригинал. Pull request нужно направлять в ветку `plugin`: в ней находятся файлы языков и устанавливаемая версия плагина.

Порядок добавления языка описан выше. Здесь перечислены основные шаги:

1. Создайте ветку от `plugin` и зарегистрируйте код языка и его название в `plugin/locale.json`.
2. Добавьте `locales/<код>/editor.json`, `locales/<код>/desktop.json` и `locales/<код>/rules.json`. Английские ключи копируйте без изменений, переводите только значения.
3. Сохраните подстановки `${0}`, переносы строк, разметку и сочетания клавиш. Правила форм множественного числа должны соответствовать `Intl.PluralRules` языка. Контекстные варианты пока применяются только в отдельном инструменте перевода, но не в плагине; по возможности выбирайте нейтральную формулировку.
4. Выполните команды проверки и сборки из раздела выше и включите полученный `plugin/plugin.js` в pull request.

