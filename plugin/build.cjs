const fs = require('fs')
const path = require('path')
const cfg = require('./locale.json')
const registry = require('../registry/strings.json')
const rules = require('../locales/ru/rules.json')
const editor = require('../locales/ru/editor.json')
const desktop = require('../locales/ru/desktop.json')
const templates = {editor:{},desktop:{}}
for (const {key,id,area} of registry) if (key.includes('${')) templates[area][key] = {omit:rules.omit[id],plurals:rules.plurals[id]}
const data = {defaultLocale:'en',names:cfg.names,catalogs:{ru:{extra:cfg.ru,editor,desktop,templates}}}
const lookup = fs.readFileSync(path.join(__dirname,'runtime.cjs'),'utf8').replace('module.exports =','')
const renderer = fs.readFileSync(path.join(__dirname,'renderer.cjs'),'utf8').replace('module.exports =','')
const output = `const thymerI18nData = ${JSON.stringify(data)};\nconst thymerI18nLookup = (${lookup});\nconst thymerI18nAttach = (${renderer});\nclass Plugin extends AppPlugin {\n  onLoad() {\n    const key = 'thymer-i18n-language';\n    const self = this;\n    this.i18nDisposed = false;\n    this.i18nIpc = {\n      async invoke(action, value) {\n        if (action.endsWith(':init')) return {locale: localStorage.getItem(key) === 'ru' ? 'ru' : 'en', data: thymerI18nData};\n        if (action.endsWith(':set') && (value === 'ru' || value === 'en')) { localStorage.setItem(key,value); self.i18nChanged?.({},value); return true; }\n        return false;\n      },\n      on(action, fn) { self.i18nChanged = fn; }\n    };\n    thymerI18nAttach(this.i18nIpc, thymerI18nLookup, window).then(observer => { if (this.i18nDisposed) observer?.dispose(); else this.i18nObserver = observer; }).catch(error => console.error('Thymer i18n',error));\n  }\n  onUnload() {\n    this.i18nDisposed = true;\n    this.i18nObserver?.dispose();\n    document.querySelectorAll('[data-thymer-language]').forEach(el => el.remove());\n  }\n}\n`
fs.writeFileSync(path.join(__dirname,'plugin.js'),output)
console.log('Built plugin.js', Buffer.byteLength(output))

