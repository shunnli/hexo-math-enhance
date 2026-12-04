#!/usr/bin/env node
'use strict';

const { readdir, readFile, stat } = require('node:fs/promises');
const { resolve, join } = require('node:path');

async function check(paths, { render = (text, options) => require('../lib/plugin').render(text, options), log = console.log, error = console.error } = {}) {
  let checked = 0, failed = 0;
  const seen = new Set();
  async function visit(input) {
    const path = resolve(input);
    if (seen.has(path)) return;
    seen.add(path);
    try {
      if ((await stat(path)).isDirectory()) {
        for (const entry of (await readdir(path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
          if (entry.isDirectory() && !['node_modules', '.git'].includes(entry.name) || entry.isFile() && /\.(md|markdown|mkd|mkdn|mdown)$/i.test(entry.name)) await visit(join(path, entry.name));
        }
        return;
      }
      checked++;
      let source = (await readFile(path, 'utf8')).replace(/^\uFEFF/, '');
      // Keep blank lines so parser diagnostics retain original source line numbers.
      if (/^---\r?\n/.test(source)) {
        const front = source.match(/^---\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)(?:\r?\n|$)/);
        if (!front) throw new Error('Unclosed front matter: add a closing --- line');
        source = '\n'.repeat((front[0].match(/\n/g) || []).length) + source.slice(front[0].length);
      }
      await render(source, { path });
      log(`PASS ${path}`);
    } catch (cause) {
      failed++;
      error(`FAIL ${path}\n  ${cause.message}`);
    }
  }
  for (const path of paths) await visit(path);
  if (!checked && !failed) { error('No Markdown files found. Specify an article or directory.'); failed++; }
  log(`Checked ${checked} file(s); ${failed} failure(s).`);
  return failed ? 1 : 0;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes('--help') || args.includes('-h')) {
    console.log('Usage: math-enhance-check <file-or-directory> [...]');
    process.exitCode = args.length ? 0 : 1;
  } else {
    check(args).then(code => { process.exitCode = code; }).catch(error => {
      console.error(`Check failed: ${error.message}`);
      process.exitCode = 1;
    });
  }
}

module.exports = { check };
