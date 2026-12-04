'use strict';

function referenceOptions(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('math_enhance.references must be an object');
  }
  const links = value.links === undefined ? {} : value.links;
  if (!links || typeof links !== 'object' || Array.isArray(links)) {
    throw new Error('math_enhance.references.links must be an object');
  }
  const result = {
    title: 'References',
    backlinks: false,
    ...value,
    links: { doi: true, url: true, google_scholar: true, ...links }
  };
  if (typeof result.title !== 'string' || !result.title.trim()) {
    throw new Error('math_enhance.references.title must be a nonempty string');
  }
  if (typeof result.backlinks !== 'boolean') {
    throw new Error('math_enhance.references.backlinks must be a boolean');
  }
  for (const [key, flag] of Object.entries(result.links)) {
    if (typeof flag !== 'boolean') throw new Error(`math_enhance.references.links.${key} must be a boolean`);
  }
  return result;
}

function statementFont(value = '') {
  if (typeof value !== 'string' || /[;{}<>\\\r\n]|\/\*/.test(value)) {
    throw new Error('math_enhance.statement_font must be a CSS font-family string');
  }
  return value.trim();
}

function siteOptions(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('math_enhance must be an object with an enable boolean');
  }
  const config = { enable: false, ...value };
  if (typeof config.enable !== 'boolean') throw new Error('math_enhance.enable must be a boolean');
  config.statement_font = statementFont(config.statement_font);
  config.copy_latex = copyLatex(config.copy_latex);
  config.table_width = tableWidth(config.table_width);
  Object.assign(config, statementBox(config));
  config.references = referenceOptions(config.references);
  return config;
}

function statementBox(value = {}) {
  const result = {};
  for (const [key, fallback] of Object.entries({ statement_border_radius: 0, statement_border_width: 1 })) {
    const size = value[key] === undefined ? fallback : value[key];
    if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) {
      throw new Error(`math_enhance.${key} must be a nonnegative number in pixels`);
    }
    result[key] = size;
  }
  return result;
}

function copyLatex(value = true) {
  if (typeof value !== 'boolean') throw new Error('math_enhance.copy_latex must be a boolean');
  return value;
}

function tableWidth(value = 'auto') {
  if (!['auto', 'full'].includes(value)) throw new Error('math_enhance.table_width must be auto or full');
  return value;
}

module.exports = { referenceOptions, siteOptions, statementFont, statementBox, copyLatex, tableWidth };
