import { compileDrawings } from './drawings.js';
import { permitFields, permitSettings } from './permit-settings.js';
import { planningTopics } from './roof-planning.js';
import { wheelZoom } from './wheel-zoom.js';
import { preserveZoomStrokes } from './zoom-strokes.js';
import { PERMIT_SETTINGS_KEY as storageKey } from './storage.js';
const papers = { A3: [420, 297], A4: [297, 210] };
const ratioFormat = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 2 });
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function updateScale(viewport, factor, paperFactor = 1) {
  const svg = viewport.ownerSVGElement;
  const legend = svg.querySelector(`[data-view-scale="${viewport.id}"]`);
  const denominator = Number(viewport.dataset.modelScale) / factor;
  const ratio = Math.round(denominator / paperFactor);
  legend.querySelector('[data-scale-label]').textContent = `1:${ratioFormat.format(ratio)}`;
  const maxLength = (bounds(viewport).width < 70 ? 12 : 32) * denominator;
  const step = 10 ** Math.floor(Math.log10(maxLength));
  const length = step * (maxLength >= 5 * step ? 5 : maxLength >= 2 * step ? 2 : 1);
  const half = length / denominator / 2;
  const [left, right] = legend.querySelectorAll('[data-scale-bar]');
  left.setAttribute('width', half);
  right.setAttribute('x', 27 + half);
  right.setAttribute('width', half);
  const distance = legend.querySelector('[data-scale-distance]');
  distance.setAttribute('x', 29 + 2 * half);
  distance.textContent = length >= 1000 ? `${ratioFormat.format(length / 1000)} m` : `${length} mm`;
}

function bounds(viewport) {
  const rect = viewport.firstElementChild;
  return { x: rect.x.baseVal.value, y: rect.y.baseVal.value,
    width: rect.width.baseVal.value, height: rect.height.baseVal.value };
}

export function createDrawingsView($) {
  const panel = $('drawings-view'), host = $('permit-sheets'), selector = $('permit-sheet');
  const status = $('drawings-status'), print = $('print-permit-sheets'), download = $('download-permit-svgs');
  const paperSelect = $('permit-paper');
  const dialog = $('permit-dialog'), form = $('permit-form'), fieldset = $('permit-fields');
  const planningFields = $('roof-planning-fields'), planning = $('roof-planning');
  const layouts = new WeakMap();
  let values = {}, model, valid = false, renderedModel, renderedValues, storageStatus = '', exportStatus = '';
  let originalSheets = [], previewSheets, gesture;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) values = saved;
  } catch (error) {
    console.error('Unable to load site and permit settings.', error);
    storageStatus = 'Site settings could not be read; drawing defaults are in use.';
  }
  const groups = new Map(planningTopics.map(topic => {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    const inputs = document.createElement('div');
    legend.textContent = topic.title;
    inputs.className = 'permit-fields';
    group.append(legend, inputs);
    planningFields.append(group);
    return [topic, inputs];
  }));
  const fields = permitFields.map(spec => {
    const field = document.createElement('label');
    const input = document.createElement(spec.options ? 'select' : 'input');
    input.name = spec.key;
    if (spec.options) {
      input.add(new Option(spec.key === 'frontDirection' ? 'South (assumed)' : 'Not entered', ''));
      for (const option of spec.options) input.add(new Option(option[0].toUpperCase() + option.slice(1), option));
    } else if (spec.min !== undefined) {
      Object.assign(input, { type: 'number', min: spec.min, max: spec.max, step: spec.step || 1 });
      input.dataset.unit = spec.unit ?? 'mm';
    } else {
      input.maxLength = spec.maxLength;
    }
    field.append(spec.label, input);
    const topic = planningTopics.find(topic => topic.fields.includes(spec));
    (groups.get(topic) ?? fieldset).append(field);
    return { spec, input };
  });

  function showSelectedSheet() {
    for (const sheet of host.children) sheet.hidden = sheet.dataset.sheet !== selector.value;
  }

  function render() {
    if (previewSheets) return;
    print.disabled = download.disabled = !valid;
    status.textContent = [
      model ? valid ? '' : 'Designer has invalid values. Showing the last valid model; correct the errors to export.'
        : 'No valid Designer model is available yet.',
      storageStatus, exportStatus
    ].filter(Boolean).join(' ');
    if (!model || (model === renderedModel && values === renderedValues)) return;
    const site = permitSettings(values, model.slabHeight);
    planning.replaceChildren(...planningTopics.map(topic => {
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      heading.textContent = topic.title;
      const list = document.createElement('ul');
      for (const text of topic.review(model, site)) {
        const item = document.createElement('li');
        item.textContent = text;
        list.append(item);
      }
      section.append(heading, list);
      for (const {title, paths} of topic.diagrams?.(model) ?? []) {
        const figure = document.createElement('figure');
        const caption = document.createElement('figcaption');
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns,'svg');
        svg.setAttribute('viewBox','0 0 150 110');
        svg.setAttribute('width','240');
        svg.style.maxWidth = '100%';
        svg.setAttribute('aria-hidden','true');
        for (const d of paths) {
          const path = document.createElementNS(ns,'path');
          path.setAttribute('d',d);
          path.setAttribute('fill','none');
          path.setAttribute('stroke','currentColor');
          svg.append(path);
        }
        caption.textContent = `${title} (schematic, not to scale).`;
        figure.append(svg, caption);
        section.append(figure);
      }
      return section;
    }));
    const sheets = compileDrawings(model, values).map(({ id, svg }) => {
      const sheet = document.createElement('div');
      sheet.className = 'permit-sheet';
      sheet.dataset.sheet = id;
      sheet.innerHTML = svg;
      return sheet;
    });
    gesture = undefined;
    host.replaceChildren(...sheets);
    for (const viewport of host.querySelectorAll('[data-zoom-viewport]')) fitViewport(viewport);
    originalSheets = sheets.map(sheet => {
      const copy = sheet.cloneNode(true);
      for (const target of copy.querySelectorAll('[data-navigate]')) target.remove();
      return copy;
    });
    renderedModel = model;
    renderedValues = values;
    showSelectedSheet();
  }

  function state(viewport) {
    return layouts.get(viewport).state;
  }
  function fitViewport(viewport) {
    const box = bounds(viewport);
    const groups = viewport.ownerSVGElement.querySelectorAll(`[data-zoom-view="${viewport.id}"]`);
    const boxes = [...groups].map(group => group.getBBox());
    const left = Math.min(...boxes.map(b => b.x)), right = Math.max(...boxes.map(b => b.x + b.width));
    const top = Math.min(...boxes.map(b => b.y)), bottom = Math.max(...boxes.map(b => b.y + b.height));
    const scale = .9 * Math.min(box.width / (right - left), box.height / (bottom - top));
    const fit = { scale, x: box.x + (box.width - scale * (left + right)) / 2,
      y: box.y + (box.height - scale * (top + bottom)) / 2 };
    viewport.dataset.fittedZoom = scale;
    layouts.set(viewport, { groups, left, right, top, bottom, fit });
    for (const group of groups) preserveZoomStrokes(group);
    transformViewport(viewport, fit);
  }
  function transformViewport(viewport, next) {
    const box = bounds(viewport), layout = layouts.get(viewport);
    const { scale } = next;
    // Keep a fitting drawing visible; allow an oversized one to pan to either edge.
    const place = (value, a, b) => clamp(value, Math.min(a,b), Math.max(a,b));
    const x = place(next.x, box.x + 1 - scale * layout.left, box.x + box.width - 1 - scale * layout.right);
    const y = place(next.y, box.y + 1 - scale * layout.top, box.y + box.height - 1 - scale * layout.bottom);
    for (const group of layout.groups) {
      group.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
      group.style.setProperty('--detail-zoom-inverse',1/scale);
    }
    layout.state = { scale, x, y };
    updateScale(viewport, scale);
  }
  function limitZoom(viewport, scale) {
    const fitted = layouts.get(viewport).fit.scale;
    return clamp(scale, fitted / 2, fitted * 4);
  }
  function zoomAt(viewport, scale, point) {
    const previous = state(viewport);
    scale = limitZoom(viewport, scale);
    if (scale === previous.scale) return;
    const ratio = scale / previous.scale;
    transformViewport(viewport, { scale, x: point.x - (point.x - previous.x) * ratio,
      y: point.y - (point.y - previous.y) * ratio });
  }
  function zoomSelected(viewport, factor) {
    const box = bounds(viewport);
    zoomAt(viewport, state(viewport).scale * factor, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  }
  function panSelected(viewport, dx, dy) {
    const previous = state(viewport), box = bounds(viewport);
    transformViewport(viewport, { ...previous, x: previous.x + dx * box.width * .05,
      y: previous.y + dy * box.height * .05 });
  }
  function sheetPoint(svg, event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  }
  function viewportAt(svg, point) {
    return [...svg.querySelectorAll('[data-zoom-viewport]')].find(viewport => {
      const box = bounds(viewport);
      return point.x >= box.x && point.x <= box.x + box.width &&
        point.y >= box.y && point.y <= box.y + box.height;
    });
  }

  selector.addEventListener('change', () => {
    gesture = undefined;
    showSelectedSheet();
  });
  host.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target.dataset?.navigate;
    if (!target) return;
    const viewport = event.target.ownerSVGElement.getElementById(target);
    const actions = {
      '+': () => zoomSelected(viewport, 1.25), '=': () => zoomSelected(viewport, 1.25), '-': () => zoomSelected(viewport, 1 / 1.25),
      ArrowLeft: () => panSelected(viewport, -1, 0), ArrowRight: () => panSelected(viewport, 1, 0),
      ArrowUp: () => panSelected(viewport, 0, -1), ArrowDown: () => panSelected(viewport, 0, 1),
      Home: () => transformViewport(viewport, layouts.get(viewport).fit)
    };
    if (!actions[event.key]) return;
    event.preventDefault();
    actions[event.key]();
  });
  host.addEventListener('wheel', event => {
    if (!event.ctrlKey || !event.deltaY) return;
    const svg = event.target.closest('svg');
    const point = svg && sheetPoint(svg, event);
    const viewport = point && viewportAt(svg, point);
    if (!viewport) return;
    event.preventDefault();
    const fitted = layouts.get(viewport).fit.scale;
    zoomAt(viewport, wheelZoom(event, state(viewport).scale, fitted * 4, fitted / 2), point);
  }, { passive: false });
  host.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const svg = event.target.closest('svg');
    const point = svg && sheetPoint(svg, event);
    const viewport = point && viewportAt(svg, point);
    if (!viewport || (gesture && (gesture.svg !== svg || gesture.viewport !== viewport || gesture.points.size >= 2))) return;
    if (!gesture) gesture = { svg, viewport, points: new Map() };
    gesture.points.set(event.pointerId, point);
    svg.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  host.addEventListener('pointermove', event => {
    if (!gesture?.points.has(event.pointerId)) return;
    const point = sheetPoint(gesture.svg, event);
    if (!point) return;
    const before = [...gesture.points.values()];
    gesture.points.set(event.pointerId, point);
    const after = [...gesture.points.values()], previous = state(gesture.viewport);
    if (after.length === 1) {
      transformViewport(gesture.viewport, { ...previous, x: previous.x + after[0].x - before[0].x,
        y: previous.y + after[0].y - before[0].y });
    } else {
      const centre = points => ({ x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 });
      const distance = points => Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const oldDistance = distance(before);
      if (!oldDistance) return;
      const a = centre(before), b = centre(after);
      const scale = limitZoom(gesture.viewport, previous.scale * distance(after) / oldDistance);
      const ratio = scale / previous.scale;
      transformViewport(gesture.viewport, { scale, x: b.x - (a.x - previous.x) * ratio,
        y: b.y - (a.y - previous.y) * ratio });
    }
    event.preventDefault();
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    host.addEventListener(type, event => {
      if (!gesture?.points.delete(event.pointerId)) return;
      if (!gesture.points.size) gesture = undefined;
    });
  }
  $('show-permit-dialog').addEventListener('click', () => {
    const site = permitSettings(values, model?.slabHeight);
    for (const { spec, input } of fields) {
      const assumed = site.defaults.includes(spec.key);
      input.value = assumed ? '' : site[spec.key] ?? '';
      if (!spec.options) input.placeholder = assumed && site[spec.key] !== null ? String(site[spec.key]) : '';
    }
    dialog.showModal();
  });
  $('cancel-permit').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    values = Object.fromEntries(fields.filter(({ input }) => input.value.trim() !== '')
      .map(({ spec, input }) => [spec.key, input.type === 'number' ? input.valueAsNumber : input.value.trim()]));
    try {
      localStorage.setItem(storageKey, JSON.stringify(values));
      storageStatus = '';
    } catch (error) {
      console.error('Unable to save site and permit settings.', error);
      storageStatus = 'Site settings updated for this visit but could not be saved in this browser.';
    }
    dialog.close();
    render();
  });
  print.addEventListener('click', () => {
    if (!valid || previewSheets) return;
    const paper = paperSelect.value;
    const [width, height] = papers[paper];
    const paperFactor = Math.min(width / papers.A3[0], height / papers.A3[1]);
    const sheets = originalSheets.map(original => {
      const sheet = original.cloneNode(true);
      const svg = sheet.firstElementChild;
      svg.setAttribute('width', `${width}mm`);
      svg.setAttribute('height', `${height}mm`);
      svg.querySelector('[data-paper-scale]').textContent = `Skala (${paper}): se respektive vy`;
      svg.querySelector('[data-paper-format]').textContent = `ISO ${paper}`;
      for (const viewport of svg.querySelectorAll('[data-zoom-viewport]')) {
        updateScale(viewport, Number(viewport.dataset.fittedZoom), paperFactor);
      }
      return sheet;
    });
    previewSheets = [...host.children];
    host.replaceChildren(...sheets);
    document.body.dataset.permitPaper = paper;
    document.body.classList.add('printing-permit');
    window.print();
  });
  window.addEventListener('afterprint', () => {
    if (!previewSheets) return;
    host.replaceChildren(...previewSheets);
    previewSheets = undefined;
    delete document.body.dataset.permitPaper;
    document.body.classList.remove('printing-permit');
    render();
  });
  download.addEventListener('click', () => {
    if (!valid) return;
    const urls = [];
    let link;
    try {
      const serializer = new XMLSerializer();
      for (const sheet of originalSheets) {
        const svg = serializer.serializeToString(sheet.firstElementChild);
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
        urls.push(url);
        link = document.createElement('a');
        link.href = url;
        link.download = `farstu-${sheet.dataset.sheet}.svg`;
        document.body.append(link);
        link.click();
        link.remove();
      }
      setTimeout(() => urls.forEach(url => URL.revokeObjectURL(url)), 1000);
      exportStatus = '';
    } catch (error) {
      if (link?.isConnected) link.remove();
      urls.forEach(url => URL.revokeObjectURL(url));
      console.error('Unable to export SVG drawings.', error);
      exportStatus = 'SVG drawings could not be exported in this browser.';
    }
    render();
  });

  return {
    render,
    update(next, isValid) {
      if (isValid) model = next;
      valid = isValid;
      if (!panel.hidden) render();
    }
  };
}
