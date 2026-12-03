import { maxFrameSpacing, sideFrameEnd, wallCore } from './framing.js';
import { deromeCatalogue } from './derome.js';

export const roofMaterials = {
  tiles: {
    label: 'Benders concrete tiles',
    minimumPitch: 14
  },
  standingSeam: {
    label: 'Standing-seam metal',
    minimumPitch: 6
  }
};

export const tileSystems = {
  250: { label: 'Benders Exklusiv', width: 280, length: 420, waves: 1 },
  300: { label: 'Benders Palema', width: 330, length: 420, waves: 2 }
};

export const bargeboard = { thickness:22, lower:145, upper:120, overlap:45 };
export const roofLedgerDepth = 45;
export const outriggerWidth = 45;

export function roofFrame(model) {
  const {width,length,roofWidth,doorSideOverhang,rafterWidth:w,rafterDepth,slope} = model;
  const spacing = Math.min(model.rafterSpacing,maxFrameSpacing);
  const [outside,inside] = wallCore(model);
  const leftEdge = -doorSideOverhang, rightEdge = leftEdge+roofWidth;
  const vertical = Math.hypot(1,slope), depth = rafterDepth*vertical;
  const drop = Math.min(45,rafterDepth/2)*vertical;
  const rear = roofRearOffset(model);
  const run = roofRun(model), start = rear+roofLedgerDepth, end = rear+run;
  const frontBearing = [sideFrameEnd(model),length-outside];
  // Keep the edge member directly supported where it can share the side-wall bearing line.
  const wallRafter = edge => edge+w/2 >= outside ? edge : Math.max(edge+w,(outside+inside-w)/2);
  const leftWall = wallRafter(leftEdge), rightWallLocal = wallRafter(width-rightEdge);
  const rightWall = width-rightWallLocal-w;
  const leftFly = leftWall !== leftEdge, rightFly = rightWallLocal !== width-rightEdge;
  // Keep at least one inboard tie-back when a verge needs outriggers.
  const bearingSpan = rightWall-leftWall;
  const bays = Math.max(leftFly || rightFly ? 2 : 1,Math.ceil(bearingSpan/spacing));
  const mainSpacing = bearingSpan/bays;
  const main = Array.from({length:bays+1},(_,i) => {
    const dropped = (i === 0 && leftFly) || (i === bays && rightFly);
    return {x:i === bays ? rightWall : leftWall+i*mainSpacing,
      kind:dropped ? 'bearing-rafter' : 'rafter',height:dropped ? depth-drop : depth};
  });
  const rafters = [...main];
  if (leftFly) rafters.unshift({x:leftEdge,kind:'fly-rafter',height:depth});
  if (rightFly) rafters.push({x:rightEdge-w,kind:'fly-rafter',height:depth});

  const outriggers = [], vergeBlocking = [];
  const rowSpan = end-outriggerWidth-start;
  const rowBays = Math.max(1,Math.ceil(rowSpan*vertical/maxFrameSpacing));
  const rowStarts = Array.from({length:rowBays+1},(_,i) => start+i*rowSpan/rowBays);
  for (const [fly,a,b,wall,edge] of [
    [leftFly,leftEdge+w,main[1].x,leftWall,leftEdge],
    [rightFly,main.at(-2).x+w,rightEdge-w,rightWall,rightEdge-w]
  ]) {
    if (!fly) continue;
    for (const y of rowStarts) outriggers.push({left:a,right:b,start:y,end:y+outriggerWidth});
    const vergeBays = Math.ceil(Math.abs(wall-edge)/spacing);
    for (let i=1;i<=vergeBays;i++) {
      const x = edge+(wall-edge)*i/vergeBays;
      let y = start;
      for (const stop of rowStarts) {
        if (stop > y) vergeBlocking.push({x,start:y,end:stop});
        y = stop+outriggerWidth;
      }
    }
  }
  return {rafters,outriggers,vergeBlocking,depth,drop,start,end,frontBearing,
    bays,mainSpacing,run,slopedRun:run*vertical,rafterLength:(end-start)*vertical};
}

const ledgerHeights = deromeCatalogue.filter(item => item.family === 'frame' && item.width === roofLedgerDepth)
  .map(item => item.depth).sort((a,b) => a-b);

export function roofLedgerSection({slope,rafterDepth}) {
  const endHeight = rafterDepth*Math.hypot(1,slope);
  const height = ledgerHeights.find(size => size >= endHeight-1e-8) ?? ledgerHeights.at(-1);
  // Align the top at the rafter joint so the ledger stays below the sloping deck.
  const top = endHeight-slope*roofLedgerDepth;
  return {height,top,bottom:top-height,overshoot:Math.max(0,endHeight-height)};
}
export const fascia = { thickness:22, depth:195 };
export const drainage = {gutterWidth:125, pipeDiameter:87};

// Coordinates relative to the front rafter end and the covering plane at the eave.
export function roofEaveProfile(model) {
  const {deck,underlay,covering} = roofAssembly(model);
  const fasciaTop = deck-covering;
  const rim = fasciaTop-30;
  const radius = drainage.gutterWidth/2;
  const centre = fascia.thickness+radius;
  const gutter = Array.from({length:9},(_,i) => {
    const angle = Math.PI*i/8;
    return [centre-radius*Math.cos(angle),rim-radius*Math.sin(angle)];
  });
  return {
    board:[[0,fasciaTop],[fascia.thickness,fasciaTop],
      [fascia.thickness,fasciaTop-fascia.depth],[0,fasciaTop-fascia.depth]],
    gutter, outlet:[centre,rim-radius],
    apron:[[-35,underlay-covering+35*model.slope+1],[0,underlay-covering+1]],
    drip:[fascia.thickness+20,rim-12]
  };
}

export function roofAssembly({rafterDepth,slope,roofMaterial}) {
  const vertical = Math.hypot(1,slope);
  const rafters = rafterDepth*vertical;
  const deck = rafters+23*vertical;
  const underlay = deck+3*vertical;
  const counterBattens = underlay+(roofMaterial === 'tiles' ? 25*vertical : 0);
  const covering = counterBattens+(roofMaterial === 'tiles' ? 25*vertical : 0);
  const baffle = rafters-Math.min(45,rafterDepth/2)*vertical;
  return {vertical,rafters,deck,underlay,counterBattens,covering,baffle};
}

export function roofRearOffset({ houseBaseHeight, houseBaseRecession }) {
  return houseBaseHeight > 0 ? houseBaseRecession : 0;
}

export function roofRun(model) {
  return model.length+model.frontOverhang-roofRearOffset(model);
}

export function standingFlashing(model) {
   const { roofWidth, doorSideOverhang, rear, roofMaterial, tileRise, flashingHeight } = model;
   const coverRise = roofMaterial === 'tiles' ? tileRise : 8;
   const bottom = rear + roofAssembly(model).covering + coverRise + 2;
   return { left:-doorSideOverhang, right:roofWidth-doorSideOverhang, bottom, top:bottom+flashingHeight,
     coverRise, apronRun:Math.min(150,roofRun(model)) };
}

export function tileGaugeLimit(pitch) {
  return pitch < 18 ? 320 : pitch < 22 ? 340 : 375;
}

export function roofWidthRange(width, doorSideOverhang, step, maxOverhang) {
  return {
    min: Math.ceil((width+doorSideOverhang)/step)*step,
    max: Math.floor((width+doorSideOverhang+maxOverhang)/step)*step
  };
}

export function isLowPitchMetal(material, pitch) {
  return material === 'standingSeam' && pitch < roofMaterials.tiles.minimumPitch;
}

export function roofPitchGuidance(material, pitch) {
  const system = roofMaterials[material];
  if (!system) return { valid: false, message: 'Choose a recognized roof covering.' };
  if (pitch < system.minimumPitch) {
    const message = material === 'tiles'
      ? 'Roof tiles need at least 14°. Choose standing-seam metal or increase the pitch.'
      : 'Standing-seam metal needs at least 6°. Increase the pitch.';
    return { valid: false, message };
  }
  if (material === 'tiles') {
    const underlay = pitch < 22
      ? '14°–22° tile roofs need a high-grade, fully sealed underlayment with taped or welded seams.'
      : 'Use a continuous roof underlay beneath the tiles; keep the cavity ventilated and drain the underlay at the eaves.';
    return {valid:true,message:`${underlay} Over the solid deck and counter-battens, set tile battens to the supplier’s exposure gauge. Have rafter depth and spacing checked for tile weight, snow and deflection.`};
  }
  const underlay = isLowPitchMetal(material, pitch)
    ? 'Below 14°, use a double-seamed standing-seam metal system rated for the actual pitch, over solid decking and sealed underlayment.'
    : 'Use a continuous waterproof underlayment on a solid deck beneath the metal covering.';
  return {valid:true,message:`${underlay} Confirm deck support spacing, minimum pitch and clip fixings with the sheet supplier. Lighter sheets do not remove the need to check snow loads and wind uplift.`};
}

export function buildRoofSchedule(model) {
  const { roofWidth: widthWithOverhang, frontOverhang, slope, pitch, roofMaterial,
    doorSideOverhang, rafterWidth, rafterSpacing, tileLength } = model;
  const slopedRun = roofRun(model) * Math.hypot(1, slope);
  const area = widthWithOverhang * slopedRun / 1e6;
  const edgeLength = widthWithOverhang / 1000;
  const vergeLength = 2 * slopedRun / 1000;
  const lowPitchMetal = isLowPitchMetal(roofMaterial,pitch);
  const sealedTiles = roofMaterial === 'tiles' && pitch < 22;
  const underlayment = sealedTiles
    ? 'High-grade sealed underlayment with taped or welded seams'
    : lowPitchMetal ? 'Sealed underlayment rated for the low-pitch metal system'
      : 'Continuous roof underlayment over solid sheathing';
  const covering = lowPitchMetal ? 'Double-seamed standing-seam metal covering' : `${roofMaterials[roofMaterial].label} covering`;

  return [
    { id: `covering-${roofMaterial}${lowPitchMetal ? '-low-pitch' : ''}`, role: covering,
      quantity: area * 1.1, unit: 'm²', basis: 'Roof area plus 10\u00a0% laps / cuts' },
    { id: 'roof-deck', role: 'Solid roof deck / sheathing', quantity: area * 1.05, unit: 'm²', basis: 'Net roof area plus 5\u00a0% cuts' },
    { id: `underlayment-${roofMaterial}-${lowPitchMetal ? 'low-pitch-sealed' : sealedTiles ? 'sealed' : 'standard'}`,
      role: underlayment, quantity: area * 1.1, unit: 'm²', basis: 'Continuous secondary water barrier' },
    { id: 'roof-ledger', role: 'Wall ledger (bärlina)', quantity: edgeLength, unit: 'm',
      basis: `${roofLedgerDepth} × ${roofLedgerSection(model).height} mm shown; verify section, backing and fixings` },
    { id: 'front-bearing-cap', role: 'Bevelled front bearing cap', quantity: model.width/1000, unit: 'm',
      basis: 'Continuous bearing over the front wall framing; specify section and fixings separately' },
    { id: 'roof-fasteners', role: 'Roofing fasteners, closures & seals', quantity: 1, unit: 'allowance', basis: 'System-specific; verify with supplier' },
    { id: 'eave-fascia', role: 'Eave fascia board (takfotsbräda)', quantity: edgeLength, unit: 'm',
      basis: `${fascia.thickness} × ${fascia.depth} mm shown across the front eave; verify sizing and gutter fixings` },
    { id: 'eave-soffit', role: 'Vented eaves soffit / rafter-tail protection', quantity: widthWithOverhang * frontOverhang / 1e6, unit: 'm²', basis: 'Front overhang area; coordinate ventilation with the roof system' },
    { id: 'bargeboards-145', role: `Lower bargeboards, ${bargeboard.thickness} × ${bargeboard.lower} mm`, quantity: vergeLength, unit: 'm', basis: 'Both sloping roof edges' },
    { id: 'bargeboards-120', role: `Upper bargeboards, ${bargeboard.thickness} × ${bargeboard.upper} mm`, quantity: vergeLength, unit: 'm', basis: 'Overlaps the lower board on both verges' },
    ...(roofMaterial === 'tiles' ? [
      { id: 'roof-counter-battens', role: 'Counter-battens (ströläkt)',
        quantity: roofFrame(model).rafters.length*slopedRun/1000,
        unit: 'm', basis: 'One downslope run per rafter line' },
      { id: 'roof-tile-battens', role: 'Tile battens (bärläkt)', quantity: Math.ceil(slopedRun/tileLength)*edgeLength,
        unit: 'm', basis: 'Model tile gauge; confirm eave and high-side spacing with the roofing supplier' },
      { id: 'verge-cap', role: 'Timber verge cap', quantity: vergeLength, unit: 'm', basis: 'Both verges; dimensions to be verified' },
      { id: 'verge-fillet', role: 'Verge support fillet', quantity: vergeLength, unit: 'm', basis: 'Both verges; dimensions and fixing to be verified' },
      { id: 'verge-underflashing', role: 'Verge underflashing / underlay upstand', quantity: vergeLength, unit: 'm', basis: 'Allowance; confirm the selected roof system' }
    ] : []),
    { id: 'verge-flashing', role: 'Metal verge flashing', quantity: vergeLength, unit: 'm', basis: roofMaterial === 'tiles' ? 'Cap flashing on both verges' : 'Both sloping roof edges' },
    { id: 'eave-flashing', role: 'Metal eave drip flashing', quantity: edgeLength, unit: 'm', basis: 'Directs water into the gutter' },
    { id: 'wall-abutment', role: 'Standing flashing (ståndskiva) at house wall', quantity: edgeLength, unit: 'm', basis: 'Tie into the wall drainage layer behind the cladding; verify upstand, ends and laps' },
    { id: 'gutter', role: 'Half-round gutter', quantity: edgeLength, unit: 'm', basis: `${drainage.gutterWidth} mm wide at the front eave` },
    { id: 'downpipe', role: 'Downpipe and outlet', quantity: 1, unit: 'set', basis: `${drainage.pipeDiameter} mm diameter with a ${drainage.gutterWidth}/${drainage.pipeDiameter} outlet at the right-hand end` },
    { id: 'fascia-fasteners', role: 'Corrosion-resistant trim fixings', quantity: 1, unit: 'allowance', basis: 'For fascia, bargeboards and flashings' }
  ];
}
