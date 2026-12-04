import { test } from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../lib/plugin.js';

const figure = body => `{% begin figure %}\n${body}\n{% end figure %}`;
const child = String.raw`\begin{subfigure}[t]{0.48\textwidth}
\includegraphics[width=1\linewidth]{left.svg}
\caption{Left $x$}\label{fig:left}
\end{subfigure}`;

test('subfigures have child references, captions and stable group numbering', async () => {
  const html = await plugin.render(String.raw`See \ref{fig:right} and \ref{fig:pair}.` + '\n\n' + figure(child + '\n\\hfill\n' + child.replaceAll('left', 'right') + String.raw`\caption{Pair}\label{fig:pair}`));
  assert.match(html, />1\(b\)<\/a>/);
  assert.match(html, />1<\/a>/);
  assert.match(html, /--subfigure-width: 48%/);
  assert.match(html, /width: 100%/);
  assert.match(html, /<strong>\(a\)<\/strong>/);
  assert.match(html, /<strong>\(b\)<\/strong>/);
  assert.match(html, /Figure 1\./);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(match[1]));
});

test('malformed and ambiguous subfigures fail with source context', async () => {
  for (const body of [child, child + child + '\\caption{Pair}', child.replace('\\end{subfigure}', '') + '\\caption{Pair}', child.replace('[t]', '[b]'), child.replace('0.48', '0'), '\\includegraphics{x.svg}' + child, child + '\\includegraphics{x.svg}', child.replace('\\includegraphics', '\\begin{subfigure}{0.5\\linewidth}\\includegraphics')]) {
    await assert.rejects(plugin.render(figure(body)), /LaTeX figure at line 1:|Duplicate table, algorithm or figure label/);
  }
});
test('figures support forward references, sizing, caption math and independent numbering', async () => {
  const html = await plugin.render(String.raw`See \ref{fig:x}.` + '\n\n' + figure(String.raw`\includegraphics[width=0.8\linewidth]{/images/x.svg}
\caption{Plot $x^2$}\label{fig:x}`));
  assert.match(html, /class="latex-reference" href="#[^"]+">1<\/a>/);
  assert.match(html, /src="\/images\/x.svg"/);
  assert.match(html, /width: 80%/);
  assert.match(html, /Figure 1\./);
  assert.match(html, /<svg/);
  assert.ok(html.indexOf('<img') < html.indexOf('<figcaption'));
  assert.match(await plugin.render(figure(String.raw`\includegraphics{x.png}\caption{Again}`)), /Figure 1\./);
});

test('invalid figure syntax fails with context; fenced examples stay literal', async () => {
  for (const body of [String.raw`\caption{Missing image}`, String.raw`\includegraphics{javascript:alert(1)}`, String.raw`\includegraphics[width=2\linewidth]{x.png}`, String.raw`\includegraphics{x.png}\includegraphics{y.png}`, String.raw`\includegraphics{x.png}\label{fig:x}`]) {
    await assert.rejects(plugin.render(figure(body)), /LaTeX figure at line 1:/);
  }
  await assert.rejects(plugin.render('{% begin figure %}\n\\includegraphics{x.png}'), /Unclosed figure/);
  const html = await plugin.render('```latex\n' + figure('invalid') + '\n```');
  assert.doesNotMatch(html, /<figure/);
});
