import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import checker from '../bin/check.cjs';

test('checker reports failures, continues, and preserves source lines', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'math-check-'));
  try {
    await writeFile(join(dir, 'a.md'), '---\ntitle: Example\n---\ninvalid');
    await writeFile(join(dir, 'b.md'), 'valid');
    const errors = [], sources = [];
    const code = await checker.check([dir], {
      render: async source => {
        sources.push(source);
        if (source.includes('invalid')) throw new Error('Unclosed theorem at line 4');
      }, log() {}, error: message => errors.push(message)
    });
    assert.equal(code, 1);
    assert.deepEqual(sources, ['\n\n\ninvalid', 'valid']);
    assert.match(errors[0], /a\.md\n  Unclosed theorem at line 4/);
    assert.equal(await checker.check([join(dir, 'b.md')], { render: async () => {}, log() {} }), 0);
    assert.equal(await checker.check([join(dir, 'missing.md')], { log() {}, error() {} }), 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
