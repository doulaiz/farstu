// Sample inside the common bounding box, not merely on a shared edge.
export function overlapInDrawing(a,b) {
  const p = a.getBBox(), q = b.getBBox();
  const x = Math.max(p.x,q.x), y = Math.max(p.y,q.y);
  const width = Math.min(p.x+p.width,q.x+q.width)-x;
  const height = Math.min(p.y+p.height,q.y+q.height)-y;
  if (width<=0 || height<=0) return false;
  for (let i=1;i<10;i++) for (let j=1;j<10;j++) {
    const point = new DOMPoint(x+width*i/10,y+height*j/10);
    if (a.isPointInFill(point) && b.isPointInFill(point)) return true;
  }
  return false;
}
