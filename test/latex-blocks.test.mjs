import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liteAdaptor } from '@mathjax/src/js/adaptors/liteAdaptor.js';
import plugin from '../lib/plugin.js';
import { renderMarkdown } from '../core/node.mjs';

const table = String.raw`{% begin table %}
\centering
\caption{Results \textbf{in bold}}
\label{tab:results}
\begin{tabular}{@{}lcr@{}}
\toprule
Method & Error & Steps \\
\midrule
A \& B & $x_1^2$ & 12 \\
\multicolumn{2}{c}{Combined result} & 20 \\
\bottomrule
\end{tabular}
{% end table %}`;

const algorithm = String.raw`{% begin algorithm %}
\caption{Sum positive entries}
\label{alg:sum}
\LinesNumbered
\DontPrintSemicolon
\KwIn{A vector $x$}
\KwOut{A sum $s$}
$s \gets 0$\;
\For{$i \gets 1$ \KwTo $n$}{
  \eIf{$x_i>0$}{ $s\gets s+x_i$\; }{ \tcp{Skip this entry} }
}
\Return{$s$}\;
{% end algorithm %}`;

const adaptor = liteAdaptor();
test('table width modes override the default only for their own block', async () => {
  const source = ['auto', 'full', ''].map(mode => table.replace('{% begin table %}', `{% begin table ${mode} %}`).replace('\\label{tab:results}', '')).join('\n\n');
  for (const table_width of ['auto', 'full']) {
    const html = await plugin.render(source, { table_width });
    const figures = [...html.matchAll(/<figure class="latex-table"[^>]*>/g)].map(match => match[0]);
    assert.match(figures[0], /--latex-table-width: auto/);
    assert.match(figures[1], /--latex-table-width: 100%/);
    assert.doesNotMatch(figures[2], /--latex-table-width/);
  }
  for (const source of [table.replace('begin table', 'begin table wide'), table.replace('end table', 'end table auto'), '{% begin figure auto %}\n{% end figure %}']) {
    await assert.rejects(plugin.render(source), /width mode/);
  }
});
function elements(html, tag) { return adaptor.tags(adaptor.body(adaptor.parse(html)), tag); }
function block(kind, source) { return `{% begin ${kind} %}\n${source}\n{% end ${kind} %}`; }

test('booktabs tables have semantic headers, alignment, merged columns and inline math', async () => {
  const html = await plugin.render(table);
  assert.match(html, /<thead><tr><th class="latex-align-l" scope="col">Method/);
  assert.match(html, /<td class="latex-align-c" colspan="2">Combined result/);
  assert.match(html, /A &amp; B/);
  assert.match(html, /Results <strong>in bold<\/strong>/);
  assert.match(html, /<svg/);
  assert.equal(elements(html, 'tr').length, 3);
  assert.equal(elements(html, 'th').length, 3);
});

test('algorithm2e retains spaces, nested branches, math and numbered instructions', async () => {
  const html = await plugin.render(algorithm);
  assert.match(html, /<strong>Input:<\/strong> A vector/);
  assert.match(html, /<strong>Output:<\/strong> A sum/);
  assert.match(html, /<strong>to<\/strong>/);
  assert.match(html, /--algorithm-depth: 2/);
  assert.match(html, /algorithm-comment/);
  assert.match(html, /Skip this entry/);
  assert.match(html, /<strong>return<\/strong>/);
  const numbers = elements(html, 'span').filter(el => adaptor.getAttribute(el, 'class') === 'algorithm-line-number').map(el => adaptor.textContent(el)).filter(Boolean);
  assert.deepEqual(numbers, ['1', '2', '3', '4', '5', '6', '7', '8']);
  assert.match(html, /<svg/);
});

test('algorithm options, while, repeat, else-if and escaped punctuation', async () => {
  const html = await plugin.render(String.raw`{% begin algorithm %}
\KwData{A \texttt{buffer}}
\KwResult{An answer}
\While{$x>0$}{Decrease $x$\;}
\If{$x=0$}{Write A\;}
\ElseIf{$x<0$}{Write B\;}
\Else{Write C\;}
\Repeat{$x=0$}{Decrease $x$\;}
Print 50\% and \$1\;
{% end algorithm %}`);
  assert.doesNotMatch(html, /algorithm-line-number/);
  assert.match(html, /Decrease /);
  assert.match(html, /<strong>else if<\/strong>/);
  assert.match(html, /<strong>until<\/strong>/);
  assert.match(html, /Print 50% and \$1;/);
});

test('forward references resolve, number independently, and reset per article', async () => {
  const source = String.raw`Table \ref{tab:results}, Algorithm \ref{alg:sum}.

` + table + '\n\n' + algorithm;
  const results = await Promise.all(['one.md', 'two.md'].map(path => plugin.render(source, { path })));
  for (const html of results) {
    assert.match(html, /Table 1\./);
    assert.match(html, /Algorithm 1\./);
    const ids = new Set(elements(html, 'figure').map(el => adaptor.getAttribute(el, 'id')));
    for (const link of elements(html, 'a')) assert.ok(ids.has(adaptor.getAttribute(link, 'href').slice(1)));
  }
  assert.notEqual(adaptor.getAttribute(elements(results[0], 'figure')[0], 'id'), adaptor.getAttribute(elements(results[1], 'figure')[0], 'id'));
});

test('tables inside statements, lists and blockquotes coexist with math environments', async () => {
  const bare = block('table', String.raw`\begin{tabular}{cc}
\toprule
$\begin{matrix}1 & 2 \\ 3 & 4\end{matrix}$ & $a\&b$ \\
\bottomrule
\end{tabular}`);
  for (const source of [
    '{% theorem begin %}\n' + bare + '\n{% theorem end %}',
    '> ' + bare.replaceAll('\n', '\n> '),
    '- Item\n\n  ' + bare.replaceAll('\n', '\n  ')
  ]) {
    const html = await plugin.render(source);
    assert.equal(elements(html, 'table').length, 1);
    assert.equal(elements(html, 'td').length, 2);
    assert.match(html, /data-mml-node="mtable"/);
  }
  assert.match(await plugin.render(String.raw`\begin{align}x&=1\end{align}`), /<svg/);
});

test('code markers remain literal and comments cannot close an environment', async () => {
  const literal = await plugin.render('```tex\n' + table + '\n```\n\n`{% begin algorithm %}`');
  assert.doesNotMatch(literal, /class="latex-table"|class="latex-algorithm"/);
  const html = await plugin.render(block('table', String.raw`\begin{tabular}{l}
% {% end table %}
% \end{tabular}
100\% valid \\
\end{tabular}`));
  assert.match(html, /100% valid/);
});

test('table and algorithm text is escaped instead of executing HTML', async () => {
  const html = await plugin.render(String.raw`{% begin table %}
\caption{<img src=x onerror=alert(1)>}
\begin{tabular}{l}<script>alert(1)</script>\end{tabular}
{% end table %}

{% begin algorithm %}
Print <svg onload=alert(1)>\;
{% end algorithm %}`);
  assert.doesNotMatch(html, /<script|<img|<svg/);
  assert.match(html, /&lt;script&gt;/);
});

test('unsupported and malformed environments fail with useful errors', async () => {
  const invalid = [
    [block('table', String.raw`\begin{tabular}{cc}a\\\end{tabular}`), /row has 1 columns; expected 2/],
    [block('table', String.raw`\begin{tabular}{p{3cm}}a\end{tabular}`), /Supported tabular columns/],
    [block('table', String.raw`\begin{tabular}{l}a`), /Unclosed tabular/],
    ['{% begin table %}\n{% end algorithm %}', /Mismatched/],
    ['{% begin table %}\n', /Unclosed table block/],
    ['{% end algorithm %}', /Unexpected end marker/],
    [block('table', '{% begin algorithm %}'), /cannot nest/],
    [block('algorithm', 'Missing terminator'), /End algorithm statements/],
    [block('algorithm', String.raw`\If{$x$}{oops\;`), /Unclosed .* group/],
    [block('algorithm', String.raw`\Else{oops\;}`), /Else must follow/],
    [block('algorithm', String.raw`\input{secret}\;`), /Unsupported text command/],
    [block('table', String.raw`\label{tab:x}\begin{tabular}{l}a\end{tabular}`), /needs a caption/]
  ];
  for (const [source, error] of invalid) await assert.rejects(plugin.render(source), error);
  await assert.rejects(plugin.render(table + '\n\n' + table), /Duplicate table, algorithm or figure label/);
  await assert.rejects(plugin.render(String.raw`\ref{missing}`), /Unknown table, algorithm or figure label/);
});

test('plain table and algorithm text contributes to word count without counting math', async () => {
  const result = await renderMarkdown(block('table', String.raw`\begin{tabular}{l}two words $x$\end{tabular}`));
  assert.equal(result.wordCount, 2);
});
