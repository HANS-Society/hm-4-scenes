import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const signed = read('storyline/STORYLINE.md').split('### Scene 01')[1].split('### Scene 02')[0];
const scene = read('scenes/scene-01/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, finish, duration] = signed.match(/(\d+)–(\d+) seconds · (\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];

test('The camera covers the approved interval once, with no gap or overlap before the rewind', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, finish);
  assert.equal(cursor - start, duration);
});

test('Joining the timed captions recovers the signed narration verbatim, including the last three words', () => {
  const narration = signed.match(/\*\*Narrator\*\* “([^”]+)”/)[1];
  assert.equal(captions.map(cue => cue[3]).join(' '), narration);
  let end = start;
  for (const [, from, to, line] of captions) {
    assert.ok(Number(from) >= end && Number(to) > Number(from), line);
    end = Number(to);
  }
  assert.equal(finish - end, 0.5, 'Leave the promised half-second for the card to register');
});

test('The fold starts on the spoken word “idea” and finishes before the closing caption', () => {
  const fold = beats.find(beat => /fold/i.test(beat[3]));
  const cue = Number(sound.match(/land “idea” at ([\d.]+)/)[1]);
  const line = captions.find(caption => /\bidea\b/.test(caption[3]));
  assert.ok(Number(line[1]) < cue && cue < Number(line[2]));
  assert.equal(Number(fold[1]), cue);
  assert.ok(Number(fold[2]) <= Number(captions.at(-1)[1]));
});

test('Both cursor flashes end before the fold and the plucked rhythm continues the key-tap spacing', () => {
  const flashes = /flashes on at ([\d.]+) seconds and off at ([\d.]+)\. Repeat at ([\d.]+) and ([\d.]+) seconds/;
  const [on, off, again, dark] = shots.match(flashes).slice(1).map(Number);
  assert.ok(start <= on && on < off && off < again && again < dark && dark < Number(beats[0][2]));
  assert.match(sound, /each cursor flash with a soft, close key tap at its leading edge/i);
  const rhythm = Number(sound.match(/pick up their spacing at ([\d.]+) seconds/)[1]);
  assert.equal(rhythm - again, again - on);
});

test('The fold preserves the title and reveals the signed room heading for the rewind', () => {
  const title = signed.match(/“([^”]+)” fills the phone screen/)[1];
  const room = signed.match(/card under “([^”]+)\.”/)[1];
  const reveal = shots.slice(beats[1].index, beats[2].index);
  assert.ok(shots.slice(0, beats[1].index).includes(title));
  assert.ok(reveal.includes(room));
  assert.match(shots.slice(beats[2].index), /title centred on it, directly beneath the room heading/);
});
