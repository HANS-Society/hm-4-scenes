import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 04')[1].split('### Scene 05')[0];
const scene = read('scenes/scene-04/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];
const vote = Number(shots.match(/On “back” at ([\d.]+),/)[1]);
const threshold = Number(shots.match(/At ([\d.]+), on “support”/)[1]);
const submit = Number(shots.match(/On “plan” at ([\d.]+) the arrow/)[1]);

test('The four shots span the signed interval and each action lands in its own shot', () => {
  const cues = [start, vote, threshold, submit];
  assert.equal(beats.length, cues.length);
  let cursor = start;
  for (const [index, [, from, to, label]] of beats.entries()) {
    assert.equal(Number(from), cursor, label);
    assert.ok(cursor <= cues[index] && cues[index] < Number(to), label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('The three action words land inside their verbatim captions, including the late chime', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Narrator\*\* “([^”]+)”/)[1]);
  for (const [word, time] of [['back', vote], ['support', threshold], ['plan', submit]]) {
    const active = captions.filter(([, from, to]) => Number(from) <= time && time < Number(to));
    assert.equal(active.length, 1, word);
    assert.ok(active[0][3].includes(word), word);
  }
});

test('Voting labels follow the approved order on screen and in the lettering list', () => {
  const quotes = text => [...text.matchAll(/“([^”]+)”/g)].map(match => match[1].replace(/\.$/, ''));
  const labels = quotes(story.split('**Narrator**')[0]);
  assert.deepEqual(quotes(sound.split('four labels')[1]), labels);
  assert.deepEqual([...new Set(quotes(shots).filter(text => labels.includes(text)))], labels);
});

test('The reader alone falls short, then other votes trigger one chime before the author can submit', () => {
  const reader = shots.slice(beats[1].index, beats[2].index);
  const meter = shots.slice(beats[2].index, beats[3].index);
  assert.match(reader, /blue pointer.*presses once.*“Supporting”.*stops well shy/s);
  assert.doesNotMatch(reader, /chime|Submit for spec/);
  assert.match(meter, /anonymous dots.*last dot closes.*flashes once with the chime/s);
  assert.match(sound, /one clear chime at the mark/);
  assert.equal(Number(beats[3][1]) - threshold, 0.5);
  assert.match(shots.slice(beats[3].index), /white arrow.*“Submit for spec”/s);
});
