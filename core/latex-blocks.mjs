import { blockMarker } from './block-marker.mjs';
import { escape } from './math-syntax.mjs';
import { TexReader, stripComments, texText } from './latex-text.mjs';

function columns(source) {
  // Empty @{} spacing overrides are common in booktabs examples.
  const spec = source.replace(/@\{\}/g, '').replace(/\s/g, '');
  if (!/^[lcr]{1,64}$/.test(spec)) throw new Error('Supported tabular columns are l, c, r and @{} (maximum 64 columns)');
  return [...spec];
}

function tableCell(source, alignment) {
  const reader = new TexReader(source.trim());
  if (!reader.starts('\\multicolumn')) return { text: source.trim(), span: 1, alignment };
  if (reader.command() !== 'multicolumn') throw new Error('Invalid multicolumn command');
  const span = Number(reader.group());
  const spec = columns(reader.group());
  const text = reader.group();
  reader.space();
  if (!reader.done || !Number.isInteger(span) || span < 1 || span > 64 || spec.length !== 1) throw new Error('Invalid \\multicolumn{count}{alignment}{text}');
  return { text, span, alignment: spec[0] };
}

function tabular(reader) {
  const position = reader.optional();
  if (position !== undefined && !/^[tbc]$/.test(position)) throw new Error('Unsupported tabular position');
  const spec = columns(reader.group());
  const rows = [];
  let cells = [], text = '', headerRows = 0, rule = false, closed = false;
  const flush = () => {
    if (!text.trim() && !cells.length) return;
    cells.push(text); text = '';
    let column = 0;
    const row = cells.map(source => {
      const cell = tableCell(source, spec[column]);
      column += cell.span;
      return cell;
    });
    if (column !== spec.length) throw new Error('Tabular row has ' + column + ' columns; expected ' + spec.length);
    rows.push({ cells: row, rule });
    cells = []; rule = false;
  };
  while (!reader.done) {
    if (reader.starts('\\end{tabular}')) {
      flush(); reader.pos += '\\end{tabular}'.length; closed = true; break;
    }
    if (reader.starts('\\\\')) { reader.pos += 2; flush(); continue; }
    if (reader.starts('&')) { cells.push(text); text = ''; reader.pos++; continue; }
    const match = reader.source.slice(reader.pos).match(/^\\(toprule|midrule|bottomrule|hline)\b/);
    if (match) {
      flush(); reader.pos += match[0].length;
      if (match[1] === 'midrule' || (match[1] === 'hline' && rows.length)) {
        if (!headerRows) headerRows = rows.length;
        rule = true;
      }
      continue;
    }
    text += reader.atom();
  }
  if (!closed) throw new Error('Unclosed tabular');
  if (!rows.length) throw new Error('Tabular must contain at least one row');
  return { rows, headerRows };
}

function setCaption(model, reader, starred = false) {
  if (model.caption !== undefined) throw new Error('Only one caption is supported per environment');
  model.caption = reader.group().trim();
  model.unnumbered = starred;
  if (!model.caption) throw new Error('Caption must not be empty');
}

function setLabel(model, reader) {
  if (model.label !== undefined) throw new Error('Only one label is supported per environment');
  model.label = reader.group().trim();
  if (!/^[\w:./-]+$/.test(model.label)) throw new Error('Labels must use letters, digits, underscores, colons, dots, slashes or hyphens');
}

function parseTable(source) {
  const reader = new TexReader(source);
  const model = { kind: 'table' };
  while (!reader.done) {
    reader.space();
    if (reader.done) break;
    const command = reader.command();
    if (command === 'caption' || command === 'caption*') setCaption(model, reader, command === 'caption*');
    else if (command === 'label') setLabel(model, reader);
    else if (command === 'centering') continue;
    else if (command === 'begin' && reader.group() === 'tabular' && !model.rows) Object.assign(model, tabular(reader));
    else throw new Error('Unsupported table command \\' + command);
  }
  if (!model.rows) throw new Error('A table must contain one tabular environment');
  return model;
}

const branches = new Set(['If', 'ElseIf', 'Else', 'eIf', 'For', 'ForEach', 'While', 'Repeat']);
const structural = new Set([...branches, 'KwIn', 'KwOut', 'KwData', 'KwResult', 'caption', 'label', 'LinesNumbered', 'LinesNotNumbered', 'DontPrintSemicolon', 'PrintSemicolon', 'tcp', 'tcc']);

function algorithmBody(source, model, depth = 0) {
  if (depth > 24) throw new Error('Algorithm blocks are nested too deeply');
  const reader = new TexReader(source);
  const lines = [];
  const line = (text, keyword = '', suffix = '', numbered = true) => lines.push({ text, keyword, suffix, depth, numbered });
  const body = () => lines.push(...algorithmBody(reader.group(), model, depth + 1));
  while (!reader.done) {
    reader.space();
    if (reader.done) break;
    const start = reader.pos;
    const command = reader.starts('\\') && !reader.starts('\\(') ? reader.command() : '';
    if (['caption', 'label'].includes(command)) {
      if (depth) throw new Error('Caption and label must be at the top level of an algorithm');
      if (command === 'caption') setCaption(model, reader); else setLabel(model, reader);
    } else if (['LinesNumbered', 'LinesNotNumbered', 'DontPrintSemicolon', 'PrintSemicolon'].includes(command)) {
      if (depth || lines.length) throw new Error('Algorithm style commands must precede the instructions');
      if (command.includes('Numbered')) model.numbered = command === 'LinesNumbered';
      else model.semicolons = command === 'PrintSemicolon';
    } else if (['KwIn', 'KwOut', 'KwData', 'KwResult'].includes(command)) {
      line(reader.group(), { KwIn: 'Input:', KwOut: 'Output:', KwData: 'Data:', KwResult: 'Result:' }[command], '', false);
    } else if (command === 'tcp' || command === 'tcc') {
      line(reader.group(), '//', '', false);
      lines.at(-1).comment = true;
    } else if (branches.has(command)) {
      if (command === 'Else') {
        if (lines.at(-1)?.branch !== 'If') throw new Error('Else must follow If or ElseIf');
        lines.pop(); line('', 'else'); body(); line('', 'end');
      } else if (command === 'ElseIf') {
        if (lines.at(-1)?.branch !== 'If') throw new Error('ElseIf must follow If or ElseIf');
        lines.pop(); line(reader.group(), 'else if', 'then'); body(); line('', 'end');
        lines.at(-1).branch = 'If';
      } else if (command === 'Repeat') {
        const condition = reader.group();
        line('', 'repeat'); body(); line(condition, 'until');
      } else {
        const keyword = { If: 'if', eIf: 'if', For: 'for', ForEach: 'foreach', While: 'while' }[command];
        line(reader.group(), keyword, command === 'If' || command === 'eIf' ? 'then' : 'do');
        body();
        if (command === 'eIf') { line('', 'else'); body(); }
        line('', 'end');
        if (command === 'If') lines.at(-1).branch = 'If';
      }
    } else {
      let keyword = '';
      if (command === 'Return' || command === 'KwRet') keyword = 'return';
      else reader.pos = start;
      let text = '', terminated = false;
      while (!reader.done) {
        if (reader.starts('\\;')) { reader.pos += 2; terminated = true; break; }
        const next = reader.source.slice(reader.pos).match(/^\\([A-Za-z]+)/)?.[1];
        if (structural.has(next)) throw new Error('End algorithm statements with \\; before \\' + next);
        text += reader.atom();
      }
      if (!terminated) throw new Error('End algorithm statements with \\;');
      line(text.trim(), keyword, model.semicolons ? ';' : '');
    }
  }
  return lines;
}

function parseAlgorithm(source) {
  const model = { kind: 'algorithm', numbered: false, semicolons: true };
  model.lines = algorithmBody(source, model);
  return model;
}

function figureWidth(source) {
  const width = source.trim().match(/^(\d*\.?\d+)\\(?:textwidth|linewidth)$/);
  if (!width || Number(width[1]) <= 0 || Number(width[1]) > 1) throw new Error('Supported figure width: 0.8\\linewidth (greater than 0, at most 1)');
  return Number(width[1]) * 100;
}

function parseFigure(source, md, child = false) {
  const reader = source instanceof TexReader ? source : new TexReader(source);
  const model = { kind: 'figure' };
  let closed = false;
  while (!reader.done) {
    reader.space();
    if (reader.done) break;
    const command = reader.command();
    if (command === 'caption' || command === 'caption*') setCaption(model, reader, command === 'caption*');
    else if (command === 'label') setLabel(model, reader);
    else if (command === 'centering') continue;
    else if (command === 'end' && child) {
      if (reader.group() !== 'subfigure') throw new Error('Expected end{subfigure}');
      closed = true;
      break;
    } else if (command === 'begin') {
      if (reader.group() !== 'subfigure' || child) throw new Error('Only non-nested subfigure environments are supported');
      if (model.src) throw new Error('Do not mix a direct image with subfigures');
      const position = reader.optional();
      if (position !== undefined && position !== 't') throw new Error('Only subfigure position [t] is supported');
      const containerWidth = figureWidth(reader.group());
      const subfigure = parseFigure(reader, md, true);
      subfigure.containerWidth = containerWidth;
      (model.children ??= []).push(subfigure);
      if (model.children.length > 26) throw new Error('At most 26 subfigures are supported');
    } else if (command === 'hfill' && !child) continue;
    else if (command === 'includegraphics') {
      if (model.src || model.children) throw new Error('Use one image or a group of subfigures');
      const options = reader.optional();
      if (options !== undefined) {
        const width = options.trim().match(/^width\s*=\s*(.+)$/);
        if (!width) throw new Error('Only the includegraphics width option is supported');
        model.width = figureWidth(width[1]);
      }
      model.src = md.normalizeLink(reader.group().trim().replace(/\\([%#_&])/g, '$1'));
      if (!model.src || !md.validateLink(model.src)) throw new Error('Invalid image path or URL');
    } else throw new Error('Unsupported figure command \\' + command);
  }
  if (child && !closed) throw new Error('Unclosed subfigure');
  if (!model.src && !model.children) throw new Error('A figure must contain one \\includegraphics command or subfigures');
  if (model.label && model.caption === undefined) throw new Error('A labeled environment needs a caption');
  if (model.label && model.unnumbered) throw new Error('Cannot use label with caption*');
  if (model.unnumbered && model.children?.some(item => item.label)) throw new Error('Subfigure labels require a numbered overall caption');
  if (model.children && model.caption === undefined) throw new Error('A subfigure group needs an overall caption');
  return model;
}

function renderModel(model, reference) {
  const prose = [];
  const text = source => texText(source, reference, prose);
  const caption = model.caption === undefined ? '' : '<figcaption class="latex-caption" id="' + model.id + '-caption">' + (model.unnumbered ? '' : '<strong>' + ({ table: 'Table ', algorithm: 'Algorithm ', figure: 'Figure ' }[model.kind]) + model.number + '.</strong> ') + text(model.caption) + '</figcaption>';
  let html = '<figure class="latex-' + model.kind + '" id="' + model.id + '"' + (model.tableWidth ? ' style="--latex-table-width: ' + (model.tableWidth === 'full' ? '100%' : 'auto') + '"' : '') + '>' + (model.kind === 'figure' ? '' : caption);
  if (model.kind === 'table') {
    html += '<div class="latex-table-scroll" tabindex="0" aria-label="Scrollable table"><table class="latex-tabular"' + (caption ? ' aria-labelledby="' + model.id + '-caption"' : '') + '>';
    const renderRows = (rows, header) => rows.map(row => '<tr' + (row.rule && !header ? ' class="latex-row-rule"' : '') + '>' + row.cells.map(cell => {
      const tag = header ? 'th' : 'td';
      return '<' + tag + ' class="latex-align-' + cell.alignment + '"' + (cell.span > 1 ? ' colspan="' + cell.span + '"' : '') + (header ? ' scope="' + (cell.span > 1 ? 'colgroup' : 'col') + '"' : '') + '>' + text(cell.text) + '</' + tag + '>';
    }).join('') + '</tr>').join('');
    if (model.headerRows) html += '<thead>' + renderRows(model.rows.slice(0, model.headerRows), true) + '</thead>';
    html += '<tbody>' + renderRows(model.rows.slice(model.headerRows), false) + '</tbody></table></div>';
  } else if (model.kind === 'figure') {
    const image = item => '<img src="' + escape(item.src) + '" alt="' + escape(item.caption || '') + '"' + (item.caption ? ' aria-describedby="' + item.id + '-caption"' : '') + (item.width ? ' style="width: ' + item.width + '%"' : '') + '>';
    if (model.children) {
      html += '<div class="latex-subfigures">';
      for (const item of model.children) {
        html += '<figure class="latex-subfigure" id="' + item.id + '" style="--subfigure-width: ' + item.containerWidth + '%">' + image(item);
        if (item.caption !== undefined) html += '<figcaption class="latex-caption" id="' + item.id + '-caption">' + (item.unnumbered ? '' : '<strong>(' + item.letter + ')</strong> ') + text(item.caption) + '</figcaption>';
        html += '</figure>';
      }
      html += '</div>';
    } else html += image(model);
    html += caption;
  } else {
    let number = 0;
    html += '<ol class="algorithm-lines' + (model.numbered ? ' algorithm-numbered' : '') + '">';
    for (const line of model.lines) {
      html += '<li class="algorithm-line' + (line.comment ? ' algorithm-comment' : '') + '">';
      if (model.numbered) html += '<span class="algorithm-line-number" aria-hidden="true">' + (line.numbered ? ++number : '') + '</span>';
      html += '<span class="algorithm-line-text" style="--algorithm-depth: ' + line.depth + '">';
      if (line.keyword) html += '<strong>' + escape(line.keyword) + '</strong> ';
      html += text(line.text);
      if (line.suffix) html += line.suffix === ';' ? ';' : ' <strong>' + escape(line.suffix) + '</strong>';
      html += '</span></li>';
    }
    html += '</ol>';
  }
  return { html: html + '</figure>\n', prose: prose.join('') };
}

export function latexBlocks(md) {
  let labels = new Map();
  const reference = key => {
    const target = labels.get(key);
    if (!target) throw new Error('Unknown table, algorithm or figure label: ' + key);
    return '<a class="latex-reference" href="#' + target.id + '">' + target.number + '</a>';
  };
  md.block.ruler.before('fence', 'latex_block', (state, start, end, silent) => {
    if (state.sCount[start] - state.blkIndent >= 4) return false;
    const line = n => state.src.slice(state.bMarks[n] + state.tShift[n], state.eMarks[n]);
    const match = blockMarker(line(start));
    if (!match || !['table', 'algorithm', 'figure'].includes(match[2])) return false;
    if (silent) return true;
    const kind = match[2];
    let source = '', last = start + 1, closed = false;
    try {
      if (match[1] === 'end') throw new Error('Unexpected end marker');
      const mode = match[3]?.trim();
      if (mode && (kind !== 'table' || !['auto', 'full'].includes(mode))) throw new Error('Only table opening markers accept a width mode: auto or full');
      for (; last < end; last++) {
        if (state.sCount[last] < state.blkIndent && line(last).trim()) break;
        const boundary = blockMarker(line(last));
        if (boundary) {
          if (boundary[1] === 'begin') throw new Error('Table, algorithm and figure blocks cannot nest');
          if ((boundary[2] !== null && boundary[2] !== kind)) throw new Error('Mismatched end marker: ' + boundary[2]);
          if (boundary[3]?.trim()) throw new Error('End markers do not accept a width mode');
          closed = true; break;
        }
        source += line(last) + '\n';
      }
      if (!closed) throw new Error('Unclosed ' + kind + ' block');
      const model = (kind === 'figure' ? parseFigure : kind === 'algorithm' ? parseAlgorithm : parseTable)(stripComments(source), md);
      if (mode) model.tableWidth = mode;
      if (model.label && model.caption === undefined) throw new Error('A labeled environment needs a caption');
      if (model.label && model.unnumbered) throw new Error('Cannot use label with caption*');
      const token = state.push('latex_block', 'figure', 0);
      token.block = true;
      token.meta = model;
      token.map = [start, last + 1];
      state.line = last + 1;
      return true;
    } catch (error) { throw new Error('LaTeX ' + kind + ' at line ' + (start + 1) + ': ' + error.message); }
  }, { alt: ['paragraph', 'reference', 'blockquote', 'list'] });

  md.core.ruler.after('block', 'latex_labels', state => {
    labels = new Map();
    const numbers = { table: 0, algorithm: 0, figure: 0 };
    let serial = 0;
    for (const token of state.tokens.filter(token => token.type === 'latex_block')) {
      const model = token.meta;
      model.id = 'latex:' + model.kind + ':' + (++serial);
      if (model.caption !== undefined && !model.unnumbered) model.number = ++numbers[model.kind];
      let childNumber = 0;
      for (const [index, item] of (model.children || []).entries()) {
        item.id = model.id + '-sub-' + (index + 1);
        if (item.caption !== undefined && !item.unnumbered) {
          item.letter = String.fromCharCode(97 + childNumber++);
          item.number = model.number === undefined ? item.letter : model.number + '(' + item.letter + ')';
        }
      }
      for (const item of [model, ...(model.children || [])]) {
        if (!item.label) continue;
        if (labels.has(item.label)) throw new Error('Duplicate table, algorithm or figure label: ' + item.label);
        labels.set(item.label, item);
      }
    }
  });
  md.inline.ruler.before('escape', 'latex_reference', (state, silent) => {
    const match = state.src.slice(state.pos).match(/^\\ref\{([\w:./-]+)\}/);
    if (!match) return false;
    if (!silent) state.push('latex_reference', '', 0).content = match[1];
    state.pos += match[0].length;
    return true;
  });
  md.renderer.rules.latex_reference = (tokens, i) => reference(tokens[i].content);
  md.core.ruler.after('inline', 'latex_html', state => {
    for (const token of state.tokens.filter(token => token.type === 'latex_block')) {
      try { Object.assign(token.meta, renderModel(token.meta, reference)); }
      catch (error) { throw new Error('LaTeX ' + token.meta.kind + ' at line ' + (token.map[0] + 1) + ': ' + error.message); }
    }
  });
  md.renderer.rules.latex_block = (tokens, i) => tokens[i].meta.html;
}
