import { test } from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../lib/plugin.js';
import config from '../lib/config.js';
import { liteAdaptor } from '@mathjax/src/js/adaptors/liteAdaptor.js';

test('display sources retain comments, whitespace, and escaped attribute characters', async () => {
  const source = String.raw`
\text{a "quote"} + x < y % a comment & more
`;
  for (const [open, close] of [['$$', '$$'], ['\\[', '\\]']]) {
    const html = await plugin.render(open + source + close);
    const adaptor = liteAdaptor();
    const document = adaptor.parse(html);
    const block = adaptor.tags(adaptor.body(document), 'div').find(el => adaptor.getAttribute(el, 'class') === 'math-block');
    assert.equal(adaptor.getAttribute(block, 'data-tex'), source);
    assert.doesNotMatch(html, /<button|<textarea/);
  }
});

test('copy controls default on and can be disabled across excerpt fragments', async () => {
  assert.equal(config.siteOptions().copy_latex, true);
  assert.equal(config.siteOptions({ copy_latex: false }).copy_latex, false);
  const source = '\\[x=1\\]\n\n<!-- more -->\n\n\\[y=2\\]';
  const disabled = await plugin.render(source, { copy_latex: false });
  assert.equal((disabled.match(/data-copy-latex="false"/g) || []).length, 2);
  for (const options of [{}, { copy_latex: true }]) {
    assert.doesNotMatch(await plugin.render(source, options), /data-copy-latex="false"/);
  }
  for (const value of ['false', null, 0]) {
    assert.throws(() => config.siteOptions({ copy_latex: value }), /copy_latex must be a boolean/);
    await assert.rejects(plugin.render(source, { copy_latex: value }), /copy_latex must be a boolean/);
  }
});
