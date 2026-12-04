import { createSheet, decimal, level, mm } from './drawing-svg.js';
import { permitSettings } from './permit-settings.js';
import { pierLayout } from './foundation.js';
import { porchExteriorDepth, sideFrameEnd, sideFrameStart, wallCore, wallPosts } from './framing.js';
import { isLowPitchMetal, roofAssembly, roofEaveProfile, roofFrame, roofLedgerDepth, roofLedgerSection, roofRearOffset, standingFlashing } from './roofing.js';

const existing = 'WALLS_EXISTING', structure = 'STRUCTURE_NEW', hidden = 'HIDDEN_FOUNDATION';
const centre = 'CENTERLINES', labels = 'ANNOTATIONS';
const gray = 'fill="#e8ebec"', glass = 'fill="#e8f4f7"', dashed = 'stroke-dasharray="2 1"';
const roofFill = { terracotta: '#bd7960', classicRed: '#a65b55', darkGray: '#797d80', matteBlack: '#5e6165' };
const roofColor = { terracotta: 'terrakotta', classicRed: 'klassiskt röd', darkGray: 'mörkgrå', matteBlack: 'mattsvart' };
const directions = ['south', 'west', 'north', 'east'];
const swedishDirection = { north: 'norr', south: 'söder', east: 'öster', west: 'väster' };
const orientation = site => {
  const i = directions.indexOf(site.frontDirection);
  return { front: directions[i], left: directions[(i + 1) % 4], rear: directions[(i + 2) % 4], right: directions[(i + 3) % 4] };
};
const crosshair = (v, x, y, r) => {
  v.line(centre, x - r, y, x + r, y);
  v.line(centre, x, y - r, x, y + r);
};

function drawingModel(m, site) {
  const face = roofRearOffset(m), flashing = standingFlashing(m);
  const door = { start: face + m.offset, end: face + m.offset + m.doorWidth, bottom: 0, top: m.doorHeight };
  const entry = m.houseEntryOffset - m.slabOriginOffset;
  const groundLevel = -m.slabHeight;
  const slabThickness = m.slabHeight + m.slabDepth;
  return {
    ...m, face, flashing, door, entry, groundLevel, slabThickness, roofTop: flashing.bottom - 2,
    roofFront: flashing.bottom - 2 - m.slope * (m.length + m.frontOverhang - face),
    area: m.width * m.length / 1e6,
    pier: pierLayout(m), pierBottom: -slabThickness - m.footingDepth,
    frostLevel: site.newGrade - site.frost,
    ridge: site.existingGrade + site.ridge,
    tread: m.slabHeight > 0
      ? { x: -300, start: Math.max(0, door.start - 100), end: Math.min(m.length, door.end + 100), z: groundLevel / 2 }
      : null
  };
}

export function sitePlan(m, site, date) {
  const s = createSheet('A-1', 'Situationsplan', site, date);
  const { width: w, length: l, houseA, houseB, face } = m;
  const dir = orientation(site);
  // Keep the house above the porch in local plan coordinates; the north arrow rotates.
  const west = -site[dir.left], east = w + site[dir.right], north = site[dir.rear], south = -l - site[dir.front];
  const left = Math.min(west, houseA), right = Math.max(east, houseB);
  const top = Math.max(north, site.houseDepth - face), bottom = south;
  const fits = right - left <= 99200 && top - bottom <= 64000;
  const v = fits
    ? s.view(143 - (left + right) / 800, 127 + (top + bottom) / 800, 400)
    : s.view(143 - w / 800, 140, 400);
  const frame = fits ? { west, east, north, south } : {
    west: Math.max(west, w / 2 - 49000), east: Math.min(east, w / 2 + 49000),
    north: Math.min(north, 39000), south: Math.max(south, -27000)
  };
  const edges = [
    [west === frame.west, frame.west, frame.south, frame.west, frame.north],
    [east === frame.east, frame.east, frame.south, frame.east, frame.north],
    [north === frame.north, frame.west, frame.north, frame.east, frame.north],
    [south === frame.south, frame.west, frame.south, frame.east, frame.south]
  ];
  s.viewport('Situationsplan', 14, 40, 275, 184, 400, () => {
    v.rect(existing, houseA, -face, houseB - houseA, site.houseDepth, gray);
    v.rect(structure, 0, -l, w, l, s.hatch);
    for (const [visible, x, y, a, b] of edges) if (visible) v.line(centre, x, y, a, b);
    if (north === frame.north) v.label(labels, frame.west, north + 900, 'Tomtgräns');
    if (north === frame.north && north !== 0) v.vertical(0, north, w * .65, 3);
    if (south === frame.south && site[dir.front]) v.vertical(-l, south, w * .65, 3);
    if (west === frame.west && site[dir.left]) v.horizontal(west, 0, -l * .55, 5);
    if (east === frame.east && site[dir.right]) v.horizontal(w, east, -l * .55, 5);
  });
  s.heading(14, 35, 'Schematisk tomt');
  const rotation = 90 * directions.indexOf(dir.front);
  const compass = `transform="rotate(${rotation} 389 54)"`;
  s.text(labels, 389, 41, 'N', { weight: 700, anchor: 'middle' });
  s.poly(labels, [[389, 46], [386, 57], [389, 54], [392, 57]], `fill="#25343d" ${compass}`, true);
  s.line(labels, 389, 53, 389, 62, compass);
  s.rect(labels, 295, 35, 109, 93);
  s.heading(300, 43, 'Ytor och avstånd');
  s.note(300, 51, [
    `Plattarea (modell): ${decimal(m.area,2)} m²`,
    'BTA och eventuell ÖA verifieras separat.',
    '',
    `Norr ${mm(site.north)} · Söder ${mm(site.south)}`,
    `Öster ${mm(site.east)} · Väster ${mm(site.west)}`,
    'Avstånd från plattans ytterkant (mm).'
  ]);
  s.rect(existing, 300, 97, 8, 4, gray);
  s.text(labels, 311, 100, 'Befintlig byggnad');
  s.rect(structure, 300, 106, 8, 4, s.hatch);
  s.text(labels, 311, 109, 'Ny farstu');
  s.line(centre, 300, 118, 308, 118);
  s.text(labels, 311, 119, 'Tomtgräns');
  s.cloud(296, 136, 107, 'KONTROLLERAS MOT NYBYGGNADSKARTA');
  const close = Math.min(site.north, site.south, site.east, site.west) < 4500;
  if (close) s.cloud(296, 150, 107, 'OBS: TOMTGRÄNS NÄRMARE ÄN 4,5 m');
  const crosses = houseA < west || houseB > east || site.houseDepth - face > north;
  if (crosses) s.cloud(296, 178, 107, 'BEFINTLIG BYGGNAD KORSAR SKISSGRÄNS');
  if (close) s.note(296, 199, ['Kontrollera lovplikt och om skriftligt', 'grannemedgivande är möjligt.', 'Inget medgivande ingår i denna handling.'], 2.6);
  s.pending([
    `Ersätt skissgränser och huskontur med kommunens kartunderlag. Front mot ${swedishDirection[dir.front]}${site.defaults.includes('frontDirection') ? ' (antaget)' : ''}.`,
    `${site.defaults.some(key => ['north', 'south', 'west', 'east', 'houseDepth'].includes(key)) ? 'Schablonmått används. ' : ''}${!site.address || !site.propertyId ? 'Adress och fastighetsbeteckning kompletteras. ' : ''}${fits ? 'Kontrollera utsprång, avstånd och areamätning.' : 'Gränser utanför ritfält visas bara som mått i tabell.'}`,
    'Kontrollera lov-/anmälningsplikt, BTA/ÖA och tidigare tillbyggnader med byggnadsnämnden.'
  ]);
  return s.svg();
}

export function floorPlan(m, site, date) {
  const s = createSheet('A-2', 'Planritning & grundplan', site, date);
  const { width: w, length: l, wallThickness: t, face, door, windows, tread } = m;
  const v = s.view(105 - w / 200, 104 - l / 200, 100);
  const f = s.view(297 - w / 100, 133 - l / 100, 50);
  s.heading(14, 35, '01  Planritning');
  s.heading(181, 35, m.pier.columns.length ? '02  Platta, stomlinjer & plintar' : '02  Platta & stomlinjer');
  const rear = (view, showEntry = false) => {
    const a = Math.max(m.houseA, -500), b = Math.min(m.houseB, w + 500);
    if (b <= a) return;
    const e1 = Math.max(a, m.entry - m.houseEntryWidth / 2), e2 = Math.min(b, m.entry + m.houseEntryWidth / 2);
    for (const [x, end] of showEntry && e1 < e2 ? [[a, e1], [e2, b]] : [[a, b]]) {
      if (end > x) view.rect(existing, x, -face, end - x, t + face, gray);
    }
    if (showEntry && e1 < e2) {
      const depth = Math.min(m.houseEntryDepth, 1800);
      view.poly(existing, [[e1, -face], [e1, depth - face], [e2, depth - face], [e2, -face]]);
    }
  };
  s.viewport('Planritning', 14, 39, 161, 117, 100, () => {
    v.rect(structure, 0, -l, w, l);
    rear(v, true);
    const [outer,inner] = wallCore(m);
    const sideStart = sideFrameStart(m);
    const walls = [
      { start: sideStart, end: l - t + porchExteriorDepth, framingEnd: sideFrameEnd(m), opening: door,
        outline: (a, b, d, attr, inset = 0) => v.rect(structure, inset, -b, d, b - a, attr) },
      { start: sideStart, end: l - t + porchExteriorDepth, framingEnd: sideFrameEnd(m), opening: windows.right,
        outline: (a, b, d, attr, inset = 0) => v.rect(structure, w - d - inset, -b, d, b - a, attr) },
      { start: 0, end: w, framingEnd: w, opening: windows.front,
        outline: (a, b, d, attr, inset = 0) => v.rect(structure, a, -l+inset, b - a, d, attr) }
    ];
    for (const { start, end, framingEnd, opening, outline } of walls) {
      const corner = opening === windows.front ? porchExteriorDepth : 0;
      outline(start-corner, opening.start, t, s.hatch, -porchExteriorDepth);
      outline(opening.end, end+corner, t, s.hatch, -porchExteriorDepth);
      if (opening !== door) outline(opening.start, opening.end, t * .46, glass, -porchExteriorDepth);
      for (const [a, b] of wallPosts(start, framingEnd, opening, m.studWidth, m.studSpacing)) {
        if (b <= opening.start || a >= opening.end) outline(a, b, inner-outer, 'fill="#7a807d" stroke-width=".13"', outer);
      }
    }
    const rtl = m.doorHanding === 'rtl';
    const hinge = -(rtl ? door.end : door.start), direction = rtl ? 1 : -1;
    if (tread) v.rect(structure, tread.x, -tread.end, -tread.x, tread.end - tread.start, gray);
    v.line(structure, -porchExteriorDepth, hinge, -porchExteriorDepth-m.doorWidth, hinge);
    v.poly(structure, Array.from({ length: 25 }, (_, i) => {
      const angle = i * Math.PI / 48;
      return [-porchExteriorDepth-m.doorWidth * Math.sin(angle), hinge + direction * m.doorWidth * Math.cos(angle)];
    }), 'stroke-width=".23"');
    v.rect(centre, -m.doorSideOverhang, -l - m.frontOverhang, m.roofWidth, l + m.frontOverhang - face);
    v.line(centre, w / 2, 150, w / 2, -l - m.frontOverhang - 130);
    v.label(labels, w / 2, -l - m.frontOverhang - 470, 'A', { anchor: 'middle', weight: 700 });
    v.label(labels, w / 2, 490, 'A', { anchor: 'middle', weight: 700 });
    v.horizontal(0, w, -l, 15);
    v.vertical(0, -l, w, 17);
    v.label(labels, w * .5, -l * .51, `Plattarea ${decimal(m.area,2)} m²`, { anchor: 'middle', size: 2.3 });
  });

  const { columns, rows } = m.pier;
  s.viewport('Grundplan', 181, 39, 222, 165, 50, () => {
    f.rect(structure, 0, -l, w, l);
    rear(f);
    f.line(structure, 0, -face, w, -face, 'stroke-width=".75"');
    f.label(labels, w / 2, -face + 450, 'Anslutningslinje mot hus', { anchor: 'middle' });
    for (const x of columns) for (const y of rows) {
      f.circle(structure, x, -y, m.pier.radius);
      crosshair(f, x, -y, m.pier.radius + 100);
    }
    for (let i = 1; i < columns.length; i++) f.horizontal(columns[i - 1], columns[i], -l, 9);
    for (let i = 1; i < rows.length; i++) f.vertical(-rows[i - 1], -rows[i], w, 10);
    if (tread) {
      f.rect(structure, tread.x, -tread.end, -tread.x, tread.end - tread.start, gray);
      f.label(labels, tread.x - 150, -(tread.start + tread.end) / 2, 'Trappsteg', { anchor: 'end', size: 2.6 });
    }
  });
  s.note(14, 160, ['Grå vägg: befintlig byggnad (utsnitt).', 'Streckad kontur: takutsprång. A–A: sektion.', 'Fyllda markeringar: modellens väggreglar.']);
  const foundationNotes = [
    `Platta ${mm(m.slabThickness)} mm · ${columns.length ? `${columns.length} × ${rows.length} plintar Ø${mm(m.footingDiameter)}` : 'inga plintar i modellen'}${tread ? ' · modellens entrésteg, stegdjup 300 mm' : ''}.`
  ];
  const outsideRise = tread ? tread.z - site.newGrade : null;
  if (tread) foundationNotes.push(`Steghöjd: ${mm(outsideRise)} mm (mark till steg) / ${mm(-tread.z)} mm (steg till FG).`);
  s.note(181, 207, foundationNotes, 2.6);
  s.cloud(14, 185, 143, 'OBS: VERIFIERA SPÄNNVIDDER, BÄRLINA OCH INFÄSTNING');
  s.pending([
    columns.length ? 'Modellen har betongplatta på plintar; golvbjälkar (riktning/c/c) är inte modellerade eller föreskrivna.'
      : 'Inga plintar i modellen; grundläggning projekteras. Golvbjälkar är inte modellerade eller föreskrivna.',
    columns.length ? 'Takets bakre upplag (bärlina eller balk), plattans armering, spännvidder och plintreaktioner dimensioneras separat.'
      : 'Takets bakre upplag, plattans armering, spännvidder och grundläggning dimensioneras separat.',
    outsideRise === null ? 'Kontrollera entréns tillgänglighet och nivåskillnader på plats.'
      : `${outsideRise <= 0 ? 'Ny mark ligger i eller över modellsteget. ' : ''}Kontrollera trappans geometri, tillgänglighet, nivåskillnader och fastsättning på plats.`
  ]);
  return s.svg();
}

function groundLines(v, site, a, b) {
  v.line(hidden, a, site.existingGrade, b, site.existingGrade);
  // When the levels coincide, the heavier new grade is drawn alongside the dashed line.
  v.line(labels, a, site.newGrade, site.newGrade === site.existingGrade ? (a + b) / 2 : b, site.newGrade, 'stroke-width=".42"');
  v.line(centre, a, 0, b, 0);
  v.label(labels, b, 200, '+0.000 / FG', { anchor: 'end', size: 2.45 });
}

function piersInElevation(v, m, positions, bottom) {
  for (const u of positions) {
    v.rect(hidden, u - m.pier.radius, m.pierBottom, m.footingDiameter, m.footingDepth);
    if (bottom < m.pierBottom) {
      v.rect(hidden, u - m.pier.radius, bottom, m.footingDiameter, m.pierBottom - bottom, 'stroke-dasharray=".5 .8"');
    }
  }
}

export function elevations(m, site, date) {
  const s = createSheet('A-3', 'Fasadritningar – berörda fasader', site, date);
  const { width: w, length: l, face, door, windows, ridge } = m;
  const dir = orientation(site);
  const roof = `fill="${roofFill[m.roofFinish] || '#92989c'}"`;
  const houseTop = m.houseWallHeight + m.groundLevel;
  const baseTop = m.houseBaseHeight + m.groundLevel;
  const min = Math.min(m.houseA, -m.doorSideOverhang), max = Math.max(m.houseB, w + m.rightOverhang);
  const front = s.view(203 - (min + max) / 200, 125, 100);
  const frontWindow = (v, op) => {
    v.rect(structure, op.start, op.bottom, op.end - op.start, op.top - op.bottom, glass);
    v.line(structure, (op.start + op.end) / 2, op.bottom, (op.start + op.end) / 2, op.top, 'stroke-width=".19"');
  };
  s.heading(14, 35, `01  Fasad mot ${swedishDirection[dir.front]} / front`);
  s.heading(14, 155, `02  Fasad mot ${swedishDirection[dir.left]} / dörrsida`);
  s.heading(158, 155, `03  Fasad mot ${swedishDirection[dir.right]}`);
  s.heading(304, 155, 'D3  Tak mot befintlig vägg');
  s.viewport('Fasad / front', 13, 39, 394, 100, 100, () => {
    front.rect(existing, m.houseA, baseTop, m.houseB - m.houseA, houseTop - baseTop, 'fill="#f0f0ef"');
    if (m.houseBaseHeight) front.rect(existing, m.houseA, m.groundLevel, m.houseB - m.houseA, m.houseBaseHeight, gray);
    if (ridge > houseTop) {
      front.rect(existing, m.houseA, houseTop, m.houseB - m.houseA, ridge - houseTop, dashed);
    }
    for (const { left, right, sill, head } of m.houseOpenings) {
      front.rect(existing, left, sill, right - left, head - sill, glass);
    }
    if (m.houseBaseHeight) for (const { left, right, sill, head } of m.basementOpenings) {
      front.rect(existing, left, sill + m.groundLevel, right - left, head - sill, glass);
    }
    piersInElevation(front, m, m.pier.columns, m.frostLevel);
    front.rect(structure, 0, -m.slabThickness, w, m.slabThickness, gray);
    front.rect(structure, -porchExteriorDepth, -m.drip, w+2*porchExteriorDepth, m.frontWallHeight + m.drip, 'fill="#f8f6ec"');
    front.rect(structure, -m.doorSideOverhang, m.eave, m.roofWidth, m.roofTop - m.eave, roof);
    frontWindow(front, windows.front);
    groundLines(front, site, min - 700, max + 700);
    if (ridge) front.vertical(site.existingGrade, ridge, min, -13, `Bef. nock ${mm(site.ridge)} över mark`);
    front.vertical(0, m.roofTop, max, 12, `Ny takanslutning ${level(m.roofTop)}`);
  });
  const e = l + m.frontOverhang;
  const sideHouse = (v, sign) =>
    v.poly(existing, [[0, m.groundLevel], [0, baseTop], [sign * face, baseTop], [sign * face, houseTop]]);
  const sideRoof = (v, sign, end = e) => {
    const rise = (e - end) * m.slope;
    v.poly(structure, [[sign * face, m.rear], [sign * end, m.eave + rise], [sign * end, m.roofFront + rise], [sign * face, m.roofTop]], roof, true);
    v.line(structure, sign * face, m.flashing.bottom, sign * face, m.flashing.top, 'stroke-width=".65"');
  };
  for (const [east, x] of [[false, 83], [true, 228]]) {
    const sign = east ? -1 : 1;
    const v = s.view(x - sign * e / 200, 201, 100);
    const span = (a, b) => [Math.min(sign * a, sign * b), b - a];
    const a = Math.min(sign * -850, sign * (e + 700)), b = Math.max(sign * -850, sign * (e + 700));
    s.viewport(east ? 'Fasad / right' : 'Fasad / door side', east ? 158 : 13, 157, 140, 61, 100, () => {
      sideHouse(v, sign);
      piersInElevation(v, m, m.pier.rows.map(y => sign * y), m.frostLevel);
      const [slabStart, slabWidth] = span(0, l);
      v.rect(structure, slabStart, -m.slabThickness, slabWidth, m.slabThickness, gray);
      const bottom = [[face,-m.drip]];
      if (!east && m.drip > 0) bottom.push([door.start,-m.drip], [door.start,0], [door.end,0], [door.end,-m.drip]);
      bottom.push([l+porchExteriorDepth,-m.drip], [l+porchExteriorDepth,m.frontWallHeight], [face,m.rear]);
      v.poly(structure, bottom.map(([y,z]) => [sign*y,z]), 'fill="#f8f6ec"', true);
      sideRoof(v, sign);
      if (east) v.label(labels, -face + 340, m.flashing.top, 'D3', { weight: 700 });
      const op = east ? windows.right : door;
      const [start, width] = span(op.start, op.end);
      if (east) frontWindow(v, { ...op, start, end: start + width });
      else {
        v.rect(structure, start, 0, width, op.top, 'fill="#e1e4dc"');
        if (m.doorWindow !== 'none') v.rect(structure, start + width * .23, op.top * .49, width * .54, op.top * .39, glass);
        if (m.tread) v.rect(structure, treadSide(m.tread, sign), m.groundLevel, m.tread.end - m.tread.start, m.tread.z - m.groundLevel, gray);
      }
      groundLines(v, site, a, b);
      v.vertical(0, m.roofFront, sign * e, east ? -5 : 6, `Takfot ${level(m.roofFront)}`);
    });
  }
  const detail = s.view(376 + face / 20, 188 + (m.rear + m.flashing.top) / 40, 20);
  s.viewport('D3 / right roof-to-wall connection', 303, 157, 104, 61, 20, () => {
    detail.line(existing, -face, m.rear - 300, -face, Math.min(houseTop, m.flashing.top + 180));
    sideRoof(detail, -1, Math.min(e, face + 900));
    const { bottom, apronRun } = m.flashing;
    detail.line(structure, -face, bottom, -face - apronRun, bottom - m.slope * apronRun, 'stroke-width=".7"');
    const mid = (bottom + m.flashing.top) / 2;
    detail.line(labels, -face, mid, -face + 100, mid);
    detail.label(labels, -face + 135, mid - 12, 'Ståndskiva', { size: 2.45 });
    detail.label(labels, -face + 135, mid - 100, `${mm(m.flashingHeight)} mm`, { size: 2.45 });
  });
  s.note(15, 221, [m.pier.columns.length
    ? 'Befintlig marklinje: streckad  ·  Ny marklinje: heldragen  ·  Plintar under mark: streckade; prickat visar bedömt tjäldjup.'
    : 'Befintlig marklinje: streckad  ·  Ny marklinje: heldragen  ·  Inga plintar i modellen.'], 2.55);
  s.note(211, 228, [
    `Taklutning ${decimal(m.pitch, Number.isInteger(m.pitch) ? 0 : 2)}° · ${m.roofMaterial === 'tiles' ? 'betongpannor' :
      isLowPitchMetal(m.roofMaterial,m.pitch) ? 'dubbelfalsad bandplåt' : 'bandtäckt plåt'}, ${roofColor[m.roofFinish] || 'kulör ej angiven'}.`,
    'Stående träpanel, kulör och säkerhetsglas verifieras.'
  ], 2.6);
  s.cloud(274, 141, 130, 'KONTROLLERAS: MARK, HUSNOCK OCH VÄDERSTRECK');
  s.pending([
    `Befintlig mark ${level(site.existingGrade)} · Ny mark ${level(site.newGrade)} · Befintlig nock ${level(ridge)} (takprofil schematisk).`,
    'Verifiera nivåer, fasadkulör (NCS) och behov av härdat/laminerat säkerhetsglas.'
  ]);
  return s.svg();
}

const treadSide = ({ start, end }, sign) => Math.min(sign * start, sign * end);

function sectionDetails(s, m, site) {
  const a = s.view(229, 106, 20);
  s.heading(213, 35, 'D1  Upplag mot befintlig vägg');
  const run = 610, fall = m.slope * run, {rafters:depth,underlay,covering} = roofAssembly(m);
  const ledgerFall = m.slope*roofLedgerDepth;
  const ledger = roofLedgerSection(m);
  s.viewport('D1 / wall connection', 213, 40, 54, 75, 20, () => {
    a.rect(existing, -180, -260, 180, 680, gray);
    a.poly(structure, [[roofLedgerDepth, -ledgerFall], [run, -fall], [run, depth-fall],
      [roofLedgerDepth, depth-ledgerFall]], s.hatch, true);
    a.rect(structure, 0, ledger.bottom, roofLedgerDepth, ledger.height, gray);
    if (site.rearSupport !== 'Independent beam and posts') {
      const joint = ledger.bottom + ledger.height / 2;
      a.line(hidden, -100, joint, roofLedgerDepth, joint);
    }
    a.poly(structure, [[0, depth], [run, depth-fall], [run, underlay-fall], [0, underlay]], gray, true);
    if (covering > underlay) a.line(structure, 0, covering, run, covering-fall);
    const {apronRun} = m.flashing, base = m.flashing.bottom-m.rear;
    a.poly(structure, [[0, base + m.flashingHeight], [0, base],
      [apronRun, base - m.slope * apronRun]], 'stroke-width=".7"');
    a.poly(hidden, [[0, underlay + 70], [0, underlay], [apronRun, underlay - m.slope * apronRun]]);
  });
  s.note(269, 54, [
    'Anslutningsplåt / ståndskiva bakom panel.',
    `Plåthöjd i modell: ${mm(m.flashingHeight)} mm.`,
    m.roofMaterial === 'tiles'
      ? 'Pannor: separat underbeslag; uppvik streckat.'
      : 'Bandplåt: uppvik streckat; systemdetalj krävs.',
    ...(isLowPitchMetal(m.roofMaterial,m.pitch) ? ['Tät underlagstäckning på råspont.'] : []),
    `Takregel ${mm(m.rafterWidth)} × ${mm(m.rafterDepth)} mm (modell).`,
    site.rearSupport === 'Independent beam and posts'
      ? 'Balk och stolpar valda som alternativ; bärlina visas endast som modellreferens.'
      : `Bärlina ${mm(roofLedgerDepth)} × ${mm(ledger.height)} mm. Streckad infästning är schematisk.`,
    'Verifiera väggstomme, upplag och lastväg.',
    ...(ledger.overshoot > 1e-8 ? ['Takregel går nedanför största listade bärlina.'] : [])
  ]);
  if (!m.pier.columns.length) {
    s.note(213, 124, [
      'Inga plintar i modellen. Grundläggning projekteras.',
      'Konstruktionsvirke: C24 (förslag, verifieras).',
      'NTR/A vid markkontakt; NTR/AB ovan mark',
      'där träskydd behövs. Fuktskydd projekteras.'
    ], 2.6);
    return;
  }
  const b = s.view(229, 174, 20);
  s.heading(213, 119, 'D2  Platta / plint och princip för plintjärn');
  s.viewport('D2 / footing', 213, 124, 54, 89, 20, () => {
    b.rect(structure, -160, -m.slabThickness, 640, m.slabThickness, s.hatch);
    b.rect(structure, (m.studDepth - m.footingDiameter) / 2, -m.slabThickness - 360, m.footingDiameter, 360, gray);
    b.rect(structure, 0, 0, m.studDepth, 180, s.hatch);
    b.poly(hidden, [[-20, -45], [-20, 85], [m.studDepth + 20, 85], [m.studDepth + 20, -45]]);
  });
  s.note(269, 142, [
    `Betongplatta ${mm(m.slabThickness)} mm, plint Ø${mm(m.footingDiameter)} mm.`,
    'Streckat: plintjärn för ev. separat stolpe.',
    'Inte modellerat; inte ett utförandebeslag.',
    'Konstruktionsvirke: C24 (förslag, verifieras).',
    'NTR/A vid markkontakt; NTR/AB ovan mark',
    'där träskydd behövs. Fuktskydd projekteras.'
  ]);
}

export function section(m, site, date) {
  const s = createSheet('A-4', 'Sektionsritning & konstruktionsdetaljer', site, date);
  const v = s.view(101 - m.length / 100, 153, 50);
  const e = m.length + m.frontOverhang;
  s.heading(14, 35, 'A–A  Sektion genom farstu och husanslutning');
  s.viewport('Section A–A', 12, 40, 190, 155, 50, () => {
    const baseTop = m.houseBaseHeight + m.groundLevel;
    const wallTop = m.houseWallHeight + m.groundLevel;
    if (m.houseBaseHeight > 0) v.rect(existing, -400, m.groundLevel, 400, m.houseBaseHeight, gray);
    v.rect(existing, -400, baseTop, 400 + m.face, wallTop - baseTop, gray);
    v.rect(structure, 0, -m.slabThickness, m.length, m.slabThickness, s.hatch);
    const window = m.windows.front;
    const cutsWindow = window.start <= m.width / 2 && m.width / 2 <= window.end;
    const front = m.length+porchExteriorDepth-m.wallThickness;
    if (cutsWindow) {
      v.rect(structure, front, 0, m.wallThickness, window.bottom, s.hatch);
      v.rect(structure, front, window.top, m.wallThickness, m.frontWallHeight - window.top, s.hatch);
      v.line(structure, front + m.wallThickness / 2, window.bottom, front + m.wallThickness / 2, window.top);
    } else v.rect(structure, front, 0, m.wallThickness, m.frontWallHeight, s.hatch);
    const [a,b] = roofFrame(m).frontBearing;
    v.poly(structure, [[a,m.frontWallHeight],[b,m.frontWallHeight],
      [b,m.frontWallHeight+m.slope*(m.length-b)],[a,m.frontWallHeight+m.slope*(m.length-a)]], gray, true);
    v.poly(structure, [[m.face, m.rear], [e, m.eave], [e, m.roofFront], [m.face, m.roofTop]], s.hatch, true);
    if (site.porchHeating === 'Heated') {
      const { baffle, rafters } = roofAssembly(m);
      const path = (baffle+rafters)/2;
      v.line(hidden, m.face, m.rear+path, e, m.eave+path);
    }
    const {board,gutter,apron,drip,yepStrip} = roofEaveProfile(m);
    const eaveHeight = m.eave+roofAssembly(m).covering;
    const eavePoints = points => points.map(([y,z]) => [e+y,eaveHeight+z]);
    v.poly(structure, eavePoints(board), s.hatch, true);
    v.poly(structure, eavePoints(gutter), 'stroke-width=".45"');
    if (yepStrip) v.poly(structure, eavePoints(yepStrip), 'data-eave-part="yep-strip" stroke="#666957" stroke-width=".28"');
    v.poly(structure, eavePoints([...apron,drip]), 'data-eave-part="fotplat" stroke-width=".45"');
    v.line(structure, m.face, m.flashing.bottom, m.face, m.flashing.top, 'stroke-width=".75"');
    const cutPier = m.pier.columns.some(x => Math.abs(x - m.width / 2) <= m.pier.radius);
    piersInElevation(v, m, m.pier.rows, m.frostLevel);
    if (cutPier) for (const y of m.pier.rows) {
      v.rect(structure, y - m.pier.radius, m.pierBottom, m.footingDiameter, m.footingDepth, s.hatch);
    }
    groundLines(v, site, -650, e + 250);
    v.vertical(0, m.frontWallHeight, front, -9, `Rumshöjd ca ${mm(m.frontWallHeight)} till takregel`);
    v.label(labels, m.face + 120, m.roofTop + 220, 'D1', { weight: 700 });
    if (m.pier.rows.length) v.label(labels, m.pier.rows[0] - 120, -m.slabThickness - 160, 'D2', { weight: 700, anchor: 'end' });
  });
  s.note(14, 198, [
    m.pier.columns.length ? `Modell: betongplatta ${mm(m.slabThickness)} mm; plintbotten ${level(m.pierBottom)}.`
      : `Modell: betongplatta ${mm(m.slabThickness)} mm; inga plintar. Grundläggning projekteras.`,
    `Tjälfritt djup (underlag): ${mm(site.frost)} mm under ny mark, nivå ${level(m.frostLevel)}.`,
    'Takreglar: fasat upplag på framvägg. Takutsprång: konsolreglar vid gavlarna enligt stomplan.',
    ...(m.roofMaterial === 'tiles' ? ['Takfot: fotplåt (4) över separat remsa av YEP 2500 (8).'] : []),
    site.porchHeating === 'Heated'
      ? 'Streckat: luftväg från takfot till högt utlopp. Fuktsäkerhet projekteras.'
      : 'Takfot: takfotsbräda vid regeländarna, fotplåt ned i utvändig hängränna.'
  ], 2.65);
  sectionDetails(s, m, site);
  if (m.pier.columns.length && m.frostLevel < m.pierBottom) s.cloud(13, 215, 160, 'KONTROLLERAS: PLINTBOTTEN ÖVER ANTAGET TJÄLDJUP');
  s.cloud(213, 215, 189, `OBS: VERIFIERA DIMENSIONERING / SNÖZON ${decimal(site.snow)} kN/m²`);
  s.pending([
    'Dimensionera upplag, avväxlingar, tak- och väggstabilisering, konsolreglar och syllankare.',
    'Projektera fuktskydd vid tak, fönster, dörr och syll samt grundläggning, frostskydd och eventuellt räcke.',
    site.porchSnowExposure === 'Door or approach exposed' || site.houseSnowExposure === 'Door or approach exposed'
      ? 'Snörasrisk vid entré noterad. Projektera skydd, taksäkerhet och infästning.'
      : 'Verifiera snöras från båda taken, taksäkerhet och infästning vid behov.',
    'Verifiera tillämpliga regler: bl.a. BFS 2024:6 och BFS 2024:8, eller äldre regler där övergången medger det.'
  ]);
  return s.svg();
}

const sheets = [sitePlan, floorPlan, elevations, section];

export function compileDrawings(model, values = {}, date = new Date().toLocaleDateString('sv-SE')) {
  const site = permitSettings(values, model.slabHeight);
  const drawing = drawingModel(model, site);
  return sheets.map((generate, i) => ({ id: `A-${i + 1}`, svg: generate(drawing, site, date) }));
}
