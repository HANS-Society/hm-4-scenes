import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const overview = read('summary/SUMMARY.md');
const signed = read('storyline/STORYLINE.md');
function section(doc, name) {
  const body = doc.split('## ' + name + '\n')[1];
  assert.ok(body, 'Missing section ' + name);
  return body.split('\n## ')[0];
}
const story = section(signed, 'Scenes').split(/^### Scene /m).slice(1);
const ids = ['01', '02', '03', '04', '05', '06'];
const scenes = Object.fromEntries(ids.map(id => [id, read('scenes/scene-' + id + '/SCENE.md')]));
const entries = section(overview, 'Scene by scene').split(/^### Scene /m).slice(1);
const running = section(overview, 'Running time');
const comparison = section(overview, 'Against the storyline');
const cues = id => [...section(scenes[id], 'Sound and text').matchAll(
  /^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm
)];

test('A right total cannot hide swapped scenes, a gap or double-counted time', () => {
  const rows = [...running.matchAll(/^\| Scene (\d+) \| (\d+) to (\d+) \| (\d+) seconds \|$/gm)];
  assert.deepEqual(rows.map(row => row[1]), ids);
  assert.deepEqual(story.map(entry => entry.slice(0, 2)), ids);
  let cursor = 0;
  for (const [, id, start, end, seconds] of rows) {
    const span = story[Number(id) - 1].match(/\*\*(\d+)–(\d+) seconds · (\d+) seconds/);
    assert.deepEqual([start, end, seconds], span.slice(1), 'Signed range for ' + id);
    assert.equal(Number(start), cursor, 'Scene ' + id + ' begins at the previous cut');
    assert.equal(Number(end) - cursor, Number(seconds), 'Duration for ' + id);
    const shots = section(scenes[id], 'Shots').matchAll(/^\*\*([\d.]+)–([\d.]+) seconds/gm);
    for (const [, from, to] of shots) {
      assert.equal(Number(from), cursor, 'Shot boundary in ' + id);
      assert.ok(Number(to) > cursor, 'Positive duration in ' + id);
      cursor = Number(to);
    }
    assert.equal(cursor, Number(end), 'Last shot in ' + id);
  }
  assert.ok(cursor >= 30 && cursor <= 60);
  for (const text of [running, section(overview, 'TL;DR')]) {
    assert.equal(Number(text.match(/(?:in|for) (\d+) seconds/)[1]), cursor);
  }
});

test('Quoted dialogue and controls belong to the scene credited in the overview', () => {
  assert.deepEqual(entries.map(entry => entry.slice(0, 2)), ids);
  for (const entry of entries) {
    const id = entry.slice(0, 2);
    const quotes = [...entry.matchAll(/“([^”]+)”/g)];
    for (const [quote] of quotes) {
      assert.ok(scenes[id].includes(quote), 'Scene ' + id + ' lacks ' + quote);
    }
  }
});

test('The verbatim caption promise survives every split in the narration', () => {
  assert.match(section(overview, 'TL;DR'), /every spoken line captioned/i);
  for (const id of ids) {
    const voice = story[Number(id) - 1].match(/\*\*Narrator\*\* “([^”]+)”/)[1];
    assert.equal(cues(id).map(cue => cue[3]).join(' '), voice, 'Narration in ' + id);
  }
});

test('The reading pause is the gap between captions, not the entire comment shot', () => {
  const lines = cues('03');
  const i = lines.findIndex(cue => cue[3].includes('Leave a comment'));
  assert.ok(i >= 0 && i + 1 < lines.length);
  const gap = Number(lines[i + 1][1]) - Number(lines[i][2]);
  assert.ok(gap > 0);
  assert.equal(Number(comparison.match(/Scene 03[^.]*?(\d+\.\d+)-second pause/)[1]), gap);
});

test('The overview separates upvoting, support, the threshold and author approval', () => {
  assert.match(entries[2], /upvote.*“Merge”/is);
  assert.doesNotMatch(entries[2], /“Vote to support”/);
  assert.match(section(scenes['04'], 'Shots'), /“Vote to support”.*last dot.*chime.*“Submit for spec”/is);
  assert.match(section(scenes['05'], 'Shots'), /approves.*signed page.*Six portrait panels/is);
  assert.match(entries[3], /“Vote to support”.*Other members.*mark.*chime.*“Submit for spec”/is);
  assert.match(entries[4], /author.*approv.*six panels/is);
  assert.match(comparison, /separate support vote.*enough votes before requesting a plan/is);
});

test('The last two seconds belong to the new idea and fit inside the final scene', () => {
  const shots = section(scenes['06'], 'Shots');
  const last = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds/gm)].at(-1);
  assert.equal(Number(last[2]) - Number(last[1]), 2);
  assert.match(running, /final two seconds on the empty field/i);
  assert.match(entries[5], /second tap.*different idea.*“Add a comment”.*“What would you add\?”/is);
});
