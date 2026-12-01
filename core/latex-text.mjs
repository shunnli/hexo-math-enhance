import { escape } from './math-syntax.mjs';

// A small, non-executing TeX reader shared by the HTML table and algorithm
// renderers. Commands outside the documented subset fail explicitly.
export function stripComments(source) {
  let result = '';
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '\\') { result += source[i] + (source[++i] || ''); continue; }
    if (source[i] === '%') {
      while (i < source.length && source[i] !== '\n') i++;
      if (i < source.length) result += '\n';
    } else result += source[i];
  }
  return result;
}

export class TexReader {
  constructor(source) { this.source = source; this.pos = 0; }
  space() { while (/\s/.test(this.source[this.pos] || '') && this.pos < this.source.length) this.pos++; }
  get done() { return this.pos >= this.source.length; }
  starts(value) { return this.source.startsWith(value, this.pos); }
  command() {
    this.space();
    const match = this.source.slice(this.pos).match(/^\\([A-Za-z]+\*?|[^\n])/);
    if (!match) throw new Error('Expected a LaTeX command near ' + this.source.slice(this.pos, this.pos + 30));
    this.pos += match[0].length;
    return match[1];
  }
  group(open = '{', close = '}') {
    this.space();
    if (!this.starts(open)) throw new Error('Expected ' + open + ' near ' + this.source.slice(this.pos, this.pos + 30));
    const start = ++this.pos;
    let depth = 1;
    while (this.pos < this.source.length) {
      const char = this.source[this.pos++];
      if (char === '\\') { this.pos++; continue; }
      if (char === open) depth++;
      if (char === close && --depth === 0) return this.source.slice(start, this.pos - 1);
    }
    throw new Error('Unclosed ' + open + ' group');
  }
  optional() { this.space(); return this.starts('[') ? this.group('[', ']') : undefined; }
  math() {
    const open = this.starts('\\(') ? '\\(' : this.starts('$') ? '$' : null;
    if (!open) return null;
    if (this.starts('$$')) throw new Error('Use inline math inside tables and algorithms');
    const close = open === '$' ? '$' : '\\)';
    const start = this.pos += open.length;
    while (this.pos < this.source.length) {
      if (this.starts(close)) {
        const source = this.source.slice(start, this.pos);
        this.pos += close.length;
        return source;
      }
      this.pos += this.source[this.pos] === '\\' ? 2 : 1;
    }
    throw new Error('Unclosed inline math');
  }
  // Consume one balanced unit, leaving separators inside groups/math intact.
  atom() {
    const start = this.pos;
    if (this.math() !== null) return this.source.slice(start, this.pos);
    if (this.starts('{')) this.group();
    else if (this.starts('\\')) this.command();
    else this.pos++;
    return this.source.slice(start, this.pos);
  }
}

export function texText(source, reference, prose = [], depth = 0) {
  if (depth > 32) throw new Error('Text groups are nested too deeply');
  const reader = new TexReader(source);
  const tags = { textbf: 'strong', textit: 'em', emph: 'em', texttt: 'code', textrm: 'span', textnormal: 'span', textsf: 'span', underline: 'u' };
  let html = '';
  while (reader.pos < source.length) {
    const math = reader.math();
    if (math !== null) {
      html += '<span class="math-inline" data-tex="' + escape(math) + '">\\(' + escape(math) + '\\)</span>';
    } else if (reader.starts('{')) {
      html += texText(reader.group(), reference, prose, depth + 1);
    } else if (reader.starts('\\')) {
      const command = reader.command();
      if (tags[command]) {
        html += '<' + tags[command] + '>' + texText(reader.group(), reference, prose, depth + 1) + '</' + tags[command] + '>';
      } else if (command === 'ref') {
        html += reference(reader.group());
      } else if (['KwTo', 'KwTrue', 'KwFalse', 'KwAnd', 'KwOr', 'KwNot'].includes(command)) {
        const word = command.slice(2).toLowerCase();
        html += '<strong>' + word + '</strong>'; prose.push(word);
      } else if ('&%_#$ {}'.includes(command) && command.length === 1) {
        html += escape(command); prose.push(command);
      } else if (['quad', 'qquad', ',', ';', ' '].includes(command)) {
        html += ' '; prose.push(' ');
      } else {
        throw new Error('Unsupported text command \\' + command + '; put mathematical commands inside $...$');
      }
    } else if (reader.starts('}')) {
      throw new Error('Unexpected closing brace in text');
    } else {
      const char = source[reader.pos++];
      html += char === '~' ? '&#160;' : escape(char);
      prose.push(char === '~' ? ' ' : char);
    }
  }
  prose.push(' ');
  return html;
}
