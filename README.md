# Hexo Math Enhance

Add **math, theorem environments, LaTeX figures, tables, algorithms, and references** to Hexo. MathJax 4 renders formulas to SVG at build time, with equation numbering, cross-references, and centered navigation.

[Syntax guide](SYNTAX.md) · [Quickstart](examples/quickstart/quickstart.md)

## 📦 Installation

Requires Node.js ≥ 22.13, Hexo ≥ 7, and Git. Run in your blog directory:

```sh
npm install github:shunnli/hexo-math-enhance
```

For npm 12+, allow direct Git dependencies in your blog's `.npmrc`:

```ini
allow-git=root
```

If npm 12 reports blocked `hexo-util` install scripts, review them with `npm install-scripts ls`, then run `npm install-scripts approve hexo-util` and `npm rebuild hexo-util` in your blog directory. These scripts generate code-highlighting language aliases. Approvals belong to the root project; this plugin's development approvals do not carry over to your blog.

For a **private repository**, configure an SSH key with repository access and install via SSH:

```sh
npm install git+ssh://git@github.com/shunnli/hexo-math-enhance.git
```

CI builds also need repository access, such as a read-only deploy key.

Hexo loads the plugin automatically. Keep your existing Markdown renderer for articles with math enhancement disabled.

## ⚙️ Configuration

Add settings to your blog's `_config.yml`. All defaults are shown below:

```yaml
math_enhance:
  enable: false               # Site-wide default
  copy_latex: true            # Show a LaTeX copy icon on display formulas (mouse devices)
  table_width: auto           # auto: fit content and center; full: fill available width
  statement_font: ""          # CSS font-family for statement text; empty follows theme
  # statement_font: 'Georgia, "Times New Roman", "Noto Serif CJK SC", serif'
  statement_border_radius: 0  # Corner radius in px; e.g. 8 for rounded boxes
  statement_border_width: 1   # Border width in px; e.g. 2 for a thicker border
  references:
    title: References         # Bibliography heading
    backlinks: false          # Links back to citations
    links:
      doi: true               # DOI links
      url: true               # Article / PDF links
      google_scholar: true    # Google Scholar searches
```

Article front matter **overrides the site-wide default**. Use `true` or `false`, or omit the field to inherit the default:

```yaml
---
title: A Mathematical Article
math_enhance: true
---
```

Use booleans without quotes.

## 🔍 Syntax checking

After installation, check articles without generating the site:

```sh
npx math-enhance-check source/_posts
npx math-enhance-check source/_posts/example.md
```

Accepts multiple files or directories; directories are searched recursively for Markdown files. Each failure prints the file path and renderer error, including source line numbers when available. Checking continues after failures and ends with a summary. Exit code is `0` on success and `1` on errors (including missing inputs or no Markdown files).

The checker uses the plugin renderer to validate statements, figures, tables, algorithms, citations, external bibliography files, and TeX. It checks every selected article regardless of `math_enhance`, skips YAML front matter while preserving line offsets, and uses default plugin settings rather than loading Hexo configuration. It does not validate front matter contents or guarantee detection of typos parsed as ordinary text. No site output is written.

## ✍️ Writing

### Mathematics

Use `$...$` or `\(...\)` for inline math; `$$...$$`, `\[...\]`, or bare AMS environments for display math:

```markdown
Inline math $E=mc^2$, with a reference to \(\eqref{eq:energy}\).

\begin{align}
E &= mc^2 \label{eq:energy} \\
p &= mv \notag
\end{align}
```

Forward references, `\tag`, and document-local macros are supported. Equation numbering resets per article; long formulas scroll horizontally.

On devices with a fine pointer and hover support, hover over a display formula for 400 ms to reveal a subdued copy icon at its left edge, vertically centered without extra space above or below the formula. Moving away hides it immediately; keyboard focus reveals it without a delay. A check mark indicates success; a cross indicates failure. Accessible labels and a tooltip describe the action. Touch devices do not show the control or reserve space for it. It copies the formula source without outer `$$` or `\[...\]` delimiters; AMS `\begin{...}` / `\end{...}` environments are preserved. Macros defined elsewhere in the article are not included. This feature is enabled by default; set `math_enhance.copy_latex` to `false` to hide the button and remove its reserved space.

### Theorems and proofs

```markdown
{% begin theorem Nonnegative squares %}
Every real number $x$ satisfies $x^2\geq 0$.

{% begin proof %}
If $x<0$, then $x^2=(-x)^2\geq 0$; the remaining case is immediate.
{% end proof %}
{% end theorem %}
```

Environments can nest. Put markers on separate lines; theorems are not numbered automatically. Other environments include `lemma`, `definition`, and `remark`.

Statements keep your theme's fonts by default, with inline headings, thin colored frames, and pale backgrounds inspired by mathematical notes. Set `statement_font` under `math_enhance` in your blog's `_config.yml` to a CSS font-family list, for example `statement_font: 'Georgia, "Times New Roman", serif'`. An empty string (the default) keeps the theme fonts. Fonts must be available on the reader's device or loaded by your theme. This setting does not change MathJax formula fonts. Proofs, solutions, and notes remain unboxed. Remarks use a left border to mark their full extent. Narrow screens use tighter padding; long formulas still scroll within their blocks. Dark colors follow `data-theme="dark"` (including Butterfly), or the system preference when no explicit light/dark theme is set on the root element.

Set `statement_border_radius` and `statement_border_width` to nonnegative numbers (pixels, decimals allowed) to adjust all boxed environments. Defaults are square corners and a 1px border; a width of `0` hides the border while retaining the background. Proofs, solutions, and notes remain unboxed. Remarks use a left border to mark their full extent.

Override the CSS variables in your theme's custom stylesheet to adjust the appearance, for example:

```css
.math-enhance {
  --statement-purple: #6941ad;
  --statement-tint: 8%;
}
```

### Figures and subfigures

Insert an existing image with a numbered caption and cross-reference:

```latex
See Figure \ref{fig:diagram}.

{% begin figure %}
\centering
\includegraphics[width=0.8\linewidth]{/images/diagram.svg}
\caption{A diagram with inline math $x^2$}
\label{fig:diagram}
{% end figure %}
```

For side-by-side images, put `subfigure` environments inside the figure:

```latex
See Figure \ref{fig:pair}, especially \ref{fig:left}.

{% begin figure %}
\begin{subfigure}{0.48\textwidth}
\includegraphics[width=1\linewidth]{/images/left.svg}
\caption{Left view}
\label{fig:left}
\end{subfigure}
\hfill
\begin{subfigure}{0.48\textwidth}
\includegraphics[width=1\linewidth]{/images/right.svg}
\caption{Right view}
\label{fig:right}
\end{subfigure}
\caption{Comparison of two views}
\label{fig:pair}
{% end figure %}
```

Figure captions appear below images and are numbered independently of tables and algorithms. Subcaptions display `(a)`, `(b)`, etc.; `\ref{fig:left}` displays `1(a)`. Subfigure groups require an overall caption, and each label requires a caption. Images sit side by side when space permits and stack on screens at most 600px wide.

Use browser-supported images such as SVG, PNG, JPEG, or WebP; PDF/EPS conversion and TikZ are not supported. Image paths follow browser URL rules. Captions support inline math, text formatting, and `\ref` cross-references, but not bibliography citations (`[@key]` or `\cite`). See the [figure syntax guide](SYNTAX.md#figures) for supported widths and other limits.

Use `\caption*{...}` for an unnumbered figure, subfigure, or table caption. It displays only the title and does not advance the corresponding counter. Do not combine it with `\label`; subfigure labels also require a numbered overall caption.

### Tables and algorithms

Put table content inside `{% begin table %}` / `{% end table %}` markers on separate lines. Booktabs-style tables use `l`, `c`, and `r` columns and `\toprule`, `\midrule`, and `\bottomrule`:

Choose width per table with `{% begin table auto %}` (fit content and center) or `{% begin table full %}` (fill available width). Close either with `{% end table %}`. A plain `{% begin table %}` uses the global `math_enhance.table_width` default; explicit modes override it.

```latex
{% begin table %}
\begin{tabular}{lcr}
\toprule
Method & Error & Steps \\
\midrule
A & $10^{-3}$ & 12 \\
B & $10^{-5}$ & 20 \\
\bottomrule
\end{tabular}
{% end table %}
```

Put **algorithm2e** instructions inside `{% begin algorithm %}` / `{% end algorithm %}`. End each ordinary instruction with `\;`:

```latex
{% begin algorithm %}
\caption{Sum a vector}
\LinesNumbered
\KwIn{A vector $x$ of length $n$}
\KwOut{Its sum $s$}
$s \gets 0$\;
\For{$i \gets 1$ \KwTo $n$}{
  $s \gets s+x_i$\;
}
\Return{$s$}\;
{% end algorithm %}
```

These environments render as HTML and keep the theme's fonts. Tables fit their content and are centered by default (`math_enhance.table_width: auto`); set `table_width: full` to fill the available width. Wide tables scroll horizontally on narrow screens; algorithm text wraps and long formulas scroll within their lines. Captions are numbered separately for tables and algorithms, with `\label` / `\ref` support. This is not a general LaTeX compiler; no `\usepackage` or document preamble is needed.

### References

Cite entries with `[@sample2026]` and place bibliography data anywhere in the body.

**Embed BibTeX / BibLaTeX:**

```text
{% begin bibtex %}
@book{sample2026,
  author = {Doe, Jane},
  title = {Sample Mathematical Notes},
  date = {2026},
  publisher = {Example Press}
}
{% end bibtex %}
```

**Or load a file:**

```text
{% bibtex file assets/references.bib %}
```

Paths are relative to the article file; quote paths containing spaces. Both forms can be combined, with no `bibliography` front matter field. Cited entries appear at the end, numbered by first citation, with DOI, article, and Google Scholar links enabled by default.

## 💡 Tips

- **Refresh previews:** after changing the plugin, configuration, or external `.bib` files, stop the server, run `npx hexo clean`, then restart with `npx hexo server --draft`.
- **Themes:** tested with Hexo 8 + Butterfly 5. Client-side MathJax is unnecessary; if formulas look wrong, check that `css/math-enhance.css` loads.
- **Excerpts:** a standalone, top-level `<!-- more -->` is supported. Plain-text theme excerpts strip SVG formulas.
- **Code and HTML:** code blocks use Hexo's highlighter and theme. Enhanced articles do not execute other Hexo tag plugins and support only restricted HTML.
- **Scope:** this is a math and web citation renderer, not a full LaTeX / Biber compiler.

## 🛠️ Development

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm pack --dry-run
```

Set `BROWSER_EXECUTABLE` to use an existing Edge / Chromium installation. Browser tests check inline layout, equation navigation, and narrow-screen overflow, then close their temporary server.

| Path | Purpose |
| --- | --- |
| `index.js`, `lib/` | Hexo entry point, configuration, and lifecycle hooks |
| `core/` | Markdown, math, theorem, and bibliography parsing |
| `styles.css`, `assets/` | Styles and browser navigation script |
| `test/`, `examples/` | Regression tests and synthetic examples |

Commit lockfile updates when changing dependencies. The package includes runtime files, documentation, and the quickstart example.
