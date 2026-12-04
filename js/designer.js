import { createControls, timberSections } from './controls.js';
import { createBomView } from './bom-view.js';
import { createDrawingsView } from './drawings-view.js';
import { createFramingView } from './construction-steps.js';
import { createImageZoomView } from './image-zoom.js';
import { wheelZoom } from './wheel-zoom.js';
import { depthTree, visitDepthTree } from './scene-depth.js';
import { preserveZoomStrokes } from './zoom-strokes.js';
import { pierLayout } from './foundation.js';
import { createWorkspaceTabs } from './workspace-tabs.js';
import { trackTouchGestures } from './touch-gestures.js';
import { claddingLayout, clippedHeight, counterBattenSpans, houseBoardThickness, openingFrameIssues, porchExteriorDepth, porchWallLining, recommendedCladdingOverlap, sideFrameEnd, sideFrameStart, wallCore, wallMembers, wallPosts as posts } from './framing.js';
import { drawOpeningHead, drawWindow, openingHeadFlashing, sillProjection, windowCapOverhang, windowProfile, windowSillFlashing } from './windows.js';
import { bargeboard, drainage, isLowPitchMetal, roofAssembly, roofEaveProfile, roofFrame, roofLedgerSection, roofPitchGuidance, roofRearOffset, roofWidthRange, standingFlashing, tileGaugeLimit, tileSystems } from './roofing.js';
import { clearLocalConfiguration, downloadSettings, loadSettings, saveSettings } from './storage.js';
import { createNumberFormat } from './number-format.js';
import { numericLimitMessage, watchNumericLimits } from './numeric-limits.js';

const houseTrim = 95;

export function initDesigner() {
  const $ = (id) => {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Required page element "#${id}" is missing.`);
    return element;
  };
  const form = $('settings');
  const svg = $('drawing');
  const { width: drawingWidth, height: drawingHeight } = svg.viewBox.baseVal;
  const viewCentre = new DOMPoint(drawingWidth/2,drawingHeight/2);
  const {
    layerMenu, roofPresets, footingLayout, wallLayers, wallVisibility, wallInputs, roofInputs, doorButton, groundButton,
    doorHanding, doorWindow, roofMaterial, roofFinish, fields, windowSides, trimColour, houseWindows, houseBasementWindows,
    houseWindowPresence, windowMuntins, syncTimberSizes
  } = createControls($);
  const legacyBasementFields = new Set(Object.keys(houseBasementWindows)
    .flatMap(key => ['Width','Height','Offset','Sill'].map(suffix => key + suffix)));
  const roofGuidance = $('roof-guidance');
  const tileLayoutGuidance = $('tile-layout-guidance');
  const roofLayoutGuidance = $('roof-layout-guidance');
  const storageStatus = $('storage-status');
  const exportButton = $('export-settings');
  const bom = createBomView($);
  const drawings = createDrawingsView($);
  const framing = createFramingView($);
  createImageZoomView($);
  createWorkspaceTabs($, [
    { button: 'show-designer', panel: 'designer-view' },
    { button: 'show-bom', panel: 'bom-view', onShow: () => { if (!flushParameterUpdate()) bom.render(); } },
    { button: 'show-drawings', panel: 'drawings-view', onShow: () => { if (!flushParameterUpdate()) drawings.render(); } },
    { button: 'show-construction', panel: 'construction-view', onShow: () => { if (!flushParameterUpdate()) framing.render(); } }
  ]);
  const dimensions = createNumberFormat({ maximumFractionDigits: 2 });
  const millimetres = createNumberFormat({ maximumFractionDigits: 0 });
  const fmt = (n) => dimensions.format(n);
  const mm = (n) => `${millimetres.format(n)} mm`;
  const houseColor = 'var(--house-color)';
  const glassColor = '#80a9b0';
  const footingColor = '#8c88a5';
  let latest;
  let view = '3d';
  let groundHidden = false;
  const houseButton = $('toggle-house');
  let houseHidden = false;
  let persistenceEnabled = true;
  let settingsValid = false;
  let parameterTimer;
  let onlyWindowSupportErrors = false;
  let doorAngle = 0;
  let doorOpen = false;
  let doorAnimation = 0;
  let paintDoor;
  const activeSection = () => form.querySelector('.parameter-group[open] .parameter-section[open] .fields')?.id;
  let guideSection = activeSection();
  let guideField;
  let guideTimer;
  let paintMeasurements;
  let drawingLayer;
  let zoom = 1, zoomX = 0, zoomY = 0;
  let panX = 0, panY = 0;
  let wheelGesture, orbitFocus, pickOrbitFocus, projectOrbitFocus;
  let pointer;
  const defaultCamera = { azimuth: Math.PI/4, elevation: Math.atan(.66/Math.SQRT2) };
  const cameraViews = {
    '3d': defaultCamera,
    front: { azimuth: 0, elevation: 0 },
    left: { azimuth: Math.PI/2, elevation: 0 },
    right: { azimuth: -Math.PI/2, elevation: 0 },
    plan: { azimuth: 0, elevation: Math.PI/2 }
  };
  let cameraAngle = { ...defaultCamera };
  let cameraAnimation = 0;
  let cameraTransition = false;

  function orbitProjection({azimuth,elevation}) {
    const sinA = Math.sin(azimuth), cosA = Math.cos(azimuth);
    const sinE = Math.sin(elevation), cosE = Math.cos(elevation);
    return ([x,y,z]) => [
      .866*Math.SQRT2*(cosA*x+sinA*y),
      (sinE*(-sinA*x+cosA*y)-cosE*z)/Math.cos(defaultCamera.elevation)
    ];
  }

  function syncWallInputs() {
    for (const {input,members} of Object.values(wallInputs)) {
      input.checked = members.some(key => wallVisibility[key]);
      input.indeterminate = input.checked && members.some(key => !wallVisibility[key]);
    }
  }

  let roofDisplay;
  function applyRoofPreset(preset) {
    roofDisplay = preset;
    for (const button of roofPresets) button.setAttribute('aria-pressed',String(button.dataset.roofPreset === preset));
    if (preset === 'custom') return;
    for (const [key,input] of Object.entries(roofInputs)) {
      input.checked = preset === 'tiles' || (preset === 'rafters' && key === 'framing');
    }
  }
  syncWallInputs();
  applyRoofPreset('tiles');

  function applyZoom() {
    if (!drawingLayer) return;
    if (zoom !== 1) preserveZoomStrokes(drawingLayer);
    drawingLayer.style.setProperty('--detail-zoom-inverse',1/zoom);
    applyDrawingTransform();
  }

  function applyDrawingTransform() {
    drawingLayer.setAttribute('transform',`translate(${zoomX+panX} ${zoomY+panY}) scale(${zoom})`);
  }

  function setZoom(next, x, y) {
    const ratio = next/zoom;
    zoomX = Math.max(drawingWidth*(1-next),Math.min(0,x-(x-zoomX)*ratio));
    zoomY = Math.max(drawingHeight*(1-next),Math.min(0,y-(y-zoomY)*ratio));
    zoom = next;
    applyZoom();
    paintMeasurements?.();
  }

  function showMeasurements(field, repaint = true) {
    clearTimeout(guideTimer);
    guideField = field;
    guideTimer = guideSection ? setTimeout(() => {
      guideTimer = undefined;
      if (repaint) paintMeasurements?.();
    },6000) : undefined;
    paintMeasurements?.();
  }

  function setDoor(open, animate = true) {
    cancelAnimationFrame(doorAnimation);
    doorOpen = open;
    doorButton.textContent = open ? 'Close door' : 'Open door';
    const start = doorAngle;
    const end = open ? Math.PI/2 : 0;
    const duration = 550 * Math.abs(end-start)/(Math.PI/2);
    if (!animate || duration === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      doorAngle = end;
      paintDoor?.();
      return;
    }
    const started = performance.now();
    const frame = (now) => {
      const t = Math.max(0,Math.min(1,(now-started)/duration));
      doorAngle = start+(end-start)*(t*t*(3-2*t));
      paintDoor?.();
      if (t < 1) doorAnimation = requestAnimationFrame(frame);
    };
    doorAnimation = requestAnimationFrame(frame);
  }


  const adjustedStockSizes = [];
  let adjustedRoofSettings = false;
  let cappedRafterSpacing = false;
  let adjustedTrims = false;
  let migratedHouseReference = false;
  let addedHouseWindows = false;
  let migratedWindowClearances = false;
  let addedSlabDepth = false;
  let reducedDefaultDrip = false;
  let roundedMillimetres = false;
  function restoreSettings(saved) {
    if (!saved || saved.version !== 1 || !saved.fields ||
      !saved.layers) return false;
    const hasOption = (select, value) => [...select.options].some(option => option.value === value);
    const savedRoofMaterial = saved.roofMaterial && hasOption(roofMaterial, saved.roofMaterial)
      ? saved.roofMaterial
      : Number(saved.fields.pitch) < 14 ? 'standingSeam' : roofMaterial.value;
    const savedRoofFinish = saved.roofFinish ?? roofFinish.value;
    const savedFields = { ...saved.fields };
    if (Number(savedFields.rafterSpacing) > 600 && Number(savedFields.rafterSpacing) <= 1200) {
      savedFields.rafterSpacing = '600';
      cappedRafterSpacing = true;
    }
    if (savedFields.slabOriginOffset === undefined &&
      savedFields.houseWindowGap === undefined && savedFields.houseWallLeft === undefined) {
      const oldValue = (key, fallback) => {
        const value = savedFields[key] === undefined ? fallback : savedFields[key];
        return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
          ? Number(value) : NaN;
      };
      const width = oldValue('width'), leftWidth = oldValue('houseLeftWidth');
      const leftOffset = oldValue('houseLeftOffset'), rightOffset = oldValue('houseRightOffset');
      const rightWidth = oldValue('houseRightWidth'), wallWidth = oldValue('houseWallWidth');
      const slabThickness = oldValue('slabThickness');
      const origin = width/2+leftOffset-leftWidth/2;
      const converted = {
        slabOriginOffset: -origin,
        houseWindowGap: width/2+rightOffset-rightWidth/2-origin-leftWidth,
        houseWallLeft: (width-wallWidth)/2-origin,
        houseUpperOffset: width/2+oldValue('houseUpperOffset')-origin,
        houseBasementLeftOffset: width/2+oldValue('houseBasementLeftOffset','-4244')-origin,
        houseBasementRightOffset: width/2+oldValue('houseBasementRightOffset','4244')-origin,
        houseWallHeight: oldValue('houseWallHeight')+slabThickness
      };
      for (const key of ['houseLeft','houseRight','houseUpper']) converted[key+'Sill'] = oldValue(key+'Sill')+slabThickness;
      if (Object.values(converted).some(value => !Number.isFinite(value))) return false;
      for (const [key,value] of Object.entries(converted)) savedFields[key] = String(value);
      migratedHouseReference = true;
    }
    const legacyTrims = savedFields.trimWidth === undefined && saved.trimColour === undefined;
    const savedTrimColour = legacyTrims ? saved.trimColours?.door : saved.trimColour;
    if (typeof savedTrimColour !== 'string' || !/^#[\da-f]{6}$/i.test(savedTrimColour)) return false;
    if (legacyTrims) {
      savedFields.trimWidth = savedFields.doorTrimWidth;
      adjustedTrims = ['front','right'].some(key => {
        const colour = saved.trimColours?.[key];
        return Number(saved.fields[key+'TrimWidth']) !== Number(savedFields.trimWidth) ||
          typeof colour !== 'string' || colour.toLowerCase() !== savedTrimColour.toLowerCase();
      });
    }
    if (savedFields.rightOverhang === undefined && savedFields.roofWidth === undefined && savedFields.doorSideOverhang === undefined) {
      const overhang = savedFields.sideOverhang;
      if (typeof overhang !== 'string' || overhang.trim() === '' ||
        !Number.isFinite(Number(overhang)) || Number(overhang) < 0 || Number(overhang) > 1000) return false;
      savedFields.doorSideOverhang = overhang;
      savedFields.rightOverhang = overhang;
      adjustedRoofSettings = true;
    } else if (savedFields.rightOverhang === undefined) {
      const values = ['roofWidth','width','doorSideOverhang'].map(key => savedFields[key]);
      if (values.some(value => typeof value !== 'string' || value.trim() === '' || !Number.isFinite(Number(value)))) return false;
      const [total,slab,left] = values.map(value => Math.round(Number(value)));
      savedFields.rightOverhang = String(total-slab-left);
      adjustedRoofSettings = true;
    }
    if (savedRoofMaterial !== saved.roofMaterial) adjustedRoofSettings = true;
    if (savedRoofMaterial === 'standingSeam' && Number(savedFields.pitch) < 6) {
      savedFields.pitch = '6';
      adjustedRoofSettings = true;
    }
    if (savedFields.houseEntryOffset === undefined) {
      const centre = Number(savedFields.slabOriginOffset)+Number(savedFields.width)/2;
      const left = Number(savedFields.houseWallLeft)+1000;
      const right = Number(savedFields.houseWallLeft)+Number(savedFields.houseWallWidth)-1000;
      savedFields.houseEntryOffset = String(Math.round(Math.max(left,Math.min(right,centre))));
    }
    if (savedFields.propertyLineDistance === undefined) savedFields.propertyLineDistance = savedFields.hedgeDistance;
    if (savedFields.slabHeight === undefined) {
      const {slabThickness, slabDepth = fields.slabDepth.dataset.initial} = savedFields;
      if ([slabThickness,slabDepth].some(value =>
        typeof value !== 'string' || value.trim() === '' || !Number.isFinite(Number(value)))) return false;
      const thickness = Number(slabThickness), depth = Number(slabDepth);
      if (thickness < 80 || thickness > 400 || depth < 1 || Math.round(depth) >= Math.round(thickness)) return false;
      savedFields.slabHeight = String(Math.round(thickness)-Math.round(depth));
      addedSlabDepth = savedFields.slabDepth === undefined;
      savedFields.slabDepth = String(Math.round(depth));
      if (thickness !== Math.round(thickness) || depth !== Math.round(depth)) roundedMillimetres = true;
    }
    if (savedFields.drip === undefined) {
      const defaultDrip = Number(fields.drip.dataset.initial);
      const drip = Math.min(defaultDrip,Math.round(Number(savedFields.slabHeight)));
      savedFields.drip = String(drip);
      reducedDefaultDrip = drip < defaultDrip;
    }
    for (const side of windowSides) {
      if (savedFields[side+'Left'] !== undefined) continue;
      const anchor = saved.anchors?.[side];
      if (!['Bottom','Top'].includes(anchor)) return false;
      const numeric = key => {
        const value = savedFields[key];
        return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : NaN;
      };
      const width = numeric(side+'Width');
      const thickness = savedFields.wallThickness === undefined
        ? porchWallLining({studDepth:numeric('studDepth')}).gypsum[1]+porchExteriorDepth : numeric('wallThickness');
      const face = numeric('houseBaseHeight') > 0 ? numeric('houseBaseRecession') : 0;
      const span = side === 'front' ? numeric('width') - 2*thickness : numeric('length') - thickness - face;
      const left = (span-width)/2;
      if (!Number.isFinite(left)) return false;
      savedFields[side+'Left'] = String(Math.ceil(left));
      if (anchor === 'Top') {
        const clearance = numeric(side+'Top');
        if (!Number.isFinite(clearance) || clearance < 0 || clearance > 5000) return false;
        const end = face + left + width;
        const roof = side === 'front' ? numeric('frontWallHeight')
          : numeric('frontWallHeight') + Math.tan(numeric('pitch')*Math.PI/180) * (numeric('length') - end);
        const bottom = roof - numeric(side+'Height') - clearance;
        if (!Number.isFinite(bottom)) return false;
        savedFields[side+'Bottom'] = String(Math.round(bottom));
      }
      migratedWindowClearances = true;
    }
    const windowReference = Number(savedFields.houseLeftWidth);
    for (const [prefix, fraction, reference] of [
      ['houseExtraLeft', .3, 'houseLeft'], ['houseExtraRight', .7, 'houseRight'],
      ['houseBasementExtraLeft', .3, 'houseBasementLeft'], ['houseBasementExtraRight', .7, 'houseBasementRight']
    ]) {
      if (savedFields[prefix+'Offset'] === undefined) {
        addedHouseWindows = true;
        const centre = Math.round(Number(savedFields.houseWallLeft) + fraction * Number(savedFields.houseWallWidth));
        const width = Number(savedFields[prefix+'Width'] ?? fields[prefix+'Width'].dataset.initial);
        savedFields[prefix+'Offset'] = String(saved.windowReference === 'mainLeftRightEdge'
          ? centre-windowReference-width/2 : centre);
      }
      for (const suffix of ['Width','Height','Sill']) {
        if (savedFields[prefix+suffix] === undefined) {
          savedFields[prefix+suffix] = suffix === 'Width' ? fields[prefix+suffix].dataset.initial
            : savedFields[reference+suffix] ?? fields[reference+suffix].dataset.initial;
        }
      }
    }
    if (saved.windowReference === undefined) {
      for (const key of [...Object.keys(houseWindows), ...Object.keys(houseBasementWindows)]) {
        if (key === 'houseLeft' || key === 'houseRight') continue;
        const centre = savedFields[key+'Offset'] ??
          ({houseBasementLeft:'650',houseBasementRight:'9138'})[key];
        if (typeof centre !== 'string' || centre.trim() === '') return false;
        const width = Number(savedFields[key+'Width'] ?? fields[key+'Width'].dataset.initial);
        savedFields[key+'Offset'] = String(Number(centre)-windowReference-width/2);
      }
    } else if (saved.windowReference !== 'mainLeftRightEdge') return false;
    for (const [key, input] of Object.entries(fields)) {
      const value = (['houseBaseRecession','doorThickness','flashingHeight',
        'houseEntryWidth','houseEntryDepth','houseEntryOffset','houseBaseBoardWidth',
        'houseCoverBoardWidth'].includes(key) || legacyBasementFields.has(key)) && savedFields[key] === undefined
        ? input.dataset.initial : savedFields[key];
      if (typeof value !== 'string' || value.trim() === '' || !Number.isFinite(Number(value))) return false;
      if (input.tagName === 'SELECT') {
        if (Number(value) < 0 || Number(value) > 50000 ||
          (Number(value) === 0 && !hasOption(input,'0'))) return false;
        const choices = key === 'studDepth' || key === 'rafterDepth'
          ? [...new Set(timberSections.map(item => item.depth))]
          : [...input.options].map(option => Number(option.value));
        const nearest = choices.reduce((best,n) => Math.abs(n-Number(value)) < Math.abs(best-Number(value)) ? n : best);
        savedFields[key] = String(nearest);
        if (nearest !== Number(value)) adjustedStockSizes.push(key);
      } else {
        if (Number(value) < Number(input.min) || Number(value) > Number(input.max)) return false;
        const next = key === 'pitch' ? Number(value) : Math.round(Number(value));
        if (next !== Number(value)) roundedMillimetres = true;
        savedFields[key] = String(next);
      }
    }
    if (savedRoofMaterial === 'tiles' && Number(savedFields.tileLength) > tileGaugeLimit(Number(savedFields.pitch))) {
      savedFields.tileLength = String(tileGaugeLimit(Number(savedFields.pitch)));
      adjustedRoofSettings = true;
    }
    for (const prefix of ['stud','rafter']) {
      const width = Number(savedFields[prefix+'Width']), depth = Number(savedFields[prefix+'Depth']);
      if (!timberSections.some(item => item.width === width && item.depth === depth)) {
        const choices = timberSections.filter(item => item.width === width);
        savedFields[prefix+'Depth'] = String(choices.reduce((best,item) =>
          Math.abs(item.depth-depth) < Math.abs(best.depth-depth) ? item : best).depth);
        adjustedStockSizes.push(prefix+'Depth');
      }
    }
    const savedLayers = {...saved.layers, chipboard:saved.layers.chipboard ?? saved.layers.osb};
    for (const key of Object.keys(wallVisibility)) {
      if (typeof savedLayers[key] !== 'boolean') return false;
    }
    const savedRoofLayers = {...saved.roofLayers};
    if (!Object.hasOwn(savedRoofLayers,'sideEdge') && !Object.hasOwn(savedRoofLayers,'frontEdge')) {
      savedRoofLayers.sideEdge = savedRoofLayers.frontEdge = savedRoofLayers.covering;
    }
    if (saved.roofDisplay === 'custom' && !Object.keys(roofInputs).every(key =>
      typeof savedRoofLayers[key] === 'boolean')) return false;
    if (!hasOption(footingLayout, saved.footingLayout) ||
      !(saved.roofDisplay === 'custom' || roofPresets.some(b => b.dataset.roofPreset === saved.roofDisplay)) ||
      !hasOption(roofMaterial, savedRoofMaterial) ||
      !hasOption(roofFinish, savedRoofFinish) ||
      !hasOption(doorHanding, saved.doorHanding) ||
      !['3d', 'front', 'left', 'right', 'plan'].includes(saved.view) ||
      typeof saved.groundHidden !== 'boolean' ||
      (saved.houseHidden !== undefined && typeof saved.houseHidden !== 'boolean')) return false;
    if (saved.windowMuntins !== undefined && !Object.entries(windowMuntins).every(([key,input]) =>
      hasOption(input,saved.windowMuntins?.[key]))) return false;
    if (saved.houseWindowPresence !== undefined && !Object.keys(houseWindowPresence).every(key =>
      typeof saved.houseWindowPresence?.[key] === 'boolean')) return false;
    if (saved.doorWindow !== undefined && !hasOption(doorWindow,saved.doorWindow)) return false;

    for (const [key, input] of Object.entries(fields)) {
      if (key !== 'studDepth' && key !== 'rafterDepth') {
        input.value = savedFields[key];
      }
    }
    syncTimberSizes();
    fields.studDepth.value = savedFields.studDepth;
    fields.rafterDepth.value = savedFields.rafterDepth;
    trimColour.value = savedTrimColour;
    if (saved.windowMuntins) {
      for (const [key,input] of Object.entries(windowMuntins)) input.value = saved.windowMuntins[key];
    }
    for (const [key,input] of Object.entries(houseWindowPresence)) {
      input.checked = saved.houseWindowPresence?.[key] ?? input.defaultChecked;
    }
    for (const key of Object.keys(wallVisibility)) wallVisibility[key] = savedLayers[key];
    syncWallInputs();
    footingLayout.value = saved.footingLayout;
    applyRoofPreset(saved.roofDisplay);
    if (saved.roofDisplay === 'custom') {
      for (const [key,input] of Object.entries(roofInputs)) input.checked = savedRoofLayers[key];
    }
    roofMaterial.value = savedRoofMaterial;
    roofFinish.value = savedRoofFinish;
    doorHanding.value = saved.doorHanding;
    if (saved.doorWindow !== undefined) doorWindow.value = saved.doorWindow;
    view = saved.view;
    groundHidden = saved.groundHidden;
    houseHidden = saved.houseHidden ?? false;
    return true;
  }

  function settingsSnapshot() {
    return {
      version: 1,
      windowReference: 'mainLeftRightEdge',
      fields: Object.fromEntries(Object.entries(fields).map(([key, input]) => [key, input.value])),
      trimColour: trimColour.value,
      windowMuntins: Object.fromEntries(Object.entries(windowMuntins).map(([key,input]) => [key,input.value])),
      houseWindowPresence: Object.fromEntries(Object.entries(houseWindowPresence).map(([key,input]) => [key,input.checked])),
      layers: {...wallVisibility},
      footingLayout: footingLayout.value,
      roofDisplay,
      ...(roofDisplay === 'custom' && {
        roofLayers:Object.fromEntries(Object.entries(roofInputs).map(([key,input]) => [key,input.checked]))
      }),
      roofMaterial: roofMaterial.value,
      roofFinish: roofFinish.value,
      doorHanding: doorHanding.value,
      doorWindow: doorWindow.value,
      view,
      groundHidden, houseHidden
    };
  }

  function persistSettings() {
    storageStatus.textContent = saveSettings(settingsSnapshot());
  }

  function updateDrawings() {
    drawings.update(settingsValid ? {
      ...latest, doorHanding: doorHanding.value, doorWindow: doorWindow.value
    } : undefined, settingsValid);
    framing.update(settingsValid ? latest : undefined, settingsValid);
  }

  const fieldProblems = new Map();
  let deferredValidation = false;
  const numericFeedback = watchNumericLimits(input =>
    numericLimitMessage(input, input.form === form ? (input === fields.pitch ? '°' : 'mm')
      : input.closest('.bom-table') ? 'SEK' : '') ||
      (parameterTimer === undefined ? fieldProblems.get(input.id) : ''), () => {
    if (deferredValidation && parameterTimer === undefined) update();
  });

  function compatibleRightOverhangs() {
    const {width, doorSideOverhang, tileWidth, rightOverhang} = fields;
    if (roofMaterial.value !== 'tiles' || ![width,doorSideOverhang,tileWidth].every(input => input.validity.valid)) return [];
    const baseWidth = Number(width.value)+Number(doorSideOverhang.value);
    const step = Number(tileWidth.value);
    const range = roofWidthRange(Number(width.value),Number(doorSideOverhang.value),step,Number(rightOverhang.max));
    const options = [];
    for (let total = range.min; total <= range.max; total += step) options.push(total-baseWidth);
    return options;
  }

  function fitRightOverhang(options = compatibleRightOverhangs()) {
    const right = fields.rightOverhang;
    if (options.length && right.validity.valid) {
      const current = right.valueAsNumber;
      right.value = String(options.reduce((best,value) =>
        Math.abs(value-current) <= Math.abs(best-current) ? value : best));
    }
  }

  function flushParameterUpdate() {
    if (parameterTimer === undefined) return false;
    clearTimeout(parameterTimer);
    parameterTimer = undefined;
    update();
    numericFeedback.refresh(form);
    return true;
  }

  function syncSlabHeightMin() {
    fields.slabHeight.min = fields.drip.validity.valid ? fields.drip.value : '0';
  }

  function update(adjustRightOverhang = false) {
    syncSlabHeightMin();
    tileLayoutGuidance.textContent = '';
    roofLayoutGuidance.textContent = '';
    tileLayoutGuidance.hidden = roofMaterial.value !== 'tiles';
    const tiled = roofMaterial.value === 'tiles';
    const roofStep = Number(fields.tileWidth.value);
    const options = compatibleRightOverhangs();
    const tileOverhangs = options.length
      ? `Right side overhangs that fit whole tile columns: ${options.map(fmt).join(', ')} mm.` : '';
    if (adjustRightOverhang) fitRightOverhang(options);
    const bad = new Set();
    const messages = new Set();
    const supportMessages = new Set();
    fieldProblems.clear();
    function flag(message, ...keys) {
      messages.add(message);
      for (const key of keys) {
        bad.add(key);
        if (!fieldProblems.has(key)) fieldProblems.set(key,message);
      }
    }
    const [footingColumns, footingRows] = footingLayout.value.split('x').map(Number);
    const v = {footingColumns, footingRows};
    for (const [key, input] of Object.entries(fields)) {
      v[key] = input.value === '' ? NaN : Number(input.value);
      if (!input.validity.valid || !Number.isFinite(v[key]) ||
        (input.tagName === 'SELECT' && ![...input.options].some(option => option.value === input.value))) {
        const label = input.getAttribute('aria-label');
        const bound = numericLimitMessage(input,key === 'pitch' ? '°' : 'mm');
        flag(key === 'slabHeight' && input.validity.rangeUnderflow
          ? `Slab height must be at least the drip (${mm(Number(input.min))}).`
          : input.tagName === 'SELECT' ? `Choose a listed standard size for ${label}.`
          : bound ? `${label}: ${bound}`
          : input.validity.stepMismatch
          ? `${label} must be in increments of ${input.step} mm.`
          : `${label} must be between ${input.min} and ${input.max}.`, key);
        v[key] = NaN;
      }
    }

    const slope = Math.tan(v.pitch * Math.PI / 180);
    const pitchGuidance = roofPitchGuidance(roofMaterial.value,v.pitch);
    roofGuidance.textContent = pitchGuidance.valid ? pitchGuidance.message : '';
    roofGuidance.classList.toggle('roof-guidance-warning',
      pitchGuidance.valid && (isLowPitchMetal(roofMaterial.value,v.pitch) || (roofMaterial.value === 'tiles' && v.pitch < 22)));
    if (!pitchGuidance.valid) flag(pitchGuidance.message,'pitch','roof-material');
    if (roofMaterial.value === 'tiles' && Number.isFinite(v.pitch) && v.tileLength > tileGaugeLimit(v.pitch)) {
      flag(`At ${fmt(v.pitch)}° these tiles need a batten gauge from 310 to ${tileGaugeLimit(v.pitch)} mm. Reduce the exposed tile length.`,
        'tileLength');
    }
    const planRecession = roofRearOffset(v);
    const rear = v.frontWallHeight + slope * (v.length-planRecession);
    const eave = v.frontWallHeight - slope * v.frontOverhang;
    const inside = porchWallLining(v).gypsum[1];
    v.wallThickness = inside+porchExteriorDepth;
    const sideSpan = v.length-inside;
    const frontSpan = v.width-2*inside;
    if (sideSpan <= 0 || frontSpan <= 0) flag('The wall thickness leaves no clear interior span.', 'studDepth', 'width', 'length');
    if (v.houseBaseHeight + 1 > v.houseWallHeight) {
      flag('The concrete base must end below the top of the existing house wall.', 'houseBaseHeight', 'houseWallHeight');
    }
    const noPiers = footingColumns === 0 && footingRows === 0;
    if (!noPiers && (![2,3].includes(footingColumns) || ![2,3].includes(footingRows))) {
      flag('Choose a pier grid from the list.',footingLayout.id);
    } else if (!noPiers && (footingColumns * v.footingDiameter >= v.width || footingRows * v.footingDiameter >= v.length)) {
      flag(`The ${footingColumns} × ${footingRows} pier grid does not fit under this slab without touching. Choose a smaller grid, reduce the pier diameter, or enlarge the slab.`,
        footingLayout.id,'footingDiameter');
    }
    const cladding = {};
    const narrowOverlap = [];
    for (const [key,label,dimension] of [
      ['house','existing house','houseWallWidth'],['front','porch front','width'],['side','porch sides','length']
    ]) {
      if (bad.has(dimension) || bad.has('houseBaseBoardWidth') || bad.has('houseCoverBoardWidth')) continue;
      const span = v[dimension]+(key === 'house' ? 0 : key === 'front' ? 2*porchExteriorDepth : porchExteriorDepth);
      const layout = cladding[key] = claddingLayout(span,v.houseBaseBoardWidth,v.houseCoverBoardWidth);
      if (!layout) {
        flag(`Cladding cannot fit the ${label} with full-width boards and covered gaps. Choose different board widths.`,
          dimension,'houseBaseBoardWidth','houseCoverBoardWidth');
      } else if (layout.overlap < recommendedCladdingOverlap-1e-8) {
        narrowOverlap.push(label);
      }
    }
    for (const prefix of ['stud','rafter']) {
      if (!timberSections.some(item => item.width === v[prefix+'Width'] && item.depth === v[prefix+'Depth'])) {
        flag(`Choose a listed timber section for the ${prefix}s.`,prefix+'Width',prefix+'Depth');
      }
    }
    if (v.studWidth >= v.studSpacing) flag('Stud width must be less than the centre-to-centre spacing.', 'studWidth', 'studSpacing');
    if (v.rafterWidth >= v.rafterSpacing) flag('Rafter width must be less than the centre-to-centre spacing.', 'rafterWidth', 'rafterSpacing');
    const {rightOverhang} = v;
    v.roofWidth = v.width+v.doorSideOverhang+rightOverhang;
    if (tileOverhangs && Number.isFinite(v.roofWidth) && v.roofWidth % roofStep !== 0) {
      flag(tileOverhangs,'rightOverhang','doorSideOverhang','width','tileWidth');
    }
    if (2 * v.rafterWidth > v.roofWidth) flag('The two edge rafters do not fit within the roof width.', 'rafterWidth', 'rightOverhang');
    const doorEnd = planRecession+v.offset+v.doorWidth;
    if (doorEnd > sideSpan) flag('The left-side door extends into the front wall.', 'offset', 'doorWidth', 'length', 'studDepth');
    if (v.doorHeight > rear - slope * (doorEnd-planRecession)) flag('The left-side door reaches above the roofline at its front edge.', 'doorHeight', 'frontWallHeight', 'pitch');
    if (eave <= 0) flag('The front roof edge reaches slab level. Reduce the pitch or front overhang, or raise the front wall.', 'pitch', 'frontOverhang', 'frontWallHeight');

    const windows = {};
    for (const side of windowSides) {
      const w = v[side + 'Width'];
      const h = v[side + 'Height'];
      const isFront = side === 'front';
      const span = isFront ? frontSpan : sideSpan-planRecession;
      const start = isFront ? inside + v[side+'Left'] : sideSpan - v[side+'Left'] - w;
      const end = start + w;
      const available = (isFront ? v.frontWallHeight : rear - slope * (end-planRecession)) - h;
      if (w > span) flag(`The ${side} window is wider than its clear wall span.`, side + 'Width', isFront ? 'width' : 'length', 'studDepth');
      if (v[side+'Left'] + w > span) flag(`The ${side} window extends beyond its clear wall span.`, side+'Left', side+'Width', isFront ? 'width' : 'length');
      const bottom = v[side+'Bottom'];
      if (bottom > available + 1e-8) flag(`The ${side} window does not fit between the slab and the roofline.`, side + 'Height', side + 'Bottom', side+'Left');
      if (bottom <= 2*v.studWidth) {
        const message = `Raise the ${side} window: leave space for cripple studs between the sill and bottom plate.`;
        supportMessages.add(message);
        flag(message,side + 'Bottom','studWidth');
      }
      windows[side] = { start, end, bottom, top: bottom + h };
      if (Number.isFinite(v.studSpacing) && Number.isFinite(v.studWidth)) {
        const top = isFront ? () => v.frontWallHeight : u => rear-slope*(u-planRecession);
        const issues = openingFrameIssues(isFront ? 0 : sideFrameStart(v),
          isFront ? v.width : sideFrameEnd(v),top,windows[side],v.studWidth,v.studSpacing);
        if (issues.length) {
          const message = `Cannot frame the ${side} window: ${issues.join('; ')}. Adjust the opening or wall dimensions.`;
          supportMessages.add(message);
          flag(message,side+'Left',side+'Bottom',side+'Width',side+'Height','studWidth');
        }
      }
    }

    const origin = -v.slabOriginOffset;
    const houseA = origin+v.houseWallLeft, houseB = houseA+v.houseWallWidth;
    const entryCentre = origin+v.houseEntryOffset;
    if (entryCentre-v.houseEntryWidth/2 < houseA || entryCentre+v.houseEntryWidth/2 > houseB) {
      flag('The existing entry extends beyond the sides of the house wall.',
        'houseEntryWidth','houseEntryOffset','houseWallLeft','houseWallWidth');
    }
    const windowReference = origin+v.houseLeftWidth;
    const houseOpenings = Object.keys(houseWindows).filter(key => houseWindowPresence[key].checked).map(key => {
      const left = key === 'houseLeft' ? origin
        : windowReference+(key === 'houseRight' ? v.houseWindowGap : v[key+'Offset']);
      const right = left+v[key + 'Width'];
      const sill = v[key + 'Sill']-v.slabHeight;
      const head = sill+v[key + 'Height'];
      if (left < houseA || right > houseB) {
        flag(`${houseWindows[key].label} extends beyond the sides of the house wall.`,
          'houseWallLeft','houseWallWidth',key+'Width',key === 'houseRight' ? 'houseWindowGap' : key+'Offset');
      }
      if (head > v.houseWallHeight-v.slabHeight) {
        flag(`${houseWindows[key].label} extends above the house wall.`, 'houseWallHeight', key + 'Height', key + 'Sill');
      }
      return { key, left, right, sill, head };
    });
    const basementOpenings = Object.entries(houseBasementWindows)
      .filter(([key]) => houseWindowPresence[key].checked).map(([key, {label}]) => {
      const left = windowReference+v[key+'Offset'];
      const right = left+v[key+'Width'];
      const sill = v[key + 'Sill'];
      const head = sill+v[key + 'Height'];
      if (left < houseA || right > houseB) {
        flag(`${label} extends beyond the sides of the house wall.`, 'houseWallLeft', 'houseWallWidth', key + 'Width', key + 'Offset');
      }
      if (v.houseBaseHeight > 0 && head > v.houseBaseHeight) {
        flag(`${label} extends beyond the concrete base.`, 'houseBaseHeight', key + 'Height', key + 'Sill');
      }
      return { key, left, right, sill, head };
    });
    const draft = numericFeedback.pending();
    deferredValidation = draft?.form === form && fieldProblems.has(draft.id);
    if (!deferredValidation && Number.isFinite(v.roofWidth)) {
      roofLayoutGuidance.textContent = `Total roof width: ${mm(v.roofWidth)}.${tileOverhangs ? ` ${tileOverhangs}` : ''}`;
    } else if (!deferredValidation) {
      roofLayoutGuidance.textContent = tileOverhangs;
    }
    for (const [key, input] of Object.entries({
      ...fields, [footingLayout.id]:footingLayout, 'roof-material':roofMaterial
    })) {
      if (!deferredValidation && bad.has(key)) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    onlyWindowSupportErrors = messages.size > 0 && messages.size === supportMessages.size;
    $('status').textContent = !deferredValidation && messages.size
      ? `${latest ? 'Showing the last valid drawing.' : 'No valid drawing yet.'} ${[...messages].join(' ')}` : '';
    if (messages.size) {
      settingsValid = false;
      bom.update(latest, false);
      updateDrawings();
      return false;
    }
    settingsValid = true;
    if (roofMaterial.value === 'tiles') {
      const tile = tileSystems[v.tileWidth];
      tileLayoutGuidance.textContent = `${tile.label}: ${mm(tile.width)} wide × ${mm(tile.length)} long; ` +
        `${mm(tile.width-v.tileWidth)} side overlap and ${mm(tile.length-v.tileLength)} headlap. ` +
        `Layout: ${v.roofWidth/v.tileWidth} whole covering modules × ${mm(v.tileWidth)} = ${mm(v.roofWidth)} roof width. ` +
        `Maximum batten gauge at this pitch: ${mm(tileGaugeLimit(v.pitch))}.`;
    }
    $('cladding-warning').textContent = narrowOverlap.length
      ? `Cladding warning: overlap is below ${recommendedCladdingOverlap} mm per side on the ${narrowOverlap.join(', ')}. Verify the detail before building.`
      : '';
    latest = { ...v, cladding, houseA, houseB, rightOverhang, windows, houseOpenings, basementOpenings, slope, rear, eave,
      roofMaterial:roofMaterial.value, roofFinish:roofFinish.value };
    $('pier-legend').hidden = noPiers;
    const flashing = standingFlashing(latest);
    const top = v.houseWallHeight-v.slabHeight;
    const ledger = roofLedgerSection(latest);
    const ledgerLeft = -v.doorSideOverhang, ledgerRight = ledgerLeft+v.roofWidth;
    const backingIssues = [];
    if (ledgerLeft < houseA || ledgerRight > houseB || rear+ledger.top > top ||
        (planRecession > 0 && rear+ledger.bottom < v.houseBaseHeight-v.slabHeight)) {
      backingIssues.push('part of the ledger lies outside the modeled façade backing');
    }
    const intersectsLedger = (left,right,sill,head) =>
      left < ledgerRight && right > ledgerLeft && sill < rear+ledger.top && head > rear+ledger.bottom;
    if (houseOpenings.some(({left,right,sill,head}) => intersectsLedger(left,right,sill,head))) {
      backingIssues.push('a house window crosses the ledger line');
    }
    if (intersectsLedger(entryCentre-v.houseEntryWidth/2,entryCentre+v.houseEntryWidth/2,0,Math.min(v.doorHeight,top))) {
      backingIssues.push('the house entry crosses the ledger line');
    }
    $('roof-support-warning').textContent = backingIssues.length
      ? `Roof support warning: ${backingIssues.join('; ')}. Do not assume a fixing into cladding or across an opening.`
      : '';
    const facade = {start:houseA,end:houseB,top:() => top};
    const touching = houseOpenings.filter(window => {
      const op = {start:window.left,end:window.right,bottom:window.sill,top:window.head};
      const sill = windowSillFlashing(op,facade,145,houseTrim);
      const head = openingHeadFlashing(op,facade,houseTrim);
      const surround = [
        [Math.max(houseA,window.left-houseTrim),Math.min(houseB,window.right+houseTrim),window.sill,Math.min(top,window.head+houseTrim),22],
        [sill.start,sill.end,sill.drip-sill.lip,window.sill+sill.lip,sillProjection]
      ];
      if (head.visible) {
        surround.push([head.start,head.end,head.top-10,head.top,sillProjection]);
      }
      return surround.some(([left,right,bottom,top,projection]) =>
        flashing.left <= right && flashing.right >= left &&
        flashing.bottom-slope*projection <= top && flashing.top >= bottom);
    });
    $('flashing-warning').textContent = touching.length
      ? `Warning: the standing flashing (ståndskiva) or its apron touches or overlaps the existing ${touching.map(window => houseWindows[window.key].label.toLowerCase().replace(' house','')).join(', ')} or its surround. Adjust the roof or window layout and consult a roofer.`
      : '';
    const sideWall = {start:planRecession,end:v.length,top:u => rear-slope*(u-planRecession)};
    const openings = [
      ['front window',windows.front,{start:0,end:v.width,top:() => v.frontWallHeight},v.width],
      ['right window',windows.right,sideWall,sideFrameEnd(v)],
      ['door',{start:doorEnd-v.doorWidth,end:doorEnd,bottom:0,top:v.doorHeight},sideWall,sideFrameEnd(v)]
    ];
    const flashingWarnings = [], frameWarnings = [];
    for (const [label,opening,wall,frameEnd] of openings) {
      const head = openingHeadFlashing(opening,wall,v.trimWidth,
        label !== 'door' && v.trimWidth > 0 ? windowCapOverhang : 0);
      const issues = [];
      if (!head.visible) issues.push('no room for the schematic head flashing');
      if (head.clipped) issues.push('head flashing or casing is clipped at the wall edge');
      if (label !== 'door' && windowSillFlashing(opening,wall,v.wallThickness,v.trimWidth).clipped) {
        issues.push('sill flashing is clipped at the wall edge');
      }
      if (issues.length) flashingWarnings.push(`${label}: ${issues.join('; ')}`);
      const frame = openingFrameIssues(wall === sideWall ? sideFrameStart(v) : 0,
        frameEnd,wall.top,opening,v.studWidth,v.studSpacing);
      if (frame.length) frameWarnings.push(`${label}: ${frame.join('; ')}`);
    }
    $('window-flashing-warning').textContent = flashingWarnings.length
      ? `Warning: ${flashingWarnings.join('. ')}. Adjust the opening, trim or roof; have the full weatherproofing detail designed by a professional.`
      : '';
    $('opening-frame-warning').textContent = frameWarnings.length
      ? `Framing warning: ${frameWarnings.join('. ')}. Review the opening layout with a structural engineer.`
      : '';
    bom.update(latest, true);
    updateDrawings();
    $('area').textContent = `${fmt(v.width * v.length / 1e6)} m\u00b2`;
    $('rear').textContent = mm(rear);
    $('rise').textContent = mm(slope * (v.length-planRecession));
    const footingSummary = noPiers ? 'No piers; foundation design must be verified.'
      : `${footingColumns * footingRows} piers (${footingColumns} × ${footingRows}): ${mm(v.footingDiameter)} diameter by ${mm(v.footingDepth)} deep below the slab.`;
    $('assembly').textContent = `Slab: ${mm(v.slabHeight)} above ground, ${mm(v.slabDepth)} below (${mm(v.slabHeight+v.slabDepth)} total). Walls: ${mm(v.wallThickness)} thick. ${footingSummary}`;
    render();
    return true;
  }

  function render(persist = true) {
    if (!latest) return;
    if (persist) orbitFocus = undefined;
    const { width: W, length: L, frontWallHeight: H, rear: R, eave: E, frontOverhang: F,
      roofWidth, doorSideOverhang, rightOverhang,
      slabHeight, slabDepth, drip, wallThickness: T, footingColumns, footingRows, footingDiameter, footingDepth, cladding,
      windows, houseOpenings, basementOpenings, houseA, houseB, houseWallHeight: houseHeightAboveGround,
      houseBaseHeight, houseBaseRecession, slabOriginOffset,
      houseCoverBoardWidth,
      houseEntryWidth, houseEntryDepth, houseEntryOffset,
      hedgeDistance, hedgeHeight, propertyLineDistance, offset, doorWidth, doorHeight, doorThickness, pitch, slope,
      studSpacing, studWidth, studDepth, rafterSpacing, rafterWidth, rafterDepth, tileWidth, tileLength, tileRise,
      roofMaterial:material, roofFinish:finish } = latest;
    const visible = key => wallVisibility[key];
    const roofTiles = roofInputs.covering.checked;
    const roofSideEdge = roofInputs.sideEdge.checked;
    const roofFrontEdge = roofInputs.frontEdge.checked;
    const roofFraming = roofInputs.framing.checked;
    roofInputs.battens.disabled = material !== 'tiles';
    const roofPaint = ({
      terracotta:'#a9573f', classicRed:'#96362e', darkGray:'#45494a', matteBlack:'#292c2d'
    })[finish];
    const tileTones = finish === 'matteBlack' || finish === 'darkGray'
      ? ['#292c2d','#3a3e3f','#484c4d','#55595a','#494d4e','#3b3f40','#303435','#252829']
      : finish === 'classicRed'
        ? ['#7a3028','#8e382f','#a44437','#b14c3d','#a34235','#923a31','#80332c','#702c25']
        : ['#8f4938','#ab5c47','#c37759','#ce8162','#bf6f53','#ab5a46','#964b39','#824233'];
    const tileEdgeTones = finish === 'matteBlack' || finish === 'darkGray'
      ? ['#292c2d','#45494a']
      : finish === 'classicRed' ? ['#7a3028','#a44437'] : ['#a14f3d','#c0755a'];
    const timberOnly = visible('studs') && wallLayers.every(([key]) => key === 'studs' || !visible(key));
    const iso = view === '3d' || cameraTransition;
    const side = iso || view === 'left' ? 'left' : 'right';
    const plan = !iso && view === 'plan';
    const front = !iso && view === 'front';
    const sideElevation = !iso && (view === 'left' || view === 'right');
    const { azimuth, elevation } = cameraAngle;
    const sinA = Math.sin(azimuth), cosA = Math.cos(azimuth);
    const sinE = Math.sin(elevation), cosE = Math.cos(elevation);
    const camera = [-sinA*cosE,cosA*cosE,sinE];
    const raw = iso ? orbitProjection(cameraAngle)
      : plan ? ([x,y]) => [x,y]
      : front ? ([x,,z]) => [x,-z]
      : ([,y,z]) => [side === 'left' ? y : -y,-z];
    const shapes = [];
    const doorTrimFaces = [];
    const labels = [];
    const dims = [];
    const face = (points, fill, extra = {}) => shapes.push(['polygon', points, {class: 'face', fill, ...extra}]);
    const line = (a, b, cls, extra = {}) => shapes.push(['line', [a,b], {class: cls, ...extra}]);
    const propertyLine = (a,b) => {
      line(a,b,'property-line-halo');
      line(a,b,'property-line');
    };
    const note = (at, text, dy = 0, anchor = 'middle') => labels.push({ at, text, dy, anchor });
    const dimension = (a, b, gap, text) => dims.push({ a, b, gap, text });
    const ground = (x,y) => [x,y,0];
    const roofLeft = -doorSideOverhang, roofRight = roofLeft+roofWidth;
    const groundLevel = -slabHeight;
    const houseWallHeight = houseHeightAboveGround+groundLevel;
    const housePlanRecession = roofRearOffset(latest);
    const houseAt = (x,z) => [x,housePlanRecession,z];
    const houseBaseAt = (x,z) => [x,0,z];
    const assembly = roofAssembly({rafterDepth,slope,roofMaterial:material});
    const roofDepth = assembly.covering;
    const tileRun = tileLength/assembly.vertical;
    const frame = roofFrame(latest);
    const eaveY = frame.end;
    const eaveProfile = roofEaveProfile(latest);
    const eavePoint = (x,[y,z]) => [x,eaveY+y,E+roofDepth+z];
    const rafterStart = frame.start;
    const roof = [[roofLeft,housePlanRecession,R+roofDepth],[roofRight,housePlanRecession,R+roofDepth],
      [roofRight,L+F,E+roofDepth],[roofLeft,L+F,E+roofDepth]];
    const roofAt = (x,y,offset = 0) => [x,y,R-slope*(y-housePlanRecession)+roofDepth+offset];
    const flashing = standingFlashing(latest);
    const slab = [ground(0,0), ground(W,0), ground(W,L), ground(0,L)];
    const frontAt = (x,z) => [x,L,z];
    const sideAt = (x) => (y,z) => [x,y,z];
    const slabBase = groundLevel-slabDepth;
    const roofFootprint = roof.map(([x,y]) => [x,y,groundLevel]);
    const houseBaseTop = groundLevel + houseBaseHeight;
    const baseBoardFace = housePlanRecession-houseBoardThickness;
    const stripped = {start:Math.max(-porchExteriorDepth,houseA),end:Math.min(W+porchExteriorDepth,houseB),
      bottom:Math.max(0,houseBaseTop),top:Math.min(R,houseWallHeight)};
    const stripFacade = stripped.start < stripped.end && stripped.bottom < stripped.top;
    const atBaseBoard = (x,z) => [x,baseBoardFace,z];
    const houseBaseColor = '#d5d5d5';
    const entryCentre = houseEntryOffset-slabOriginOffset;
    const entryLeft = entryCentre-houseEntryWidth/2, entryRight = entryCentre+houseEntryWidth/2;
    const entryHead = Math.min(doorHeight,houseWallHeight);
    const entryBack = housePlanRecession-houseEntryDepth;
    const footingBase = slabBase - footingDepth;
    const cameraTarget = [W/2,(housePlanRecession+L)/2,H/2];
    const cameraDistance = 3*Math.max(W,L,H);
    const eyePosition = cameraTarget.map((value,i) => value+camera[i]*cameraDistance);
    const epsilon = 1e-6;
    // The orthographic projection sees the back of a plane based on direction, not eye position.
    const behindHouse = iso && camera[1] < -epsilon;
    const lookingFromBelow = iso && camera[2] < 0;
    const underground = iso && eyePosition[2] < groundLevel;
    const { radius: pierRadius, rows: pierRows, columns: pierColumns } = pierLayout(latest);
    const gradeMargin = Math.min(350,W*.2,L*.2);
    const planA = Math.max(houseA,-1000), planB = Math.min(houseB,W+1000);
    // The ground spans the house façade as drawn: cropped in Top view, complete in 3D.
    const gradeLeft = Math.min(roofLeft-gradeMargin,plan ? planA : houseA);
    const gradeRight = Math.max(roofRight+gradeMargin,plan ? planB : houseB);
    const hedgeHalfDepth = 450;
    const topHedgeCentre = housePlanRecession+hedgeDistance;
    const propertyY = housePlanRecession+propertyLineDistance;
    const sideGradeEnd = Math.max(L+F,topHedgeCentre+hedgeHalfDepth,propertyY)+gradeMargin;
    const frontGradeLeft = Math.min(0,roofLeft)-gradeMargin;
    const frontGradeRight = Math.max(W,roofRight)+gradeMargin;
    const gradeEnd = Math.max(L+F,iso || !groundHidden ? propertyY : 0,plan ? topHedgeCentre+hedgeHalfDepth : 0)+gradeMargin;
    const grade = [[gradeLeft,0,groundLevel],[gradeRight,0,groundLevel],
      [gradeRight,gradeEnd,groundLevel],[gradeLeft,gradeEnd,groundLevel]];
    const door = { start: housePlanRecession+offset, end: housePlanRecession+offset+doorWidth, bottom: 0, top: doorHeight };
    const rtl = doorHanding.value === 'rtl';
    const hingeY = rtl ? door.end : door.start;
    const swingPoint = (angle, distance, height = 0) =>
      [-porchExteriorDepth-Math.sin(angle)*distance, hingeY+(rtl ? -1 : 1)*Math.cos(angle)*distance, height];
    const doorPoint = (angle, distance, depth, height) => {
      const [x,y,z] = swingPoint(angle,distance,height);
      return [x+Math.cos(angle)*depth,y+(rtl ? -1 : 1)*Math.sin(angle)*depth,z];
    };
    const swingArc = Array.from({length:25}, (_,i) => swingPoint(i*Math.PI/48,doorWidth));
    const doorVisible = plan || iso || view === 'left';
    const wallTop = (y) => R - slope * (y-housePlanRecession);
    const frontTop = () => H;
    const frontSection = (u,d,z) => [u,L-d,z];
    const sideSection = (which) => (u,d,z) => [which === 'left' ? d : W-d,u,z];
    const core = studDepth;
    const [outer,coreEnd] = wallCore(latest);
    const outside = -porchExteriorDepth;
    const layerDepth = fraction => outside+porchExteriorDepth*fraction;
    const bands = {
      trim:[outside,outside], cover:[outside,layerDepth(.15)], base:[layerDepth(.15),layerDepth(.31)],
      nailers:[layerDepth(.31),layerDepth(.49)], counter:[layerDepth(.49),layerDepth(.65)], wind:[layerDepth(.65),layerDepth(.72)],
      exterior:[layerDepth(.72),outer], studs:[outer,coreEnd], cavity:[outer,coreEnd],
      ...porchWallLining(latest)
    };
    const wallColour = Object.fromEntries(wallLayers.map(([key,,colour]) => [key,colour]));
    const lumber = (points, kind, color = '#d9ab76', extra = {}) =>
      face(points,color,{class:`face lumber ${kind}`, ...extra});
    const subtract = (a,b) => a.map((v,i) => v-b[i]);
    const dot = (a,b) => a.reduce((sum,v,i) => sum+v*b[i],0);
    const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];

    function plane(points) {
      const origin = points[0];
      for (let i=1;i<points.length-1;i++) {
        const n = cross(subtract(points[i],origin),subtract(points[i+1],origin));
        const length = Math.hypot(...n);
        if (length>epsilon) return n.map(v => v/length);
      }

    }

    function clip(polygon, axis, limit, keepLess) {
      const result = [];
      for (let i=0;i<polygon.length;i++) {
        const a = polygon[i], b = polygon[(i+1)%polygon.length];
        const da = (a[axis]-limit)*(keepLess ? -1 : 1);
        const db = (b[axis]-limit)*(keepLess ? -1 : 1);
        if (da >= 0) result.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          result.push(a.map((value,j) => value+(b[j]-value)*da/(da-db)));
        }
      }
      return result;
    }

    function timberPrism(outer, inner, kind, colour, extra, returnColours = ['#f1cb9a','#b3875c'], eye = camera) {
      const centre = outer[0].map((_,i) => outer.reduce((sum,p,j) => sum+p[i]+inner[j][i],0)/(2*outer.length));
      const sides = outer.map((p,i) => {
        const j = (i+1)%outer.length;
        return [p,outer[j],inner[j],inner[i]];
      });
      for (const [i,points] of [outer,inner,...sides].entries()) {
        const n = plane(points);
        if (!n || dot(n,eye)*dot(n,subtract(points[0],centre))<=epsilon) continue;
        lumber(points,i<2 ? kind : `${kind} lumber-return`,
          i<2 ? colour : returnColours[i===4 ? 0 : 1],extra);
      }
    }

    const wallPosts = (start,end,op) => posts(start,end,op,studWidth,studSpacing);

    function drawWallFrame(at, start, end, top, op, isWindow) {
      const members = wallMembers(start,end,top,op,studWidth,studSpacing,isWindow);
      const height = (fn,u) => clippedHeight(top,fn,u);
      if (visible('studs')) for (const {a,b,low,high,kind} of members) {
        const al = height(low,a), bl = height(low,b);
        const ah = Math.max(al,height(high,a)), bh = Math.max(bl,height(high,b));
        if (ah === al && bh === bl) continue;
        const quad = (d) => [at(a,d,al),at(b,d,bl),at(b,d,bh),at(a,d,ah)];
        const outer = quad(0);
        const attrs = {'data-layer':'studs'};
        if (iso) timberPrism(outer,quad(core),kind,'#d9ab76',attrs);
        else lumber(outer,kind,'#d9ab76',attrs);
      }
      if (visible('cavity')) {
        members.push({a:op.start,b:op.end,low:() => op.bottom,high:() => op.top});
        const cuts = [...new Set([start,end,...members.flatMap(({a,b}) => [a,b])])].sort((a,b) => a-b);
        for (let i=1;i<cuts.length;i++) {
          const a = cuts[i-1], b = cuts[i], mid = (a+b)/2;
          const stack = members.filter(m => m.a < mid && m.b > mid)
            .sort((p,q) => height(p.low,mid)-height(q.low,mid));
          let al = 0, bl = 0;
          for (const {low,high} of [...stack,{low:top,high:top}]) {
            const ah = Math.max(al,height(low,a)), bh = Math.max(bl,height(low,b));
            if (ah > al || bh > bl) {
              const d = Math.min(1,core/2);
              face([at(a,d,al),at(b,d,bl),at(b,d,bh),at(a,d,ah)],wallColour.cavity,
                {class:'face insulation-bay','data-layer':'cavity'});
            }
            al = Math.max(ah,height(high,a));
            bl = Math.max(bh,height(high,b));
          }
        }
      }
    }

    const rafterPositions = frame.rafters.map(({x}) => x);
    function roofMember(left,right,start,end,low,high,kind,colour,attrs = {}) {
      if (end <= start || right <= left || high <= low) return;
      const top = [[left,start],[right,start],[right,end],[left,end]]
        .map(([x,y]) => roofAt(x,y,high-roofDepth));
      const timber = ['rafter','roof-deck-board','roof-tile-batten','roof-counter-batten','ceiling-batten'].includes(kind);
      timberPrism(top,top.map(([x,y,z]) => [x,y,z-(high-low)]),kind,colour,attrs,timber ? undefined : [colour,colour]);
    }

    function drawRafters() {
      for (const {x,kind,height} of frame.rafters) {
        roofMember(x,x+rafterWidth,rafterStart,eaveY,0,height,'rafter','#efc693',{
          'data-member':kind,
          ...(kind === 'fly-rafter' && {'data-roof-side':x === roofLeft ? 'left' : 'right'})
        });
      }
      for (const {left,right,start,end} of frame.outriggers) {
        roofMember(left,right,start,end,frame.depth-frame.drop,frame.depth,'roof-outrigger','#b98350');
      }
      for (const {x,start,end} of frame.vergeBlocking) {
        roofMember(x,x+rafterWidth,start,end,frame.depth-frame.drop,frame.depth,'roof-verge-blocking','#d9ab76');
      }
      const {top,bottom} = roofLedgerSection(latest);
      const ledger = z => [[roofLeft,housePlanRecession],[roofRight,housePlanRecession],
        [roofRight,rafterStart],[roofLeft,rafterStart]].map(([x,y]) => [x,y,R+z]);
      timberPrism(ledger(top),ledger(bottom),'roof-ledger','#b98052',{});
    }

    function drawFrontBearingCap() {
      const [a,b] = frame.frontBearing;
      const end = x => [[x,a,H],[x,b,H],[x,b,wallTop(b)],[x,a,wallTop(a)]];
      timberPrism(end(0),end(W),'roof-front-bearing','#b98052',{});
    }

    function drawRoofAssembly() {
      if (roofFraming || visible('studs')) drawFrontBearingCap();
      const {vertical,rafters,deck,underlay,counterBattens,covering,baffle} = assembly;
      if (roofInputs.ceiling.checked) {
        const inside = T-porchExteriorDepth;
        roofMember(inside,W-inside,housePlanRecession,L-inside,-44*vertical,-31*vertical,'ceiling-lining','#ecebe3');
      }
      if (roofInputs.ceilingBattens.checked) {
        const inside = T-porchExteriorDepth;
        for (let y=housePlanRecession;y<L-inside;y+=400) {
          roofMember(inside,W-inside,y,Math.min(y+45,L-inside),-31*vertical,-3*vertical,'ceiling-batten','#c49b71');
        }
      }
      if (roofInputs.vapour.checked) {
        roofMember(0,W,housePlanRecession,L,-3*vertical,0,'ceiling-vapour-control','#8ba8c9');
      }
      if (roofInputs.insulation.checked) {
        for (let i=1;i<rafterPositions.length;i++) {
          const left = Math.max(0,rafterPositions[i-1]+rafterWidth), right = Math.min(W,rafterPositions[i]);
          roofMember(left,right,rafterStart,L,0,baffle-3*vertical,'roof-insulation','#efd382');
          roofMember(left,right,rafterStart,L,baffle-3*vertical,baffle,'roof-ventilation-baffle','#739489');
        }
      }
      if (roofFraming) drawRafters();
      if (roofInputs.deck.checked) {
        const boardRun = 120/vertical;
        for (let y=eaveY;y>housePlanRecession;y-=boardRun) {
          roofMember(roofLeft,roofRight,Math.max(housePlanRecession,y-boardRun),y,rafters,deck,'roof-deck-board','#d5aa76');
        }
      }
      if (roofInputs.underlay.checked) {
        roofMember(roofLeft,roofRight,housePlanRecession,eaveY,deck,underlay,'roof-underlay','#57575a');
      }
      if (material === 'tiles' && roofInputs.battens.checked) {
        for (const x of rafterPositions) {
          roofMember(x,x+rafterWidth,housePlanRecession,eaveY,underlay,counterBattens,'roof-counter-batten','#ba8f61');
        }
        for (let y=eaveY;y>housePlanRecession;y-=tileRun) {
          roofMember(roofLeft,roofRight,Math.max(housePlanRecession,y-38/vertical),y,counterBattens,covering,'roof-tile-batten','#c99c68');
        }
      }
    }

    function wallStrip(at, start, end, top, base, openings, wall) {
      return function strip(a, b, low, high, fill, kind, opacity = 1, layer) {
        a = Math.max(start,a);
        b = Math.min(end,b);
        low = Math.max(base,low);
        if (b <= a || high <= low) return;
        const cuts = [a,b];
        for (const {start, end, bottom, top} of openings) {
          if (bottom >= high || top <= low) continue;
          if (start > a && start < b) cuts.push(start);
          if (end > a && end < b) cuts.push(end);
        }
        cuts.sort((x,y) => x-y);
        for (let i=1;i<cuts.length;i++) {
          const x = cuts[i-1], y = cuts[i];
          if (y <= x) continue;
          const holes = openings.filter(op => op.start < y && op.end > x)
            .sort((p,q) => p.bottom-q.bottom);
          let z = low;
          for (const hole of holes) {
            patch(z,Math.min(high,hole.bottom));
            z = Math.max(z,hole.top);
          }
          patch(z,high);
          function patch(bottom, ceiling) {
            if (ceiling <= bottom || top(x) <= bottom) return;
            const roofFall = top(x)-top(y);
            const clippedY = top(y) < bottom ? x+(y-x)*(top(x)-bottom)/roofFall : y;
            const upper = [x,clippedY];
            if (top(x) > ceiling && top(clippedY) < ceiling) {
              upper.splice(1,0,x+(y-x)*(top(x)-ceiling)/roofFall);
            }
            face([at(x,bottom),at(clippedY,bottom),...upper.reverse().map(u => at(u,Math.min(ceiling,top(u))))],
              fill,{class:`cladding-facet ${kind}`,'fill-opacity':opacity,
                ...(layer && {'data-layer':layer}),...(wall && {'data-wall':wall})});
          }
        }
      };
    }

    // Fit full base boards at both corners, reducing the pitch just enough to retain the minimum overlap.
    const houseBoards = {
      base:cladding.house.base.map(([a,b]) => [houseA+a,houseA+b]),
      cover:cladding.house.cover.map(([a,b]) => [houseA+a,houseA+b])
    };

    function houseCladding(at, bottom, openings) {
      const high = houseWallHeight;
      const strip = wallStrip(at,houseA,houseB,() => high,bottom,stripFacade ? [...openings,stripped] : openings);
      if (stripFacade) {
        const exposed = wallStrip(atBaseBoard,stripped.start,stripped.end,() => stripped.top,stripped.bottom,openings);
        for (const [i,[a,b]] of houseBoards.base.entries()) {
          exposed(a,b,stripped.bottom,stripped.top,'hsl(var(--cladding-hue) 65% 82%)','house-cladding-base house-cladding-exposed');
          if (i) exposed(houseBoards.base[i-1][1],a,stripped.bottom,stripped.top,'#000','house-cladding-gap');
        }
      }
      const edge = Math.min(22,cladding.house.pitch*.08,houseCoverBoardWidth*.2);
      for (const [a,b] of houseBoards.base) {
        strip(a,b,bottom,high,'#b99b63','house-cladding-base',.13);
      }
      for (const [i,[a,b]] of houseBoards.cover.entries()) {
        strip(a,b,bottom,high,i%3 ? 'hsl(var(--cladding-hue) 80% 94%)' : 'hsl(var(--cladding-hue) 75% 84%)','cladding-cover',.28);
        strip(a,a+edge,bottom,high,'hsl(var(--cladding-hue) 80% 94%)','cladding-highlight',.62);
        strip(b-edge/2,b,bottom,high,'#795a35','cladding-return',.28);
        strip(b,b+edge,bottom,high,'#64492d','cladding-shadow',.27);
        strip(b-edge*2,b-edge*1.7,bottom,high,'#754e2c','cladding-grain',.14);
        strip(a,b,bottom,bottom+12,'#745430','cladding-drip',.5);
      }
    }

    function foundation(at, end, slabColor) {
      if (slabHeight > 0) {
        face([at(0,groundLevel),at(end,groundLevel),at(end,0),at(0,0)], slabColor, {class:'face slab-edge'});
      }
      face([at(0,slabBase),at(end,slabBase),at(end,groundLevel),at(0,groundLevel)],
        '#895650',{class:'face slab-edge slab-buried'});
    }

    function drawEntryStep() {
      if (slabHeight === 0 || (!iso && view === 'right')) return;
      const a = Math.max(0,door.start-100), b = Math.min(L,door.end+100);
      const tread = groundLevel/2, outer = -300;
      const top = [[outer,a,tread],[outer,b,tread],[0,b,tread],[0,a,tread]];
      const bottom = top.map(([x,y]) => [x,y,groundLevel]);
      const riser = (a,b,edge) => face([bottom[a],bottom[b],top[b],top[a]],'#9ba59a',
        {class:'face step-riser','data-step-edge':edge});
      if (iso || view === 'left') riser(0,1,'outer');
      if (iso || front) riser(1,2,'front');
      if (iso) {
        riser(2,3,'slab');
        riser(3,0,'rear');
        face(bottom,'#7f897f',{class:'face step-bottom'});
      }
      if (iso || plan) face(top,'#b98d61',{class:'face step-tread'});
    }

    function drawDownspout() {
      if (behindHouse) return;
      const [,y,bottom] = eavePoint(W,eaveProfile.outlet);
      const r = drainage.pipeDiameter/2, x = Math.min(W,roofRight-r);
      const wallY = L+r+15, angles = 12;
      const foot = Math.min(35,bottom-30), drop = bottom-foot;
      const elbow = bottom-Math.min(200,drop/3);
      const path = [[y,bottom],[y,elbow],[wallY,elbow-Math.min(90,drop/3)],[wallY,foot],[wallY+85,foot-30]];
      // Bisect each bend so adjacent tube segments share a single mitred ring.
      const normals = path.slice(1).map(([v,z],i) => Math.atan2(v-path[i][0],path[i][1]-z));
      const rings = path.map(([v,z],i) => {
        const a = normals[Math.max(0,i-1)], b = normals[Math.min(i,normals.length-1)];
        const turn = Math.atan2(Math.sin(b-a),Math.cos(b-a)), mid = a+turn/2;
        return Array.from({length:angles},(_,j) => {
          const angle = j*2*Math.PI/angles, offset = r*Math.sin(angle)/Math.cos(turn/2);
          return [x+r*Math.cos(angle),v+offset*Math.cos(mid),z+offset*Math.sin(mid)];
        });
      });
      for (let i=1;i<rings.length;i++) for (let j=0;j<angles;j++) {
        const k=(j+1)%angles;
        const shade=Math.round(218+24*Math.cos((j+.5)*2*Math.PI/angles));
        const points=[rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]];
        const eye=iso ? camera : front ? [0,1,0] : [side==='left' ? -1 : 1,0,0];
        const normal=plane(points);
        if (normal && dot(normal,eye)<-epsilon) face(points,`rgb(${shade},${shade},${shade})`,
          {class:'downspout','data-pipe-segment':i});
      }
      face(rings.at(-1),'#667073',{class:'downspout'});
    }

    function drawGutter() {
      const {gutter} = eaveProfile;
      if (iso || front) {
        const strips = gutter.slice(1).map((b,i) => [gutter[i],b,i]);
        for (const [a,b,i] of strips) {
          face([eavePoint(roofLeft,a),eavePoint(roofRight,a),eavePoint(roofRight,b),eavePoint(roofLeft,b)],
            i<4 ? '#d9dfdf' : '#f3f5f5',{class:'eave-gutter'});
        }
      }
      if (iso || !front) {
        const x = (iso ? camera[0] < 0 : side === 'left') ? roofLeft : roofRight;
        face(gutter.map(point => eavePoint(x,point)),'#e4e9e9',{class:'face eave-gutter eave-gutter-end'});
      }
    }

    function tileProfileStrips(count) {
      const waves = tileSystems[tileWidth].waves;
      const facets = tileTones.length*waves;
      const heights = Array.from({length:facets+1},(_,i) =>
        i % tileTones.length === 0 ? 0 : tileRise*Math.abs(Math.sin(Math.PI*waves*i/facets)));
      const strips = [];
      for (let tile=0; tile<count; tile++) {
        const x = roofLeft+tile*tileWidth;
        for (let i=0; i<facets; i++) {
          strips.push({
            a:x+tileWidth*i/facets,b:x+tileWidth*(i+1)/facets,
            h1:heights[i],h2:heights[i+1],tone:tileTones[i%tileTones.length]
          });
        }
      }
      return strips;
    }

    let tileStrips;
    function drawTiles() {
      const start = roofLeft, end = roofRight, eaveY = L+F;
      const count = Math.round(roofWidth/tileWidth);
      const courses = Math.ceil((eaveY-housePlanRecession)/tileRun);
      const elevation = !iso && !front;
      if (elevation ? courses > 80 : count > 65 || (iso && count*courses > 1800)) {
        const centre = (housePlanRecession+eaveY)/2;
        note(roofAt(W/2,centre),'Tile profiles too dense to show',-10);
        return;
      }
      const at = (x,y,h) => roofAt(x,y,h);
      if (elevation) {
        const x = side === 'left' ? start : end;
        for (let row=0; row<courses; row++) {
          const b = eaveY-row*tileRun;
          const a = Math.max(housePlanRecession,b-tileRun);
          const shoulder = b-Math.min((b-a)*.22,55);
          face([at(x,a,0),at(x,b,0),at(x,b,tileRise),at(x,shoulder,tileRise),at(x,a,tileRise*.6)],
            tileEdgeTones[row%2],{class:'face tile-course-side'});
        }
        return;
      }
      const strips = tileStrips = tileProfileStrips(count);
      if (iso) {
        for (const {a,b,h1,h2,tone} of strips) {
          face([at(a,housePlanRecession,h1),at(b,housePlanRecession,h2),at(b,eaveY,h2),at(a,eaveY,h1)],tone,{class:'tile-facet'});
        }
        for (let row=1; row<courses; row++) {
          const y = eaveY-row*tileRun;
          const points = [at(strips[0].a,y,strips[0].h1),...strips.map(({b,h2})=>at(b,y,h2))];
          shapes.push(['polyline',points,{class:'tile-joint'}]);
        }
      }
      for (const {a,b,h1,h2,tone} of strips) {
        face([at(a,eaveY,0),at(b,eaveY,0),at(b,eaveY,h2),at(a,eaveY,h1)],tone,{class:'tile-facet tile-profile'});
      }
    }

    function drawRoofCovering() {
      if (material === 'tiles') {
        drawTiles();
        return;
      }
      const span = roofWidth;
      const spacing = Math.max(350,span/120);
      for (let x=roofLeft+spacing;x<roofRight;x+=spacing) {
        line(roofAt(x,housePlanRecession,8),roofAt(x,L+F,8),'roof-standing-seam');
        if (isLowPitchMetal(material,pitch) && x+10 < roofRight) {
          line(roofAt(x+10,housePlanRecession,9),roofAt(x+10,L+F,9),'roof-standing-seam');
        }
      }
    }

    function drawStandingFlashing() {
      const {left,right,bottom,top,coverRise,apronRun} = flashing;
      const apron = housePlanRecession+apronRun;
      const metal = '#a08a88';
      const rear = x => roofAt(x,housePlanRecession,coverRise+2);
      const edge = (x,h) => roofAt(x,apron,h+2);
      if (tileStrips) {
        // The apron flares from a straight wall upstand down to the tile profile.
        for (const {a,b,h1,h2} of tileStrips) {
          face([rear(a),rear(b),edge(b,h2),edge(a,h1)],metal,{class:'roof-abutment-facet'});
        }
        const profile = tileStrips.map(({a,h1}) => edge(a,h1));
        const {b,h2} = tileStrips.at(-1);
        shapes.push(['polyline',[rear(left),...profile,edge(b,h2),rear(right),rear(left)],
          {class:'roof-abutment-flashing',fill:'none'}]);
      } else {
        face([rear(left),rear(right),edge(right,coverRise),edge(left,coverRise)],
          metal,{class:'face roof-abutment-flashing'});
      }
      if (sideElevation) {
        line([0,housePlanRecession,bottom],[0,housePlanRecession,top],'roof-standing-flashing-edge',{stroke:metal});
      } else {
        face([[left,housePlanRecession+1,bottom],[right,housePlanRecession+1,bottom],
          [right,housePlanRecession+1,top],[left,housePlanRecession+1,top]],
          metal,{class:'face roof-standing-flashing'});
      }
    }

    function drawRafterTails() {
      if (iso ? camera[1] <= epsilon : !front) return;
      for (const {x,height} of frame.rafters) {
        face([
          roofAt(x,eaveY,-roofDepth+10),roofAt(x+rafterWidth,eaveY,-roofDepth+10),
          roofAt(x+rafterWidth,eaveY,height-roofDepth-10),roofAt(x,eaveY,height-roofDepth-10)
        ],'#c18a5f',{class:'face roof-rafter-tail'});
      }
    }

    function drawBargeboards(farSide) {
      const {thickness,lower,upper,overlap} = bargeboard;
      const top = material === 'tiles' ? tileRise+14 : 18;
      const lowerTop = top-upper+overlap;
      const eye = iso ? camera : front ? [0,1,0] : [side === 'left' ? -1 : 1,0,0];
      const wood = trimColour.value;
      for (const [edge,direction] of [[roofLeft,1],[roofRight,-1]]) {
        if (!iso && (direction*eye[0] > epsilon) !== farSide) continue;
        const sideFace = (offset,bottom,top) => {
          const x = edge+direction*offset;
          return [roofAt(x,housePlanRecession,bottom),roofAt(x,eaveY,bottom),
            roofAt(x,eaveY,top),roofAt(x,housePlanRecession,top)];
        };
        const boards = [[0,lowerTop-lower,lowerTop],[-thickness,top-upper,top]];
        if (!iso && farSide) boards.reverse();
        for (const [inner,bottom,top] of boards) {
          timberPrism(sideFace(inner-thickness,bottom,top),sideFace(inner,bottom,top),
            'roof-bargeboard-panel',wood,{},[wood,wood],eye);
        }
      }
    }

    function drawEaveFascia() {
      const [back,outer,bottom,heel] = eaveProfile.board;
      timberPrism([eavePoint(roofLeft,back),eavePoint(roofRight,back),eavePoint(roofRight,outer),eavePoint(roofLeft,outer)],
        [eavePoint(roofLeft,heel),eavePoint(roofRight,heel),eavePoint(roofRight,bottom),eavePoint(roofLeft,bottom)],
        'roof-eave-fascia',trimColour.value,{},[trimColour.value,trimColour.value]);
    }

    function drawEaveFlashing() {
      const start=roofLeft, end=roofRight;
      const metal='#555b5c';
      const [inboard,edge] = eaveProfile.apron;
      const flashingStrip = (a,b,cls) => face(
        [eavePoint(start,a),eavePoint(end,a),eavePoint(end,b),eavePoint(start,b)],metal,{class:cls});
      if (eaveProfile.yepStrip) {
        const [inner,outer] = eaveProfile.yepStrip;
        face([eavePoint(start,inner),eavePoint(end,inner),eavePoint(end,outer),eavePoint(start,outer)],
          '#666957',{class:'face roof-eave-yep-strip'});
      }
      flashingStrip(inboard,edge,'face roof-eave-flashing');
      flashingStrip(edge,eaveProfile.drip,'face roof-eave-flashing roof-eave-drip');
    }

    function drawVergeFlashing() {
      const vergeMetal='#a3a8a9';
      const {thickness} = bargeboard;
      const tiles = material === 'tiles';
      const top = tiles ? tileRise+14 : 18;
      for (const [edge, direction] of [[roofLeft,1],[roofRight,-1]]) {
        const at = (x,y,z) => roofAt(edge+direction*x,y,z);
        const panel = (a,b,colour,kind) => face([
          at(a[0],housePlanRecession,a[1]),at(a[0],eaveY,a[1]),
          at(b[0],eaveY,b[1]),at(b[0],housePlanRecession,b[1])
        ],colour,{class:`face ${kind}`});
        const wood = trimColour.value, outer = -2*thickness-8;
        const wing = tiles ? 100 : 55;
        if (tiles) panel([-2*thickness,top-2],[wing,top-8],wood,'roof-verge-cap');
        panel([outer,top+2],[wing,top-4],vergeMetal,'roof-verge-flashing');
        panel([outer,top+2],[outer,top-24],vergeMetal,'roof-verge-flashing');
        panel([wing,top-4],[wing+15,tiles ? tileRise+2 : 8],vergeMetal,'roof-verge-flashing');
      }
    }

    function drawPiers() {
      const pier = (points) => face(points,footingColor,{class:'face pier'});
      const ring = (x,y,z,start,turn,steps) => Array.from({length:steps+1},(_,i) => {
        const angle = start+turn*i/steps;
        return [x+pierRadius*Math.cos(angle),y+pierRadius*Math.sin(angle),z];
      });
      if (iso || plan) {
        const centres = pierColumns.flatMap(x => pierRows.map(y => [x,y]));
        for (const [x,y] of centres) {
          if (plan) {
            pier(ring(x,y,slabBase,0,2*Math.PI,36));
          } else {
            // The near half of the base traces the rounded edge visible beneath the slab.
            const base = ring(x,y,footingBase,Math.atan2(camera[1],camera[0])-Math.PI/2,Math.PI,18);
            const top = base.map(([u,v]) => [u,v,slabBase]);
            for (let i=1;i<base.length;i++) {
              face([base[i-1],base[i],top[i],top[i-1]],footingColor,{class:'pier',style:'stroke:none'});
              line(base[i-1],base[i],'pier');
              line(top[i-1],top[i],'pier');
            }
            line(base[0],top[0],'pier');
            line(base.at(-1),top.at(-1),'pier');
          }
        }
      } else {
        const at = front ? frontAt : sideAt(side === 'left' ? 0 : W);
        for (const u of front ? pierColumns : pierRows) {
          const a = u-pierRadius, b = u+pierRadius;
          pier([at(a,footingBase),at(b,footingBase),at(b,slabBase),at(a,slabBase)]);
        }
      }
    }

    function drawHouseEntry() {
      face([[entryLeft,housePlanRecession,0],[entryRight,housePlanRecession,0],
        [entryRight,entryBack,0],[entryLeft,entryBack,0]],
        '#cbd1ce',{class:'face house-entry-floor'});
      const going = 250, rise = 175, handrailGap = 50;
      for (const [left,right,direction,stepRise,colour] of [
        [entryLeft,entryCentre-handrailGap/2,'up',rise,'#e4ba89'],
        [entryCentre+handrailGap/2,entryRight,'down',-rise,'#d9ab76']
      ]) {
        for (let i=0;i<2;i++) {
          const front = entryBack-i*going, back = front-going, z = (i+1)*stepRise;
          const attrs = {'data-direction':direction,'data-step':i+1};
          face([[left,front,z],[right,front,z],[right,back,z],[left,back,z]],
            colour,{class:'face house-entry-stair',...attrs});
          if (iso) face([[left,front,i*stepRise],[right,front,i*stepRise],[right,front,z],[left,front,z]],
            colour,{class:'face house-entry-riser',...attrs});
        }
      }
    }

    const entryOpening = {start:entryLeft,end:entryRight,bottom:0,top:entryHead};
    const windowsAt = (windows,z) => windows.map(w => ({start:w.left,end:w.right,bottom:z+w.sill,top:z+w.head}));

    function houseSurface(at,bottom,top,colour,cls,holes,{left=houseA,right=houseB,ghost=false} = {}) {
      if (left>=right || bottom>=top) return;
      const rectangle = (a,b,low,high) => {
        if (a>=b) return;
        const points = [at(a,low),at(b,low),at(b,high),at(a,high)];
        face(points,colour,{class:cls,...(iso && {style:'stroke:none'}),...(ghost && {opacity:.5})});
        if (!iso || ghost) return;
        for (const [i,edge] of [low===bottom,b===right,high===top,a===left].entries()) {
          if (edge) line(points[i],points[(i+1)%4],'face');
        }
      };
      if (!iso) {
        rectangle(left,right,bottom,top);
        return;
      }
      const openings = [...holes].sort((a,b) => a.start-b.start);
      const levels = [...new Set([top,bottom,...openings.flatMap(op => [op.top,op.bottom])
        .filter(z => bottom<z && z<top)])].sort((a,b) => b-a);
      for (let i=1;i<levels.length;i++) {
        const low = levels[i], high = levels[i-1];
        let start = left;
        for (const op of openings) {
          if (op.top<=low || op.bottom>=high) continue;
          rectangle(start,Math.min(right,op.start),low,high);
          start = Math.max(start,op.end);
        }
        rectangle(start,right,low,high);
      }
    }

    function drawRearHouseWall() {
      const bounds = {left:Math.max(0,houseA),right:Math.min(W,houseB),ghost:true};
      const top = Math.min(R,houseWallHeight);
      const cls = 'face house-wall-cutaway';
      houseSurface(houseBaseAt,0,Math.min(houseBaseTop,top),houseBaseColor,cls,
        [...windowsAt(basementOpenings,groundLevel),entryOpening],bounds);
      houseSurface(houseAt,Math.max(0,houseBaseTop),top,houseColor,cls,
        [...windowsAt(houseOpenings,0),entryOpening],bounds);
    }

    function drawHouseFacade() {
      const section = (u,d,z) => [u,housePlanRecession-d,z];
      const baseSection = (u,d,z) => [u,-d,z];
      const facade = {start:houseA,end:houseB,top:() => houseWallHeight};
      const upperHoles = windowsAt(houseOpenings,0);
      if (iso) upperHoles.push(entryOpening);
      function houseWindowFace(points, colour, attrs) {
        if (!iso || points.every(p => p[0] <= entryLeft) || points.every(p => p[0] >= entryRight) ||
          points.every(p => p[2] <= 0) || points.every(p => p[2] >= entryHead)) {
          face(points,colour,attrs);
          return;
        }
        const between = clip(clip(points,0,entryLeft,false),0,entryRight,true);
        for (const part of [clip(points,0,entryLeft,true),clip(points,0,entryRight,false),
          clip(between,2,0,true),clip(between,2,entryHead,false)]) {
          if (part.length >= 3 && plane(part)) face(part,colour,attrs);
        }
      }
      if (houseBaseHeight > 0) {
        houseSurface(houseBaseAt,groundLevel,houseBaseTop,houseBaseColor,'face house-concrete-base',
          [...windowsAt(basementOpenings,groundLevel),entryOpening]);
        if (houseBaseRecession > 0) {
          const spans = iso && houseBaseTop >= 0 && houseBaseTop < entryHead
            ? [[houseA,entryLeft],[entryRight,houseB]] : [[houseA,houseB]];
          for (const [left,right] of spans) if (left < right) {
            face([houseBaseAt(left,houseBaseTop),houseBaseAt(right,houseBaseTop),
              houseAt(right,houseBaseTop),houseAt(left,houseBaseTop)],
            '#c5c6b8',{class:'face house-base-reveal'});
          }
          face([houseBaseAt(houseA,groundLevel),houseBaseAt(houseA,houseBaseTop),
            houseAt(houseA,houseBaseTop),houseAt(houseA,groundLevel)],
          '#b9bbb2',{class:'face house-base-return'});
          face([houseBaseAt(houseB,groundLevel),houseAt(houseB,groundLevel),
            houseAt(houseB,houseBaseTop),houseBaseAt(houseB,houseBaseTop)],
          '#b9bbb2',{class:'face house-base-return'});
        }
      }
      houseSurface(houseAt,houseBaseTop,houseWallHeight,houseColor,'face house-facade',
        stripFacade ? [...upperHoles,stripped] : upperHoles);
      houseCladding(houseAt,houseBaseTop,upperHoles);
      if (houseBaseHeight > 0) {
        for (const w of basementOpenings) {
          drawWindow(houseWindowFace,baseSection,{start:w.left,end:w.right,
            bottom:groundLevel+w.sill,top:groundLevel+w.head},facade,
          {key:w.key,pattern:'cross',thickness:145,trim:0,flashing:false});
        }
      }
      for (const w of houseOpenings) {
        drawWindow(houseWindowFace,section,{start:w.left,end:w.right,bottom:w.sill,top:w.head},facade,
          {key:w.key,pattern:'cross',thickness:145,trim:houseTrim,trimColour:'#f5efe1'});
      }
      if (front) note(houseAt(houseA,houseWallHeight),'Existing house',-9,'start');
    }

    function drawSideWallBasementJunction(which) {
      if (!sideElevation || houseBaseRecession <= 0 || houseBaseHeight <= 0 || !visible('cover')) return;
      const x = which === 'left' ? 0 : W;
      const at = (y,z) => [x,y,z];
      const foundationTop = Math.min(0,houseBaseTop);
      const foundationBottom = groundHidden ? slabBase : groundLevel;
      if (foundationTop > foundationBottom) {
        face([
          at(0,foundationBottom),at(housePlanRecession,foundationBottom),
          at(housePlanRecession,foundationTop),at(0,foundationTop)
        ],'#8e9b92',{class:'face side-wall-basement-junction','data-layer':'cover'});
      }
      const wallBottom = Math.max(0,slabBase);
      if (houseBaseTop > wallBottom) {
        face([
          at(0,wallBottom),at(housePlanRecession,wallBottom),
          at(housePlanRecession,houseBaseTop),at(0,houseBaseTop)
        ],wallColour.cover,{class:'face side-wall-basement-junction','data-layer':'cover'});
      }
      line(at(0,foundationBottom),at(0,houseBaseTop),
        'face',{'data-layer':'cover'});
    }

    function doorTrim(at, key, op, wall) {
      const width = latest.trimWidth;
      if (!width) return;
      const {top:wallTop} = wall;
      const start = Math.max(wall.start,op.start-width), end = Math.min(wall.end,op.end+width);
      const high = op.top+width;
      const colour = trimColour.value;
      function board(a,b,base,top) {
        if (b <= a) return;
        const inner = [a,b];
        if (wallTop(a)>top && wallTop(b)<top) {
          inner.splice(1,0,a+(b-a)*(wallTop(a)-top)/(wallTop(a)-wallTop(b)));
        }
        const point = (u,z) => at(u,Math.min(z,wallTop(u)));
        if (Math.min(top,wallTop(a))<=base) return;
        const points = [point(a,base),point(b,base),...inner.reverse().map(u => point(u,top))];
        const normal = plane(points);
        if (normal) doorTrimFaces.push({points,original:points,normal,offset:dot(normal,points[0]),
          attrs:{fill:colour,class:'face opening-trim','data-trim':key,'data-layer':'trim'}});
      }
      board(start,op.start,op.bottom,op.top);
      board(op.end,end,op.bottom,op.top);
      board(start,end,op.top,high);
    }

    function drawWall(section, length, top, op, name) {
      const isSide = name !== 'front';
      const framingStart = isSide ? sideFrameStart(latest) : 0;
      const framingEnd = isSide ? sideFrameEnd(latest) : length;
      const wallStart = shapes.length;
      const boards = cladding[isSide ? 'side' : 'front'];
      for (const [key] of [...wallLayers].reverse()) {
        if (!visible(key) || key === 'trim' || key === 'cavity') continue;
        const [depth] = bands[key];
        const at = (u,z) => section(u,depth,z);
        if (key === 'studs') {
          drawWallFrame((u,d,z) => section(u,depth+d,z),framingStart,framingEnd,top,op,name !== 'door');
          continue;
        }
        const cladding = key === 'cover' || key === 'base';
        const start = isSide ? 0 : Math.min(0,cladding ? outside : depth);
        const end = isSide ? length-(cladding ? outside : depth) : length-start;
        const low = cladding ? -drip : 0;
        const opening = cladding && name === 'door' ? {...op,bottom:low} : op;
        const strip = wallStrip(at,start,end,top,low,[opening],name);
        const high = top(0);
        const paint = (a,b,l,h,fill = wallColour[key],part = 'wall-layer',alpha = 1) =>
          strip(a,b,l,h,fill,part,alpha,key);
        if (cladding || key === 'counter') {
          const shift = cladding && !isSide ? outside : 0;
          for (const [from,to] of cladding ? boards[key] : counterBattenSpans(end)) {
            const a = from+shift, b = to+shift;
            paint(a,b,low,high,wallColour[key],`cladding-${key}`);
            if (!cladding) continue;
            const edge = Math.min(13,(b-a)*.2);
            paint(a,a+edge,low,high,'hsl(var(--cladding-hue) 80% 90%)','cladding-highlight',.62);
            paint(b-edge,b,low,high,'#785938','cladding-return',.40);
            if (key === 'cover') paint(a+(b-a)*.58,a+(b-a)*.63,low,high,'#754e2c','cladding-grain',.14);
            paint(a,b,low,low+12,'#745430','cladding-drip',.5);
          }
        } else if (key === 'nailers') {
          for (let z=0;z<high;z+=600) {
            paint(start,end,z,z+48);
          }
        } else {
          paint(start,end,0,high);
          if (key === 'wind' || key === 'chipboard' || key === 'gypsum') {
            for (let u=1200;u<end;u+=1200) paint(u,u+7,0,high,'#394735','sheet-joint',.30);
          }
        }
      }
      if (!visible('studs') && visible('cavity')) {
        drawWallFrame((u,d,z) => section(u,bands.studs[0]+d,z),framingStart,framingEnd,top,op,name !== 'door');
      }
      if (isSide && stripFacade && baseBoardFace !== 0) {
        const members = shapes.splice(wallStart);
        for (const shape of members) {
          const [tag,points,attrs] = shape;
          if (attrs['data-layer'] === 'studs' || attrs['data-layer'] === 'cavity' ||
              points.every(p => p[1] > Math.max(0,baseBoardFace)) ||
              points.every(p => p[0] < stripped.start || p[0] > stripped.end) ||
              points.every(p => p[2] < stripped.bottom)) {
            shapes.push(shape);
            continue;
          }
          // Below the siding the wall still meets the recessed concrete base.
          const upper = clip(points,2,stripped.bottom,false);
          const fitted = baseBoardFace > 0 ? clip(upper,1,baseBoardFace,false) :
            upper.map(([x,y,z]) => [x,y===0 ? baseBoardFace : y,z]);
          const pieces = [fitted];
          if (points.some(p => p[2] < stripped.bottom)) pieces.push(clip(points,2,stripped.bottom,true));
          for (const part of pieces) if (part.length >= 3 && plane(part)) shapes.push([tag,part,attrs]);
        }
      }
      const outerSection = (u,d,z) => section(u,d+outside,z);
      const at = (u,z) => outerSection(u,0,z);
      const openingWall = {start:isSide ? housePlanRecession : 0,end:length,top};
      if (name === 'door') {
        if (visible('trim')) {
          doorTrim(at,name,op,openingWall);
          drawOpeningHead((points,fill) => face(points.map(point => outerSection(...point)),fill,
            {class:'face window-head','data-door-part':'head-flashing'}),op,openingWall,latest.trimWidth);
        }
        face([at(op.start,0),at(op.end,0),at(op.end,op.top),at(op.start,op.top)],
          'none',{class:'face door-opening'});
      } else {
        if (timberOnly) {
          face([at(op.start,op.bottom),at(op.end,op.bottom),at(op.end,op.top),at(op.start,op.top)],
            'none',{class:'face opening-guide window-opening'});
        } else {
          drawWindow(face,outerSection,op,openingWall,{
            key:name,pattern:windowMuntins[name].value,thickness:T,
            trim:visible('trim') ? latest.trimWidth : 0,trimColour:trimColour.value,traditionalTrim:true
          });
        }
      }
    }

    function planWall(at, end, opening, keyForTrim) {
      const isDoor = keyForTrim === 'door';
      const isFront = keyForTrim === 'front';
      const boards = cladding[isFront ? 'front' : 'side'];
      const framingStart = isFront ? 0 : sideFrameStart(latest);
      const framingEnd = isFront ? end : sideFrameEnd(latest);
      const posts = wallPosts(framingStart,framingEnd,opening);
      function part(key,a,b,d,e) {
        const coreLayer = key === 'studs' || key === 'cavity';
        const isCladding = key === 'cover' || key === 'base';
        const finish = coreLayer ? framingEnd : isFront ? end-Math.min(0,isCladding ? outside : d) : L-(isCladding ? outside : d);
        const x = isDoor ? (d+e)/2 : W-(d+e)/2;
        const contact = isFront ? Math.min(0,isCladding ? outside : d) : coreLayer ? framingStart : stripFacade && x >= stripped.start && x <= stripped.end &&
          (x <= entryLeft || x >= entryRight) ? baseBoardFace : 0;
        if (a === 0) a = Math.min(0,contact);
        for (const [start,stop] of [[contact,opening.start],[opening.end,finish]]) {
          const lo = Math.max(a,start), hi = Math.min(b,stop);
          if (hi > lo) face([at(lo,d),at(hi,d),at(hi,e),at(lo,e)],wallColour[key],
            {class:'cladding-facet wall-plan','data-layer':key});
        }
      }
      for (const [key] of wallLayers) {
        if (!visible(key) || key === 'trim') continue;
        const [d,e] = bands[key];
        if (key === 'cover' || key === 'base' || key === 'counter') {
          const shift = isFront && key !== 'counter' ? outside : 0;
          for (const [a,b] of key === 'counter' ? counterBattenSpans(isFront ? end : L-d) : boards[key]) part(key,a+shift,b+shift,d,e);
        } else if (key === 'studs') {
          for (const [a,b] of posts) part(key,a,b,d,e);
        } else if (key === 'cavity') {
          let a = framingStart;
          for (const [b,c] of posts) {
            part(key,a,b,d,e);
            a = c;
          }
          part(key,a,framingEnd,d,e);
        } else {
          part(key,0,isFront ? end-Math.min(0,d) : L-d,d,e);
        }
      }
      if (visible('trim')) {
        const width = latest.trimWidth;
        for (const [edge,dir] of [[opening.start,-1],[opening.end,1]]) {
          const u = Math.max(keyForTrim === 'front' ? 0 : housePlanRecession,Math.min(end,edge+dir*width));
          if (u !== edge) line(at(edge,outside),at(u,outside),'opening-trim',
            {'data-layer':'trim',stroke:trimColour.value,'stroke-width':2.5});
        }
      }
      if (isDoor || timberOnly) {
        line(at(opening.start,outside+T/2),at(opening.end,outside+T/2),isDoor ? 'door-opening' : 'window-opening',
          {style:'stroke:#9a693c;stroke-width:1.7;stroke-dasharray:4 4'});
        return;
      }
      const {gap,setBack,jamb,rim,glassDepth} = windowProfile(opening,T);
      const l = opening.start+gap, r = opening.end-gap;
      const partWindow = (a,b,d,e,fill,part) => face([at(a,d+outside),at(b,d+outside),at(b,e+outside),at(a,e+outside)],fill,
        {class:`window-detail window-${part}`, 'data-window':keyForTrim, 'data-window-part':part});
      partWindow(l,l+rim,setBack,setBack+jamb,'#ecebe0','frame');
      partWindow(r-rim,r,setBack,setBack+jamb,'#ecebe0','frame');
      partWindow(l+rim,r-rim,setBack,glassDepth,glassColor,'glass');
      const {start,end:sillEnd} = windowSillFlashing(opening,
        {start:keyForTrim === 'front' ? 0 : housePlanRecession,end},T,visible('trim') ? latest.trimWidth : 0);
      partWindow(start,sillEnd,-sillProjection,0,'#aebec1','sill');
    }

    function drawHedge() {
      const points = (profile) => profile.map(([offset,height]) =>
        [0,topHedgeCentre+offset*hedgeHalfDepth,groundLevel+hedgeHeight*height]);
      face(points([
        [-1,0],[-1,.89],[-.97,.95],[-.88,.98],[-.62,.99],[-.4,.98],
        [-.2,1],[.18,1],[.42,.98],[.68,.99],[.89,.97],[.97,.94],[1,.88],[1,0]
      ]),'#617c4d',{class:'face hedge-bush'});
      face(points([
        [-.83,.77],[-.7,.89],[-.38,.93],[-.08,.91],[.22,.95],[.62,.92],[.83,.77],
        [.48,.8],[.13,.77],[-.22,.81],[-.52,.75]
      ]),'#789363',{class:'hedge-highlight'});
    }

    function drawHedgePlanting() {
      const plantScale = 1.2;
      const plant = (centre, profile, colour, kind) => face(
        profile.map(([offset,height]) =>
          [0,topHedgeCentre-hedgeHalfDepth-centre+offset*plantScale,groundLevel+height*plantScale]),
        colour,{class:`hedge-plant ${kind}`});
      for (const [centre,size] of [[200,.85],[460,1]]) {
        for (const [reach,height,colour] of [
          [-170,176,'#416c45'],[-112,267,'#518052'],[-32,310,'#648d52'],
          [84,260,'#527949'],[162,192,'#3f6840']
        ]) {
          plant(centre,[
            [0,0],[reach*.18-10,height*.49],[reach*.45-19,height*.72],
            [reach*.6-16,height*.91],[reach,height],[reach*.78+15,height*.79],
            [reach*.52+18,height*.62],[reach*.27+10,height*.33]
          ].map(([x,z]) => [x*size,z*size]),colour,'fern-frond');
        }
      }
      for (const [centre,height,colour] of [
        [70,156,'#e1bd60'],[110,205,'#c484ad'],[310,170,'#e1bd60'],[365,145,'#b586b8'],[550,196,'#c484ad']
      ]) {
        plant(centre,[[0,0],[-4,height], [4,height],[7,0]],'#496c40','flower-stem');
        plant(centre,[[2,height*.32],[34,height*.55],[18,height*.34]],'#5d894e','flower-leaf');
        plant(centre,Array.from({length:20},(_,i) => {
          const angle = 2*Math.PI*i/20;
          const radius = i%4 === 2 ? 14 : 32;
          return [radius*Math.cos(angle),height+radius*Math.sin(angle)];
        }),colour,'flower-bloom');
      }
    }

    if (!groundHidden && !lookingFromBelow) {
      if (iso || plan) {
        face(grade,'#c5dda6',{class:'ground-plane'});
        face(roofFootprint,'#739c58',{class:'roof-ground-projection'});
        if (iso) propertyLine([gradeLeft,propertyY,groundLevel],[gradeRight,propertyY,groundLevel]);
      } else {
        if (front) line(frontAt(frontGradeLeft,groundLevel),frontAt(frontGradeRight,groundLevel),'ground-line');
        else line([0,0,groundLevel],[0,sideGradeEnd,groundLevel],'ground-line');
        line(roofFootprint[0],roofFootprint[front ? 1 : 3],'roof-ground-projection-edge');
      }
    }
    if (plan) {
      face([ground(gradeLeft,topHedgeCentre-hedgeHalfDepth),
        ground(gradeRight,topHedgeCentre-hedgeHalfDepth),
        ground(gradeRight,topHedgeCentre+hedgeHalfDepth),
        ground(gradeLeft,topHedgeCentre+hedgeHalfDepth)],
      '#617c4d',{class:'face hedge-plan'});
      const houseFace = housePlanRecession;
      const entryVisible = !houseHidden && entryRight > planA && entryLeft < planB && planA < planB;
      const wallSpans = houseHidden ? [] : entryVisible
        ? [[planA,Math.min(planB,entryLeft)],[Math.max(planA,entryRight),planB]]
        : [[planA,planB]];
      face(slab, '#f8f6e8',{class:'slab-plan'});
      for (const [a,b] of [[ground(0,0),ground(0,L)],[ground(0,L),ground(W,L)],[ground(W,L),ground(W,0)]]) {
        line(a,b,'slab-plan-edge');
      }
      const rearSpans = entryVisible
        ? [[0,Math.max(0,Math.min(W,entryLeft))],[Math.max(0,Math.min(W,entryRight)),W]]
        : [[0,W]];
      for (const [start,end] of rearSpans) {
        if (start < end) line(ground(start,0),ground(end,0),'slab-plan-edge',{'data-edge':'rear'});
      }
      for (const [start,end] of wallSpans) {
        if (start < end) face([ground(start,-T),ground(end,-T),
          ground(end,houseFace),ground(start,houseFace)],houseColor,{class:'face house-plan'});
      }
      for (const [kind,inner,outer,colour] of [
        ['base',houseBoardThickness,2*houseBoardThickness,'hsl(var(--cladding-hue) 65% 82%)'],
        ['cover',0,houseBoardThickness,'hsl(var(--cladding-hue) 75% 91%)'],
        ['gap',houseBoardThickness,2*houseBoardThickness,'#000']
      ]) {
        const boards = kind === 'gap' ? houseBoards.base.slice(1).map(([a],i) => [houseBoards.base[i][1],a]) : houseBoards[kind];
        const spans = !stripFacade ? (kind === 'gap' ? [] : wallSpans) :
          kind === 'cover' ? wallSpans.flatMap(([a,b]) => [[a,Math.min(b,stripped.start)],[Math.max(a,stripped.end),b]]) :
          kind === 'gap' ? wallSpans.map(([a,b]) => [Math.max(a,stripped.start),Math.min(b,stripped.end)]) : wallSpans;
        for (const [a,b] of boards) {
          for (const [start,end] of spans) {
            const left = Math.max(start,a), right = Math.min(end,b);
            if (left < right) face([ground(left,houseFace-inner),ground(right,houseFace-inner),
              ground(right,houseFace-outer),ground(left,houseFace-outer)],colour,
            {class:'house-cladding-plan','data-house-layer':kind});
          }
        }
      }
      if (entryVisible) drawHouseEntry();
      if (groundHidden) drawPiers();
      if (groundHidden && (roofTiles || roofFraming)) face(roof,'none',{style:`stroke:${roofPaint}`,'stroke-dasharray':'7 5'});
      planWall((u,d) => ground(d,u),L-T,door,'door');
      planWall((u,d) => ground(W-d,u),L-T,windows.right,'right');
      planWall((u,d) => ground(u,L-d),W,windows.front,'front');
      drawEntryStep();
      if (roofFraming && !roofTiles) {
        drawFrontBearingCap();
        drawRafters();
      }
      shapes.push(['door-leaf', []]);
      if (!houseHidden && planA < planB && !entryVisible) note(ground((planA+planB)/2,(houseFace-T)/2),'Existing house',-7);
    } else {
      if (!houseHidden) {
        if (iso) drawHouseEntry();
        if (behindHouse) drawRearHouseWall();
        else if (iso || front) drawHouseFacade();
      }
      if (groundHidden && !underground) drawPiers();
      if (iso) {
        if (!lookingFromBelow) face(slab,'#cbd0cc',{class:'face slab-top'});
        drawWall(sideSection('right'),L,wallTop,windows.right,'right');
      }
      if (iso || front) {
        if (!iso || camera[1] >= 0 || lookingFromBelow) foundation(frontAt,W,'#aab4aa');
        if (iso && (camera[1] < 0 || lookingFromBelow)) foundation((x,z) => [x,0,z],W,'#aab4aa');
        drawWall(frontSection,W,frontTop,windows.front,'front');
        if (front) {
          const baseline = groundHidden ? (pierColumns.length ? footingBase : slabBase) : groundLevel;
          dimension(frontAt(0,baseline),frontAt(W,baseline),[0,38],mm(W));
        }
      }
      if (iso || !front) {
        if (!iso && !houseHidden) {
          if (houseBaseHeight > 0) {
            line([0,0,groundLevel],[0,0,houseBaseTop],
              'house-concrete-base',{stroke:houseBaseColor,'stroke-width':2.5});
            if (houseBaseRecession > 0) {
              line([0,0,groundLevel],[0,housePlanRecession,groundLevel],
                'house-concrete-base',{stroke:houseBaseColor,'stroke-width':2.5});
              line([0,0,houseBaseTop],[0,housePlanRecession,houseBaseTop],
                'house-base-reveal',{stroke:'#858b81','stroke-width':1.7});
            }
          }
          line([0,housePlanRecession,houseBaseTop],[0,housePlanRecession,houseWallHeight],'face',
            {style:'stroke:#778a7b;stroke-width:1.7;stroke-dasharray:5 4'});
          note([0,housePlanRecession,houseWallHeight],'Existing house',-9);
        }
        foundation(sideAt(iso ? (camera[0] >= 0 ? W : 0) : (side === 'right' ? W : 0)),L,'#8e9b92');
        if (lookingFromBelow) foundation(sideAt(camera[0] >= 0 ? 0 : W),L,'#8e9b92');
        drawWall(sideSection(side),L,wallTop,side === 'left' ? door : windows.right,side === 'left' ? 'door' : 'right');
      }
      if (sideElevation) drawSideWallBasementJunction(side);
      drawEntryStep();
      if (doorVisible) shapes.push(['door-leaf', []]);
      drawRoofAssembly();
      if (roofFrontEdge) drawRafterTails();
      if (roofSideEdge && !iso) drawBargeboards(true);
      if (roofTiles) {
        if (iso || front) face(roof,roofPaint,{class:'face roof-covering'});
        drawRoofCovering();
      }
      if (roofFrontEdge) drawEaveFascia();
      if (roofSideEdge) drawBargeboards(false);
      if (roofFrontEdge) drawEaveFlashing();
      if (roofSideEdge) drawVergeFlashing();
      if (roofTiles) drawStandingFlashing();
      if (roofFrontEdge) {
        drawDownspout();
        drawGutter();
      }
      if (sideElevation) {
        drawHedge();
        drawHedgePlanting();
      }
      if (front) dimension(frontAt(0,0),frontAt(0,H),[-43,0],mm(H));
    }

    if (sideElevation) {
      propertyLine([0,propertyY,groundLevel],[0,propertyY,groundLevel+Math.max(2000,hedgeHeight+250)]);
    } else if (front || (plan && !groundHidden)) {
      propertyLine([roofLeft-gradeMargin,propertyY,groundLevel],[roofRight+gradeMargin,propertyY,groundLevel]);
    }

    const bounds = [...shapes.flatMap(([,points]) => points),...roof];
    if (iso) bounds.push([0,0,slabBase],[W,0,slabBase],[W,L,slabBase],[0,L,slabBase]);
    if (iso || plan) bounds.push(...grade);
    else if (front) bounds.push(frontAt(frontGradeLeft,groundLevel),frontAt(frontGradeRight,groundLevel));
    else bounds.push([0,sideGradeEnd,groundLevel]);
    if (!plan && pierColumns.length) bounds.push([0,0,footingBase],[W,L,footingBase],[0,L,footingBase]);
    if (doorVisible) {
      for (let i=0;i<=24;i++) {
        for (const distance of [0,doorWidth]) for (const depth of [0,doorThickness]) {
          for (const height of [0,doorHeight]) bounds.push(doorPoint(i*Math.PI/48,distance,depth,height));
        }
      }
    }
    const defaultRaw = ([x,y,z]) => [.866*(x+y),.33*(y-x)-z];
    const fitBounds = iso ? [
      ...grade, ...roof, [houseA,housePlanRecession,houseWallHeight],
      [houseB,housePlanRecession,houseWallHeight], [0,0,footingBase], [W,L,footingBase]
    ] : bounds;
    const unscaled = fitBounds.map(iso ? defaultRaw : raw);
    const xs = unscaled.map(([x]) => x), ys = unscaled.map(([,y]) => y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const fitCentre = iso ? defaultRaw(cameraTarget) : [(minX+maxX)/2,(minY+maxY)/2];
    const scale = iso
      ? Math.min(310/Math.max(1,Math.abs(minX-fitCentre[0]),Math.abs(maxX-fitCentre[0])),
        187.5/Math.max(1,Math.abs(minY-fitCentre[1]),Math.abs(maxY-fitCentre[1])))
      : Math.min(620/Math.max(1,maxX-minX), 375/Math.max(1,maxY-minY));
    const projectedCentre = iso ? raw(cameraTarget) : fitCentre;
    const project = (point) => {
      const [x,y] = raw(point);
      return [410 + (x-projectedCentre[0])*scale, 246 + (y-projectedCentre[1])*scale];
    };
    const facePoints = iso ? new WeakMap() : null;
    if (iso) {
      projectOrbitFocus = point => orbitProjection(cameraAngle)(subtract(point,cameraTarget)).map(value => value*scale);
      pickOrbitFocus = () => {
        const x = ((viewCentre.x-zoomX-panX)/zoom-410)/scale/(.866*Math.SQRT2);
        const y = ((viewCentre.y-zoomY-panY)/zoom-246)/scale*Math.cos(defaultCamera.elevation);
        // Start on the plane through the porch centre, then intersect the frontmost rendered face.
        const origin = [cameraTarget[0]+x*cosA-y*sinE*sinA,
          cameraTarget[1]+x*sinA+y*sinE*cosA,cameraTarget[2]-y*cosE];
        const point = new DOMPoint((viewCentre.x-zoomX-panX)/zoom,(viewCentre.y-zoomY-panY)/zoom);
        for (const polygon of [...layer.querySelectorAll('polygon')].reverse()) {
          const points = facePoints.get(polygon);
          if (!points || !polygon.isPointInFill(point)) continue;
          const normal = plane(points);
          if (!normal) continue;
          const incidence = dot(normal,camera);
          if (Math.abs(incidence) <= epsilon) continue;
          const distance = dot(normal,subtract(points[0],origin))/incidence;
          return origin.map((value,i) => value+distance*camera[i]);
        }
        return origin;
      };
    }
    const ns = 'http://www.w3.org/2000/svg';
    const group = document.createDocumentFragment();
    const layer = document.createElementNS(ns,'g');
    layer.setAttribute('class','drawing-layer');
    function node(tag, attrs, text, parent = layer) {
      const el = document.createElementNS(ns,tag);
      for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
      if (text !== undefined) el.textContent = text;
      parent.append(el);
      return el;
    }
    function stroke(a,b,attrs,parent = layer) {
      node('line',{ x1:a[0],y1:a[1],x2:b[0],y2:b[1],...attrs },undefined,parent);
    }
    function measurementSpecs(section) {
      if (houseHidden && section?.startsWith('house')) return [];
      const m = (key,label,a,b,visible = true,value = latest[key],gap = [0,-12]) =>
        ({key,label,a,b,visible,value,gap,vertical:a[2] !== b[2] && a[0] === b[0] && a[1] === b[1]});
      const left = view === 'left', right = view === 'right';
      const onFacade = iso || front;
      const x = pierColumns[0], y = pierRows[pierRows.length-1];
      switch (section) {
        case 'slab': return [
          m('width','Slab width',[0,L,0],[W,L,0],iso||front||plan, W,[0,16]),
          m('length','Slab length',[0,0,0],[0,L,0],!front,L,plan?[-15,0]:[0,28]),
          m('slabHeight','Slab height',[0,L,groundLevel],[0,L,0],!plan,slabHeight,[-16,0]),
          m('slabDepth','Slab depth',[0,L,groundLevel],[0,L,slabBase],!plan,slabDepth,[16,0]),
          m('drip','Drip',[W,L,0],[W,L,-drip],!plan,drip,[16,0])
        ];
        case 'footings': return !pierColumns.length ? [] : [
          m('footingDiameter','Pier diameter',front||plan ? [x-pierRadius,y,slabBase] : [x,y-pierRadius,slabBase],
            front||plan ? [x+pierRadius,y,slabBase] : [x,y+pierRadius,slabBase],groundHidden),
          m('footingDepth','Pier depth',[x,y,footingBase],[x,y,slabBase],groundHidden&&!plan,footingDepth,[-12,0])
        ];
        case 'door': return [
          m('doorWidth','Door width',[0,door.start,0],[0,door.end,0],doorVisible),
          m('doorHeight','Door height',[0,door.start,0],[0,door.start,door.top],iso||left,doorHeight,[-14,0]),
          m('doorThickness','Leaf thickness',[0,hingeY,door.top],[doorThickness,hingeY,door.top],plan||iso,doorThickness),
          m('offset','Offset from house',[0,housePlanRecession,0],[0,door.start,0],doorVisible,offset,[0,12]),
          m('trimWidth','Trim width',[0,door.start-latest.trimWidth,door.top/2],[0,door.start,door.top/2],
            visible('trim')&&(iso||left)&&latest.trimWidth<=door.start)
        ];
        case 'front':
        case 'right': {
          const w = windows[section], isFront = section === 'front';
          const at = isFront ? frontAt : sideAt(W);
          const usable = isFront ? onFacade : right;
          return [
            m(section+'Width','Window width',at(w.start,w.top),at(w.end,w.top),usable||plan),
            m(section+'Height','Window height',at(w.start,w.bottom),at(w.start,w.top),usable,undefined,[-14,0]),
            m(section+'Bottom','Bottom clearance',at(w.end,0),at(w.end,w.bottom),usable,w.bottom,[12,0]),
            m(section+'Left','Left clearance',at(isFront ? T : L-T,w.bottom),at(isFront ? w.start : w.end,w.bottom),usable||plan,latest[section+'Left'],[0,12]),
            m('trimWidth','Trim width',at(w.start-latest.trimWidth,(w.bottom+w.top)/2),
              at(w.start,(w.bottom+w.top)/2),visible('trim')&&usable&&latest.trimWidth<=w.start)
          ];
        }
        case 'trims': return measurementSpecs(left ? 'door' : right ? 'right' : 'front').filter(spec => spec.key === 'trimWidth');
        case 'walls': {
          return [
            m('frontWallHeight','Front wall height',[0,L,0],[0,L,H],!plan,H,[-25,0])
          ];
        }
        case 'studs': {
          const w = windows.front;
          const posts = wallPosts(0,W,w).filter(([a,b]) => a< w.start || b>w.end);
          const pair = posts.findIndex(([a,b],i) => i>0 &&
            Math.abs((a+b-posts[i-1][0]-posts[i-1][1])/2-studSpacing)<.001);
          const centre = ([a,b]) => (a+b)/2;
          const p = posts[0] || [0,studWidth], z = H*.4;
          const exposed = visible('studs')&&(plan||onFacade&&!['cover','base','wind','exterior'].some(visible));
          const at = (u,z) => frontSection(u,bands.studs[0],z);
          return [
            m('studSpacing','Stud centres',at(pair>0?centre(posts[pair-1]):0,z),
              at(pair>0?centre(posts[pair]):studSpacing,z),exposed&&pair>0),
            m('studWidth','Stud width',at(p[0],z),at(p[1],z),exposed&&p[1]-p[0]===studWidth),
            m('studDepth','Stud depth',at(p[0],z),frontSection(p[0],bands.studs[1],z),exposed&&!front)
          ];
        }
        case 'roof': return [
          { key:'pitch',label:'Roof pitch',value:pitch,angle:true },
          m('frontOverhang','Front overhang',[0,L,E+roofDepth],[0,L+F,E+roofDepth],!front),
          m('doorSideOverhang','Door-side overhang',[0,L,E+roofDepth],[roofLeft,L,E+roofDepth],onFacade||plan),
          m('rightOverhang','Right side overhang',[W,L,E+roofDepth],[roofRight,L,E+roofDepth],onFacade||plan),
          m('rightOverhang','Opposite overhang',[W,L,E+roofDepth],[roofRight,L,E+roofDepth],onFacade||plan,rightOverhang),
          m('flashingHeight','Standing flashing height',[roofLeft,housePlanRecession,flashing.bottom],[roofLeft,housePlanRecession,flashing.top],
            roofTiles&&!plan,latest.flashingHeight,[-12,0])
        ];
        case 'roofTiles': {
          const y = L+F, x = roofLeft, z = E+roofDepth;
          return [
            m('tileWidth','Tile covering width',[x,y,z],[x+tileWidth,y,z],roofTiles&&material==='tiles'&&onFacade&&tileWidth<=roofWidth),
            m('tileLength','Exposed tile length',[x,y,z],[x,y-tileRun,z+slope*tileRun],roofTiles&&material==='tiles'&&(iso||left||right)&&tileRun<=y-housePlanRecession),
            m('tileRise','Profile rise',[x+tileWidth/(2*tileSystems[tileWidth].waves),y,z],[x+tileWidth/(2*tileSystems[tileWidth].waves),y,z+tileRise],
              roofTiles&&material==='tiles'&&!plan&&tileWidth/2<=roofWidth,tileRise,[8,0])
          ];
        }
        case 'rafters': {
          const [a,b] = frame.rafters.filter(({kind}) => kind !== 'fly-rafter');
          const c = a.x+rafterWidth/2, d = b.x+rafterWidth/2, z = E+assembly.rafters;
          const visible = roofFraming&&(onFacade||plan);
          const perpendicular = rafterDepth/Math.hypot(1,slope);
          const startY = (housePlanRecession+L+F)/2, startZ = wallTop(startY);
          return [
            m('rafterSpacing','Main rafter centres',[c,L+F,z],[d,L+F,z],visible,d-c),
            m('rafterWidth','Rafter width',[roofLeft,L+F,z],[roofLeft+rafterWidth,L+F,z],visible),
            m('rafterDepth','Rafter depth',[roofLeft,startY,startZ],
              [roofLeft,startY+slope*perpendicular,startZ+perpendicular],roofFraming&&(left||right),rafterDepth)
          ];
        }
        case 'housePosition': return [
          m('slabOriginOffset','Origin to slab left edge',houseAt(-slabOriginOffset,slabBase),houseAt(0,slabBase),
            onFacade,slabOriginOffset,[0,20])
        ];
        case 'houseWall': return [
          m('houseWallLeft','Wall left edge from origin',houseAt(-slabOriginOffset,slabBase),houseAt(houseA,slabBase),
            onFacade,latest.houseWallLeft,[0,20]),
          m('houseWallWidth','House wall width',houseAt(houseA,houseWallHeight),houseAt(houseB,houseWallHeight),onFacade),
          m('houseWallHeight','House wall height',houseAt(houseB,groundLevel),houseAt(houseB,houseWallHeight),onFacade,houseHeightAboveGround,[15,0]),
          m('houseBaseHeight','Concrete base height',houseBaseAt(houseA,groundLevel),
            houseBaseAt(houseA,houseBaseTop),onFacade,houseBaseHeight,[-15,0]),
          m('houseBaseBoardWidth','House base-board width',
            ...houseBoards.base[0].map(x => houseAt(x,houseBaseTop)),onFacade),
          m('houseCoverBoardWidth','House cover-board width',
            ...houseBoards.cover[0].map(x => houseAt(x,houseBaseTop)),onFacade)
        ];
        case 'houseEntry': {
          const centre = houseEntryOffset-slabOriginOffset;
          const left = centre-houseEntryWidth/2, right = centre+houseEntryWidth/2;
          const face = housePlanRecession;
          return [
            m('houseEntryWidth','Entry width',ground(left,face-houseEntryDepth),ground(right,face-houseEntryDepth),plan),
            m('houseEntryDepth','Entry depth',ground(left,face),ground(left,face-houseEntryDepth),plan,houseEntryDepth,[-15,0]),
            m('houseEntryOffset','Entry centre from origin',ground(-slabOriginOffset,face),ground(centre,face),plan)
          ];
        }
        case 'hedge': return [
          m('hedgeDistance','Distance from house',[0,housePlanRecession,groundLevel],
            [0,topHedgeCentre,groundLevel],sideElevation||plan,hedgeDistance,
            plan?[-15,0]:[0,17]),
          m('hedgeHeight','Hedge height',[0,topHedgeCentre,groundLevel],
            [0,topHedgeCentre,groundLevel+hedgeHeight],sideElevation,hedgeHeight,side==='left'?[20,0]:[-20,0])
        ];
        case 'propertyLine': return [
          m('propertyLineDistance','Property line from house',[0,housePlanRecession,groundLevel],
            [0,propertyY,groundLevel],sideElevation||plan,propertyLineDistance,plan?[-15,0]:[0,17])
        ];
        default: {
          const windowReference = latest.houseLeftWidth-slabOriginOffset;
          const basement = basementOpenings.find(w => w.key===section);
          if (basement) {
            const sill = groundLevel+basement.sill, head = groundLevel+basement.head;
            return [
              m(section+'Width','Window width',houseBaseAt(basement.left,head),houseBaseAt(basement.right,head),onFacade),
              m(section+'Height','Window height',houseBaseAt(basement.left,sill),houseBaseAt(basement.left,head),onFacade,undefined,[-12,0]),
              m(section+'Offset','Left edge from window reference',houseBaseAt(windowReference,sill),houseBaseAt(basement.left,sill),onFacade,undefined,[0,13]),
              m(section+'Sill','Sill height',houseBaseAt(basement.right,groundLevel),houseBaseAt(basement.right,sill),onFacade,undefined,[13,0])
            ];
          }
          const w = houseOpenings.find(w => w.key===section);
          if (!w) return [];
          const offsetKey = section === 'houseRight' ? 'houseWindowGap' : section+'Offset';
          return [
            m(section+'Width','Window width',houseAt(w.left,w.head),houseAt(w.right,w.head),onFacade),
            m(section+'Height','Window height',houseAt(w.left,w.sill),houseAt(w.left,w.head),onFacade,undefined,[-12,0]),
            ...(section !== 'houseLeft' ? [m(offsetKey,'Left edge from window reference',
              houseAt(windowReference,w.sill),houseAt(w.left,w.sill),onFacade,undefined,[0,13])] : []),
            m(section+'Sill','Sill height',houseAt(w.right,groundLevel),houseAt(w.right,w.sill),onFacade,undefined,[13,0])
          ];
        }
      }
    }

    function drawMeasurements() {
      svg.querySelector('.measurement-guides')?.remove();
      if (!guideTimer) return;
      const specs = measurementSpecs(guideSection).filter(spec => !guideField || spec.key === guideField);
      if (!specs.length) return;
      const overlay = node('g',{class:'measurement-guides','aria-hidden':'true'},undefined,svg);
      const guide = (tag,attrs,text) => node(tag,attrs,text,overlay);
      const panel = {x:12,y:12,width:222,height:32+specs.length*24,rx:8};
      function guidePath(d, opacity = 1) {
        guide('path',{class:'guide-halo',d,opacity});
        guide('path',{class:'guide-arrow',d,opacity});
      }
      function arrow([x,y],[u,v]) {
        const n = Math.hypot(u-x,v-y);
        const dx = (u-x)/n, dy = (v-y)/n;
        const tip = (a,b,dir) => `M${a+dx*dir*5-dy*3},${b+dy*dir*5+dx*3} L${a},${b} L${a+dx*dir*5+dy*3},${b+dy*dir*5-dx*3}`;
        guidePath(`M${x},${y} L${u},${v} ${tip(x,y,1)} ${tip(u,v,-1)}`);
      }
      function badge(x,y,i) {
        guide('circle',{cx:x,cy:y,r:8,class:'guide-badge'});
        guide('text',{x,y,class:'guide-number'},i+1);
      }
      const rows = specs.map((spec,i) => {
        if (!spec.visible) return {spec,i,inset:true};
        const zoomPoint = ([x,y]) => [x*zoom+zoomX+panX,y*zoom+zoomY+panY];
        const a = zoomPoint(project(spec.a)), b = zoomPoint(project(spec.b));
        const p = a.map((v,j) => v+spec.gap[j]), q = b.map((v,j) => v+spec.gap[j]);
        const d = Math.hypot(q[0]-p[0],q[1]-p[1]);
        const overlapsPanel = Math.min(p[0],q[0])-9 < panel.x+panel.width &&
          Math.min(p[1],q[1])-9 < panel.y+panel.height;
        if (d<17 || overlapsPanel || [p,q].some(([x,y]) => x<12||x>808||y<12||y>513)) return {spec,i,inset:true};
        guidePath(`M${a.join(',')} L${p.join(',')} M${b.join(',')} L${q.join(',')}`,.45);
        arrow(p,q);
        badge((p[0]+q[0])/2,(p[1]+q[1])/2,i);
        return {spec,i,inset:false};
      });
      guide('rect',{...panel,class:'guide-panel'});
      guide('text',{x:25,y:33,class:'guide-key guide-title'},rows.some(row=>row.inset) ? 'Measurements · inset as needed' : 'Measurements');
      rows.forEach(({spec,i,inset}) => {
        const y = 53+i*24;
        if (!inset) badge(30,y-4,i);
        else if (spec.angle) {
          guidePath(`M18,${y+4} H47 M18,${y+4} L44,${y-11} M31,${y+4} A13,13 0 0 0 29,${y-3}`);
        } else if (spec.value === 0) {
          guide('circle',{cx:32,cy:y-4,r:3,class:'guide-badge'});
        } else if (spec.vertical || spec.key==='rafterDepth') arrow([32,y-12],[32,y+4]);
        else arrow([20,y-4],[44,y-4]);
        guide('text',{x:54,y,class:'guide-key'},`${spec.label}: ${spec.angle ? `${fmt(spec.value)}\u00b0` : mm(spec.value)}`);
      });
    }
    function drawDoorLeaf() {
      if (plan) {
        const path = swingArc.map((p,i) => `${i ? 'L' : 'M'}${project(p).join(',')}`).join(' ');
        node('path',{d:path,fill:'none',stroke:'#9a693c','stroke-dasharray':'4 4'});
      }
      const leafAttrs = {class:'door-leaf',opacity:timberOnly && !plan ? '.5' : '1',
        'data-thickness':doorThickness,'data-door-window':doorWindow.value};
      const leaf = iso ? null : node('g',leafAttrs);
      const w = doorWidth, h = doorHeight, d = doorThickness;
      const surfaces = [
        {name:'outer',normal:[0,-1,0],points:[[0,0,0],[w,0,0],[w,0,h],[0,0,h]],colour:'#f5ead7',depth:0},
        {name:'inner',normal:[0,1,0],points:[[0,d,0],[w,d,0],[w,d,h],[0,d,h]],colour:'#e7d8bd',depth:d},
        {name:'hinge',normal:[-1,0,0],points:[[0,0,0],[0,d,0],[0,d,h],[0,0,h]],colour:'#365b4b'},
        {name:'latch',normal:[1,0,0],points:[[w,0,0],[w,d,0],[w,d,h],[w,0,h]],colour:'#294c3d'},
        {name:'top',normal:[0,0,1],points:[[0,0,h],[w,0,h],[w,d,h],[0,d,h]],colour:'#64816d'},
        {name:'bottom',normal:[0,0,-1],points:[[0,0,0],[w,0,0],[w,d,0],[0,d,0]],colour:'#294c3d'}
      ];
      const inset = Math.min(42,w*.15,h*.12);
      for (const surface of surfaces) {
        const polygon = (points,fill,part) => ({
          points, attrs:{fill,class:'face','vector-effect':'non-scaling-stroke',
            'data-door-face':surface.name,...(part && {'data-door-part':part})}
        });
        surface.parts = [polygon(surface.points,surface.colour)];
        if (surface.depth === undefined) continue;
        const rect = (a,b,low,high,fill,part) => polygon([
          [a,surface.depth,low],[b,surface.depth,low],[b,surface.depth,high],[a,surface.depth,high]
        ],fill,part);
        surface.parts.push(rect(inset,w-inset,inset,h-inset,'#3d6052'));
        const rim = 22;
        if (doorWindow.value === 'half-circle') {
          const centre = w/2, radius = w*.3, base = h*.85-radius;
          const arch = (r,apron = 0) => [
            ...Array.from({length:25},(_,i) => [
              centre+r*Math.cos(i*Math.PI/24),surface.depth,base+r*Math.sin(i*Math.PI/24)
            ]),
            ...(apron ? [[centre-r,surface.depth,base-apron],[centre+r,surface.depth,base-apron]] : [])
          ];
          surface.parts.push(polygon(arch(radius+rim,rim),surface.colour,'glazing-frame'),
            polygon(arch(radius),glassColor,'glass'));
          const half = 6, reach = Math.sqrt(radius*radius-half*half);
          for (const angle of [Math.PI/4,Math.PI/2,3*Math.PI/4]) {
            const sin = Math.sin(angle), cos = Math.cos(angle);
            surface.parts.push(polygon([
              [centre-half/sin,surface.depth,base],[centre+half/sin,surface.depth,base],
              [centre+cos*reach+sin*half,surface.depth,base+sin*reach-cos*half],
              [centre+cos*reach-sin*half,surface.depth,base+sin*reach+cos*half]
            ],surface.colour,'muntin'));
          }
        } else if (doorWindow.value !== 'none') {
          const narrow = doorWindow.value === 'vertical';
          const a = w*(narrow ? .66 : .2), b = w*(narrow ? .82 : .8);
          const low = h*(narrow ? .52 : .5), high = h*.85;
          surface.parts.push(rect(a-rim,b+rim,low-rim,high+rim,surface.colour,'glazing-frame'),
            rect(a,b,low,high,glassColor,'glass'));
        }
        surface.parts.push(rect(w*.76,w*.87,h*.425,h*.435,'#edf8f7','handle'));
      }
      const eye = plan ? [0,0,1] : iso ? camera : [-1,0,0];
      const tree = depthTree(iso ? [...scene,...doorTrimFaces] : doorTrimFaces,eye);
      const parent = iso ? geometry : leaf;
      visitDepthTree(tree,[],eye,part => {
        const previous = parent.lastChild;
        drawShape(part.tag || 'polygon',part.points,part.attrs,part.original,parent);
        part.anchor = previous ? previous.nextSibling : parent.firstChild;
      });
      let doorGroups = [];
      paintDoor = () => {
        const sin = Math.sin(doorAngle), cos = Math.cos(doorAngle), direction = rtl ? -1 : 1;
        const polygons = [];
        for (const surface of surfaces) {
          const [u,d,z] = surface.normal;
          const normal = [-sin*u+cos*d,direction*(cos*u+sin*d),z];
          if (dot(normal,eye)<=epsilon) continue;
          for (const part of surface.parts) {
            const points = part.points.map(([u,d,z]) => doorPoint(doorAngle,u,d,z));
            polygons.push({points,original:points,normal,offset:dot(normal,points[0]),attrs:part.attrs,door:true});
          }
        }
        for (const group of doorGroups) group.remove();
        doorGroups = [];
        let doorGroup;
        visitDepthTree(tree,polygons,eye,part => {
          if (part.door) {
            if (!doorGroup) {
              doorGroup = node('g',iso ? leafAttrs : {},undefined,parent);
              doorGroups.push(doorGroup);
            }
            drawShape('polygon',part.points,part.attrs,part.original,doorGroup);
          } else if (doorGroup && part.anchor) {
            parent.insertBefore(doorGroup,part.anchor);
            doorGroup = undefined;
          }
        });
        if (zoom !== 1 && parent.isConnected) doorGroups.forEach(preserveZoomStrokes);
      };
      paintDoor();
    }
    function drawShape(tag,points,attrs,original,parent = layer) {
      const polygon = points.map(project);
      const coords = polygon.map(p => p.join(',')).join(' ');
      if (tag === 'line') {
        stroke(...polygon,attrs,parent);
        return;
      }
      function polygonNode(style) {
        const element = node(tag,{points:coords,...attrs,...style},undefined,parent);
        if (facePoints && attrs.fill !== 'none') facePoints.set(element,original ?? points);
      }
      if (!original || points === original) {
        polygonNode();
        return;
      }
      if (attrs.fill!=='none') polygonNode({style:`${attrs.style || ''};stroke:none`});
      if (attrs.style === 'stroke:none' || attrs.class.includes('cladding-facet') || attrs.class.includes('tile-facet')) return;
      const edges = original.map((p,i) => [p,subtract(original[(i+1)%original.length],p)]);
      for (let i=0;i<points.length;i++) {
        const j=(i+1)%points.length;
        const onEdge = edges.some(([p,d]) => {
          const tolerance=epsilon*Math.hypot(...d);
          return tolerance>0 && [points[i],points[j]].every(q => Math.hypot(...cross(subtract(q,p),d))<=tolerance);
        });
        if (onEdge) stroke(polygon[i],polygon[j],attrs,parent);
      }
    }
    const names = { '3d':'3D porch sketch', front:'Front elevation', left:'Left elevation', right:'Right elevation', plan:'Top view' };
    node('title',{id:'drawing-title'},timberOnly ? `${names[view]} — wall timber` : names[view],group);
    paintDoor = undefined;
    doorButton.disabled = !doorVisible;
    doorButton.title = doorVisible ? 'Preview the outward door swing' : 'Available in 3D, Left, and Top view';
    const scene = [];
    const geometry = iso ? node('g',{class:'scene-geometry'}) : null;
    for (const [tag,points,attrs] of shapes) {
      if (!iso) {
        if (tag === 'door-leaf') drawDoorLeaf();
        else drawShape(tag,points,attrs);
        continue;
      }
      if (tag === 'door-leaf') continue;
      if (tag === 'polygon') {
        const normal = plane(points);
        if (!normal) continue;
        const offset = dot(normal,points[0]);
        const faces = points.every(p => Math.abs(dot(normal,p)-offset)<=epsilon) ? [points] :
          points.slice(2).map((p,i) => [points[0],points[i+1],p]);
        for (const piece of faces) {
          const n = piece === points ? normal : plane(piece);
          if (!n) continue;
          let area = 0;
          for (let i=1;i<piece.length-1;i++) {
            area += dot(n,cross(subtract(piece[i],piece[0]),subtract(piece[i+1],piece[0])));
          }
          scene.push({tag,points:piece,original:points,attrs,normal:n,area:Math.abs(area),offset:dot(n,piece[0])});
        }
      } else {
        for (let i=1;i<points.length;i++) {
          const a = points[i-1], b = points[i], direction = subtract(b,a);
          const n = cross(direction,cross(camera,direction)), length = Math.hypot(...n);
          if (length <= epsilon) continue;
          const normal = n.map(value => value/length);
          scene.push({tag:'line',points:[a,b],attrs,normal,offset:dot(normal,a)});
        }
      }
    }
    if (iso) drawDoorLeaf();
    for (const {a,b,gap,text} of dims) {
      const p=project(a), q=project(b);
      const u=[p[0]+gap[0],p[1]+gap[1]], v=[q[0]+gap[0],q[1]+gap[1]];
      const attrs={class:'dim'};
      stroke(p,u,attrs); stroke(q,v,attrs); stroke(u,v,attrs);
      for (const [x,y] of [u,v]) stroke([x-4,y+4],[x+4,y-4],attrs);
      node('text',{x:(u[0]+v[0])/2,y:(u[1]+v[1])/2+(gap[0]?5:21),
        'text-anchor':gap[0]<0?'end':'middle',class:'dimension'},text);
    }
    for (const {at,text,dy,anchor} of labels) {
      const [x,y]=project(at);
      node('text',{x,y:y+dy,'text-anchor':anchor,class:'annotation'},text);
    }
    group.append(layer);
    if (iso) {
      const axis = node('g',{'class':'camera-axes','aria-hidden':'true'},undefined,group);
      const origin = [765,465];
      for (const [label,vector,colour] of [
        ['X',[-1,0,0],'#b04b44'],['Y',[0,1,0],'#438653'],['Z',[0,0,1],'#366ba4']
      ]) {
        const [x,y] = raw(vector);
        const end = [origin[0]+x*30,origin[1]+y*30];
        stroke(origin,end,{stroke:colour,'stroke-width':2.5},axis);
        node('text',{x:end[0],y:end[1]-4,fill:colour,'text-anchor':'middle',
          'font-size':13,'font-weight':'bold'},label,axis);
      }
    }
    drawingLayer = layer;
    svg.dataset.orbit = String(iso);
    svg.replaceChildren(group);
    applyZoom();
    paintMeasurements = drawMeasurements;
    paintMeasurements();
    groundButton.textContent = groundHidden ? 'Show ground' : 'Hide ground';
    houseButton.textContent = houseHidden ? 'Show house' : 'Hide house';
    const framingNotes = [];
    if (visible('studs') && !visible('cover') && !visible('base')) framingNotes.push(`Studs: ${fmt(studWidth)} × ${mm(studDepth)} at ${mm(studSpacing)} centres.`);
    if (roofFraming && !roofTiles) framingNotes.push(`Main rafters: ${fmt(rafterWidth)} × ${mm(rafterDepth)} at ${mm(frame.mainSpacing)} centres (${mm(rafterSpacing)} maximum).`);
    $('framing-summary').hidden = !framingNotes.length;
    $('framing-summary').textContent = [...framingNotes,'Framing is schematic; member sizes and spans are not structurally verified.'].join(' ');
    if (persist && persistenceEnabled && settingsValid && parameterTimer === undefined) persistSettings();
  }

  form.addEventListener('toggle', () => {
    const focused = document.activeElement;
    if (fields[focused.id] === focused && focused.closest('.parameter-group')?.open &&
      focused.closest('.parameter-section')?.open) return;
    const section = activeSection();
    if (section !== guideSection) {
      guideSection = section;
      showMeasurements();
    }
  },true);
  form.addEventListener('focusin', ({target}) => {
    if (fields[target.id] === target) {
      guideSection = target.closest('tr[data-window]')?.dataset.window || activeSection();
      showMeasurements(target.id);
    }
  });
  function editParameter({target}) {
    persistenceEnabled = true;
    if (target === doorHanding && doorOpen) setDoor(false,false);
    if (target === fields.studWidth || target === fields.rafterWidth) syncTimberSizes();
    if (target === fields.width) fitRightOverhang();
    if (target === fields.drip) syncSlabHeightMin();
    if (parameterTimer === undefined) parameterTimer = setTimeout(flushParameterUpdate,500);
    if (fields[target.id] === target) showMeasurements(target.id,false);
  }
  form.addEventListener('input', editParameter);
  form.addEventListener('change', event => {
    if (event.target instanceof HTMLSelectElement) editParameter(event);
  });
  window.addEventListener('pagehide', flushParameterUpdate);
  form.addEventListener('submit', (event) => event.preventDefault());
  exportButton.addEventListener('click', () => {
    flushParameterUpdate();
    storageStatus.textContent = settingsValid
      ? downloadSettings(settingsSnapshot())
      : 'Correct the highlighted settings before exporting.';
  });
  const resetDialog = $('reset-dialog'), resetStatus = $('reset-status');
  let escapePresses = [];
  window.addEventListener('blur', () => { escapePresses = []; });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.key !== 'Escape' ||
      event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      escapePresses = [];
      return;
    }
    if (event.repeat) return;
    if (resetDialog.open) {
      event.preventDefault();
      resetDialog.close();
      return;
    }
    if (document.querySelector('dialog[open]')) {
      escapePresses = [];
      return;
    }
    escapePresses = escapePresses.filter(time => event.timeStamp-time < 1000);
    escapePresses.push(event.timeStamp);
    if (escapePresses.length !== 3) return;
    escapePresses = [];
    event.preventDefault();
    resetStatus.textContent = '';
    resetDialog.showModal();
  });
  $('cancel-reset').addEventListener('click', () => resetDialog.close());
  $('confirm-reset').addEventListener('click', () => {
    resetStatus.textContent = clearLocalConfiguration();
    if (resetStatus.textContent) return;
    clearTimeout(parameterTimer);
    parameterTimer = undefined;
    persistenceEnabled = false;
    window.location.reload();
  });
  const tabs = [...document.querySelectorAll('[data-view]')];
  function resetParameters() {
    for (const input of Object.values(fields)) input.value = input.dataset.initial;
    syncTimberSizes();
    fields.studDepth.value = fields.studDepth.dataset.initial;
    fields.rafterDepth.value = fields.rafterDepth.dataset.initial;
    trimColour.value = trimColour.defaultValue;
    for (const input of Object.values(windowMuntins)) input.value = [...input.options].find(option => option.defaultSelected).value;
    for (const input of Object.values(houseWindowPresence)) input.checked = input.defaultChecked;
    footingLayout.value = [...footingLayout.options].find(option => option.defaultSelected).value;
    for (const [key,,,checked = true] of wallLayers) wallVisibility[key] = checked;
    syncWallInputs();
    applyRoofPreset('tiles');
    roofMaterial.value = [...roofMaterial.options].find(option => option.defaultSelected).value;
    roofFinish.value = [...roofFinish.options].find(option => option.defaultSelected).value;
    groundHidden = false;
    houseHidden = false;
    cameraAngle = { ...defaultCamera };
    view = '3d';
    for (const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.view === view));
    clearTimeout(guideTimer);
    guideTimer = undefined;
    doorHanding.selectedIndex = 0;
    doorWindow.value = [...doorWindow.options].find(option => option.defaultSelected).value;
    setDoor(false,false);
  }
  function fadePreviousView() {
    const stage = svg.parentElement;
    stage.querySelector('.camera-transition')?.remove();
    const previous = svg.cloneNode(true);
    previous.removeAttribute('id');
    previous.removeAttribute('tabindex');
    previous.setAttribute('aria-hidden','true');
    previous.classList.add('camera-transition');
    for (const element of previous.querySelectorAll('[id]')) element.removeAttribute('id');
    stage.append(previous);
    const animation = previous.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out'});
    animation.onfinish = () => previous.remove();
    animation.oncancel = () => previous.remove();
  }
  function selectView(target) {
    cancelAnimationFrame(cameraAnimation);
    pointer = undefined;
    orbitFocus = wheelGesture = undefined;
    clearTouch();
    const start = { ...cameraAngle };
    const desired = cameraViews[target];
    const delta = Math.atan2(Math.sin(desired.azimuth-start.azimuth),Math.cos(desired.azimuth-start.azimuth));
    const startZoom = zoom, startX = zoomX, startY = zoomY;
    const startPanX = panX, startPanY = panY;
    for (const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.view === target));
    const finish = (fade = false) => {
      if (fade && target !== '3d') fadePreviousView();
      cameraAngle = { ...desired };
      cameraTransition = false;
      view = target;
      zoom = 1;
      zoomX = zoomY = 0;
      panX = panY = 0;
      render();
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    if (!cameraTransition && view !== '3d') fadePreviousView();
    cameraTransition = true;
    let previousFrame, elapsed = 0;
    const animate = (now) => {
      // On a slow frame, advance the rotation without jumping straight to the flat drawing.
      if (previousFrame !== undefined) elapsed += Math.min(now-previousFrame,75);
      previousFrame = now;
      const progress = Math.min(1,elapsed/450);
      const ease = progress*progress*(3-2*progress);
      cameraAngle = {
        azimuth:start.azimuth+delta*ease,
        elevation:start.elevation+(desired.elevation-start.elevation)*ease
      };
      zoom = startZoom+(1-startZoom)*ease;
      zoomX = startX*(1-ease);
      zoomY = startY*(1-ease);
      panX = startPanX*(1-ease);
      panY = startPanY*(1-ease);
      if (progress === 1) finish(true);
      else {
        render(false);
        cameraAnimation = requestAnimationFrame(animate);
      }
    };
    cameraAnimation = requestAnimationFrame(animate);
  }
  function orbit(dx,dy) {
    wheelGesture = undefined;
    if (!orbitFocus && (zoom !== 1 || zoomX+panX || zoomY+panY)) orbitFocus = pickOrbitFocus();
    const before = orbitFocus && projectOrbitFocus(orbitFocus);
    cameraAngle.azimuth += dx*.01;
    cameraAngle.elevation = Math.max(-Math.PI/2,Math.min(Math.PI/2,cameraAngle.elevation+dy*.01));
    if (before) {
      const after = projectOrbitFocus(orbitFocus);
      panX += (before[0]-after[0])*zoom;
      panY += (before[1]-after[1])*zoom;
    }
    render(false);
  }
  function pan(dx,dy) {
    orbitFocus = wheelGesture = undefined;
    panX += dx;
    panY += dy;
    applyDrawingTransform();
    paintMeasurements?.();
  }
  const clearTouch = trackTouchGestures(svg,{
    start: () => !cameraTransition && !pointer,
    drag(dx,dy) {
      if (view === '3d') orbit(dx,dy);
      else if (zoom > 1) {
        const matrix = svg.getScreenCTM();
        if (!matrix) return;
        const delta = new DOMPoint(dx,dy,0,0).matrixTransform(matrix.inverse());
        pan(delta.x,delta.y);
      }
    },
    pinch(before,after,factor) {
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const inverse = matrix.inverse();
      const a = new DOMPoint(before.x,before.y).matrixTransform(inverse);
      const b = new DOMPoint(after.x,after.y).matrixTransform(inverse);
      const next = Math.max(1,Math.min(view === '3d' ? 12 : 4, zoom*factor));
      const ratio = next/zoom;
      orbitFocus = wheelGesture = undefined;
      zoomX = view !== '3d' && next === 1 ? 0 : b.x-(a.x-zoomX-panX)*ratio;
      zoomY = view !== '3d' && next === 1 ? 0 : b.y-(a.y-zoomY-panY)*ratio;
      panX = panY = 0;
      zoom = next;
      applyZoom();
      paintMeasurements?.();
    }
  });
  svg.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' || view !== '3d' || cameraTransition || pointer || !event.isPrimary ||
      (event.button !== 0 && event.button !== 1)) return;
    if (event.button === 1) event.preventDefault();
    pointer = {
      id:event.pointerId, x:event.clientX, y:event.clientY,
      pan:event.button === 1 || event.shiftKey
    };
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX-pointer.x, dy = event.clientY-pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!dx && !dy) return;
    if (pointer.pan) {
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const inverse = ctm.inverse();
      const delta = new DOMPoint(dx,dy,0,0).matrixTransform(inverse);
      pan(delta.x,delta.y);
    } else orbit(dx,dy);
  });
  function endDrag(event) {
    if (!pointer || event.pointerId !== pointer.id) return;
    pointer = undefined;
  }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  svg.addEventListener('lostpointercapture', endDrag);
  svg.addEventListener('keydown', (event) => {
    if (view !== '3d' || cameraTransition || event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = {
      ArrowLeft:[-15,0], ArrowRight:[15,0], ArrowUp:[0,-15], ArrowDown:[0,15]
    }[event.key];
    if (!direction) return;
    event.preventDefault();
    if (event.shiftKey) pan(...direction);
    else orbit(...direction);
  });
  svg.addEventListener('wheel', (event) => {
    if (cameraTransition || !event.deltaY || event.ctrlKey || event.metaKey || (view !== '3d' && !event.altKey)) return;
    event.preventDefault();
    const next = view === '3d' ? wheelZoom(event, zoom, 12) : wheelZoom(event, zoom);
    if (next === zoom) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(ctm.inverse());
    const x = Math.max(0,Math.min(drawingWidth,point.x)), y = Math.max(0,Math.min(drawingHeight,point.y));
    if (view !== '3d') {
      setZoom(next,x,y);
      return;
    }
    const continuing = wheelGesture && Math.hypot(wheelGesture.x-event.clientX,wheelGesture.y-event.clientY) < 2;
    const gesture = continuing ? wheelGesture : {anchor:{x,y},scale:zoom};
    const ratio = next/zoom;
    // Keep tracking the same point as it moves toward the centre with each zoom step.
    const atScale = scale => {
      const weight = Math.min(1,gesture.scale/scale);
      return {
        x:viewCentre.x+(gesture.anchor.x-viewCentre.x)*weight,
        y:viewCentre.y+(gesture.anchor.y-viewCentre.y)*weight
      };
    };
    const focus = atScale(zoom), target = atScale(next);
    wheelGesture = next === 1 ? undefined : {...gesture,x:event.clientX,y:event.clientY};
    orbitFocus = undefined;
    zoomX = target.x-(focus.x-zoomX-panX)*ratio;
    zoomY = target.y-(focus.y-zoomY-panY)*ratio;
    panX = panY = 0;
    zoom = next;
    applyZoom();
    paintMeasurements?.();
  },{passive:false});
  document.addEventListener('keydown', (event) => {
    const input = event.target;
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
      !(input instanceof HTMLInputElement) || input.type !== 'number' || input.dataset.unit !== 'mm' ||
      input.disabled || input.readOnly || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const up = event.key === 'ArrowUp';
    const current = input.valueAsNumber;
    let next;
    if (input === fields.rightOverhang && roofMaterial.value === 'tiles') {
      const options = compatibleRightOverhangs();
      next = up ? options.find(value => !Number.isFinite(current) || value > current)
        : options.findLast(value => !Number.isFinite(current) || value < current);
    } else {
      const from = Number.isFinite(current) ? Math.round(current) : 0;
      next = Math.max(Number(input.min),Math.min(Number(input.max),from+(up ? 10 : -10)));
    }
    if (next === undefined || next === current) return;
    input.value = String(next);
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
      event.key.toLowerCase() !== 'r' || event.target.isContentEditable ||
      event.target.closest?.('input, textarea, select')) return;
    selectView('3d');
  });
  layerMenu.addEventListener('change', ({target}) => {
    const wall = wallInputs[target.dataset.wallLayer];
    if (wall) {
      for (const key of wall.members) wallVisibility[key] = wall.input.checked;
      syncWallInputs();
    } else if (roofInputs[target.dataset.roofLayer]) applyRoofPreset('custom');
    else return;
    persistenceEnabled = true;
    render();
  });
  for (const button of layerMenu.querySelectorAll('[data-layer-preset]')) {
    button.addEventListener('click', () => {
      persistenceEnabled = true;
      for (const [key,,,checked = true] of wallLayers) {
        wallVisibility[key] = button.dataset.layerPreset === 'finished' ? checked :
          button.dataset.layerPreset === 'timber' && key === 'studs';
      }
      syncWallInputs();
      render();
    });
  }
  for (const button of roofPresets) {
    button.addEventListener('click', () => {
      applyRoofPreset(button.dataset.roofPreset);
      persistenceEnabled = true;
      render();
    });
  }
  $('settings').addEventListener('click', () => { layerMenu.open = false; },true);
  groundButton.addEventListener('click', () => {
    persistenceEnabled = true;
    groundHidden = !groundHidden;
    render();
  });
  houseButton.addEventListener('click', () => {
    persistenceEnabled = true;
    houseHidden = !houseHidden;
    render();
  });
  doorButton.addEventListener('click', () => setDoor(!doorOpen));
  for (const tab of tabs) tab.addEventListener('click', () => {
    persistenceEnabled = true;
    selectView(tab.dataset.view);
  });
  const saved = loadSettings();
  storageStatus.textContent = saved.error;
  const restored = saved.value ? restoreSettings(saved.value) : false;
  cameraAngle = { ...cameraViews[view] };
  persistenceEnabled = restored && !saved.error;
  if (saved.value && !restored) {
    storageStatus.textContent = 'Saved settings are invalid or incomplete; defaults were loaded.';
  }
  for (const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.view === view));
  const valid = update(restored && adjustedRoofSettings);
  if (!valid && restored) {
    persistenceEnabled = false;
    if (!onlyWindowSupportErrors) {
      resetParameters();
      storageStatus.textContent = 'Saved settings are incompatible; defaults were loaded.';
      update();
    }
  } else if (valid && restored && (adjustedStockSizes.length || adjustedRoofSettings || cappedRafterSpacing || adjustedTrims || migratedHouseReference || roundedMillimetres || addedHouseWindows || migratedWindowClearances || addedSlabDepth || reducedDefaultDrip)) {
    const notices = [];
    if (adjustedStockSizes.length) notices.push(`Saved dimensions adjusted to listed stock sizes: ${adjustedStockSizes.map(key => `${key} = ${fields[key].value} mm`).join(', ')}. Review these changes before ordering.`);
    if (adjustedRoofSettings) notices.push('Saved roof settings were migrated to separate side overhangs or adjusted to the selected roof covering.');
    if (cappedRafterSpacing) notices.push('Saved rafter spacing was reduced to the 600 mm maximum.');
    if (adjustedTrims) notices.push('Saved opening trims were unified using the door trim width and colour.');
    if (migratedHouseReference) notices.push('Saved house and slab positions were converted to the left-window origin.');
    if (addedHouseWindows) notices.push('Four additional house and basement windows were added with assumed measurements. Review their sizes and positions.');
    if (migratedWindowClearances) notices.push('Porch windows now use left and bottom clearances; former centred positions were rounded to whole millimetres.');
    if (addedSlabDepth) notices.push('Slab depth was set to 1 mm below ground; review the ground level.');
    if (reducedDefaultDrip) notices.push(`Drip was set to ${mm(Number(fields.drip.value))} to preserve your saved slab height.`);
    if (roundedMillimetres) notices.push('Saved dimensions were rounded to whole millimetres. Review the updated layout.');
    storageStatus.textContent = [...notices,storageStatus.textContent].filter(Boolean).join(' ');
  }
}
