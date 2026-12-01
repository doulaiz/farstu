import { preserveZoomStrokes } from './zoom-strokes.js';

export function createImageZoomView($) {
  const dialog = $('image-zoom-dialog');
  const title = $('image-zoom-title');
  const viewport = $('image-zoom-viewport');
  const visual = $('image-zoom-visual');
  const level = $('image-zoom-level');
  let scale = 1;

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
    const figure = source.closest('.construction-wall');
    const copy = source.cloneNode(true);
    copy.removeAttribute('id');
    copy.removeAttribute('tabindex');
    copy.removeAttribute('aria-describedby');
    title.textContent = figure?.querySelector('h3')?.textContent
      || document.getElementById('drawing-title')?.textContent
      || 'Enlarged drawing';
    visual.className = figure
      ? 'image-zoom-visual construction-wall'
      : 'image-zoom-visual';
    visual.replaceChildren(copy);
    scale = 1;
    dialog.showModal();
    requestAnimationFrame(applyScale);
  }

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const source = event.target.closest('#drawing, .construction-wall svg');
    if (source && !dialog.contains(source)) open(source);
  });

  document.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key) || !(event.target instanceof Element)) return;
    const source = event.target.closest('#drawing, .construction-wall svg');
    if (!source || dialog.contains(source)) return;
    event.preventDefault();
    open(source);
  });

  $('image-zoom-in').addEventListener('click', () => {
    scale = Math.min(4, scale * 1.25);
    applyScale();
  });
  $('image-zoom-out').addEventListener('click', () => {
    scale = Math.max(1, scale / 1.25);
    applyScale();
  });
  $('image-zoom-reset').addEventListener('click', () => {
    scale = 1;
    applyScale();
  });
  $('image-zoom-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  window.addEventListener('resize', () => {
    if (dialog.open) applyScale();
  });
}
