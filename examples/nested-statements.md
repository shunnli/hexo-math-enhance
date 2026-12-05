---
title: Nested Environments and Markdown
math_enhance: true
---

This synthetic example tests nested environments, lists, footnotes, and literal code.

{% begin definition Mean of a finite sequence %}
Given $x_1,\dots,x_n$, define $\bar x=\frac1n\sum_{j=1}^n x_j$.
{% end definition %}

{% begin theorem Squared deviation identity %}
For any constant $c$,

\[
\sum_{j=1}^{n}(x_j-c)^2=\sum_{j=1}^{n}(x_j-\bar x)^2+n(\bar x-c)^2.
\]

{% begin proof %}
Write $x_j-c$ as $(x_j-\bar x)+(\bar x-c)$.

{% begin lemma Vanishing cross term %}
Since $\sum_{j=1}^n(x_j-\bar x)=0$, the cross term in the expansion vanishes.
{% end lemma %}

Substituting this into the expansion proves the identity.[^identity]
{% end proof %}
{% end theorem %}

[^identity]: The identity can also be verified by expanding each term directly.

1. The inline symbol $x_j$ should align with the list text.
2. {% color yellow begin %}The mean minimizes the sum of squared deviations.{% color end %}

> {% begin remark Boundary case %}
> When $n=1$, $\bar x=x_1$.
> {% end remark %}

The following is literal code and must not be parsed as an environment or bibliography:

```text
{% begin theorem Literal text %}
$this is code$
{% end theorem %}
{% bibtex file missing.bib %}
```
