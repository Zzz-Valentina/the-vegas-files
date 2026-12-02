import assert from 'node:assert/strict';
import test from 'node:test';
import { parseVegasInput, vegasInput } from '../src/game/vegasTime.ts';

test('el cierre usa la hora de Las Vegas independientemente del dispositivo', () => {
  assert.equal(parseVegasInput('2027-03-26T19:30'), Date.parse('2027-03-27T02:30:00Z'));
  assert.equal(vegasInput(Date.parse('2026-12-03T08:30:00Z')), '2026-12-03T00:30');
  assert.ok(Number.isNaN(parseVegasInput('2027-03-14T02:30')));
});
