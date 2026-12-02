'use strict';

const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('playwright');
const plugin = require('../lib/plugin');

async function main() {
  const statements = ['theorem', 'proposition', 'corollary', 'lemma', 'definition', 'example', 'problem', 'proof', 'solution', 'remark', 'note']
    .map(kind => `{% ${kind} begin Sample title %}\nA short opening paragraph with $x^2 \\geq 0$.\n\nA second paragraph.\n{% ${kind} end %}`).join('\n\n');
  const body = await plugin.render(String.raw`Inline $A_{11}\in\mathbb R^{m\times m}$ and reference \(\eqref{eq:target}\).

${statements}

{% theorem begin Nested content %}
{% proof begin %}
\[${Array.from({ length: 30 }, (_, i) => `b_{${i}}`).join('+')}=0\]
{% proof end %}
{% theorem end %}

${'A paragraph providing room to scroll.\n\n'.repeat(35)}
\begin{align}
x &= 1 \label{eq:first} \\
y &= 2 \label{eq:target}
\end{align}

\[${Array.from({ length: 30 }, (_, i) => `a_{${i}}`).join('+')}=0\]

${'Trailing paragraph providing room to center.\n\n'.repeat(35)}`);
  const css = await plugin.stylesheet();
  const customFontBody = await plugin.render(statements, {
    statement_font: '"Courier New", monospace', statement_border_radius: 8, statement_border_width: 2
  });
  const noCopyBody = await plugin.render('\\[x=0\\]', { copy_latex: false });
  const quickstartPath = join(__dirname, '../examples/quickstart/quickstart.md');
  const latexSource = (await readFile(quickstartPath, 'utf8')).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const latexBody = await plugin.render(latexSource + String.raw`

{% begin table %}
\begin{tabular}{lrrrr}
\toprule
Method & Measurement one & Measurement two & Measurement three & Measurement four \\
\midrule
Example & 123456789 & 123456789 & 123456789 & 123456789 \\
\bottomrule
\end{tabular}
{% end table %}

{% begin algorithm %}
$x_i \gets x_i+1$\;
$\displaystyle\sum_{i=1}^n\frac{1}{i^2}$\;
$\begin{pmatrix}a&b\\c&d\end{pmatrix}$\;
Compute $\frac{${Array.from({ length: 30 }, (_, i) => `a_{${i}}`).join('+')}}{1}$\;
{% end algorithm %}`, { path: quickstartPath });
  const themedLatexBody = latexBody.replace(/(<table class="latex-tabular"[\s\S]*?<\/table>)/g, '<div class="table-wrap">$1</div>');
  const script = await readFile(join(__dirname, '../assets/anchors.js'), 'utf8');
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
    body { margin: 16px; font-family: Arial, sans-serif; font-size: 16px; line-height: 1.6; }
    pre { overflow-x: auto; }
    mjx-container:not([display]) { display: inline-grid !important; overflow: auto; padding: 8px; }
    table td, table th { border: 1px solid red; background: #eee; }
    .table-wrap { overflow-x: scroll; margin: 0 0 20px; border-radius: 5px; }
    ${css}</style><script defer src="/anchors.js"></script></head><body>${body}<div id="custom-font">${customFontBody}</div><div id="no-copy">${noCopyBody}</div><div id="latex-examples">${themedLatexBody}</div></body></html>`;
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', req.url === '/anchors.js' ? 'text/javascript' : 'text/html; charset=utf-8');
    res.end(req.url === '/anchors.js' ? script : html);
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE || undefined });
    const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, reducedMotion: 'reduce' });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    async function checkCaptions() {
      const tables = await page.locator('.latex-table > .latex-caption').evaluateAll(elements =>
        elements.map(element => getComputedStyle(element).textAlign));
      assert.ok(tables.length > 0, 'fixture must contain table captions');
      assert.ok(tables.every(alignment => alignment === 'center'), 'table captions must be centered');
      const algorithms = await page.locator('.latex-algorithm > .latex-caption').evaluateAll(elements =>
        elements.map(element => getComputedStyle(element).textAlign));
      assert.ok(algorithms.length > 0, 'fixture must contain algorithm captions');
      assert.ok(algorithms.every(alignment => alignment === 'start'), 'algorithm caption alignment must remain unchanged');
    }
    await checkCaptions();
    const desktopTables = await page.locator('.latex-table-scroll').evaluateAll(els => els.map(el => ({
      fits: el.scrollWidth <= el.clientWidth,
      overflow: getComputedStyle(el).overflowX,
      wrapperOverflow: getComputedStyle(el.firstElementChild).overflow,
      wrapperMargin: getComputedStyle(el.firstElementChild).marginBottom,
      extraHeight: el.offsetHeight - el.clientHeight
    })));
    assert.ok(desktopTables.some(table => table.fits), 'fixture should include tables that fit on desktop');
    for (const table of desktopTables) {
      assert.equal(table.wrapperOverflow, 'visible', 'theme wrapper must not add another scrollbar');
      assert.equal(table.wrapperMargin, '0px');
      assert.equal(table.overflow, 'auto');
      if (table.fits) assert.equal(table.extraHeight, 0, 'fitting tables should have no horizontal scrollbar');
    }
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const formula = page.locator('.math-block[data-tex*="eq:first"]');
    const copy = formula.locator('.math-copy');
    assert.equal(await copy.locator('svg').count(), 1, 'copy control should use an icon');
    assert.equal(await copy.getAttribute('aria-label'), '复制 LaTeX 源码');
    assert.equal(await copy.textContent(), '', 'idle control should have no visible text');
    const copyLayout = await formula.evaluate(block => {
      const button = block.querySelector('.math-copy').getBoundingClientRect();
      const box = block.getBoundingClientRect();
      const scroller = block.querySelector('.math-scroll').getBoundingClientRect();
      block.classList.remove('math-copy-ready');
      const plainHeight = block.getBoundingClientRect().height;
      block.classList.add('math-copy-ready');
      return {
        height: box.height, plainHeight,
        centerOffset: Math.abs(button.top + button.height / 2 - box.top - box.height / 2),
        leftOffset: Math.abs(button.left - box.left),
        overlaps: button.right > scroller.left
      };
    });
    assert.equal(copyLayout.height, copyLayout.plainHeight, 'copy control must not add vertical space');
    assert.ok(copyLayout.centerOffset < 1 && copyLayout.leftOffset < 1, 'copy control should be vertically centered at the left edge');
    assert.equal(copyLayout.overlaps, false, 'copy control should not cover formula content');
    assert.equal(await copy.evaluate(el => getComputedStyle(el).opacity), '0', 'copy control should be hidden at rest');
    await copy.focus();
    assert.equal(await copy.evaluate(el => getComputedStyle(el).opacity), '1', 'keyboard focus should reveal the control');
    await copy.evaluate(el => el.blur());
    await page.mouse.move(0, 0);
    await formula.hover();
    await page.waitForTimeout(100);
    assert.equal(await copy.evaluate(el => getComputedStyle(el).opacity), '0', 'brief hovering should not reveal the control');
    await page.mouse.move(0, 0);
    await page.waitForTimeout(450);
    assert.equal(await copy.evaluate(el => getComputedStyle(el).opacity), '0', 'leaving should cancel the pending reveal');
    await formula.hover();
    await page.waitForFunction(() => document.querySelector('.math-block[data-tex*="eq:first"]').classList.contains('math-copy-visible'));
    assert.equal(await copy.evaluate(el => getComputedStyle(el).opacity), '0.4', 'revealed icon should be subdued');
    assert.equal(await copy.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)', 'icon should not have a gray background');
    await page.mouse.move(0, 0);
    assert.equal(await copy.evaluate(el => getComputedStyle(el).opacity), '0', 'leaving should hide the control immediately');
    await formula.hover();
    await page.waitForFunction(() => document.querySelector('.math-block[data-tex*="eq:first"]').classList.contains('math-copy-visible'));
    await copy.click();
    await page.waitForFunction(() => [...document.querySelectorAll('.math-copy')].some(el => el.dataset.state === 'copied'));
    const expectedTex = String.raw`\begin{align}
x &= 1 \label{eq:first} \\
y &= 2 \label{eq:target}
\end{align}`;
    const copiedTex = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(copiedTex.replace(/\r\n/g, '\n'), expectedTex, 'copy should preserve the original AMS source (clipboard may use Windows line endings)');
    await page.evaluate(() => {
      window.originalWriteText = navigator.clipboard.writeText;
      window.originalExecCommand = document.execCommand;
      navigator.clipboard.writeText = () => Promise.reject(new Error('Denied'));
      document.execCommand = command => {
        window.fallbackCopy = { command, value: document.activeElement.value };
        return true;
      };
    });
    await copy.click();
    await page.waitForFunction(() => window.fallbackCopy);
    assert.deepEqual(await page.evaluate(() => window.fallbackCopy), { command: 'copy', value: expectedTex });
    assert.equal(await copy.evaluate(el => document.activeElement === el), true, 'fallback should restore keyboard focus');
    await page.evaluate(() => { document.execCommand = () => false; });
    await copy.click();
    await page.waitForFunction(() => [...document.querySelectorAll('.math-copy')].some(el => el.dataset.state === 'failed'));
    await page.evaluate(() => {
      navigator.clipboard.writeText = window.originalWriteText;
      document.execCommand = window.originalExecCommand;
      document.dispatchEvent(new Event('pjax:complete'));
      document.dispatchEvent(new Event('pjax:complete'));
    });
    assert.equal(await page.locator('.math-copy').count(), await page.locator('.math-enhance:not([data-copy-latex="false"]) .math-block[data-tex]').count(), 'PJAX initialization should not duplicate buttons');
    assert.equal(await page.locator('#no-copy .math-copy').count(), 0, 'disabled copying should stay disabled after PJAX');
    assert.equal(await page.locator('#no-copy .math-block').evaluate(el => getComputedStyle(el).paddingTop), '0px', 'disabled copying should reserve no button space');
    await page.evaluate(() => {
      const block = document.createElement('div');
      block.className = 'math-block';
      block.dataset.tex = 'x=1';
      document.querySelector('.math-enhance').append(block);
      document.dispatchEvent(new Event('pjax:complete'));
    });
    assert.equal(await page.locator('.math-block[data-tex="x=1"] .math-copy').count(), 1, 'PJAX should initialize newly inserted formulas');
    const fonts = await page.evaluate(() => {
      const root = document.querySelector('.math-enhance');
      const statement = root.querySelector('.statement');
      const theme = getComputedStyle(document.body).fontFamily;
      const defaultFont = getComputedStyle(statement).fontFamily;
      const enabledFont = getComputedStyle(document.querySelector('#custom-font .statement')).fontFamily;
      return { theme, defaultFont, enabledFont };
    });
    assert.equal(fonts.defaultFont, fonts.theme, 'statements should keep theme fonts by default');
    assert.match(fonts.enabledFont, /Courier New/, 'statements should apply the configured font list');
    const boxes = await page.evaluate(() => [...document.querySelectorAll('#custom-font .statement')].map(el => {
      const style = getComputedStyle(el);
      return { unboxed: el.matches('.proof, .solution, .remark, .note'), radius: style.borderTopLeftRadius, width: style.borderTopWidth };
    }));
    for (const box of boxes) {
      assert.equal(box.width, box.unboxed ? '0px' : '2px', 'only boxed environments should gain borders');
      if (!box.unboxed) assert.equal(box.radius, '8px');
    }
    const defaultBox = await page.locator('.theorem').first().evaluate(el => {
      const style = getComputedStyle(el);
      return { radius: style.borderTopLeftRadius, width: style.borderTopWidth };
    });
    assert.deepEqual(defaultBox, { radius: '0px', width: '1px' });
    const paragraphs = await page.locator('.theorem').first().evaluate(el => {
      const [title, first, second] = el.querySelectorAll(':scope > p');
      return {
        titleTop: title.getBoundingClientRect().top,
        firstTop: first.getBoundingClientRect().top,
        secondTop: second.getBoundingClientRect().top
      };
    });
    assert.ok(Math.abs(paragraphs.titleTop - paragraphs.firstTop) < 4, 'heading should run into the opening paragraph');
    assert.ok(paragraphs.secondTop > paragraphs.firstTop + 16, 'later paragraphs should remain separate blocks');
    const inline = await page.locator('.math-inline mjx-container').first().evaluate(el => ({
      display: getComputedStyle(el).display, overflow: getComputedStyle(el).overflow,
      height: el.getBoundingClientRect().height
    }));
    assert.equal(inline.display, 'inline');
    assert.equal(inline.overflow, 'visible');
    const link = page.locator('a[href*="mjx-eqn"]').first();
    await link.click();
    const centerError = () => page.evaluate(() => {
      const box = document.getElementById(decodeURIComponent(location.hash.slice(1))).getBoundingClientRect();
      return Math.abs(box.top + box.height / 2 - innerHeight / 2);
    });
    assert.ok(await centerError() < 2, 'equation click should center the target row');
    await page.reload();
    await page.waitForFunction(() => {
      const box = document.getElementById(decodeURIComponent(location.hash.slice(1))).getBoundingClientRect();
      return Math.abs(box.top + box.height / 2 - innerHeight / 2) < 2;
    });
    await page.setViewportSize({ width: 375, height: 812 });
    await checkCaptions();
    const mobile = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth, viewport: innerWidth,
      hasScroll: [...document.querySelectorAll('.math-scroll')].some(el => el.scrollWidth > el.clientWidth)
    }));
    assert.ok(mobile.width <= mobile.viewport, 'math must not widen the mobile page');
    assert.ok(mobile.hasScroll, 'long display math should scroll in its own container');
    const nested = await page.locator('.theorem .proof .math-scroll').evaluate(el => {
      const box = el.getBoundingClientRect();
      return { left: box.left, right: box.right, viewport: innerWidth, scrolls: el.scrollWidth > el.clientWidth };
    });
    assert.ok(nested.left >= 0 && nested.right <= nested.viewport && nested.scrolls, 'nested formulas should scroll within the mobile frame');
    const latexLayout = await page.evaluate(() => {
      const cell = document.querySelector('.latex-tabular td');
      return {
        cellBorder: getComputedStyle(cell).borderLeftWidth,
        cellBackground: getComputedStyle(cell).backgroundColor,
        tableScrolls: [...document.querySelectorAll('.latex-table-scroll')].some(el => el.scrollWidth > el.clientWidth),
        algorithmScrolls: [...document.querySelectorAll('.algorithm-line-text')].some(el => el.scrollWidth > el.clientWidth),
        algorithmVerticalScrollbars: [...document.querySelectorAll('.algorithm-line-text')].some(el => ['auto', 'scroll'].includes(getComputedStyle(el).overflowY)),
        algorithmMathFits: [...document.querySelectorAll('.algorithm-line-text')].every(el => {
          const top = el.getBoundingClientRect().top + el.clientTop;
          return [...el.querySelectorAll('svg')].every(svg => {
            const box = svg.getBoundingClientRect();
            return box.top >= top - 1 && box.bottom <= top + el.clientHeight + 1;
          });
        }),
        referencesResolve: [...document.querySelectorAll('.latex-reference')].every(el => document.getElementById(el.hash.slice(1)))
      };
    });
    assert.equal(latexLayout.cellBorder, '0px', 'booktabs should override theme cell grids');
    assert.equal(latexLayout.cellBackground, 'rgba(0, 0, 0, 0)');
    assert.ok(latexLayout.tableScrolls, 'wide tables should scroll locally');
    assert.ok(latexLayout.algorithmScrolls, 'unbreakable algorithm math should scroll locally');
    assert.equal(latexLayout.algorithmVerticalScrollbars, false, 'algorithm rows should never show vertical scrollbars');
    assert.ok(latexLayout.algorithmMathFits, 'tall formulas and subscripts should not be vertically clipped');
    assert.ok(latexLayout.referencesResolve, 'table and algorithm links should resolve');
    const touch = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    try {
      const touchPage = await touch.newPage();
      await touchPage.goto(`http://127.0.0.1:${server.address().port}`);
      assert.equal(await touchPage.locator('.math-copy').count(), 0, 'touch screens should not show copy controls');
      assert.equal(await touchPage.locator('.math-block').first().evaluate(el => getComputedStyle(el).paddingTop), '0px', 'touch screens should reserve no control space');
    } finally { await touch.close(); }
    console.log('Browser checks passed: statements, copy controls, PJAX, equation navigation, booktabs styling, table/algorithm references and mobile overflow.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
