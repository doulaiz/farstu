import { deromeCatalogue } from './derome.js';
import { claddingLayout, clippedHeight, counterBattenSpans, porchExteriorDepth, sideFrameEnd, sideFrameStart, wallMembers } from './framing.js';
import { bargeboard, fascia, outriggerWidth, roofFrame, roofLedgerDepth, roofLedgerSection, roofRearOffset } from './roofing.js';
import { porchWindowTrim } from './windows.js';

const kerf = 3;
const roles = {
  stud:'Studs', 'wall-plate':'Wall plates', 'window-sill':'Window sills', 'opening-header':'Opening headers'
};
const locations = {
  Studs:'Wall framing', 'Wall plates':'Wall framing', 'Window sills':'Wall framing', 'Opening headers':'Wall framing',
  'Base cladding boards':'Porch cladding (base boards)', 'Cover cladding boards':'Porch cladding (cover boards)',
  'Vertical counter-battens':'Behind porch cladding (counter-battens)', 'Horizontal nailers':'Behind porch cladding (nailers)',
  'Window trim':'Porch window surrounds', 'Opening trim':'Porch door surround',
  Rafters:'Roof framing (rafters)', 'Side bearing rafters':'Roof framing (side bearing rafters)', 'Fly rafters':'Roof verges (fly rafters)',
  'Roof counter-battens':'Beneath the tiles (counter-battens)', 'Tile battens':'Beneath the tiles (tile battens)',
  'Verge outriggers':'Roof overhangs (outriggers)', 'Verge infill blocking':'Roof verges (blocking)',
  'Wall ledger':'Roof-to-house connection (ledger)', 'Eave fascia':'Front eave (fascia)',
  Bargeboards:'Roof verges (vindskivor)', 'Ceiling battens':'Porch ceiling (battens)'
};

export function lumberLocations(cuts) {
  return [...new Set(cuts.map(({role}) => locations[role] ?? role))].sort();
}

function takeoff(model) {
  const {width, length, studWidth, studDepth, studSpacing, frontWallHeight, rear, slope,
    windows, offset, doorWidth, doorHeight, rafterWidth, rafterDepth,
    drip, houseBaseBoardWidth, houseCoverBoardWidth} = model;
  const factor = Math.hypot(1,slope);
  const cuts = [];
  function add(role, family, width, depth, length) {
    if (length <= 0) return;
    cuts.push({role,family,width,depth,length:Math.ceil(length-1e-8)});
  }
  const start = roofRearOffset(model);
  const door = {start:start+offset,end:start+offset+doorWidth,bottom:0,top:doorHeight};
  const sideTop = u => rear+slope*(start-u);
  const walls = [
    {key:'door', end:sideFrameEnd(model), face:length, top:sideTop, op:door},
    {key:'front', end:width, face:width, top:() => frontWallHeight, op:windows.front},
    {key:'right', end:sideFrameEnd(model), face:length, top:sideTop, op:windows.right}
  ];
  for (const {key,end,face,top,op} of walls) {
    const framingStart = key === 'front' ? 0 : sideFrameStart(model);
    for (const {a,b,low,high,kind} of wallMembers(framingStart,end,top,op,studWidth,studSpacing,key !== 'door')) {
      const height = u => clippedHeight(top,high,u)-clippedHeight(top,low,u);
      if (Math.max(height(a),height(b)) <= 0) continue;
      const cut = kind === 'stud' ? Math.max(height(a),height(b)) :
        high(a) === top(a) && high(b) === top(b) && kind === 'wall-plate' ? Math.hypot(b-a,top(b)-top(a)) : b-a;
      add(roles[kind],'frame',studWidth,studDepth,cut);
    }

    const shift = key === 'front' ? -porchExteriorDepth : 0;
    const cladding = claddingLayout(face+porchExteriorDepth-shift,houseBaseBoardWidth,houseCoverBoardWidth);
    if (!cladding) throw new Error(`Cladding boards do not fit the ${key} wall.`);
    for (const [layer,role,stockWidth,depth] of [
      ['base','Base cladding boards',houseBaseBoardWidth,22],
      ['cover','Cover cladding boards',houseCoverBoardWidth,22],
      ['counter','Vertical counter-battens',48,25]
    ]) {
      const spans = layer === 'counter' ? counterBattenSpans(face) : cladding[layer];
      const base = layer === 'counter' ? 0 : -drip;
      for (const [from,to] of spans) {
        const a = from+(layer === 'counter' ? 0 : shift), b = to+(layer === 'counter' ? 0 : shift);
        const head = top(Math.max(0,a));
        const put = cut => add(role,layer === 'counter' ? 'batten' : 'panel',stockWidth,depth,cut);
        if (a >= op.start && b <= op.end) {
          if (key !== 'door') put(Math.min(head,op.bottom)-base);
          put(head-op.top);
        } else put(head-base);
      }
    }
    for (let z=0;z<top(0);z+=600) {
      const run = slope && key !== 'front' ? Math.min(face,start+(rear-z)/slope) : face;
      const nailer = cut => add('Horizontal nailers','batten',48,25,cut);
      if (z >= op.bottom && z+48 <= op.top && run > op.start) {
        nailer(op.start);
        nailer(run-op.end);
      } else nailer(run);
    }
    const trimWidth = model.trimWidth;
    if (key !== 'door') {
      for (const board of porchWindowTrim(op,{start:key === 'front' ? 0 : start,end:face,top},model.wallThickness,trimWidth)) {
        add('Window trim','panel',board.width,board.thickness,board.length);
      }
    } else if (trimWidth > 0) {
      for (const u of [op.start,op.end]) add('Opening trim','panel',trimWidth,22,Math.min(top(u),op.top)-op.bottom);
      const span = Math.min(face,op.end+trimWidth)-Math.max(0,op.start-trimWidth);
      add('Opening trim','panel',trimWidth,22,span);
    }
  }
  const roof = roofFrame(model);
  for (const {kind} of roof.rafters) {
    const role = kind === 'rafter' ? 'Rafters' : kind === 'bearing-rafter' ? 'Side bearing rafters' : 'Fly rafters';
    add(role,'frame',rafterWidth,rafterDepth,roof.rafterLength);
    if (model.roofMaterial === 'tiles') add('Roof counter-battens','batten',rafterWidth,25,roof.slopedRun);
  }
  if (model.roofMaterial === 'tiles') {
    for (let i=0;i<Math.ceil(roof.slopedRun/model.tileLength-1e-8);i++) {
      add('Tile battens','batten',38,25,model.roofWidth);
    }
  }
  const ripStock = (width,depth) => Math.min(...deromeCatalogue
    .filter(item => item.family === 'frame' && item.width === width && item.depth >= depth)
    .map(item => item.depth));
  for (const {left,right} of roof.outriggers) {
    add('Verge outriggers','frame',outriggerWidth,ripStock(outriggerWidth,roof.drop+slope*outriggerWidth),right-left);
  }
  for (const {start,end} of roof.vergeBlocking) {
    add('Verge infill blocking','frame',rafterWidth,ripStock(rafterWidth,roof.drop/factor),(end-start)*factor);
  }
  add('Wall ledger','frame',roofLedgerDepth,roofLedgerSection(model).height,model.roofWidth);
  add('Eave fascia','panel',fascia.depth,fascia.thickness,model.roofWidth);
  for (const size of [bargeboard.lower,bargeboard.upper]) {
    for (let i=0;i<2;i++) add('Bargeboards','panel',size,bargeboard.thickness,roof.slopedRun);
  }
  const inside = model.wallThickness-porchExteriorDepth;
  for (let y=start;y<length-inside;y+=400) {
    add('Ceiling battens','service',45,28,width-2*inside);
  }
  return cuts;
}

export function matchLumber({family,width,depth}, catalogue = deromeCatalogue) {
  const rippable = family === 'panel' || family === 'service' || family === 'batten';
  return catalogue.filter(item => item.family === family && item.depth === depth &&
    (rippable ? item.width >= width : item.width === width)).sort((a,b) => a.width-b.width)[0];
}

function allocate(cuts, variants, minimumLength) {
  const boards = [];
  const missing = [];
  for (const cut of cuts) {
    const usable = length => length === cut.length || length >= cut.length+kerf;
    let best;
    for (const board of boards) {
      if (usable(board.left) && (!best || board.left < best.left)) best = board;
    }
    if (!best) {
      const stock = variants.find(item => item.length >= minimumLength && usable(item.length));
      if (!stock) {
        missing.push(cut);
        continue;
      }
      best = {stock,left:stock.length,cuts:[]};
      boards.push(best);
    }
    best.left = Math.max(0,best.left-cut.length-kerf);
    best.cuts.push(cut);
  }
  return {boards,missing};
}

export function planLumber(requirements, catalogue = deromeCatalogue) {
  const pools = new Map();
  for (const cut of requirements) {
    const product = matchLumber(cut,catalogue);
    const key = product ?? `${cut.family}:${cut.width}:${cut.depth}`;
    if (!pools.has(key)) pools.set(key,{product,cuts:[]});
    pools.get(key).cuts.push(cut);
  }
  return [...pools.values()].flatMap(({product,cuts}) => {
    const variants = [...(product?.stock ?? [])].sort((a,b) => a.length-b.length);
    cuts.sort((a,b) => b.length-a.length);
    let plan = allocate(cuts,variants,0);
    const metres = ({boards}) => boards.reduce((sum,board) => sum+board.stock.length,0);
    for (const {length} of variants.slice(1)) {
      const candidate = allocate(cuts,variants,length);
      if (candidate.missing.length === plan.missing.length && (metres(candidate) < metres(plan) ||
        (metres(candidate) === metres(plan) && candidate.boards.length < plan.boards.length))) plan = candidate;
    }
    const rows = new Map();
    for (const {stock,cuts} of plan.boards) {
      if (!rows.has(stock.sku)) rows.set(stock.sku,{product,stock,cuts:[],boards:[]});
      const row = rows.get(stock.sku);
      row.cuts.push(...cuts);
      row.boards.push(cuts);
    }
    const stockRows = [...rows.values()].sort((a,b) => a.stock.length-b.stock.length);
    if (plan.missing.length) stockRows.push({product,cuts:plan.missing,boards:[]});
    return stockRows;
  });
}

export function buildBom(model) {
  return planLumber(takeoff(model));
}
