const minGridGap = 100;
const tolerance = 1e-8;
export const maxFrameSpacing = 600;

function studLayout(start, end, op, t, spacing) {
  const posts = [];
  function add(a,b,role) {
    if (a < start-tolerance || b > end+tolerance ||
        posts.some(p => a < p.b-tolerance && b > p.a+tolerance)) return;
    posts.push({a,b,role});
  }
  add(start,start+t,'end');
  add(end-t,end,'end');
  add(op.start-t,op.start,'jack');
  add(op.end,op.end+t,'jack');
  add(op.start-2*t,op.start-t,'king');
  add(op.end+t,op.end+2*t,'king');
  for (const [a,b] of [[start+t,start+2*t],[end-2*t,end-t]]) {
    if (b <= op.start || a >= op.end) add(a,b,'backing');
  }
  for (let centre = start+spacing; centre < end; centre += spacing) {
    const a = centre-t/2, b = centre+t/2;
    if (posts.some(p => a < p.b+minGridGap-tolerance && b > p.a-minGridGap+tolerance)) continue;
    if (a >= op.start && b <= op.end) add(a,b,'cripple');
    else if (b <= op.start || a >= op.end) add(a,b,'grid');
  }
  if (op.bottom > 0 && !posts.some(p => p.role === 'cripple')) {
    const mid = (op.start+op.end)/2;
    if (op.end-op.start >= t) add(mid-t/2,mid+t/2,'cripple');
  }
  // Jacks stop under the header. Check the longer bays between full-height
  // supports and cripples, not the shorter distances to the jack centres.
  const upper = posts.filter(p => p.role !== 'jack').sort((p,q) => p.a-q.a);
  for (let i=1;i<upper.length;i++) {
    const span = upper[i].a-upper[i-1].a;
    const bays = Math.ceil((span-tolerance)/maxFrameSpacing);
    for (let j=1;j<bays;j++) {
      const a = upper[i-1].a+j*span/bays;
      if (a >= op.start && a+t <= op.end) add(a,a+t,'cripple');
      else if (a+t <= op.start || a >= op.end) add(a,a+t,'grid');
    }
  }
  return posts.sort((p,q) => p.a-q.a);
}

export function wallPosts(start, end, op, studWidth, studSpacing) {
  return studLayout(start,end,op,studWidth,studSpacing).map(({a,b}) => [a,b]);
}

export function wallMembers(start, end, top, op, studWidth, studSpacing, isWindow = false) {
  const members = [];
  function member(a,b,low,high,kind) {
    if (b > a) members.push({a,b,low,high,kind});
  }
  const constant = (z) => () => z;
  const plateTop = (u) => top(u)-studWidth;
  const zero = constant(0), plate = constant(studWidth);
  const posts = studLayout(start,end,op,studWidth,studSpacing);
  const headerStart = posts.find(p => p.role === 'jack' && p.b === op.start)?.a ?? op.start;
  const headerEnd = posts.find(p => p.role === 'jack' && p.a === op.end)?.b ?? op.end;
  for (const {a,b,role} of posts) {
    if (role === 'jack') {
      member(a,b,plate,constant(op.top),'stud');
    } else if (role === 'cripple') {
      if (isWindow) member(a,b,plate,constant(op.bottom-studWidth),'stud');
      if (Math.max(plateTop(a),plateTop(b)) > op.top+studWidth)
        member(a,b,constant(op.top+studWidth),plateTop,'stud');
    } else {
      member(a,b,plate,plateTop,'stud');
    }
  }
  const bottomSpans = isWindow ? [[start,end]] : [[start,op.start],[op.end,end]];
  for (const [a,b] of bottomSpans) member(a,b,zero,plate,'wall-plate');
  if (op.top <= Math.min(plateTop(headerStart),plateTop(headerEnd))) {
    member(start,end,plateTop,top,'wall-plate');
  } else {
    member(start,headerStart,plateTop,top,'wall-plate');
    member(headerEnd,end,plateTop,top,'wall-plate');
    member(headerStart,headerEnd,u => Math.max(op.top,plateTop(u)),top,'wall-plate');
  }
  if (isWindow) member(op.start,op.end,constant(op.bottom-studWidth),constant(op.bottom),'window-sill');
  member(headerStart,headerEnd,constant(op.top),(u) => Math.min(op.top+studWidth,Math.max(op.top,plateTop(u))),'opening-header');
  return members;
}

export function openingFrameIssues(start, end, top, op, studWidth, studSpacing) {
  const issues = [];
  if (Math.min(top(op.start-studWidth),top(op.end+studWidth))-op.top < 2*studWidth-tolerance) {
    issues.push('not enough height for the modeled header and top plate');
  }
  const posts = studLayout(start,end,op,studWidth,studSpacing);
  const supported = (jack,king) => posts.some(p => p.role === 'jack' && Math.abs(p.a-jack)<tolerance) &&
    posts.some(p => (p.role === 'king' || p.role === 'end') && Math.abs(p.a-king)<tolerance);
  if (!supported(op.start-studWidth,op.start-2*studWidth) || !supported(op.end,op.end+studWidth)) {
    issues.push('not enough room for a full king and header-bearing jack on both sides');
  }
  return issues;
}

export const clippedHeight = (top, fn, u) => Math.max(0,Math.min(top(u),fn(u)));

export const porchExteriorDepth = 24;
const porchVapourDepth = 1;
const porchChipboardDepth = 12;
const porchDrywallDepth = 13;

export function wallCore({studDepth}) {
  return [0,studDepth];
}

export function porchWallLining(model) {
  const [, coreEnd] = wallCore(model);
  const chipboard = coreEnd+porchVapourDepth;
  const gypsum = chipboard+porchChipboardDepth;
  return {vapour:[coreEnd,chipboard], chipboard:[chipboard,gypsum], gypsum:[gypsum,gypsum+porchDrywallDepth]};
}

export const houseBoardThickness = 22;
export const houseFacadeOffset = ({houseBaseHeight,houseBaseRecession}) => houseBaseHeight > 0 ? houseBaseRecession : 0;
export const sideFrameStart = model => Math.max(0,houseFacadeOffset(model)-houseBoardThickness);
export const sideFrameEnd = model => model.length-wallCore(model)[1];

export const recommendedCladdingOverlap = 10;

export function claddingLayout(width, baseWidth, coverWidth) {
  const run = width-baseWidth;
  const targetGap = 10;
  // Require positive gaps, positive cover overlap and non-overlapping cover boards.
  const minGaps = Math.max(1,Math.floor(run/(baseWidth+coverWidth))+1);
  const maxGaps = Math.min(Math.ceil(run/baseWidth)-1,Math.floor(run/coverWidth));
  if (!(maxGaps >= minGaps)) return null;
  const ideal = run/(baseWidth+targetGap);
  const fewer = Math.min(maxGaps,Math.max(minGaps,Math.floor(ideal)));
  const more = Math.min(maxGaps,Math.max(minGaps,Math.ceil(ideal)));
  const error = count => Math.abs(run/count-baseWidth-targetGap);
  const gaps = error(fewer) < error(more) ? fewer : more;
  const pitch = run/gaps;
  const overlap = (coverWidth-(pitch-baseWidth))/2;
  return {
    pitch, overlap,
    base:Array.from({length:gaps+1},(_,i) => {
      const start = i === gaps ? run : i*pitch;
      return [start,i === gaps ? width : start+baseWidth];
    }),
    cover:Array.from({length:gaps},(_,i) => {
      const start = (i+.5)*pitch+(baseWidth-coverWidth)/2;
      return [start,start+coverWidth];
    })
  };
}

export function counterBattenSpans(end) {
  const half = 24;
  const spans = [];
  for (let centre=0;centre-half<end;centre+=600) {
    spans.push([Math.max(0,centre-half),Math.min(end,centre+half)]);
  }
  return spans;
}
