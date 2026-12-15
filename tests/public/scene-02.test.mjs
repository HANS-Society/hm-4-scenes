// The repository's check of scenes/scene-02/SCENE.md, as public tests: factory/gate runs them on every pull request.
// They read the document and run nothing. The rules are in tests/public/track-rules.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRACK_FAMILIES, checkTrackDocument, problemLine } from './track-rules.mjs';

const PATH = 'scenes/scene-02/SCENE.md';
/** A file of the repository as bytes, or null when it is missing. */
function bytesOf(path) {
  try { return readFileSync(new URL(`../../${path}`, import.meta.url)); } catch { return null; }
}
let found = null;
/** The document's problems in one family of rules, as lines. A missing document is a problem in every family. */
function problems(family) {
  if (!found) {
    const bytes = bytesOf(PATH);
    found = bytes === null ? { missing: true } : checkTrackDocument('scene', bytes.toString('utf8'), { scene: 2 });
  }
  if (found.missing) return [`${PATH} is missing`];
  return found.problems.filter((p) => TRACK_FAMILIES[family].includes(p.rule)).map(problemLine);
}

test('scene 02: one title, then the required sections in order', () => {
  assert.deepEqual(problems('heading'), []);
});

test('scene 02: within the length bounds', () => {
  assert.deepEqual(problems('length'), []);
});

test('scene 02: plain Markdown only: no HTML, no image, safe links, closed code blocks, no hidden characters', () => {
  assert.deepEqual(problems('plain'), []);
});

test('scene 02: nothing shaped like a secret', () => {
  assert.deepEqual(problems('secret'), []);
});
