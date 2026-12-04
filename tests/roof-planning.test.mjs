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
