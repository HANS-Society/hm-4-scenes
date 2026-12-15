import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const storyline = read('storyline/STORYLINE.md');
const story = storyline.split('### Scene 05')[1].split('### Scene 06')[0];
const scene = read('scenes/scene-05/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];

test('Each second from the writing task to the first panel belongs to exactly one shot', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('The carried words become the exact signed direction before the author starts reading', () => {
  const direction = story.match(/beneath the words “([^”]+)”/)[1];
  const suggestion = shots.match(/carrying it under “([^”]+)”/)[1];
  assert.ok(storyline.split('### Scene 03')[1].split('### Scene 04')[0].includes(suggestion));
  assert.match(shots, /“Open builds”.*writing task.*page headed “Storyline”/s);
  assert.equal(shots.match(/Together they form “([^”]+)”/)[1], direction);
  assert.ok(sound.includes(suggestion) && sound.includes(direction));
  const settled = Number(shots.match(/Settle on the new line by ([\d.]+) seconds/)[1]);
  assert.ok(Number(beats[1][1]) <= settled && settled <= Number(beats[2][1]));
});

test('Approval falls inside the spoken approval line and precedes the split into panels', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Narrator\*\* “([^”]+)”/)[1]);
  const tick = Number(shots.match(/On “approves” at ([\d.]+),/)[1]);
  const [, from, to] = captions.find(cue => cue[3].includes('approves'));
  assert.ok(Number(from) <= tick && tick < Number(to));
  assert.ok(Number(beats[2][1]) <= tick && tick < Number(beats[2][2]));
  assert.equal(Number(beats[3][1]), Number(captions.at(-1)[1]));
  assert.match(sound, /quiet click.*tick.*first seam.*paper shuffle.*sliding sound/s);
});

test('Five seams yield one panel per signed scene and leave panel one centred for the cut', () => {
  const panel = shots.slice(beats[3].index);
  const count = [...storyline.matchAll(/^### Scene \d{2}$/gm)].length;
  assert.equal(count, 6);
  assert.match(panel, /five seams\. Six portrait panels.*horizontal row/s);
  assert.match(panel, /first panel sits in the centre.*“The Hivemind”.*trails to the right/s);
});
