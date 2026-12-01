export function preserveZoomStrokes(root) {
  const strokes = [];
  for (const element of root.querySelectorAll('path, line, polyline, polygon, rect, circle, ellipse, text')) {
    if (element.hasAttribute('data-zoom-stroke')) continue;
    const style = getComputedStyle(element);
    if (style.stroke === 'none') continue;
    strokes.push([element,style.strokeWidth]);
  }
  for (const [element,width] of strokes) {
    element.style.setProperty('--original-stroke-width', width);
    element.style.strokeWidth = 'calc(var(--original-stroke-width) * var(--detail-zoom-inverse, 1) * var(--preview-zoom-inverse, 1))';
    element.setAttribute('data-zoom-stroke', '');
  }
}
