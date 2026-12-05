import { test } from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../lib/plugin.js';
const render = source => plugin.render(source, { path: 'markers.md' });

test('environment marker orders can mix and omit closing kinds', async () => {
  for (const kind of ['theorem', 'proof', 'figure', 'table', 'algorithm', 'bibtex']) {
    const body = {
      figure: String.raw`\includegraphics{a.png}`,
      table: String.raw`\begin{tabular}{c}A\\\end{tabular}`,
      algorithm: String.raw`\Return{A}\;`,
      bibtex: '@book{x, title={Book}, author={Doe, Jane}, year={2026}}'
    }[kind] || 'Content';
    const baseline = await render(`{% ${kind === 'figure' || kind === 'table' || kind === 'algorithm' ? 'begin ' + kind : kind + ' begin'} %}\n${body}\n{% end ${kind} %}`);
    for (const open of [`begin ${kind}`, `${kind} begin`]) {
      for (const close of [`end ${kind}`, `${kind} end`, 'end']) {
        assert.equal(await render(`{% ${open} %}\n${body}\n{% ${close} %}`), baseline);
      }
    }
  }
});

test('bare end closes the innermost statement and preserves code', async () => {
  const html = await render('{% begin theorem Title %}\n{% proof begin %}\n```\n{% end %}\n```\n{% end %}\n{% end %}');
  assert.equal((html.match(/<section/g) || []).length, 2);
  assert.match(html, /Title/);
  assert.match(html, /\{% end %\}/);
});

test('invalid environment boundaries fail explicitly', async () => {
  for (const source of [
    '{% end %}',
    '{% begin theorem %}\n{% end proof %}',
    '{% begin theorem %}\n{% end theorem extra %}',
    '{% begin bibtex %}\n{% end theorem %}',
    '{% begin bibtex %}\n{% bibtex begin %}',
    '{% table begin %}\n{% figure end %}',
    '{% begin proof %}\nMissing end'
  ]) await assert.rejects(plugin.render(source));
});


test('table width mode accepts every keyword order', async () => {
  const body = String.raw`\begin{tabular}{c}A\\\end{tabular}`;
  for (const mode of ['auto', 'full']) {
    const expected = await render(`{% begin table ${mode} %}\n${body}\n{% end %}`);
    for (const order of [`begin table ${mode}`, `begin ${mode} table`, `table begin ${mode}`, `table ${mode} begin`, `${mode} begin table`, `${mode} table begin`]) {
      assert.equal(await render(`{% ${order} %}\n${body}\n{% end %}`), expected);
    }
  }
});
