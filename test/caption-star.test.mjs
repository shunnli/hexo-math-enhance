import { test } from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../lib/plugin.js';

const block = (kind, body) => `{% begin ${kind} %}\n${body}\n{% end ${kind} %}`;
const image = String.raw`\includegraphics{x.svg}`;
const table = String.raw`\begin{tabular}{l}Cell\end{tabular}`;

test('starred figure and table captions render text without consuming numbers', async () => {
  for (const [kind, body, title] of [['figure', image, 'Figure'], ['table', table, 'Table']]) {
    const html = await plugin.render(block(kind, body + String.raw`\caption*{Unnumbered \textbf{title} $x$}`) + '\n\n' + block(kind, body + String.raw`\caption{Numbered}\label{test}`));
    assert.match(html, /Unnumbered <strong>title<\/strong>/);
    assert.match(html, /<svg/);
    assert.equal((html.match(new RegExp(title + ' 1\\.', 'g')) || []).length, 1);
    assert.doesNotMatch(html, new RegExp(title + ' 2\\.'));
    for (const captions of [String.raw`\caption*{Title}\label{x}`, String.raw`\label{x}\caption*{Title}`, String.raw`\caption*{One}\caption{Two}`]) {
      await assert.rejects(plugin.render(block(kind, body + captions)), /Cannot use label with caption\*|Only one caption/);
    }
  }
});

test('starred subcaptions do not consume letters and reject labels', async () => {
  const child = caption => String.raw`\begin{subfigure}{0.48\linewidth}` + image + caption + String.raw`\end{subfigure}`;
  const group = child(String.raw`\caption*{Plain}`) + child(String.raw`\caption{Numbered}\label{child}`);
  const html = await plugin.render(String.raw`See \ref{child}.` + '\n\n' + block('figure', group + String.raw`\caption{Group}`));
  assert.match(html, />1\(a\)<\/a>/);
  assert.match(html, /<strong>\(a\)<\/strong>/);
  assert.doesNotMatch(html, /<strong>\(b\)<\/strong>/);
  await assert.rejects(plugin.render(block('figure', child(String.raw`\caption*{Plain}\label{x}`) + String.raw`\caption{Group}`)), /Cannot use label/);
  await assert.rejects(plugin.render(block('figure', group + String.raw`\caption*{Group}`)), /numbered overall caption/);
  const plain = await plugin.render(block('figure', child(String.raw`\caption*{Plain}`) + String.raw`\caption*{Group}`));
  assert.doesNotMatch(plain, /<strong>|undefined/);
});
