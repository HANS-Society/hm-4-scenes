import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 06')[1].split('## Look and sound')[0];
const opening = read('scenes/scene-01/SCENE.md');
const scene = read('scenes/scene-06/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];

test('The continuous closing move reaches the end of the signed film without a gap or overlap', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('The opening blink pattern returns at the title hold and the second tap starts the pullback', () => {
  const pattern = /flashes on at (\d+\.\d+) seconds and off at (\d+\.\d+)\. Repeat at (\d+\.\d+) and (\d+\.\d+)/;
  const offsets = opening.match(pattern).slice(1).map(Number);
  const hold = Number(beats[1][1]);
  const flashes = shots.match(/flashes on at (\d+\.\d+) and off at (\d+\.\d+)\. At (\d+\.\d+) it lights/);
  const dark = Number(shots.match(/go dark at (\d+\.\d+)/)[1]);
  assert.deepEqual([...flashes.slice(1).map(Number), dark], offsets.map(offset => hold + offset));
  const taps = sound.match(/key taps at (\d+\.\d+) and (\d+\.\d+)/).slice(1).map(Number);
  assert.deepEqual(taps, [hold + offsets[0], hold + offsets[2]]);
  assert.equal(Number(beats[2][1]), taps[1]);
  assert.match(sound, /later cursor blinks are silent/);
});

test('The title gives way to a different idea and the approved comment prompt', () => {
  const title = story.match(/opens into “([^”]+)”/)[1];
  const prompt = story.match(/different idea with “([^”]+)”/)[1];
  const example = shots.match(/example title “([^”]+)”/)[1];
  assert.notEqual(example, title);
  assert.ok(shots.slice(0, beats[1].index).includes(title));
  assert.ok(shots.slice(beats[2].index, beats[3].index).includes(prompt));
  for (const text of [title, example, prompt]) assert.ok(sound.includes('“' + text + '”'), text);
});

test('The final question leaves half a second clear within the two-second stationary hold', () => {
  const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Narrator\*\* “([^”]+)”/)[1]);
  const stop = Number(shots.match(/camera and underline movement by (\d+\.\d+)/)[1]);
  assert.equal(stop, Number(beats.at(-1)[1]));
  assert.equal(end - stop, 2);
  assert.equal(Number(captions.at(-1)[1]), stop);
  assert.equal(end - Number(captions.at(-1)[2]), 0.5);
  assert.match(shots.slice(beats.at(-1).index), /half a second, off for half a second, twice/);
});
