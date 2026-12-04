import { test } from 'node:test';
import assert from 'node:assert/strict';
import config from '../lib/config.js';
import plugin from '../lib/plugin.js';

test('table width accepts auto and full without leaking between renders', async () => {
  assert.equal(config.siteOptions().table_width, 'auto');
  assert.equal(config.siteOptions({ table_width: 'full' }).table_width, 'full');
  assert.match(await plugin.render('Table', { table_width: 'full' }), /--latex-table-width: 100%/);
  assert.doesNotMatch(await plugin.render('Table'), /--latex-table-width/);
  for (const value of ['wide', '', 100, null, false]) {
    assert.throws(() => config.siteOptions({ table_width: value }), /table_width/);
    await assert.rejects(plugin.render('Table', { table_width: value }), /table_width/);
  }
});

test('configuration fails clearly instead of silently ignoring mistyped switches', () => {
  for (const value of [false, null, [], 'true']) assert.throws(() => config.siteOptions(value), /math_enhance must be an object/);
  assert.throws(() => config.siteOptions({ enable: 'false' }), /math_enhance.enable must be a boolean/);
  assert.throws(() => config.siteOptions({ references: { links: { doi: 'false' } } }), /math_enhance.references.links.doi/);
  assert.throws(() => plugin.enabled({ math_enhance: 'true' }, { enable: false }), /Article math_enhance must be a boolean/);
  assert.equal(config.siteOptions().enable, false);
  assert.equal(config.siteOptions().statement_font, '');
  assert.equal(config.siteOptions({ statement_font: 'Georgia, serif' }).statement_font, 'Georgia, serif');
  for (const value of [false, null, 1, 'serif; color: red', '</style>', 'serif/*']) {
    assert.throws(() => config.siteOptions({ statement_font: value }), /statement_font must be a CSS font-family string/);
  }
  assert.equal(config.siteOptions({ references: { links: { doi: false } } }).references.links.url, true);
});

test('statement fonts are opt-in and preserved across excerpt fragments', async () => {
  const source = 'Intro\n\n<!-- more -->\n\n{% theorem begin %}\nBody\n{% theorem end %}';
  const enabled = await plugin.render(source, { statement_font: '"Times New Roman", serif' });
  assert.equal((enabled.match(/--statement-font: &quot;Times New Roman&quot;, serif/g) || []).length, 2);
  for (const options of [{}, { statement_font: '' }]) {
    assert.doesNotMatch(await plugin.render(source, options), /math-enhance-font/);
  }
  for (const value of [false, null, 1, 'serif; color: red', '</style>', 'serif/*']) {
    await assert.rejects(plugin.render(source, { statement_font: value }), /statement_font must be a CSS font-family string/);
  }
});

test('box dimensions support pixels, zero, and excerpts without leaking between renders', async () => {
  assert.equal(config.siteOptions().statement_border_radius, 0);
  assert.equal(config.siteOptions().statement_border_width, 1);
  const source = 'Intro\n\n<!-- more -->\n\n{% theorem begin %}\nBody\n{% theorem end %}';
  const html = await plugin.render(source, { statement_border_radius: 8.5, statement_border_width: 0 });
  assert.equal((html.match(/--statement-border-radius: 8.5px/g) || []).length, 2);
  assert.equal((html.match(/--statement-border-width: 0px/g) || []).length, 2);
  assert.doesNotMatch(await plugin.render(source), /--statement-border/);
  for (const key of ['statement_border_radius', 'statement_border_width']) {
    for (const value of [-1, Infinity, NaN, '2px', null, true]) {
      assert.throws(() => config.siteOptions({ [key]: value }), /must be a nonnegative number/);
      await assert.rejects(plugin.render(source, { [key]: value }), /must be a nonnegative number/);
    }
  }
});
