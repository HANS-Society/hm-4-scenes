import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 02')[1].split('### Scene 03')[0];
const scene = read('scenes/scene-02/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];
const quotes = text => [...text.matchAll(/“([^”]+)”/g)].map(match => match[1]);

test('The rewind, room choice, draft and post form an unbroken timeline between scenes 01 and 03', () => {
  assert.equal(beats.length, 4);
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('The interface inventory agrees with the actual draft, including the duration range and description', () => {
  const [room, create, title, description, medium, length, post] = quotes(story.split('**Narrator**')[0]);
  const action = create.replace(/\.$/, '');
  const copy = quotes(sound.split('complete interface copy')[1]);
  assert.deepEqual(copy, [room, title, action, description, medium, length, post]);
  const draft = shots.slice(beats[2].index, beats[3].index);
  assert.deepEqual(quotes(draft), [title, description, medium, length]);
  assert.ok(shots.slice(0, beats[1].index).includes(room));
  assert.ok(shots.slice(beats[3].index).includes(room));
});

test('The author opens the room and taps Create during the matching spoken instruction', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), quotes(story.split('**Narrator**')[1])[0]);
  const [, from, to] = captions.find(cue => cue[3].includes('tap Create'));
  const room = Number(shots.match(/“room” at ([\d.]+) seconds/)[1]);
  const create = Number(shots.match(/on “Create” at ([\d.]+) seconds/)[1]);
  assert.ok(Number(from) <= room && room < create && create < Number(to));
  assert.ok(Number(beats[1][1]) <= room && create < Number(beats[1][2]));
});

test('Both selections precede the firm Post beat and the settled card gets its final quarter second', () => {
  const selections = [...shots.matchAll(/at ([\d.]+)(?: seconds)? it selects/gi)].map(match => Number(match[1]));
  assert.equal(selections.length, 2);
  assert.ok(selections[0] >= Number(beats[2][1]) && selections[0] < selections[1]);
  assert.ok(selections[1] < Number(beats[2][2]));
  const press = Number(shots.match(/At ([\d.]+) seconds the arrow presses/)[1]);
  const settled = Number(shots.match(/settles beneath “Content Corner” by (\d+\.\d+)/)[1]);
  assert.ok(press >= Number(beats[3][1]) && press > Number(captions.at(-1)[2]));
  assert.ok(press < settled);
  assert.equal(end - settled, 0.25);
});
