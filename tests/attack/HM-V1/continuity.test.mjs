import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md');
const overview = read('summary/SUMMARY.md');
const ids = ['01', '02', '03', '04', '05', '06'];
const scenes = ids.map(id => read('scenes/scene-' + id + '/SCENE.md'));
const shots = scenes.map(scene => scene.split('## Shots')[1].split('## Sound and text')[0]);
const signed = story.split(/^### Scene \d\d$/m).slice(1);
const entries = overview.split(/^### Scene \d\d$/m).slice(1);
const quotes = text => [...text.matchAll(/“([^”]+)”/g)].map(m => m[1]);

test('The posted video range covers the actual cut including the final hold', () => {
  const limits = read('idea/IDEA.md').match(/Media: a video of (\d+) to (\d+) seconds/);
  const [min, max] = limits.slice(1).map(Number);
  const option = min + '–' + max + ' sec';
  for (const text of [signed[1], shots[1], entries[1]]) assert.ok(quotes(text).includes(option), option);
  const last = [...shots.at(-1).matchAll(/^\*\*([\d.]+)–([\d.]+) seconds/gm)].at(-1);
  const duration = Number(last[2]);
  assert.ok(min <= duration && duration <= max);
  assert.equal(duration, Number(story.match(/run continuously for (\d+) seconds/)[1]));
  assert.equal(duration, Number(overview.match(/run continuously for (\d+) seconds/)[1]));
});

test('Verbatim captions cannot overlap each other or spill across a signed cut', () => {
  for (const [i, scene] of scenes.entries()) {
    const [start, end] = signed[i].match(/\*\*(\d+)–(\d+) seconds/).slice(1).map(Number);
    const cues = [...scene.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];
    let cursor = start;
    for (const [, from, to, line] of cues) {
      assert.ok(cursor <= Number(from) && Number(from) < Number(to) && Number(to) <= end,
        'Scene ' + ids[i] + ' at ' + from + '–' + to + ' for ' + line);
      cursor = Number(to);
    }
    assert.equal(cues.map(cue => cue[3]).join(' '), signed[i].match(/\*\*Narrator\*\* “([^”]+)”/)[1]);
  }
});

test('The rewind starts on the same card, before the draft can reintroduce the title', () => {
  const title = quotes(signed[0])[0];
  const room = quotes(signed[1])[0];
  assert.ok(quotes(shots[0]).includes(room));
  const rewind = shots[1].split(/^\*\*[\d.]+–[\d.]+ seconds/gm)[1];
  assert.deepEqual(quotes(rewind), [title, room]);
  const width = shots[0].match(/card at (.+?) of the screen width/)[1];
  assert.ok(rewind.includes(width + ' of the screen wide'));
  assert.deepEqual(quotes(shots[2]).slice(0, 2), [title, room]);
});

test('The posted draft survives reopening and the revised text reaches the vote unchanged', () => {
  const draft = shots[1].match(/Reveal “([^”]+)” directly below/)[1];
  assert.equal(shots[2].match(/reveal “([^”]+)”/)[1], draft);
  const revision = scenes[2].match(/final description reads “([^”]+)”/)[1];
  assert.ok(revision.startsWith(draft + ' '));
  assert.equal(scenes[3].match(/card reads “([^”]+)”/)[1], revision);
});

test('The underline follows the same words from the comment through voting to the writing task', () => {
  const phrase = shots[2].match(/underline beneath “([^”]+)”/)[1];
  const comment = signed[2].match(/typing gives us “([^”]+)”/)[1];
  assert.ok(comment.endsWith(phrase));
  assert.ok(quotes(entries[2]).includes(comment));
  assert.equal(shots[3].match(/underline beneath “([^”]+)”/)[1], phrase);
  assert.equal(shots[4].match(/carrying it under “([^”]+)”/)[1], phrase);
  const direction = shots[4].match(/Together they form “([^”]+)”/)[1];
  assert.ok(quotes(signed[4]).includes(direction));
  assert.ok(quotes(entries[4]).includes(direction));
});

test('Panel one brings back the title but the reader’s prompt belongs to a different post', () => {
  const title = quotes(signed[0])[0];
  assert.equal(quotes(shots[4]).at(-1), title);
  assert.equal(quotes(shots[5])[0], title);
  const prompt = signed[5].match(/different idea with “([^”]+)”/)[1];
  const other = shots[5].match(/example title “([^”]+)”/)[1];
  assert.notEqual(other, title);
  assert.ok(quotes(shots[2]).includes(prompt));
  assert.deepEqual(quotes(shots[5]).slice(-2), [other, prompt]);
  assert.deepEqual(quotes(entries[5]).slice(0, 2), [other, prompt]);
});
