import { test } from 'node:test'
import assert from 'node:assert/strict'
import { translate as t } from './translate.mjs'
import { check } from './validate.mjs'
const ru = { locale: 'ru-RU' }
test('English fallback and exact keys', () => {
  assert.equal(t('Settings'), 'Settings')
  assert.equal(t('Settings', ru), 'Настройки')
  assert.equal(t('Settings', { locale: 'zz-ZZ' }), 'Settings')
  assert.equal(t('January', { locale: 'de-DE' }), 'Januar')
  assert.equal(t('January', { locale: 'zh-Hans' }), t('January', { locale: 'zh-CN' }))
  assert.notEqual(t('January', { locale: 'zh-CN' }), 'January')
  assert.equal(t('January', { locale: 'zh-Hant' }), 'January')
  assert.equal(t('settings', ru), 'settings')
  assert.equal(t('toString', ru), 'toString')
})
test('Context and area', () => {
  assert.equal(t('Home', ru), 'Главная')
  assert.equal(t('Home', { ...ru, context: 'keyboard' }), 'Home')
  assert.equal(t('View', { ...ru, area: 'desktop' }), 'Вид')
  assert.equal(t('View', ru), 'Представление')
})
test('Substitution and plurals', () => {
  const key = 'Migrated ${0} record${1}'
  for (const [n, word] of [
    [1, 'запись'],
    [2, 'записи'],
    [5, 'записей'],
    [11, 'записей'],
    [21, 'запись'],
    [1.5, 'записи'],
  ]) {
    assert(t(key, { locale: 'ru', args: [n, 's'] }).endsWith(n + ' ' + word))
  }
  assert.equal(t(key, { args: [2, 's'] }), 'Migrated 2 records')
  assert.equal(t('Unknown ${0}', { ...ru, args: ['$&'] }), 'Unknown $&')
})
test('Reject damaged translations', () => {
  for (const key of ['Test ${0}', 'Test\nx', '<b>Test</b>', 'Test Ctrl+I'])
    assert.throws(() => check({ key, id: 1 }, 'Тест'))
})
