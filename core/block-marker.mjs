// Shared syntax for standalone environment boundaries.
export function blockMarker(line) {
  const tag = line.match(/^\{%\s*(.*?)\s*%\}\s*$/);
  if (!tag) return null;
  if (tag[1] === 'end') return [tag[0], 'end', null, ''];
  const words = tag[1].split(/\s+/);
  if (words.length === 3 && words.includes('begin') && words.includes('table') && words.some(word => word === 'auto' || word === 'full')) {
    return [tag[0], 'begin', 'table', words.find(word => word === 'auto' || word === 'full')];
  }
  const prefix = tag[1].match(/^(begin|end)\s+(\w+)(?:\s+(.+))?$/);
  if (prefix) return prefix;
  const suffix = tag[1].match(/^(\w+)\s+(begin|end)(?:\s+(.+))?$/);
  return suffix ? [suffix[0], suffix[2], suffix[1], suffix[3]] : null;
}
