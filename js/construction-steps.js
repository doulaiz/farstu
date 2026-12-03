import { clippedHeight, sideFrameEnd, sideFrameStart, wallCore, wallMembers } from './framing.js';
import { mm as formatMillimetres } from './drawing-svg.js';
import { roofFrame, roofLedgerDepth, roofLedgerSection, roofRearOffset } from './roofing.js';

const mm = value => `${formatMillimetres(value)} mm`;
const esc = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
})[char]);

function spacingChain(centres, x, baseline, firstY, member, distanceScale = 1) {
  const lanes = [];
  const dimensions = [];
  const style = `${member}-spacing`;
  for (let i = 1; i < centres.length; i++) {
    const start = centres[i - 1], end = centres[i];
    const startX = x(start), endX = x(end), middle = (startX + endX) / 2;
    const label = formatMillimetres(Math.abs(end - start) * distanceScale);
    const halfWidth = Math.max(12, label.length * 3);
    let lane = lanes.findIndex(right => middle - halfWidth > right + 5);
    if (lane === -1) lane = lanes.length;
    lanes[lane] = middle + halfWidth;
    const y = firstY + lane * 18;
    const arrow = Math.min(5, (endX - startX) / 3);
    const wing = Math.min(2.5, arrow);
    dimensions.push(`<g data-centre-start="${start}" data-centre-end="${end}">
      <line class="${style}-extension" x1="${startX}" y1="${baseline + 4}" x2="${startX}" y2="${y + 3}"/>
      <line class="${style}-extension" x1="${endX}" y1="${baseline + 4}" x2="${endX}" y2="${y + 3}"/>
      <line class="${style}-dimension" x1="${startX}" y1="${y}" x2="${endX}" y2="${y}"/>
      <path class="spacing-arrows" d="M ${startX} ${y} l ${arrow} ${-wing} v ${2 * wing} z
        M ${endX} ${y} l ${-arrow} ${-wing} v ${2 * wing} z"/>
      <text class="${style}-label" x="${middle}" y="${y - 4}" text-anchor="middle">${label}</text>
    </g>`);
  }
  return { html: dimensions.join(''), endY: firstY + lanes.length * 18 };
}

function centreSpacing(centres, x, baseline, firstY, member) {
  const { html, endY } = spacingChain(centres, x, baseline, firstY, member);
  const style = `${member}-spacing`;
  return {
    height: endY + 34,
    html: `${html}
      <text class="${style}-caption" x="130" y="${endY}">PROJECTED ${member.toUpperCase()} SPACING (mm c/c)</text>
      <text class="spacing-key" x="130" y="${endY + 14}">Dashed guides mark member centres; arrows measure centre to centre.</text>`
  };
}

function wallDefinitions(model) {
  const face = roofRearOffset(model);
  const start = sideFrameStart(model);
  const sideTop = u => model.rear - model.slope * (u + start - face);
  const door = {
    start: face + model.offset - start,
    end: face + model.offset + model.doorWidth - start,
    bottom: 0,
    top: model.doorHeight
  };
  const sideLength = sideFrameEnd(model) - start;
  const rightWindow = model.windows.right;
  return [
    {
      id: 'front',
      title: 'Front wall',
      length: model.width,
      top: () => model.frontWallHeight,
      opening: model.windows.front,
      openingType: 'Window',
      window: true
    },
    {
      id: 'left',
      title: 'Left wall · door side',
      length: sideLength,
      top: sideTop,
      opening: door,
      openingType: 'Door',
      window: false
    },
    {
      id: 'right',
      title: 'Right wall · window side',
      length: sideLength,
      top: sideTop,
      opening: { ...rightWindow, start: rightWindow.start - start, end: rightWindow.end - start },
      openingType: 'Window',
      window: true
    }
  ];
}

function frameDrawing(model, wall) {
  const { studWidth, studDepth, studSpacing } = model;
  const members = wallMembers(0, wall.length, wall.top, wall.opening,
    studWidth, studSpacing, wall.window);
  const width = 610, left = 130, baseline = 275;
  const maxHeight = Math.max(wall.top(0), wall.top(wall.length));
  const scale = Math.min(390 / wall.length, 195 / maxHeight);
  const x = u => left + u * scale;
  const y = z => baseline - z * scale;
  const shapes = members.map(({ a, b, low, high, kind }) => {
    const bottomA = clippedHeight(wall.top, low, a);
    const bottomB = clippedHeight(wall.top, low, b);
    const topA = Math.max(bottomA, clippedHeight(wall.top, high, a));
    const topB = Math.max(bottomB, clippedHeight(wall.top, high, b));
    if (topA === bottomA && topB === bottomB) return '';
    const points = `${x(a)},${y(bottomA)} ${x(b)},${y(bottomB)} ` +
      `${x(b)},${y(topB)} ${x(a)},${y(topA)}`;
    return `<polygon class="frame-member member-${kind}" data-member="${kind}" points="${points}"/>`;
  }).join('');
  const opening = wall.opening;
  const openingShape = `<rect class="rough-opening" x="${x(opening.start)}" y="${y(opening.top)}" width="${(opening.end - opening.start) * scale}" height="${(opening.top - opening.bottom) * scale}"/>`;
  const studHeights = members.filter(member => member.kind === 'stud').map(member => {
    const centre = (member.a + member.b) / 2;
    const bottom = clippedHeight(wall.top, member.low, centre);
    const top = Math.max(bottom, clippedHeight(wall.top, member.high, centre));
    return { centre, bottom, top, length: top - bottom };
  }).filter(member => member.length > 0);
  let candidates = studHeights;
  if (wall.id === 'front') {
    candidates = studHeights.filter(member =>
      member.centre >= opening.start - 2*studWidth && member.centre <= opening.end + 2*studWidth);
  }
  const seenLengths = new Set();
  const dimensionedStuds = [];
  for (const member of candidates) {
    const length = Math.round(member.length);
    if (seenLengths.has(length)) continue;
    seenLengths.add(length);
    dimensionedStuds.push(member);
  }
  const labelGroups = [
    dimensionedStuds.filter(member => member.centre <= wall.length / 2),
    dimensionedStuds.filter(member => member.centre > wall.length / 2)
  ];
  let lastHeightLabelY = 0;
  const studHeightDimensions = labelGroups.map((group, side) => {
    let previousY = y(maxHeight) - 4;
    const edgeX = side ? x(wall.length) + 6 : left - 6;
    const labelX = edgeX + (side ? 5 : -5);
    return group.sort((a, b) => (b.top + b.bottom) - (a.top + a.bottom)).map(member => {
      const centreX = x(member.centre), middleY = y((member.top + member.bottom) / 2);
      const labelY = Math.max(middleY, previousY + 13);
      previousY = labelY;
      lastHeightLabelY = Math.max(lastHeightLabelY, labelY);
      return `<path class="stud-height-leader" d="M ${centreX} ${middleY} L ${edgeX} ${labelY}"/>
        <circle class="stud-height-marker" cx="${centreX}" cy="${middleY}" r="1.5"/>
        <text class="stud-height-label" x="${labelX}" y="${labelY + 3}" text-anchor="${side ? 'start' : 'end'}">${mm(member.length)}</text>`;
    }).join('');
  }).join('');
  const studCentres = [...new Set(studHeights
    .map(member => Number(member.centre.toFixed(3))))].sort((a, b) => a - b);
  const spacing = centreSpacing(studCentres, x, baseline, Math.max(baseline + 65, lastHeightLabelY + 24), 'stud');
  const ticks = `
    <line class="dimension" x1="${left}" y1="${baseline + 8}" x2="${left}" y2="${baseline + 35}"/>
    <line class="dimension" x1="${x(wall.length)}" y1="${baseline + 8}" x2="${x(wall.length)}" y2="${baseline + 35}"/>
    <line class="dimension" x1="${left}" y1="${baseline + 30}" x2="${x(wall.length)}" y2="${baseline + 30}"/>
    <path class="dimension" d="M ${left} ${baseline + 30} l 6 -3 v 6 z M ${x(wall.length)} ${baseline + 30} l -6 -3 v 6 z"/>
    <text class="dimension-label" x="${(left + x(wall.length)) / 2}" y="${baseline + 25}">${mm(wall.length)}</text>
    <line class="dimension" x1="40" y1="${y(maxHeight)}" x2="${left - 4}" y2="${y(maxHeight)}"/>
    <line class="dimension" x1="40" y1="${baseline}" x2="${left - 4}" y2="${baseline}"/>
    <line class="dimension" x1="42" y1="${y(maxHeight)}" x2="42" y2="${baseline}"/>
    <path class="dimension" d="M 42 ${y(maxHeight)} l -3 6 h 6 z M 42 ${baseline} l -3 -6 h 6 z"/>
    <text class="dimension-label" x="30" y="${(y(maxHeight) + baseline) / 2}" transform="rotate(-90 30 ${(y(maxHeight) + baseline) / 2})">${mm(maxHeight)}</text>`;
  const originLabel = wall.id === 'front' ? 'x=0 at left end, viewed from outside'
    : 'x=0 at house end, viewed from outside';
  const openingLabel = `${wall.openingType} rough opening: ${mm(opening.end - opening.start)} W × ${mm(opening.top - opening.bottom)} H; sill +${mm(opening.bottom)}, head +${mm(opening.top)}; x=${mm(opening.start)} to ${mm(opening.end)}.`;
  const slopeLabel = wall.id === 'front'
    ? `Top: ${mm(wall.top(0))} high`
    : `Top slopes ${mm(wall.top(0))} to ${mm(wall.top(wall.length))}`;

  return {
    html: `<figure class="construction-frame construction-wall" aria-labelledby="construction-${wall.id}-title">
      <figcaption>
        <h3 id="construction-${wall.id}-title">${esc(wall.title)}</h3>
        <p>${mm(wall.length)} long · ${slopeLabel}</p>
      </figcaption>
      <svg viewBox="0 0 ${width} ${Math.max(400, spacing.height)}" role="img" tabindex="0" aria-label="${esc(`${wall.title} framing elevation, ${mm(wall.length)} long, with stud centre spacings. ${openingLabel} Click or press Enter to enlarge.`)}">
        <line class="wall-datum" x1="${left - 8}" y1="${baseline}" x2="${x(wall.length) + 8}" y2="${baseline}"/>
        ${shapes}
        ${openingShape}
        ${studHeightDimensions}
        ${ticks}
        ${spacing.html}
        <text class="opening-label" x="${x((opening.start + opening.end) / 2)}" y="${y((opening.top + opening.bottom) / 2)}" text-anchor="middle">${wall.openingType.toUpperCase()}</text>
        <text class="drawing-caption" x="${left}" y="22">OUTSIDE ELEVATION · ${esc(originLabel.toUpperCase())}</text>
      </svg>
      <p class="construction-opening">${esc(openingLabel)}</p>
      <p class="construction-coordinates">Coordinates in mm; z=0 at top of slab.</p>
      <p class="construction-members">Studs: ${mm(studWidth)} × ${mm(studDepth)} @ ${mm(studSpacing)} c/c · wall ${mm(model.wallThickness)} thick.</p>
      <p class="construction-coordinates">Verify header-to-jamb load transfer, joined wall corners, bracing or structural sheathing, and sill anchors into the slab.</p>
      <p class="construction-members">The header bears on jack studs beside full-height king studs. Short studs follow the wall grid above the header${wall.window ? ' and below the sill' : ''}.</p>
    </figure>`
  };
}

function roofDimension(start, end, y, label) {
  return `<line class="dimension" x1="${start}" y1="${y}" x2="${end}" y2="${y}"/>
    <path class="dimension" d="M ${start} ${y - 4} v 8 M ${end} ${y - 4} v 8"/>
    <text class="dimension-label" x="${(start + end) / 2}" y="${y - 6}" text-anchor="middle">${esc(label)}</text>`;
}

function roofFigure(id, title, caption, height, drawing, note) {
  return `<figure class="construction-frame construction-roof" aria-labelledby="construction-${id}-title">
    <figcaption>
      <h3 id="construction-${id}-title">${title}</h3>
      <p>${caption}</p>
    </figcaption>
    <svg viewBox="0 0 610 ${height}" role="img" tabindex="0" aria-label="${esc(`${title}: ${caption}. Click or press Enter to enlarge.`)}">
      ${drawing}
    </svg>
    <p class="construction-members">${note}</p>
  </figure>`;
}

function roofDrawings(model) {
  const { roofWidth, doorSideOverhang, slope, pitch, rafterWidth, rafterDepth, rafterSpacing } = model;
  const ledgerDepth = roofLedgerDepth;
  const ledger = roofLedgerSection(model);
  const roofLeft = -doorSideOverhang;
  const roofRight = roofLeft + roofWidth;
  const frame = roofFrame(model);
  const {run,depth:projectedDepth,rafterLength} = frame;
  const rear = roofRearOffset(model);
  const [outside,inside] = wallCore(model);
  const planScale = Math.min(390 / roofWidth, 195 / run);
  const x = u => 130 + (u - roofLeft) * planScale;
  const house = 72, eave = house + run * planScale;
  const ledgerEnd = house + ledgerDepth * planScale;
  const y = u => house+(u-rear)*planScale;
  const timber = (kind,a,b,start,end,attrs = '') =>
    `<rect class="frame-member member-${kind}" data-member="${kind}" ${attrs} x="${x(a)}" y="${y(start)}" width="${(b-a)*planScale}" height="${(end-start)*planScale}"/>`;
  const connection = (kind,u,v) =>
    `<circle class="roof-connection" data-connection="${kind}" cx="${x(u)}" cy="${y(v)}" r="2"/>`;
  const spacing = centreSpacing(frame.rafters.map(({x}) => x + rafterWidth / 2), x, eave, eave + 55, 'rafter');
  const leftRows = frame.outriggers.filter(row => row.left === roofLeft + rafterWidth);
  const rightRows = frame.outriggers.filter(row => row.right === roofRight - rafterWidth);
  const slopedScale = Math.hypot(1, slope);
  const vergeDimensions = (rows, side) => {
    if (!rows.length) return '';
    const right = side === 'right';
    const centres = rows.map(({start,end}) => (start + end) / 2);
    if (right) centres.reverse();
    const direction = right ? -1 : 1;
    const chain = spacingChain(centres, u => direction * y(u), 0, 18, 'outrigger', slopedScale);
    return `<g data-outrigger-edge="${side}" transform="translate(${x(right ? roofRight : roofLeft)} 0) rotate(${direction * 90})">${chain.html}</g>`;
  };
  const outriggerCaption = frame.outriggers.length
    ? `<text class="outrigger-spacing-caption" x="130" y="${spacing.height - 6}">VERGE OUTRIGGER SPACING ALONG ROOF SLOPE (mm c/c)</text>` : '';
  const plan = roofFigure('roof-plan', 'Roof framing plan',
    `${mm(roofWidth)} wide · ${mm(run)} horizontal run`, spacing.height + (outriggerCaption ? 14 : 0), `
    <text class="drawing-caption" x="130" y="22">TOP VIEW · EXISTING HOUSE AT TOP</text>
    ${roofDimension(x(roofLeft), x(roofLeft + roofWidth), house - 12, mm(roofWidth))}
    <g transform="translate(${x(roofLeft) - (leftRows.length ? 85 : 25)} ${eave}) rotate(-90)">
      ${roofDimension(0, eave - house, 0, `${mm(run)} run`)}
    </g>
    <rect class="frame-member member-roof-ledger" data-member="roof-ledger" x="${x(roofLeft)}" y="${house}" width="${roofWidth * planScale}" height="${ledgerEnd - house}"/>
    ${[outside,model.width-inside].map(a => timber('side-wall-bearing',a,a+model.studDepth,rear,frame.frontBearing[0])).join('')}
    ${timber('front-bearing',0,model.width,...frame.frontBearing)}
    ${frame.rafters.map(({x,kind}) => timber('rafter',x,x+rafterWidth,frame.start,frame.end,`data-role="${kind}"`)).join('')}
    ${frame.outriggers.map(({left,right,start,end}) => timber('outrigger',left,right,start,end)).join('')}
    ${frame.vergeBlocking.map(({x,start,end}) => timber('verge-blocking',x,x+rafterWidth,start,end)).join('')}
    ${frame.rafters.filter(({kind}) => kind !== 'fly-rafter').map(({x}) =>
      connection('rear-hanger',x+rafterWidth/2,frame.start) +
      connection('front-uplift-tie',x+rafterWidth/2,(frame.frontBearing[0]+frame.frontBearing[1])/2)).join('')}
    <text class="drawing-caption" x="130" y="${eave + 20}">FRONT EAVE</text>
    ${vergeDimensions(leftRows, 'left')}
    ${vergeDimensions(rightRows, 'right')}
    ${spacing.html}
    ${outriggerCaption}`,
    `Main rafters: ${mm(rafterWidth)} × ${mm(rafterDepth)}. ${frame.bays} equal bays at ${mm(frame.mainSpacing)} c/c between side-wall bearing lines (${mm(rafterSpacing)} maximum). The front bearing cap follows the roof slope.
    ${frame.outriggers.length ? 'Each fly rafter connects at several outrigger rows. Each outrigger crosses a lowered side bearing rafter and ties back to an inboard rafter. Verify the cantilevers, backspans and all three connections for snow and wind uplift. ' : ''}
    Dots identify proposed rear hanger and front uplift-tie locations, not fastener counts. Design ledger anchors into sound house framing, and continuous bracing and anchorage to the slab.`);

  const sectionScale = Math.min(390 / run, 195 / (slope * run + projectedDepth));
  const sx = u => 130 + u * sectionScale;
  const sy = (u, depth) => 75 + (slope * u + projectedDepth - depth) * sectionScale;
  const member = (kind, a, b) => `<polygon class="frame-member member-${kind}" data-member="${kind}" points="${sx(a)},${sy(a, 0)} ${sx(b)},${sy(b, 0)} ${sx(b)},${sy(b, projectedDepth)} ${sx(a)},${sy(a, projectedDepth)}"/>`;
  const mid = (run + ledgerDepth) / 2;
  const [capStart,capEnd] = frame.frontBearing.map(u => u-rear);
  const capBottom = sy(0,-slope*(model.length-rear));
  const section = roofFigure('roof-section', 'Roof framing side section',
    `${pitch}° pitch · ${mm(rafterLength)} sloped rafter length`, 340, `
    <text class="drawing-caption" x="130" y="22">SIDE SECTION · HOUSE TO FRONT EAVE</text>
    <text class="drawing-caption" x="118" y="71" text-anchor="end">LEDGER</text>
    <path class="ledger-leader" d="M 121 68 L ${sx(ledgerDepth / 2)} ${sy(0, ledger.top)}"/>
    <polygon class="frame-member member-roof-ledger" data-member="roof-ledger"
      points="${sx(0)},${sy(0,ledger.bottom)} ${sx(ledgerDepth)},${sy(0,ledger.bottom)}
      ${sx(ledgerDepth)},${sy(0,ledger.top)} ${sx(0)},${sy(0,ledger.top)}"/>
    ${member('rafter', ledgerDepth, run)}
    <polygon class="frame-member member-front-bearing" data-member="front-bearing"
      points="${sx(capStart)},${capBottom} ${sx(capEnd)},${capBottom} ${sx(capEnd)},${sy(capEnd,0)} ${sx(capStart)},${sy(capStart,0)}"/>
    <text class="dimension-label" x="${sx(mid)}" y="${sy(mid, projectedDepth) - 10}" text-anchor="middle"
      transform="rotate(${pitch} ${sx(mid)} ${sy(mid, projectedDepth) - 10})">${mm(rafterLength)} along slope</text>
    ${roofDimension(sx(0), sx(run), 315, `${mm(run)} horizontal run`)}`,
    `Full roof length along the slope: ${mm(frame.slopedRun)}. Rafter cut from ledger face to eave: ${mm(rafterLength)}.
    Wall ledger (bärlina): ${mm(roofWidth)} long · ${mm(ledgerDepth)} × ${mm(ledger.height)}.
    ${ledger.overshoot > 1e-8 ? `Rafters project ${mm(Math.ceil(ledger.overshoot))} mm below the largest listed ledger. ` : ''}Verify the section, backing, hangers and fixings separately.`);
  return plan + section;
}

export function createFramingView($) {
  const panel = $('construction-view');
  const host = $('construction-drawings');
  const status = $('construction-status');
  let model, renderedModel, valid = false;

  function render() {
    status.textContent = model
      ? valid ? '' : 'Designer has invalid values. Showing the last valid framing model.'
      : 'No valid Designer model is available yet.';
    if (!model || model === renderedModel) return;
    host.innerHTML = wallDefinitions(model).map(wall => frameDrawing(model, wall).html).join('') + roofDrawings(model);
    renderedModel = model;
  }

  return {
    update(nextModel, isValid) {
      if (nextModel) model = nextModel;
      valid = isValid;
      if (!panel.hidden) render();
    },
    render
  };
}
