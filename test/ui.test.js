import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { core, read } from './load.js';

function screen(storage) {
  const fields = new Map();
  const el = id => {
    if (!fields.has(id)) fields.set(id, {
      textContent: '', value: '', options: [], classList: { remove() {} },
      addEventListener(name, fn) { this[name] = fn; },
      replaceChildren() { this.textContent = ''; },
      reportValidity() { return this.valueAsNumber >= 1 && this.valueAsNumber <= Number(this.max); },
      get valueAsNumber() { return Number(this.value); },
    });
    return fields.get(id);
  };
  el('dec-offset').value = '3';
  const window = { addEventListener(name, fn) { this[name] = fn; } };
  const document = { getElementById: el, querySelectorAll: () => [], addEventListener() {} };
  const sandbox = {
    window, document, TrevanionCore: core(),
    TrevanionI18n: { init() {}, onChange() {}, t: key => key },
    get localStorage() { if (!storage) throw new Error('blocked'); return storage; },
  };
  vm.runInNewContext(read('script.js'), sandbox);
  window.DOMContentLoaded();
  return el;
}

test('保存拒否時も初期化から抽出、入力の変更による結果の解除まで動作する', () => {
  const el = screen();
  assert.equal(el('auto-puncts').value, core().DEFAULT_PUNCTS);
  el('dec-text').value = ',xxa.xxb!xxc';
  el('dec-run').click();
  assert.equal(el('dec-result').textContent, 'abc');
  el('dec-text').input();
  assert.equal(el('dec-result').textContent, '');
  assert.equal(el('dec-to-frequency').hash, '');
  assert.equal(el('dec-sweep-result').hidden, true);
});

test('範囲外の保存値を復元せず、上限超えの設定で既定値の結果を出さない', () => {
  const out = String(core().MAX_OFFSET + 1);
  const el = screen({ getItem: key => key === 'tcl_offset' ? out : null });
  assert.equal(el('dec-offset').value, '3');
  el('dec-offset').value = out;
  el('dec-text').value = ',abc';
  el('dec-run').click();
  assert.equal(el('dec-result').textContent, '');
});

test('UTF-16の片側だけを拾っても、リンク作成とハイライトを中断しない', () => {
  const el = screen();
  el('dec-offset').value = '1';
  el('dec-text').value = ',😀a';
  el('dec-run').click();
  assert.ok(el('dec-to-frequency').href.endsWith('#text=%EF%BF%BD'));
  assert.match(el('dec-highlight').innerHTML, /class="hl"/);
});
