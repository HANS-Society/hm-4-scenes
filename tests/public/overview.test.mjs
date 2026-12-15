// The repository's check of summary/SUMMARY.md, as public tests: factory/gate runs them on every pull request.
// They read the document and run nothing. The rules are in tests/public/track-rules.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRACK_FAMILIES, checkTrackDocument, problemLine } from './track-rules.mjs';
import { SCENES } from './track-phase.mjs';

const PATH = 'summary/SUMMARY.md';
/** A file of the repository as bytes, or null when it is missing. */
function bytesOf(path) {
  try { return readFileSync(new URL(`../../${path}`, import.meta.url)); } catch { return null; }
}
let found = null;
/** The document's problems in one family of rules, as lines. A missing document is a problem in every family. */
function problems(family) {
  if (!found) {
    const bytes = bytesOf(PATH);
    found = bytes === null ? { missing: true } : checkTrackDocument('overview', bytes.toString('utf8'), { scenes: SCENES });
  }
  if (found.missing) return [`${PATH} is missing`];
  return found.problems.filter((p) => TRACK_FAMILIES[family].includes(p.rule)).map(problemLine);
}

test('overview: one title on the first line, then a TL;DR of 1 to 200 words', () => {
  assert.deepEqual(problems('tldr'), []);
});

test('overview: the required sections after the TL;DR, in order', () => {
  assert.deepEqual(problems('sections'), []);
});

test('overview: one "### Scene NN" section for each scene, in order', () => {
  assert.deepEqual(problems('scenes'), []);
});

test('overview: within the length bounds', () => {
  assert.deepEqual(problems('length'), []);
});

test('overview: plain Markdown only: no HTML, no image, safe links, closed code blocks, no hidden characters', () => {
  assert.deepEqual(problems('plain'), []);
});

test('overview: nothing shaped like a secret', () => {
  assert.deepEqual(problems('secret'), []);
});
