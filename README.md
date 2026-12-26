<div align="center">

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [العربية](README.ar.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [বাংলা](README.bn.md) · [Português](README.pt.md) · [Bahasa Indonesia](README.id.md)

</div>

# Thymer i18n

Community translations for the Thymer workspace interface. English is the default language and the fallback for any missing translation. The plugin keeps the selected language on the current device.

> Version 1.4.1 includes all 3,948 keys in the repository’s English snapshot (3,775 editor and 173 desktop) in all 13 language dictionaries, including English. This is catalog coverage, not a guarantee that every string in a newer Thymer release is covered. Version 1.4.1 retranslates strings in Simplified Chinese, French and Bengali that had been machine-translated, and makes their terminology consistent.

## Install from a link

1. Open your Thymer workspace and press **Ctrl+P** (**Cmd+P** on macOS).
2. Find **Plugins**, then choose **Add plugin → Install from URL**.
3. Paste this manifest URL:

   ```text
   https://github.com/Nikitamce/Thymeri18n/blob/plugin/plugin/thymer-plugin.json
   ```

4. Choose **Load Plugin**, then **Open Draft → Preview → Save**.

To update an existing installation, use **Plugins → Check for updates → Update**, then **Open Draft → Preview → Save**.

## Choose a language

Open your profile menu in the upper-left corner, select **Settings**, and choose a language from the **Interface language** selector at the top of the settings sidebar.

![Open Settings from the profile menu](docs/images/open-settings.png)

![Choose a language in Settings](docs/images/select-language.png)

The plugin translates text inside the workspace. It does not translate the login screen, operating-system menus, or note content. Thymer updates may introduce new interface strings that need translations.

## Help with a translation

Pull requests for languages and corrections are welcome. Use the exact English source keys, preserve placeholders and shortcuts, and open the pull request against the `plugin` branch. See the [contribution guide](CONTRIBUTING.md) for the full workflow.

## Repository contents

- `locales/` — English source and language dictionaries.
- `registry/strings.json` — stable IDs and context for interface strings.
- `plugin/` — installable global plugin and build tools.
- `scripts/` — extraction, validation, coverage, and translation helpers.

## Validate and build

Requires Node.js 22.12 or newer.

```sh
npm ci --ignore-scripts
npm test
npm run coverage
node plugin/build.cjs
node plugin/test-build.cjs
cd plugin && node test.cjs
```
