#!/usr/bin/env node
/**
 * check-doc-reachability.test.mjs — fixture tests for the docs reachability gate
 *
 * A gate that cannot fail is not a gate. These fixtures prove the three
 * failure modes actually trip it, on a throwaway tree, so the gate never has
 * to be trusted on vibes alone.
 *
 * Run: node --test scripts/check/check-doc-reachability.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(__dirname, 'check-doc-reachability.mjs');

/** Build a throwaway repo-shaped tree. Returns its root. */
function makeTree({ agents, index, docs = {} }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-reach-'));
  fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), agents);
  fs.writeFileSync(path.join(dir, 'docs/README.md'), index);
  for (const [rel, body] of Object.entries(docs)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
  return dir;
}

function run(dir) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT], {
      env: { ...process.env, JOYJOIN_DOC_CHECK_ROOT: dir },
      encoding: 'utf8',
      stdio: 'pipe',
    });
    return { code: 0, stdout };
  } catch (err) {
    return { code: err.status, stdout: `${err.stdout ?? ''}${err.stderr ?? ''}` };
  }
}

const BODY = '# doc\n\ncontent\n';

test('passes when every cited doc is indexed and every link resolves', () => {
  const dir = makeTree({
    agents: 'See `docs/agent-context/onboarding.md` for onboarding.\n',
    index: '# Docs\n\n- [`agent-context/onboarding.md`](./agent-context/onboarding.md)\n',
    docs: { 'docs/agent-context/onboarding.md': BODY },
  });
  const { code, stdout } = run(dir);
  assert.equal(code, 0, stdout);
  assert.match(stdout, /doc-reachability/);
});

test('fails when a cited doc exists but is not indexed', () => {
  const dir = makeTree({
    agents: 'See `docs/agent-context/onboarding.md`.\n',
    index: '# Docs\n\n- [`something-else.md`](./something-else.md)\n',
    docs: {
      'docs/agent-context/onboarding.md': BODY,
      'docs/something-else.md': BODY,
    },
  });
  const { code, stdout } = run(dir);
  assert.equal(code, 1, stdout);
  assert.match(stdout, /not reachable from docs\/README\.md/);
  assert.match(stdout, /agent-context\/onboarding\.md/);
});

test('fails when a cited doc does not exist on disk', () => {
  const dir = makeTree({
    agents: 'See `docs/agent-context/ghost.md`.\n',
    index: '# Docs\n',
    docs: {},
  });
  const { code, stdout } = run(dir);
  assert.equal(code, 1, stdout);
  assert.match(stdout, /Cited but missing on disk/);
});

test('fails when the index publishes a broken link', () => {
  const dir = makeTree({
    agents: 'No citations here.\n',
    index: '# Docs\n\n- [`gone.md`](./gone.md)\n',
    docs: {},
  });
  const { code, stdout } = run(dir);
  assert.equal(code, 1, stdout);
  assert.match(stdout, /Broken index link/);
});

test('skips globs and directory references', () => {
  const dir = makeTree({
    agents: 'Load `docs/agent-context/*.md` on demand. See `docs/agent-context/`.\n',
    index: '# Docs\n',
    docs: {},
  });
  const { code, stdout } = run(dir);
  assert.equal(code, 0, stdout);
});
