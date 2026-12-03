const epsilon = 1e-6;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function partition(parts, plane) {
  const negative = [], on = [], positive = [];
  for (const part of parts) {
    const points = part.points;
    const distances = points.map(p => dot(plane.normal,p)-plane.offset);
    const pos = distances.some(d => d>epsilon), neg = distances.some(d => d< -epsilon);
    if (part === plane || (!pos && !neg)) on.push(part);
    else if (!neg) positive.push(part);
    else if (!pos) negative.push(part);
    else {
      const a = [], b = [], segment = points.length === 2;
      for (let i=0;i<points.length;i++) {
        const j=(i+1)%points.length, d=distances[i], e=distances[j];
        if (d>=-epsilon) a.push(points[i]);
        if (d<=epsilon) b.push(points[i]);
        if ((!segment || !i) && ((d>epsilon && e< -epsilon) || (d< -epsilon && e>epsilon))) {
          const p = points[i].map((v,k) => v+(points[j][k]-v)*d/(d-e));
          a.push(p);
          b.push(p);
        }
      }
      if (a.length >= (segment ? 2 : 3)) positive.push({...part,points:a});
      if (b.length >= (segment ? 2 : 3)) negative.push({...part,points:b});
    }
  }
  return [negative,on,positive];
}

export function depthTree(parts, eye) {
  if (!parts.length) return null;
  // Broad faces partition first so tile joints and battens don't slice up the
  // ground or facade. Segments (area zero) only partition other segments.
  const plane = parts.reduce((a,b) => (b.area || 0)>(a.area || 0) ? b : a,parts[parts.length>>1]);
  const [negative,on,positive] = partition(parts,plane);
  const forward = dot(plane.normal,eye)>0;
  return {plane,on,forward,far:depthTree(forward ? negative : positive,eye),
    near:depthTree(forward ? positive : negative,eye)};
}

// Insert moving geometry into the static partitions, preserving coplanar
// decoration order. The rest of the scene doesn't need sorting again.
export function visitDepthTree(tree, moving, eye, visit) {
  if (!tree) {
    if (moving.length) visitDepthTree(depthTree(moving,eye),[],eye,visit);
    return;
  }
  const [negative,on,positive] = moving.length ? partition(moving,tree.plane) : [[],[],[]];
  visitDepthTree(tree.far,tree.forward ? negative : positive,eye,visit);
  tree.on.forEach(visit);
  on.forEach(visit);
  visitDepthTree(tree.near,tree.forward ? positive : negative,eye,visit);
}
