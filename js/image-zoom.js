import { preserveZoomStrokes } from './zoom-strokes.js';
import { trackTouchGestures } from './touch-gestures.js';

export function createImageZoomView($) {
  const dialog = $('image-zoom-dialog');
  const title = $('image-zoom-title');
  const viewport = $('image-zoom-viewport');
  const visual = $('image-zoom-visual');
  const level = $('image-zoom-level');
  let scale = 1;
  const clearTouch = trackTouchGestures(viewport,{
    drag(dx,dy) {
      viewport.scrollLeft -= dx;
      viewport.scrollTop -= dy;
    },
    pinch(before,after,factor) {
      const svg = visual.querySelector('svg');
      if (!svg) return;
      const old = svg.getBoundingClientRect();
      const ratio = setScale(scale*factor);
      const next = svg.getBoundingClientRect();
      viewport.scrollLeft += next.left+(before.x-old.left)*ratio-after.x;
      viewport.scrollTop += next.top+(before.y-old.top)*ratio-after.y;
    }
  });

  function setScale(next) {
    const previous = scale;
    scale = Math.max(1,Math.min(4,next));
    applyScale();
    return scale/previous;
  }

  function applyScale() {
    const svg = visual.querySelector('svg');
    if (!svg) return;
    const box = svg.viewBox.baseVal;
    if (!box.width || !box.height) return;
    const availableWidth = Math.max(100, viewport.clientWidth - 32);
    const availableHeight = Math.max(100, viewport.clientHeight - 32);
    const fitScale = Math.min(availableWidth / box.width, availableHeight / box.height);
    preserveZoomStrokes(svg);
    svg.style.setProperty('--preview-zoom-inverse',1/scale);
    svg.style.width = `${box.width * fitScale * scale}px`;
    svg.style.height = `${box.height * fitScale * scale}px`;
    level.textContent = `${Math.round(scale * 100)}%`;
  }

  function open(source) {
    const figure = source.closest('.construction-frame');
    const copy = source.cloneNode(true);
    copy.removeAttribute('id');
    copy.removeAttribute('tabindex');
    copy.removeAttribute('aria-describedby');
    title.textContent = figure?.querySelector('h3')?.textContent
      || document.getElementById('drawing-title')?.textContent
      || 'Enlarged drawing';
    visual.className = figure
      ? 'image-zoom-visual construction-frame'
      : 'image-zoom-visual';
    visual.replaceChildren(copy);
    scale = 1;
    dialog.showModal();
    requestAnimationFrame(applyScale);
  }

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const source = event.target.closest('.construction-frame svg');
    if (source && !dialog.contains(source)) open(source);
  });

  document.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key) || !(event.target instanceof Element)) return;
    const source = event.target.closest('.construction-frame svg');
    if (!source || dialog.contains(source)) return;
    event.preventDefault();
    open(source);
  });

  $('image-zoom-in').addEventListener('click', () => setScale(scale*1.25));
  $('image-zoom-out').addEventListener('click', () => setScale(scale/1.25));
  $('image-zoom-reset').addEventListener('click', () => setScale(1));
  $('image-zoom-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', clearTouch);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  window.addEventListener('resize', () => {
    if (dialog.open) applyScale();
  });
}
