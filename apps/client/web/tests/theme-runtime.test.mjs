import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { themeBootstrap, initializeTheme, THEME_STORAGE_KEY } from '../src/providers/theme/theme-runtime.mjs';

function environment(saved, dark, blocked = false) {
  const attrs = {};
  const context = vm.createContext({
    window: {localStorage: {getItem(key) { assert.equal(key, THEME_STORAGE_KEY); if (blocked) throw Error('storage blocked'); return saved; }}, matchMedia(query) { assert.equal(query, '(prefers-color-scheme: dark)'); return {matches: dark}; }},
    document: {documentElement: {setAttribute(key,value) { attrs[key] = value; }}},
  });
  return {context, attrs};
}
for (const [stored, dark, expected] of [[null,false,'light'],[null,true,'dark'],['light',true,'light'],['dark',false,'dark'],['system',true,'dark'],['system',false,'light'],['invalid',true,'dark']]) {
  test(`initial bootstrap: saved=${stored}, OS dark=${dark}`, () => {
    const {context,attrs} = environment(stored,dark);
    vm.runInContext(themeBootstrap,context);
    assert.equal(attrs['data-theme'],expected);
  });
}
test('bootstrap handles unavailable storage', () => {
  const {context,attrs} = environment(null,true,true);
  vm.runInContext(themeBootstrap,context);
  assert.equal(attrs['data-theme'],'dark');
});
test('same runtime applies explicit and system selections', () => {
  const {context,attrs} = environment('light',true);
  const fn = vm.runInContext(`(${initializeTheme.toString()})`,context);
  assert.equal(fn('dark').resolvedTheme,'dark');
  assert.equal(fn('light').resolvedTheme,'light');
  assert.equal(fn('system').resolvedTheme,'dark');
  assert.equal(attrs['data-theme'],'dark');
});
