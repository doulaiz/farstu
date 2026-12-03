export function trackTouchGestures(surface, { start = () => true, drag, pinch }) {
  const points = new Map();
  const centre = ([a,b]) => ({ x: (a.x+b.x)/2, y: (a.y+b.y)/2 });
  const distance = ([a,b]) => Math.hypot(a.x-b.x,a.y-b.y);
  const position = event => ({ x: event.clientX, y: event.clientY });

  surface.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || points.size >= 2 || !start()) return;
    points.set(event.pointerId,position(event));
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener('pointermove', event => {
    if (!points.has(event.pointerId)) return;
    const before = [...points.values()];
    points.set(event.pointerId,position(event));
    const after = [...points.values()];
    if (after.length === 1) drag(after[0].x-before[0].x,after[0].y-before[0].y);
    else {
      const oldDistance = distance(before), newDistance = distance(after);
      pinch(centre(before),centre(after),oldDistance && newDistance ? newDistance/oldDistance : 1);
    }
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    surface.addEventListener(type, event => points.delete(event.pointerId));
  }
  return () => points.clear();
}
