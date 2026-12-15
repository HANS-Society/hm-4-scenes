import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 03')[1].split('### Scene 04')[0];
const scene = read('scenes/scene-03/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];
const [start, finish] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];

test('The five shots bridge the original post and the revised card without missing or double-counting time', () => {
  assert.equal(beats.length, 5);
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, finish);
});

test('The complete comment is readable in the narration gap before the author takes over', () => {
  const narration = story.match(/\*\*Narrator\*\* “([^”]+)”/)[1];
  assert.equal(captions.map(cue => cue[3]).join(' '), narration);
  const typed = Number(shots.match(/burst ending at ([\d.]+),/)[1]);
  const send = Number(shots.match(/At ([\d.]+) the blue tip presses “Comment”/)[1]);
  const [, , pause] = captions.find(cue => cue[3].includes('Leave a comment'));
  const [, resume] = captions.find(cue => cue[3].includes('the author'));
  assert.equal(typed, Number(pause));
  assert.ok(typed < send && send < Number(resume));
  assert.equal(Number(resume), Number(beats[3][1]));
});

test('The reader comments, then the author merges and posts before the card moves on', () => {
  const reader = shots.slice(0, beats[3].index);
  const author = shots.slice(beats[3].index);
  assert.match(reader, /round blue pointer.*“upvote”.*doubles back.*“Add a comment”.*presses “Comment”/s);
  assert.match(author, /white arrow.*presses “Merge”.*presses “Post”/s);
  const post = Number(author.match(/presses “Post” at (\d+\.\d+)/)[1]);
  assert.ok(post >= Number(beats[4][1]) && post < finish);
});

test('The carried underline preserves the reader’s words and completes the published description', () => {
  const comment = story.match(/typing gives us “([^”]+)”/)[1];
  const original = shots.match(/reveal “([^”]+)”/)[1];
  const carried = shots.match(/bright blue underline beneath “([^”]+)”/)[1];
  const prefix = shots.match(/author types “([^”]+)”/)[1];
  assert.ok(shots.includes('“' + comment + '”'));
  assert.ok(comment.endsWith(carried));
  assert.equal(sound.match(/final description reads “([^”]+)”/)[1], [original, prefix, carried].join(' '));
});
