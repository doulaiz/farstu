export function wallPosts(start, end, op, studWidth, studSpacing) {
  const posts = [];
  function add(a,b) {
    if (b > a && !posts.some(([l,r]) => a < r && b > l)) posts.push([a,b]);
  }
  const atCentre = centre => add(centre-studWidth/2,centre+studWidth/2);
  add(start,start+studWidth);
  add(end-studWidth,end);
  atCentre(op.start-studWidth/2);
  atCentre(op.end+studWidth/2);
  add(start+studWidth,start+2*studWidth);
  add(end-2*studWidth,end-studWidth);
  for (let centre = start+studSpacing; centre+studWidth/2 <= end; centre += studSpacing) {
    atCentre(centre);
  }
  return posts.sort(([a],[b]) => a-b);
}

export function wallMembers(start, end, top, op, studWidth, studSpacing, isWindow = false) {
  const members = [];
  function member(a,b,low,high,kind) {
    if (b > a) members.push({a,b,low,high,kind});
  }
  const constant = (z) => () => z;
  const plateTop = (u) => top(u)-studWidth;
  const zero = constant(0), plate = constant(studWidth);
  const sillStuds = isWindow ? [
    [op.start,op.start+studWidth], [op.start+studWidth,op.start+2*studWidth],
    [op.end-2*studWidth,op.end-studWidth], [op.end-studWidth,op.end]
  ] : [];
  for (const [a,b] of wallPosts(start,end,op,studWidth,studSpacing)) {
    const overlapsOpening = a < op.end && b > op.start;
    if (overlapsOpening && (a < op.start || b > op.end)) continue;
    if (a >= op.start && b <= op.end) {
      if (!sillStuds.some(([left,right]) => a < right && b > left)) {
        member(a,b,plate,constant(op.bottom-studWidth),'stud');
      }
      member(a,b,constant(op.top+studWidth),plateTop,'stud');
    } else {
      member(a,b,plate,plateTop,'stud');
    }
  }
  for (const [a,b] of sillStuds) member(a,b,plate,constant(op.bottom-studWidth),'stud');
  const bottomSpans = op.bottom >= studWidth ? [[start,end]] : [[start,op.start],[op.end,end]];
  for (const [a,b] of bottomSpans) member(a,b,zero,plate,'wall-plate');
  if (op.top <= Math.min(plateTop(op.start),plateTop(op.end))) {
    member(start,end,plateTop,top,'wall-plate');
  } else {
    member(start,op.start,plateTop,top,'wall-plate');
    member(op.end,end,plateTop,top,'wall-plate');
    member(op.start,op.end,constant(op.top),top,'wall-plate');
  }
  member(op.start,op.end,constant(Math.max(studWidth,op.bottom-studWidth)),constant(op.bottom),'window-sill');
  member(op.start,op.end,constant(op.top),(u) => Math.min(op.top+studWidth,Math.max(op.top,plateTop(u))),'opening-header');
  return members;
}

export function openingFrameIssues(start, end, top, op, studWidth, studSpacing) {
  const issues = [];
  if (Math.min(top(op.start),top(op.end))-op.top < 2*studWidth-1e-8) {
    issues.push('not enough height for the modeled header and top plate');
  }
  const posts = wallPosts(start,end,op,studWidth,studSpacing);
  if (op.start-studWidth < start || op.end+studWidth > end ||
      !posts.some(([a,b]) => a === op.start-studWidth && b === op.start) ||
      !posts.some(([a,b]) => a === op.end && b === op.end+studWidth)) {
    issues.push('no full jamb stud on both sides in the modeled layout');
  }
  return issues;
}

export const clippedHeight = (top, fn, u) => Math.max(0,Math.min(top(u),fn(u)));

export function wallCore({wallThickness,studDepth}) {
  const outer = (wallThickness-studDepth)*.6;
  return [outer,outer+studDepth];
}

export const sideFrameEnd = model => model.length-wallCore(model)[1];

export const recommendedCladdingOverlap = 20;

export function claddingLayout(width, baseWidth, coverWidth) {
  const run = width-baseWidth;
  const preferredOverlap = Math.min(recommendedCladdingOverlap,coverWidth/3);
  const preferredGaps = Math.ceil(run/(baseWidth+coverWidth-2*preferredOverlap));
  // Keep the gaps positive and the covers from overlapping one another.
  const maxGaps = Math.min(Math.ceil(run/baseWidth)-1,Math.floor(run/coverWidth));
  const gaps = Math.min(preferredGaps,maxGaps);
  if (!(gaps >= 1)) return null;
  const pitch = run/gaps;
  const overlap = (coverWidth-(pitch-baseWidth))/2;
  if (overlap <= 0) return null;
  return {
    pitch, overlap,
    base:Array.from({length:gaps+1},(_,i) => {
      const start = i === gaps ? run : i*pitch;
      return [start,start+baseWidth];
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
