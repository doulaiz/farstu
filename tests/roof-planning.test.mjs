import assert from 'node:assert/strict';
import { test } from 'node:test';
import { permitSettings } from '../js/permit-settings.js';
import { planningTopics } from '../js/roof-planning.js';
import { buildRoofSchedule, roofAssembly, roofEaveProfile } from '../js/roofing.js';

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

test('abutment check uses system minimum and only windows over the roof', () => {
  const model = { width: 2800, length: 2200, roofWidth: 3150, doorSideOverhang: 150,
    rear: 2700, rafterDepth: 170, slope: 0.25, flashingHeight: 150, roofMaterial: 'standingSeam',
    frontOverhang: 200, houseBaseHeight: 0, houseOpenings: [
      { left: 100, right: 500, sill: 3150, head: 3800 },
      { left: 5000, right: 5500, sill: 2930, head: 3500 }
    ] };
  assert.doesNotMatch(review(3, {}, model), /reaches an existing window/);
  assert.match(review(3, { requiredUpstand: 300 }, model), /below the entered minimum.*reaches an existing window/);
  assert.match(review(3, {}, { ...model, roofMaterial: 'tiles', tileRise: 50 }), /separate underflashing.*not a universal rule/);
});

test('ventilation guidance follows the heating decision and flags an unspecified outlet', () => {
  assert.match(review(4), /not selected.*Decide whether/);
  assert.match(review(4, { porchHeating: 'Heated' }), /screened low-eave inlet.*high wall.*not supplied/);
  assert.match(review(4, { porchHeating: 'Heated', highVentDetail: 'V-01' }), /High outlet detail: V-01/);
  assert.doesNotMatch(review(4, { porchHeating: 'Unheated' }), /Vented concept/);
});

test('roof edges keep the slab datum and change the verge detail with covering', () => {
  const model = { roofMaterial: 'standingSeam', frontOverhang: 250, doorSideOverhang: 180, rightOverhang: 220 };
  assert.match(review(5, {}, model), /route away from the foundation.*continuous fixing strip.*front 250 mm; sides 180 \/ 220 mm/);
  assert.match(review(5, { gutterSupport: 'Rafters', roofDischarge: 'Soakaway' }, { ...model, roofMaterial: 'tiles' }),
    /Rafters.*Soakaway.*raised first batten/);
  assert.notDeepEqual(planningTopics[5].diagrams(model)[1], planningTopics[5].diagrams({ ...model, roofMaterial: 'tiles' })[1]);
});

test('roof safety does not assume either roof is safe and flags either exposure', () => {
  assert.match(review(6, { porchSnowExposure: 'No exposure identified' }), /Existing roof: not assessed.*Assess both/);
  for (const key of ['porchSnowExposure', 'houseSnowExposure']) {
    assert.match(review(6, { [key]: 'Door or approach exposed' }), /Snow or ice exposure recorded/);
  }
  assert.match(review(6, { roofSafetyDetail: 'S-09' }), /Safety detail: S-09/);
});

test('tile eave layers a separately priced YEP strip below the fotplåt', () => {
  const model = { roofMaterial: 'tiles', slope: .25, pitch: 14, rafterDepth: 170, roofWidth: 3150,
    length: 2200, frontOverhang: 250, houseBaseHeight: 0 };
  const { deck, underlay, covering } = roofAssembly(model);
  const { apron, yepStrip } = roofEaveProfile(model);
  assert.ok(yepStrip[0][0] < apron[0][0]);
  assert.ok(deck-covering < yepStrip[1][1] && yepStrip[1][1] < apron[1][1] && apron[1][1] < underlay-covering);
  const rows = buildRoofSchedule(model);
  const strip = rows.find(row => row.id === 'eave-yep-strip');
  assert.equal(strip.quantity, 3.15);
  assert.equal(strip.unit, 'm');
  assert.ok(rows.some(row => row.id === 'eave-flashing' && row.quantity === strip.quantity));
  assert.ok(!buildRoofSchedule({ ...model, roofMaterial: 'standingSeam' }).some(row => row.id === strip.id));
});
