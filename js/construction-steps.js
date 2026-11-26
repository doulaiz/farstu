import { clippedHeight, wallMembers } from './framing.js';
import { mm as formatMillimetres } from './drawing-svg.js';
import { roofRearOffset } from './roofing.js';

const mm = value => `${formatMillimetres(value)} mm`;
const esc = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
})[char]);

function wallDefinitions(model) {
  const face = roofRearOffset(model);
  const sideTop = u => model.rear - model.slope * (u - face);
  const door = {
    start: face + model.offset,
    end: face + model.offset + model.doorWidth,
    bottom: 0,
    top: model.doorHeight
  };
  const sideEnd = model.length - model.wallThickness;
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
      length: sideEnd,
      top: sideTop,
      opening: door,
      openingType: 'Door',
      window: false
    },
    {
      id: 'right',
      title: 'Right wall · window side',
      length: sideEnd,
      top: sideTop,
      opening: model.windows.right,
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
      member.centre >= opening.start - studWidth && member.centre <= opening.end + studWidth);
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
  let spacingDimension = '', height = Math.max(400, lastHeightLabelY + 20);
  if (wall.id === 'front') {
    const lanes = [];
    const dimensions = [];
    for (let i = 1; i < studCentres.length; i++) {
      const start = studCentres[i - 1], end = studCentres[i];
      const startX = x(start), endX = x(end), middle = (startX + endX) / 2;
      const label = formatMillimetres(end - start);
      const halfWidth = Math.max(12, label.length * 2.5);
      let lane = lanes.findIndex(right => middle - halfWidth > right + 5);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = middle + halfWidth;
      const dimensionY = baseline + 65 + lane * 18;
      dimensions.push(`<g data-centre-start="${start}" data-centre-end="${end}">
        <line class="stud-spacing-extension" x1="${startX}" y1="${baseline + 4}" x2="${startX}" y2="${dimensionY + 3}"/>
        <line class="stud-spacing-extension" x1="${endX}" y1="${baseline + 4}" x2="${endX}" y2="${dimensionY + 3}"/>
        <line class="stud-spacing-dimension" x1="${startX}" y1="${dimensionY}" x2="${endX}" y2="${dimensionY}"/>
        <path class="stud-spacing-tick" d="M ${startX - 2} ${dimensionY + 3} l 4 -6 M ${endX - 2} ${dimensionY + 3} l 4 -6"/>
        <text class="stud-spacing-label" x="${middle}" y="${dimensionY - 4}" text-anchor="middle">${label}</text>
      </g>`);
    }
    const headingY = baseline + 65 + lanes.length * 18;
    spacingDimension = `${dimensions.join('')}
      <text class="stud-spacing-caption" x="${left}" y="${headingY}">PROJECTED STUD CENTRE SPACING (mm c/c)</text>`;
    height = Math.max(height, headingY + 20);
  } else {
    let spacingPair, spacingError = Infinity;
    for (let i = 1; i < studCentres.length; i++) {
      const error = Math.abs(studCentres[i] - studCentres[i - 1] - studSpacing);
      if (error < spacingError) {
        spacingPair = [studCentres[i - 1], studCentres[i]];
        spacingError = error;
      }
    }
    if (spacingPair) {
      const [start, end] = spacingPair;
      const startX = x(start), endX = x(end), dimensionY = baseline + 58;
      spacingDimension = `<line class="stud-spacing-extension" x1="${startX}" y1="${baseline + 4}" x2="${startX}" y2="${dimensionY}"/>
        <line class="stud-spacing-extension" x1="${endX}" y1="${baseline + 4}" x2="${endX}" y2="${dimensionY}"/>
        <line class="stud-spacing-dimension" x1="${startX}" y1="${dimensionY}" x2="${endX}" y2="${dimensionY}"/>
        <path class="stud-spacing-dimension" d="M ${startX} ${dimensionY} l 5 -2.5 v 5 z M ${endX} ${dimensionY} l -5 -2.5 v 5 z"/>
        <text class="stud-spacing-label" x="${(startX + endX) / 2}" y="${dimensionY - 5}" text-anchor="middle">${mm(end - start)} c/c</text>`;
    }
  }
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
    html: `<figure class="construction-wall" aria-labelledby="construction-${wall.id}-title">
      <figcaption>
        <h3 id="construction-${wall.id}-title">${esc(wall.title)}</h3>
        <p>${mm(wall.length)} long · ${slopeLabel}</p>
      </figcaption>
      <svg viewBox="0 0 ${width} ${height}" role="img" tabindex="0" aria-label="${esc(`${wall.title} framing elevation, ${mm(wall.length)} long and ${openingLabel} Click or press Enter to enlarge.`)}">
        <line class="wall-datum" x1="${left - 8}" y1="${baseline}" x2="${x(wall.length) + 8}" y2="${baseline}"/>
        ${shapes}
        ${openingShape}
        ${studHeightDimensions}
        ${ticks}
        ${spacingDimension}
        <text class="opening-label" x="${x((opening.start + opening.end) / 2)}" y="${y((opening.top + opening.bottom) / 2)}" text-anchor="middle">${wall.openingType.toUpperCase()}</text>
        <text class="drawing-caption" x="${left}" y="22">OUTSIDE ELEVATION · ${esc(originLabel.toUpperCase())}</text>
      </svg>
      <p class="construction-opening">${esc(openingLabel)}</p>
      <p class="construction-coordinates">Coordinates in mm; z=0 at top of slab.</p>
      <p class="construction-members">Studs: ${mm(studWidth)} × ${mm(studDepth)} @ ${mm(studSpacing)} c/c · wall ${mm(model.wallThickness)} thick.</p>
      ${wall.window ? `<p class="construction-members">Paired sill studs at both opening ends: ${mm(studWidth)} c/c.</p>` : ''}
    </figure>`
  };
}

export function createWallFramingView($) {
  const panel = $('construction-view');
  const host = $('construction-drawings');
  const status = $('construction-status');
  let model, renderedModel, valid = false;

  function render() {
    status.textContent = model
      ? valid ? '' : 'Designer has invalid values. Showing the last valid framing model.'
      : 'No valid Designer model is available yet.';
    if (!model || model === renderedModel) return;
    host.innerHTML = wallDefinitions(model).map(wall => frameDrawing(model, wall).html).join('');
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
