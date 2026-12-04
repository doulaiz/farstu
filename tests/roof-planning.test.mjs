import assert from 'node:assert/strict';
import { test } from 'node:test';
import { permitSettings } from '../js/permit-settings.js';
import { planningTopics } from '../js/roof-planning.js';

const review = (index, settings = {}, model = {}) =>
  planningTopics[index].review(model, permitSettings(settings)).join(' ');

test('structural worksheet distinguishes missing loads from explicit zero and ground snow', () => {
  assert.match(review(0), /Ground snow load: 1.5 kN\/m² \(assumed\).*not a roof snow load/);
  assert.match(review(0), /Wind uplift: not entered/);
  assert.match(review(0, { roofUplift: 0, roofDeadLoad: 0.65 }), /Roof dead load: 0.65.*Wind uplift: 0 kN\/m² \(entered\)/);
  assert.match(review(0, { roofUplift: -1 }), /Wind uplift: not entered/);
});

test('rear support flags unsurveyed backing and distinguishes unmodelled posts', () => {
  assert.match(review(1, { rearSupport: 'Ledger' }), /survey needed.*Do not rely on the ledger/);
  assert.match(review(1, { ledgerBacking: 'Structural timber located' }), /recorded, not verified/);
  assert.match(review(1, { rearSupport: 'Independent beam and posts' }), /still shows a ledger.*designed footings/);
});

test('bracing worksheet reports rough spans without rating them as bracing', () => {
  const model = { width: 2800, windows: { front: { start: 625, end: 1525 } } };
  assert.match(review(2, {}, model), /not supplied.*625 and 1275 mm.*not rated bracing lengths/);
  assert.match(review(2, { wallBracing: 'Structural sheathing', slabAnchorage: ' S-01 ' }, model),
    /Structural sheathing.*Slab detail: S-01/);
});
