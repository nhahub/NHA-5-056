// The assistant chat never lists one message twice (React keys are message ids).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeMessages, upsertMessage } from '../src/features/assistant/lib/messages.js';

const msg = (id, text = id) => ({ id, role: 'assistant', text, cards: [] });

test('history that arrives late keeps one copy of each message, saved order first', () => {
  const saved = [msg('a1'), msg('a2'), msg('r1', 'saved reply')];
  const local = [msg('seed-1', 'help offer'), msg('r1', 'confirm reply'), msg('a2')];
  assert.deepEqual(mergeMessages(saved, local).map((m) => m.id), ['a1', 'a2', 'r1', 'seed-1']);
  assert.equal(mergeMessages(saved, local).find((m) => m.id === 'r1').text, 'saved reply');
});

test('messages without an id, and repeats inside the history, are dropped', () => {
  assert.deepEqual(mergeMessages([msg('a'), msg('a'), { text: 'x' }], null).map((m) => m.id), ['a']);
  assert.deepEqual(mergeMessages(undefined, [msg('b')]).map((m) => m.id), ['b']);
});

test('a confirmation reply already in the list is replaced in place, not added again', () => {
  const list = [msg('a'), msg('r', 'old'), msg('b')];
  const updated = upsertMessage(list, msg('r', 'new'));
  assert.deepEqual(updated.map((m) => m.id), ['a', 'r', 'b']);
  assert.equal(updated[1].text, 'new');
  assert.deepEqual(upsertMessage(list, msg('c')).map((m) => m.id), ['a', 'r', 'b', 'c']);
  assert.equal(list[1].text, 'old');
});
