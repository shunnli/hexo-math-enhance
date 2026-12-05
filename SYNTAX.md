# Supported Markdown syntax

Writing reference for Hexo Math Enhance. This guide covers supported syntax, examples, and parsing rules. Special markers inside fenced code and inline code remain literal.

## Article setup

```yaml
---
title: Example note
math_enhance: true
tags: [Math, Example]
---
```

Hexo reads front matter before rendering. The article boolean `math_enhance` overrides the site default `math_enhance.enable`. Omit it to inherit the default; use `false` to keep the existing Markdown renderer for an article.

A standalone top-level `<!-- more -->` is preserved for Hexo excerpt splitting. Other Hexo tag plugins and arbitrary HTML are not executed in enhanced articles.

## Mathematics

### Inline math

```markdown
Euler's identity $e^{i\pi}+1=0$, or \(a^2+b^2=c^2\).
```

Both `$...$` and `\(...\)` are supported. Inline math must stay on one source line. Do not put whitespace immediately inside dollar delimiters. Use display math for multiline formulas.

Escape each delimiter backslash to show literal text: `\\(x\\)` displays `\(x\)`, and `\\[x\\]` displays `\[x\]`. Such text is not sent to the math renderer. Code spans and code blocks also preserve TeX literally.

### Display math

```markdown
\[
\int_0^1 x^2\,\mathrm{d}x=\frac13
\]

$$
\begin{pmatrix}
a & b \\
c & d
\end{pmatrix}
$$
```

Both `\[...\]` and `$$...$$` are supported. The opening delimiter must start a content line, and no text may follow the closing delimiter on that line. Short formulas can use a single line, such as `\[x^2\]` or `$$x^2$$`. Do not indent by four spaces, which Markdown treats as code.

### AMS environments, numbering, and forward references

```markdown
A reference to a later equation: \(\eqref{eq:energy}\).

\begin{align}
E &= mc^2 \label{eq:energy} \\
p &= mv \notag
\end{align}

\begin{equation}
a^2+b^2=c^2 \tag{P}\label{eq:pythagoras}
\end{equation}
```

Supported environments may start directly with `\begin{...}` without an enclosing `$$` block. Common environments include `equation`, `align`, `gather`, `multline`, `aligned`, `split`, `alignat`, `matrix`, `pmatrix`, `bmatrix`, `cases`, and `array`, along with their supported starred forms. Opening and closing environments must match.

The document is typeset as a whole, supporting `\label`, `\ref`, `\eqref`, `\tag`, `\notag`, and forward references. Equation numbering restarts for each document. Do not define the same label twice in one document.

### TeX command support

Rendering uses MathJax 4 with the `base`, `ams`, `newcommand`, `mathtools`, `boldsymbol`, and `physics` packages and New Computer Modern SVG fonts. For example:

```markdown
\[
\newcommand{\RR}{\mathbb{R}}
x\in\RR,\qquad \boldsymbol{\alpha},\qquad \norm{x}
\]
```

Define macros inside math expressions for use during the same document render. Each document render resets the typesetting state. MathJax is not a full LaTeX compiler: document preambles, arbitrary `\usepackage` commands, TikZ, external `.tex` files, and arbitrary extension packages are not supported. Invalid TeX fails rendering with an error.

## Theorems, proofs, and other statements

Opening and closing markers must each occupy their own line. An optional title is treated as plain text:

```markdown
{% begin theorem Pythagorean theorem %}
The side lengths of a right triangle satisfy $a^2+b^2=c^2$.

{% begin proof %}
Use **Markdown**, lists, blockquotes, and formulas here.
{% end proof %}
{% end theorem %}
```

| Kind | Label | Style |
| --- | --- | --- |
| `theorem` | Theorem | Purple frame, pale fill, italic body |
| `lemma` | Lemma | Blue frame, pale fill, italic body |
| `proposition` | Proposition | Purple frame, pale fill, italic body |
| `corollary` | Corollary | Blue frame, pale fill, italic body |
| `definition` | Definition | Green frame and pale fill |
| `example` | Example | Brown frame and pale fill |
| `problem` | Problem | Pink frame and pale fill |
| `proof` | Proof | Unboxed, closing square |
| `solution` | Solution | Unboxed, closing square |
| `remark` | Remark | Left border spanning the content, bold upright label |
| `note` | Note | Unboxed, orange label, writing-hand icon and closing diamond |

Replace `theorem` in the example with any kind in the table. Names are lowercase, opening and closing kinds must match, and blocks may be nested. Labels are always English; titles and body text may use other languages. HTML and Markdown in titles are not rendered as rich text.

Fenced code inside lists and blockquotes keeps statement markers literal, even when a fence starts on a list-item opening line. A statement opened inside a list item or blockquote must close inside that same container.

Unclosed blocks or unmatched closing markers produce errors with source line numbers when available. Colon-fenced statement syntax is not supported.

## Figures

Use an explicit figure block for an existing web image, with an optional caption and label:

```latex
See Figure \ref{fig:diagram}.

{% begin figure %}
\centering
\includegraphics[width=0.8\linewidth]{/images/diagram.svg}
\caption{A diagram with inline math $x^2$}
\label{fig:diagram}
{% end figure %}
```

A single-image block accepts exactly one `\includegraphics{path-or-URL}`, optional `\centering`, one `\caption{...}`, and one `\label{...}`. A label requires a caption. Captions appear below the image, support the same text commands as table captions, and use independent Figure numbering. Forward references via `\ref` work outside math; labels are shared with tables and algorithms and must be unique.

The optional image width accepts a positive fraction up to 1 of `\linewidth` or `\textwidth`; without it the image keeps its natural size, constrained to the container width. Paths follow ordinary browser image URL rules; use formats the browser can display, such as PNG, JPEG, WebP, or SVG. Escape `%` in URLs as `\%` because unescaped `%` begins a TeX comment. The plugin does not check image availability or convert PDF/EPS files. TikZ, float placement, and other graphics options are not supported. Code fences preserve figure syntax literally.

### Side-by-side subfigures

Use subfigure environments inside a figure block:

```latex
See Figure \ref{fig:pair}, especially \ref{fig:left}.

{% begin figure %}
\begin{subfigure}[t]{0.48\textwidth}
\includegraphics[width=1\linewidth]{/images/left.svg}
\caption{Left view}
\label{fig:left}
\end{subfigure}
\hfill
\begin{subfigure}[t]{0.48\textwidth}
\includegraphics[width=1\linewidth]{/images/right.svg}
\caption{Right view}
\label{fig:right}
\end{subfigure}
\caption{Comparison of two views}
\label{fig:pair}
{% end figure %}
```

Subfigure widths are fractions of the group width; image widths are relative to their subfigure. Children align at the top (optional position [t]); \hfill is accepted and the layout distributes available space between children. Widths exceeding the available row space wrap, and viewports at most 600px wide stack subfigures vertically.

An overall caption is required. Child captions are optional and display (a), (b), etc.; a child label requires a child caption. References display 1(a), 1(b), etc., with forward references supported. Up to 26 subfigures are supported. Do not nest subfigures or mix them with a direct image in the same figure.

### Unnumbered captions

Figures, subfigures, and tables accept `\caption*{...}` in place of `\caption{...}`. The title keeps text formatting and inline math, but has no numeric prefix and does not advance the figure, table, or subfigure counter. Only one caption (starred or ordinary) is allowed per environment. An unnumbered caption cannot have a `\label`, regardless of command order. Subfigure labels require a numbered overall caption; an unnumbered group can contain unlabeled subfigures. This starred form is not supported for algorithms.

## Tables and algorithms

Tables and algorithms use explicit blocks with a shared text syntax, caption numbering, and reference rules. Each block is rendered in place as HTML.

### Table blocks

Use `{% begin table auto %}` for content-based width and centered alignment, or `{% begin table full %}` for full width. Both close with `{% end table %}`. An explicit mode overrides the site's `math_enhance.table_width` setting. A plain `{% begin table %}` inherits that setting (`auto` by default). Tables that cannot fit still scroll horizontally inside their container. Unknown modes and modes on closing markers are errors.

Wrap one `tabular` in `{% begin table %}` / `{% end table %}` markers, each on its own line. The plugin parses table syntax only inside this explicit block. Optional captions and labels belong inside the same block. Do not add an outer `\begin{table}` environment or math delimiters.

```latex
Table \ref{tab:comparison} summarizes the results.

{% begin table %}
\centering
\caption{Comparison of two methods}
\label{tab:comparison}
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

- Columns: `l`, `c`, `r` (maximum 64 columns); optional empty `@{}` spacing markers are accepted. Tabular position `[t]`, `[c]`, or `[b]` is accepted without changing web layout.
- Cells and rows: separate cells with `&` and rows with `\\`. Escaped `\&` is literal; separators inside inline math or brace groups do not split cells. The last row may omit `\\`.
- Rules: `\toprule`, `\midrule`, `\bottomrule`, and basic `\hline` are supported. Tables always have top and bottom rules. Rows before the first middle rule form the semantic header; later middle rules separate row groups. No vertical borders are drawn.
- Merged columns: `\multicolumn{2}{c}{Text}` (or `l` / `r`) is supported. Every row must span the declared number of columns.
- Captions: one `\caption{...}` and one optional `\label{...}` per block; captions appear above the table. `\centering` is accepted; the table stays in place in the page.

This intentionally small subset does not support `tabularx`, `longtable`, paragraph-width columns, `\multirow`, `\cmidrule`, custom column definitions, or rule/row spacing arguments. Unsupported commands fail rather than silently dropping content.

### Algorithm blocks

Put algorithm2e-style commands with brace-delimited bodies inside `{% begin algorithm %}` / `{% end algorithm %}`, each on its own line. Do not add an outer `\begin{algorithm}` environment or math delimiters:

```latex
{% begin algorithm %}
\caption{Sum positive entries}
\label{alg:sum}
\LinesNumbered
\DontPrintSemicolon
\KwIn{A vector $x$ of length $n$}
\KwOut{The sum $s$ of positive entries}
$s \gets 0$\;
\For{$i \gets 1$ \KwTo $n$}{
  \If{$x_i>0$}{
    $s \gets s+x_i$\;
  }
}
\Return{$s$}\;
{% end algorithm %}
```

| Syntax | Behavior |
| --- | --- |
| `\KwIn{...}`, `\KwOut{...}`, `\KwData{...}`, `\KwResult{...}` | Unnumbered input/output descriptions |
| `statement\;` | One instruction; newlines alone do not end instructions |
| `\If{condition}{body}`, `\ElseIf{condition}{body}`, `\Else{body}` | Conditional branches; else branches must follow an if branch |
| `\eIf{condition}{then body}{else body}` | If/else in one command |
| `\For{condition}{body}`, `\ForEach{condition}{body}`, `\While{condition}{body}` | Nested loop bodies |
| `\Repeat{condition}{body}` | Repeat body until condition |
| `\Return{value}\;`, `\KwRet{value}\;` | Return instruction |
| `\tcp{comment}`, `\tcc{comment}` | Standalone, unnumbered comment line |
| `\KwTo`, `\KwTrue`, `\KwFalse`, `\KwAnd`, `\KwOr`, `\KwNot` | Keywords in text fields, outside math |
| `\LinesNumbered`, `\LinesNotNumbered` | Enable/disable line numbers (default: off) |
| `\DontPrintSemicolon`, `\PrintSemicolon` | Hide/show printed instruction semicolons (default: show); source still requires `\;` |

Put numbering and semicolon settings before all instructions and input/output lines. One optional `\caption{...}` and `\label{...}` may occur at the top level. Algorithms display in place with thin horizontal rules and indentation; they do not execute code. Styles follow the theme in both light and dark modes.

Custom keyword/procedure definitions, starred or trailing comment commands, package options, and `algorithmic` / `algpseudocode` commands such as `\State` are outside this release's scope.

### Shared text and math

Table cells, captions, and algorithm text support plain text, `$...$` / `\(...\)` math, `\textbf{...}`, `\textit{...}`, `\emph{...}`, `\texttt{...}`, and escaped TeX special characters. HTML is escaped; Markdown syntax in these LaTeX text fields is not parsed. `%` starts a source comment; use `\%` for a literal percent sign.

### Captions and references

Tables and algorithms have separate caption counters, starting at 1 in each article. Blocks without captions are unnumbered. Use `\label{tab:example}` with a caption and `Table \ref{tab:example}` in ordinary text to create links; forward references work. Labels must be unique across tables and algorithms within an article and may contain ASCII letters, digits, underscores, colons, dots, slashes, and hyphens.

Table/algorithm references belong outside math delimiters. Equation references continue to use the existing MathJax syntax, such as `\(\eqref{eq:example}\)`. Code fences and inline code keep all these commands literal. Table/algorithm blocks cannot nest within one another, but may appear within statement blocks, lists, and blockquotes when their Markdown indentation is preserved. Missing, mismatched, or unexpected end markers produce errors.

## Citations and bibliography

### Citations and embedded data

Place bibliography data directly in Markdown, before or after citations. Multiple bibliography blocks are allowed:

```markdown
A single citation [@sample2026].
A page locator [@sample2026, pp. 12–14].
A group of citations [@sample2026; @other2025].

{% begin bibtex %}
@book{sample2026,
  author = {Doe, Jane},
  title = {Sample Mathematical Notes},
  publisher = {Example Press},
  year = {2026},
  url = {https://example.com/notes}
}
@article{other2025,
  author = {Smith, Alex},
  title = {An Example Article},
  journal = {Example Journal},
  year = {2025}
}
{% end bibtex %}
```

### Citation and reference behavior

- Citation keys are case-sensitive. Separate multiple citations with semicolons and introduce locators with a comma.
- Numbers follow the order of first citation in the rendered content. Repeated citations reuse the same number.
- BibTeX blocks are hidden. A **References** section is generated at the end of the document and includes only cited entries.
- References appear inside the enhanced article container and use the plugin stylesheet.
- Entries use Vancouver formatting, with available DOI, Article / PDF, and Google Scholar links. The Hexo adapter exposes independent link switches under `math_enhance.references.links`. Backlinks to citation locations are disabled by default and can be enabled with `math_enhance.references.backlinks: true`.
- Citations can appear in footnotes. Citation markers inside code and math are not interpreted as citations.
- Bibliography processing is local and does not query external databases. Reference links open external pages only when clicked.

Common BibTeX entry types, Unicode text, and TeX accents are supported. Duplicate keys, missing keys, malformed entries, and unclosed blocks produce errors. Bare `@key` citations, custom CSL styles, and manual placement of the References section are not supported.

### External bibliography files

The Hexo adapter parses BibLaTeX fields such as `date` and accepts external `.bib` files with a standalone body marker:

```text
{% bibtex file assets/references.bib %}
```

Paths are relative to the article Markdown file; optionally quote filenames containing spaces. File markers and embedded bibliography blocks may be mixed anywhere in the body, before or after citations. Markers inside code remain literal. No bibliography front matter field is needed. Missing files and duplicate keys fail rendering.

## Other Markdown features

### Highlights

```markdown
{% color yellow begin %}Yellow highlight{% color end %}

{% color green begin %}Green **emphasis** and $x^2${% color end %}

{% color pink begin %}Pink highlight{% color end %}
```

Supported colors are lowercase `yellow`, `green`, and `pink`. Highlights may contain inline Markdown, math, and nested highlights. Opening and closing markers must belong to the same Markdown inline parsing block; do not span multiple paragraphs separated by blank lines. Unknown colors and unmatched markers produce errors. The `==text==` syntax is not supported.

### Images and restricted attributes

Use standard Markdown for images. To specify dimensions, use a restricted HTML image tag:

```markdown
![Diagram](figures/unit-square.svg)

<img src="figures/unit-square.svg" alt="Unit square" width="240" loading="lazy">
```

Allowed attributes are `src`, `alt`, `title`, `width`, `height`, and `loading`. Width and height must be positive integers; `loading` accepts only `lazy` or `eager`. Event handlers, `style`, and other attributes are ignored. Arbitrary HTML is not supported.

Image URLs continue through the Hexo asset filters. Use the paths expected by your blog asset configuration.

### Footnotes and standard Markdown

```markdown
A statement that needs explanation[^detail].

[^detail]: A footnote may also contain a citation [@sample2026].
```

Headings, lists, tables, links, blockquotes, and code fences use standard Markdown. The Hexo adapter delegates code highlighting to Hexo's configured highlighter and leaves code styling to the theme. Without a host highlighter, code uses ordinary pre/code markup. The plugin does not execute code or provide code toolbars, copying, or folding.

## Errors

The renderer API accepts the Markdown body without front matter. Invalid syntax, TeX, bibliography entries, and missing files throw errors. During Hexo rendering the error includes the article path, and some errors include a line number.

## Environment boundary syntax

The default examples use `{% begin NAME %}` and `{% end NAME %}`. All standalone figure, table, algorithm, statement (theorem, proof, etc.), and BibTeX blocks accept both `{% begin NAME %}` and `{% NAME begin %}`. Close them with `{% end NAME %}`, `{% NAME end %}`, or simply `{% end %}`. Opening and closing orders may be mixed. Each marker occupies its own line.

A bare `{% end %}` closes the innermost active environment. An explicit name must match the open environment. Statement titles and table width modes follow the opening marker in either order, for example `{% begin theorem Title %}` or `{% begin table full %}`. For table openings, `begin`, `table`, and the optional `auto` or `full` mode may appear in any order, including `{% begin full table %}` and `{% full table begin %}`. Closing markers accept no arguments. Statements may nest; figure, table, algorithm, and BibTeX bodies do not support nested block environments. Markers in Markdown code blocks remain literal. Inline color markers keep their separate syntax.
