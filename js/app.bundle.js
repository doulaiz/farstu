(() => {
  // js/windows.js
  var muntinPatterns = {
    none: { label: "No muntins", columns: 1, rows: 1 },
    vertical: { label: "Two lights", columns: 2, rows: 1 },
    cross: { label: "Four lights", columns: 2, rows: 2 },
    six: { label: "Six lights", columns: 2, rows: 3 }
  };
  var sillProjection = 40;
  var sillExtension = (width, trim) => Math.max(trim + 8, Math.min(25, width * 0.1));
  var casingDepth = 22;
  var capProjection = 35;
  var windowCapOverhang = 15;
  var sillSlope = Math.tan(14 * Math.PI / 180);
  function openingHeadFlashing(op, wall, trim, overhang = 0) {
    const extension = trim + overhang + 8;
    const start = Math.max(wall.start, op.start - extension);
    const end = Math.min(wall.end, op.end + extension);
    const top = Math.min(op.top + trim + 12, wall.top(start), wall.top(end));
    return {
      start,
      end,
      top,
      visible: end > start && top >= op.top + trim + 10,
      clipped: start > op.start - extension || end < op.end + extension
    };
  }
  function windowSillFlashing(op, wall, thickness, trim) {
    const { setBack } = windowProfile(op, thickness);
    const extension = sillExtension(op.end - op.start, trim);
    const start = Math.max(wall.start, op.start - extension);
    const end = Math.min(wall.end, op.end + extension);
    const fall = (setBack + sillProjection) * sillSlope;
    return {
      start,
      end,
      setBack,
      drip: op.bottom - fall,
      lip: 9,
      clipped: start > op.start - extension || end < op.end + extension
    };
  }
  function drawOpeningHead(draw, op, wall, trim, overhang) {
    const { start, end, top, visible } = openingHeadFlashing(op, wall, trim, overhang);
    if (!visible) return;
    draw([[start, 0, top], [end, 0, top], [end, -sillProjection, top - 5], [start, -sillProjection, top - 5]], "#bccacc", "head");
    draw([
      [start, -sillProjection, top - 5],
      [end, -sillProjection, top - 5],
      [end, -sillProjection, top - 10],
      [start, -sillProjection, top - 10]
    ], "#76898e", "head");
  }
  function casingBoard(wall, start, end, bottom, top, part, width, vertical = false) {
    const a = Math.max(wall.start, start);
    let b = Math.min(wall.end, end);
    if (b <= a || top <= bottom || wall.top(a) <= bottom) return;
    const cross = (z) => a + (b - a) * (wall.top(a) - z) / (wall.top(a) - wall.top(b));
    if (wall.top(b) < bottom) b = cross(bottom);
    const upper = [[b, Math.min(top, wall.top(b))]];
    if (wall.top(a) > top && wall.top(b) < top) upper.push([cross(top), top]);
    upper.push([a, Math.min(top, wall.top(a))]);
    return {
      part,
      start: a,
      end: b,
      bottom,
      top,
      width,
      thickness: casingDepth,
      length: vertical ? upper.at(-1)[1] - bottom : b - a,
      outline: [[a, bottom], [b, bottom], ...upper]
    };
  }
  function porchWindowTrim(op, wall, thickness, trim) {
    if (!(trim > 0)) return [];
    const { start: a, end: b, top: d } = op;
    const apronTop = windowSillFlashing(op, wall, thickness, trim).drip;
    const foot = apronTop - trim - Math.min(20, trim / 3);
    const capTop = d + trim;
    const capStart = Math.max(wall.start, a - trim - windowCapOverhang);
    const capEnd = Math.min(wall.end, b + trim + windowCapOverhang);
    return [
      casingBoard(wall, a - trim, a, foot, d, "jamb", trim, true),
      casingBoard(wall, b, b + trim, foot, d, "jamb", trim, true),
      casingBoard(wall, a - trim, b + trim, d, d + trim, "head", trim),
      casingBoard(wall, a, b, apronTop - trim, apronTop, "apron", trim),
      Math.min(wall.top(capStart), wall.top(capEnd)) >= capTop ? casingBoard(wall, capStart, capEnd, capTop - casingDepth, capTop, "cap", capProjection) : void 0
    ].filter(Boolean);
  }
  function windowProfile(op, wallThickness) {
    const size = Math.min(op.end - op.start, op.top - op.bottom);
    const gap = Math.min(12, size * 0.08);
    const setBack = Math.min(26, wallThickness * 0.25, size * 0.2);
    const jamb = Math.min(70, wallThickness - setBack);
    const rim = Math.min(58, size * 0.16);
    const glassDepth = setBack + Math.min(4, wallThickness * 0.05);
    return { gap, setBack, jamb, rim, glassDepth };
  }
  function drawWindow(face, section2, op, wall, options) {
    const { key, pattern, thickness, trim, trimColour, flashing = true, traditionalTrim = false } = options;
    const { gap, setBack, rim, glassDepth } = windowProfile(op, thickness);
    const { start: a, end: b, bottom: c, top: d } = op;
    const l = a + gap, r = b - gap, s = c + gap, h = d - gap;
    const x = l + rim, y = r - rim, bottom = s + rim, top = h - rim;
    const draw = (points, fill, part, attrs) => face(points.map((point) => section2(...point)), fill, {
      class: `window-detail window-${part}`,
      "data-window": key,
      "data-window-part": part,
      ...attrs
    });
    const rect = (u, v, z, t, depth, fill, part) => {
      if (v > u && t > z) draw([[u, depth, z], [v, depth, z], [v, depth, t], [u, depth, t]], fill, part);
    };
    draw([[a, 0, c], [a, 0, d], [l, setBack, h], [l, setBack, s]], "#767a71", "reveal");
    draw([[b, 0, c], [r, setBack, s], [r, setBack, h], [b, 0, d]], "#969b8d", "reveal");
    draw([[a, 0, d], [b, 0, d], [r, setBack, h], [l, setBack, h]], "#59625c", "reveal");
    draw([[a, 0, c], [l, setBack, s], [r, setBack, s], [b, 0, c]], "#c5c6b8", "reveal");
    rect(l, x, s, h, setBack, "#ecebe0", "frame");
    rect(y, r, s, h, setBack, "#d7dcd2", "frame");
    rect(x, y, s, bottom, setBack, "#d8ddd3", "frame");
    rect(x, y, top, h, setBack, "#f8f6ea", "frame");
    rect(x, y, bottom, top, glassDepth, "#729ca7", "glass");
    draw([
      [x, glassDepth, top],
      [y, glassDepth, top],
      [y, glassDepth, top - (top - bottom) * 0.22],
      [x, glassDepth, top - (top - bottom) * 0.52]
    ], "#9cc1c6", "reflection");
    const { columns, rows } = muntinPatterns[pattern];
    const half = Math.min(10, rim * 0.23);
    const barDepth = Math.max(setBack, glassDepth - 0.5);
    for (let i = 1; i < columns; i++) {
      const u = x + (y - x) * i / columns;
      rect(u - half, u + half, bottom, top, barDepth, "#eaece1", "muntin");
    }
    for (let i = 1; i < rows; i++) {
      const z = bottom + (top - bottom) * i / rows;
      rect(x, y, z - half, z + half, barDepth, "#eaece1", "muntin");
    }
    if (traditionalTrim) {
      for (const board of porchWindowTrim(op, wall, thickness, trim)) {
        const { part, start, end, bottom: bottom2, top: top2, outline } = board;
        const attrs = { "data-casing-part": part };
        const depth = part === "cap" ? -capProjection : -casingDepth;
        draw(outline.map(([u, z]) => [u, depth, z]), trimColour, "casing", attrs);
        if (part === "cap") {
          draw([[start, 0, top2], [end, 0, top2], [end, depth, top2], [start, depth, top2]], trimColour, "casing", attrs);
          for (const u of [start, end]) {
            draw([[u, 0, bottom2], [u, depth, bottom2], [u, depth, top2], [u, 0, top2]], trimColour, "casing", attrs);
          }
        }
      }
    } else if (trim > 0) {
      const foot = flashing ? c + 6 : c;
      for (const [u, v, z, t] of [[a - trim, a, foot, d], [b, b + trim, foot, d], [a - trim, b + trim, d, d + trim]]) {
        const board = casingBoard(wall, u, v, z, t);
        if (board) draw(board.outline.map(([x2, y2]) => [x2, -casingDepth, y2]), trimColour, "casing");
      }
    }
    if (!flashing) return;
    const { start: sillA, end: sillB, drip, lip } = windowSillFlashing(op, wall, thickness, trim);
    draw([[sillA, setBack, c], [sillB, setBack, c], [sillB, -sillProjection, drip], [sillA, -sillProjection, drip]], "#aebec1", "sill");
    rect(l, r, c, s, setBack, "#83989b", "sill-upstand");
    rect(sillA, sillB, drip - lip, drip, -sillProjection, "#687d83", "drip");
    for (const u of [sillA, sillB]) {
      draw([[u, setBack, c], [u, -sillProjection, drip], [u, -sillProjection, drip + lip], [u, setBack, c + lip]], "#83989b", "end-dam");
    }
    drawOpeningHead(draw, op, wall, trim, traditionalTrim && trim > 0 ? windowCapOverhang : 0);
  }

  // js/derome.js
  var catalogueDate = "2026-11-18";
  var productRoot = "https://www.derome.se/handla-online/produkter/traeprodukter/";
  function product(family, path, name, width, depth, prefix, variants) {
    return { family, name, width, depth, stock: variants.map((code) => {
      const sku = prefix + code;
      return { sku, length: (Number(code) - 100) * 100, url: `${productRoot}${path}/${sku}` };
    }) };
  }
  var structural = (width, depth, prefix, variants) => product(
    "frame",
    "plank-reglar/konstruktionsvirke-c24",
    "Spruce C24M",
    width,
    depth,
    prefix,
    variants
  );
  var panel = (width, prefix, variants) => product(
    "panel",
    "ytterpanel/ytterpanelbraeda",
    "Spruce exterior board",
    width,
    22,
    prefix,
    variants
  );
  var batten = (width, prefix, variants) => product(
    "batten",
    "braedor/laekt",
    "Spruce batten VI+",
    width,
    25,
    prefix,
    variants
  );
  var deromeCatalogue = [
    structural(45, 70, "104507024000", [130, 136, 142, 148, 151, 154]),
    structural(45, 95, "104509524000", [130, 136, 139, 142, 145, 148, 151, 154]),
    structural(45, 120, "104512024000", [130, 136, 139, 142, 145, 148, 151, 154]),
    structural(45, 145, "104514524000", [130, 136, 139, 142, 145, 148, 151, 154]),
    structural(45, 170, "104517024000", [130, 136, 139, 142, 145, 148, 151, 154]),
    structural(45, 195, "104519524000", [130, 136, 139, 142, 145, 148, 151, 154]),
    structural(45, 220, "104522024000", [130, 136, 139, 142, 145, 148, 151, 154]),
    structural(45, 245, "104524524000", [130, 136, 142, 148, 151, 154]),
    structural(70, 70, "107007024000", [136, 142, 148]),
    panel(70, "102207004000", [130, 136, 142, 148, 154]),
    panel(95, "102209504000", [130, 133, 136, 139, 142, 145, 148, 151, 154]),
    panel(120, "102212004000", [130, 133, 136, 139, 142, 145, 148, 151, 154]),
    panel(145, "102214504000", [130, 133, 136, 142, 148, 151, 154]),
    panel(170, "102217004000", [130, 136, 139, 142, 145, 148, 151, 154]),
    panel(195, "102219504000", [136, 142, 148, 151, 154]),
    // Use the variant table's dimensions where the product title differs.
    batten(36, "102503607000", [136, 142, 145, 148]),
    batten(48, "102504807000", [136, 142, 148]),
    product(
      "service",
      "braedor/glespanel",
      "Spruce spacing board VI+",
      70,
      28,
      "102807007000",
      [130, 136, 142, 145, 148, 151, 154]
    )
  ];

  // js/framing.js
  var minGridGap = 100;
  var tolerance = 1e-8;
  var maxFrameSpacing = 600;
  function studLayout(start, end, op, t, spacing) {
    const posts = [];
    function add(a, b, role) {
      if (a < start - tolerance || b > end + tolerance || posts.some((p) => a < p.b - tolerance && b > p.a + tolerance)) return;
      posts.push({ a, b, role });
    }
    add(start, start + t, "end");
    add(end - t, end, "end");
    add(op.start - t, op.start, "jack");
    add(op.end, op.end + t, "jack");
    add(op.start - 2 * t, op.start - t, "king");
    add(op.end + t, op.end + 2 * t, "king");
    for (const [a, b] of [[start + t, start + 2 * t], [end - 2 * t, end - t]]) {
      if (b <= op.start || a >= op.end) add(a, b, "backing");
    }
    for (let centre2 = start + spacing; centre2 < end; centre2 += spacing) {
      const a = centre2 - t / 2, b = centre2 + t / 2;
      if (posts.some((p) => a < p.b + minGridGap - tolerance && b > p.a - minGridGap + tolerance)) continue;
      if (a >= op.start && b <= op.end) add(a, b, "cripple");
      else if (b <= op.start || a >= op.end) add(a, b, "grid");
    }
    if (op.bottom > 0 && !posts.some((p) => p.role === "cripple")) {
      const mid = (op.start + op.end) / 2;
      if (op.end - op.start >= t) add(mid - t / 2, mid + t / 2, "cripple");
    }
    const upper = posts.filter((p) => p.role !== "jack").sort((p, q) => p.a - q.a);
    for (let i = 1; i < upper.length; i++) {
      const span = upper[i].a - upper[i - 1].a;
      const bays = Math.ceil((span - tolerance) / maxFrameSpacing);
      for (let j = 1; j < bays; j++) {
        const a = upper[i - 1].a + j * span / bays;
        if (a >= op.start && a + t <= op.end) add(a, a + t, "cripple");
        else if (a + t <= op.start || a >= op.end) add(a, a + t, "grid");
      }
    }
    return posts.sort((p, q) => p.a - q.a);
  }
  function wallPosts(start, end, op, studWidth, studSpacing) {
    return studLayout(start, end, op, studWidth, studSpacing).map(({ a, b }) => [a, b]);
  }
  function wallMembers(start, end, top, op, studWidth, studSpacing, isWindow = false) {
    const members = [];
    function member(a, b, low, high, kind) {
      if (b > a) members.push({ a, b, low, high, kind });
    }
    const constant = (z) => () => z;
    const plateTop = (u) => top(u) - studWidth;
    const zero = constant(0), plate = constant(studWidth);
    const posts = studLayout(start, end, op, studWidth, studSpacing);
    const headerStart = posts.find((p) => p.role === "jack" && p.b === op.start)?.a ?? op.start;
    const headerEnd = posts.find((p) => p.role === "jack" && p.a === op.end)?.b ?? op.end;
    for (const { a, b, role } of posts) {
      if (role === "jack") {
        member(a, b, plate, constant(op.top), "stud");
      } else if (role === "cripple") {
        if (isWindow) member(a, b, plate, constant(op.bottom - studWidth), "stud");
        if (Math.max(plateTop(a), plateTop(b)) > op.top + studWidth)
          member(a, b, constant(op.top + studWidth), plateTop, "stud");
      } else {
        member(a, b, plate, plateTop, "stud");
      }
    }
    const bottomSpans = isWindow ? [[start, end]] : [[start, op.start], [op.end, end]];
    for (const [a, b] of bottomSpans) member(a, b, zero, plate, "wall-plate");
    if (op.top <= Math.min(plateTop(headerStart), plateTop(headerEnd))) {
      member(start, end, plateTop, top, "wall-plate");
    } else {
      member(start, headerStart, plateTop, top, "wall-plate");
      member(headerEnd, end, plateTop, top, "wall-plate");
      member(headerStart, headerEnd, (u) => Math.max(op.top, plateTop(u)), top, "wall-plate");
    }
    if (isWindow) member(op.start, op.end, constant(op.bottom - studWidth), constant(op.bottom), "window-sill");
    member(headerStart, headerEnd, constant(op.top), (u) => Math.min(op.top + studWidth, Math.max(op.top, plateTop(u))), "opening-header");
    return members;
  }
  function openingFrameIssues(start, end, top, op, studWidth, studSpacing) {
    const issues = [];
    if (Math.min(top(op.start - studWidth), top(op.end + studWidth)) - op.top < 2 * studWidth - tolerance) {
      issues.push("not enough height for the modeled header and top plate");
    }
    const posts = studLayout(start, end, op, studWidth, studSpacing);
    const supported = (jack, king) => posts.some((p) => p.role === "jack" && Math.abs(p.a - jack) < tolerance) && posts.some((p) => (p.role === "king" || p.role === "end") && Math.abs(p.a - king) < tolerance);
    if (!supported(op.start - studWidth, op.start - 2 * studWidth) || !supported(op.end, op.end + studWidth)) {
      issues.push("not enough room for a full king and header-bearing jack on both sides");
    }
    return issues;
  }
  var clippedHeight = (top, fn, u) => Math.max(0, Math.min(top(u), fn(u)));
  var porchExteriorDepth = 24;
  var porchVapourDepth = 1;
  var porchChipboardDepth = 12;
  var porchDrywallDepth = 13;
  function wallCore({ studDepth }) {
    return [0, studDepth];
  }
  function porchWallLining(model) {
    const [, coreEnd] = wallCore(model);
    const chipboard = coreEnd + porchVapourDepth;
    const gypsum = chipboard + porchChipboardDepth;
    return { vapour: [coreEnd, chipboard], chipboard: [chipboard, gypsum], gypsum: [gypsum, gypsum + porchDrywallDepth] };
  }
  var houseBoardThickness = 22;
  var houseFacadeOffset = ({ houseBaseHeight, houseBaseRecession }) => houseBaseHeight > 0 ? houseBaseRecession : 0;
  var sideFrameStart = (model) => Math.max(0, houseFacadeOffset(model) - houseBoardThickness);
  var sideFrameEnd = (model) => model.length - wallCore(model)[1];
  var recommendedCladdingOverlap = 10;
  function claddingLayout(width, baseWidth, coverWidth) {
    const run = width - baseWidth;
    const targetGap = 10;
    const minGaps = Math.max(1, Math.floor(run / (baseWidth + coverWidth)) + 1);
    const maxGaps = Math.min(Math.ceil(run / baseWidth) - 1, Math.floor(run / coverWidth));
    if (!(maxGaps >= minGaps)) return null;
    const ideal = run / (baseWidth + targetGap);
    const fewer = Math.min(maxGaps, Math.max(minGaps, Math.floor(ideal)));
    const more = Math.min(maxGaps, Math.max(minGaps, Math.ceil(ideal)));
    const error = (count) => Math.abs(run / count - baseWidth - targetGap);
    const gaps = error(fewer) < error(more) ? fewer : more;
    const pitch = run / gaps;
    const overlap = (coverWidth - (pitch - baseWidth)) / 2;
    return {
      pitch,
      overlap,
      base: Array.from({ length: gaps + 1 }, (_, i) => {
        const start = i === gaps ? run : i * pitch;
        return [start, i === gaps ? width : start + baseWidth];
      }),
      cover: Array.from({ length: gaps }, (_, i) => {
        const start = (i + 0.5) * pitch + (baseWidth - coverWidth) / 2;
        return [start, start + coverWidth];
      })
    };
  }
  function counterBattenSpans(end) {
    const half = 24;
    const spans = [];
    for (let centre2 = 0; centre2 - half < end; centre2 += 600) {
      spans.push([Math.max(0, centre2 - half), Math.min(end, centre2 + half)]);
    }
    return spans;
  }

  // js/roofing.js
  var roofMaterials = {
    tiles: {
      label: "Benders concrete tiles",
      minimumPitch: 14
    },
    standingSeam: {
      label: "Standing-seam metal",
      minimumPitch: 6
    }
  };
  var tileSystems = {
    250: { label: "Benders Exklusiv", width: 280, length: 420, waves: 1 },
    300: { label: "Benders Palema", width: 330, length: 420, waves: 2 }
  };
  var bargeboard = { thickness: 22, lower: 145, upper: 120, overlap: 45 };
  var roofLedgerDepth = 45;
  var outriggerWidth = 45;
  function roofFrame(model) {
    const { width, length, roofWidth, doorSideOverhang, rafterWidth: w, rafterDepth, slope } = model;
    const spacing = Math.min(model.rafterSpacing, maxFrameSpacing);
    const [outside, inside] = wallCore(model);
    const leftEdge = -doorSideOverhang, rightEdge = leftEdge + roofWidth;
    const vertical = Math.hypot(1, slope), depth = rafterDepth * vertical;
    const drop = Math.min(45, rafterDepth / 2) * vertical;
    const rear = houseFacadeOffset(model);
    const run = roofRun(model), start = rear + roofLedgerDepth, end = rear + run;
    const frontBearing = [sideFrameEnd(model), length - outside];
    const wallRafter = (edge) => edge + w / 2 >= outside ? edge : Math.max(edge + w, (outside + inside - w) / 2);
    const leftWall = wallRafter(leftEdge), rightWallLocal = wallRafter(width - rightEdge);
    const rightWall = width - rightWallLocal - w;
    const leftFly = leftWall !== leftEdge, rightFly = rightWallLocal !== width - rightEdge;
    const bearingSpan = rightWall - leftWall;
    const bays = Math.max(leftFly || rightFly ? 2 : 1, Math.ceil(bearingSpan / spacing));
    const mainSpacing = bearingSpan / bays;
    const main = Array.from({ length: bays + 1 }, (_, i) => {
      const dropped = i === 0 && leftFly || i === bays && rightFly;
      return {
        x: i === bays ? rightWall : leftWall + i * mainSpacing,
        kind: dropped ? "bearing-rafter" : "rafter",
        height: dropped ? depth - drop : depth
      };
    });
    const rafters = [...main];
    if (leftFly) rafters.unshift({ x: leftEdge, kind: "fly-rafter", height: depth });
    if (rightFly) rafters.push({ x: rightEdge - w, kind: "fly-rafter", height: depth });
    const outriggers = [], vergeBlocking = [];
    const rowSpan = end - outriggerWidth - start;
    const rowBays = Math.max(1, Math.ceil(rowSpan * vertical / maxFrameSpacing));
    const rowStarts = Array.from({ length: rowBays + 1 }, (_, i) => start + i * rowSpan / rowBays);
    for (const [fly, a, b, wall, edge] of [
      [leftFly, leftEdge + w, main[1].x, leftWall, leftEdge],
      [rightFly, main.at(-2).x + w, rightEdge - w, rightWall, rightEdge - w]
    ]) {
      if (!fly) continue;
      for (const y of rowStarts) outriggers.push({ left: a, right: b, start: y, end: y + outriggerWidth });
      const vergeBays = Math.ceil(Math.abs(wall - edge) / spacing);
      for (let i = 1; i <= vergeBays; i++) {
        const x = edge + (wall - edge) * i / vergeBays;
        let y = start;
        for (const stop of rowStarts) {
          if (stop > y) vergeBlocking.push({ x, start: y, end: stop });
          y = stop + outriggerWidth;
        }
      }
    }
    return {
      rafters,
      outriggers,
      vergeBlocking,
      depth,
      drop,
      start,
      end,
      frontBearing,
      bays,
      mainSpacing,
      run,
      slopedRun: run * vertical,
      rafterLength: (end - start) * vertical
    };
  }
  var ledgerHeights = deromeCatalogue.filter((item) => item.family === "frame" && item.width === roofLedgerDepth).map((item) => item.depth).sort((a, b) => a - b);
  function roofLedgerSection({ slope, rafterDepth }) {
    const endHeight = rafterDepth * Math.hypot(1, slope);
    const height = ledgerHeights.find((size) => size >= endHeight - 1e-8) ?? ledgerHeights.at(-1);
    const top = endHeight - slope * roofLedgerDepth;
    return { height, top, bottom: top - height, overshoot: Math.max(0, endHeight - height) };
  }
  var fascia = { thickness: 22, depth: 195 };
  var drainage = { gutterWidth: 125, pipeDiameter: 87 };
  var tileEaveStripWidth = 200;
  function roofEaveProfile(model) {
    const { deck, underlay, covering } = roofAssembly(model);
    const tiles = model.roofMaterial === "tiles";
    const atEave = (y, z) => [y, z - covering - y * model.slope];
    const fasciaTop = deck - covering;
    const rim = fasciaTop - 30;
    const radius = drainage.gutterWidth / 2;
    const centre2 = fascia.thickness + radius;
    const gutter = Array.from({ length: 9 }, (_, i) => {
      const angle = Math.PI * i / 8;
      return [centre2 - radius * Math.cos(angle), rim - radius * Math.sin(angle)];
    });
    return {
      board: [
        [0, fasciaTop],
        [fascia.thickness, fasciaTop],
        [fascia.thickness, fasciaTop - fascia.depth],
        [0, fasciaTop - fascia.depth]
      ],
      gutter,
      outlet: [centre2, rim - radius],
      apron: tiles ? [atEave(-100, deck + 1), atEave(0, deck + 1)] : [atEave(-35, underlay + 1), atEave(0, underlay + 1)],
      yepStrip: tiles ? [atEave(-tileEaveStripWidth, deck + 0.5), atEave(0, deck + 0.5)] : null,
      drip: [fascia.thickness + 20, rim - 12]
    };
  }
  function roofAssembly({ rafterDepth, slope, roofMaterial }) {
    const vertical = Math.hypot(1, slope);
    const rafters = rafterDepth * vertical;
    const deck = rafters + 23 * vertical;
    const underlay = deck + 3 * vertical;
    const counterBattens = underlay + (roofMaterial === "tiles" ? 25 * vertical : 0);
    const covering = counterBattens + (roofMaterial === "tiles" ? 25 * vertical : 0);
    const baffle = rafters - Math.min(45, rafterDepth / 2) * vertical;
    return { vertical, rafters, deck, underlay, counterBattens, covering, baffle };
  }
  function roofRun(model) {
    return model.length + model.frontOverhang - houseFacadeOffset(model);
  }
  function standingFlashing(model) {
    const { roofWidth, doorSideOverhang, rear, roofMaterial, tileRise, flashingHeight } = model;
    const coverRise = roofMaterial === "tiles" ? tileRise : 8;
    const bottom = rear + roofAssembly(model).covering + coverRise + 2;
    return {
      left: -doorSideOverhang,
      right: roofWidth - doorSideOverhang,
      bottom,
      top: bottom + flashingHeight,
      coverRise,
      apronRun: Math.min(150, roofRun(model))
    };
  }
  function tileGaugeLimit(pitch) {
    return pitch < 18 ? 320 : pitch < 22 ? 340 : 375;
  }
  function roofWidthRange(width, doorSideOverhang, step, maxOverhang) {
    return {
      min: Math.ceil((width + doorSideOverhang) / step) * step,
      max: Math.floor((width + doorSideOverhang + maxOverhang) / step) * step
    };
  }
  function isLowPitchMetal(material, pitch) {
    return material === "standingSeam" && pitch < roofMaterials.tiles.minimumPitch;
  }
  function roofPitchGuidance(material, pitch) {
    const system = roofMaterials[material];
    if (!system) return { valid: false, message: "Choose a recognized roof covering." };
    if (pitch < system.minimumPitch) {
      const message = material === "tiles" ? "Roof tiles need at least 14\xB0. Choose standing-seam metal or increase the pitch." : "Standing-seam metal needs at least 6\xB0. Increase the pitch.";
      return { valid: false, message };
    }
    if (material === "tiles") {
      const underlay2 = pitch < 22 ? "14\xB0\u201322\xB0 tile roofs need a high-grade, fully sealed underlayment with taped or welded seams." : "Use a continuous roof underlay beneath the tiles; keep the cavity ventilated and drain the underlay at the eaves.";
      return { valid: true, message: `${underlay2} Over the solid deck and counter-battens, set tile battens to the supplier\u2019s exposure gauge. Have rafter depth and spacing checked for tile weight, snow and deflection.` };
    }
    const underlay = isLowPitchMetal(material, pitch) ? "Below 14\xB0, use a double-seamed standing-seam metal system rated for the actual pitch, over solid decking and sealed underlayment." : "Use a continuous waterproof underlayment on a solid deck beneath the metal covering.";
    return { valid: true, message: `${underlay} Confirm deck support spacing, minimum pitch and clip fixings with the sheet supplier. Lighter sheets do not remove the need to check snow loads and wind uplift.` };
  }
  function buildRoofSchedule(model) {
    const { roofWidth: widthWithOverhang, frontOverhang, slope, pitch, roofMaterial } = model;
    const slopedRun = roofRun(model) * Math.hypot(1, slope);
    const area = widthWithOverhang * slopedRun / 1e6;
    const edgeLength = widthWithOverhang / 1e3;
    const vergeLength = 2 * slopedRun / 1e3;
    const lowPitchMetal = isLowPitchMetal(roofMaterial, pitch);
    const sealedTiles = roofMaterial === "tiles" && pitch < 22;
    const underlayment = sealedTiles ? "High-grade sealed underlayment with taped or welded seams" : lowPitchMetal ? "Sealed underlayment rated for the low-pitch metal system" : "Continuous roof underlayment over solid sheathing";
    const covering = lowPitchMetal ? "Double-seamed standing-seam metal covering" : `${roofMaterials[roofMaterial].label} covering`;
    return [
      {
        id: `covering-${roofMaterial}${lowPitchMetal ? "-low-pitch" : ""}`,
        role: covering,
        quantity: area * 1.1,
        unit: "m\xB2",
        basis: "Roof area plus 10\xA0% laps / cuts"
      },
      { id: "roof-deck", role: "Solid roof deck / sheathing", quantity: area * 1.05, unit: "m\xB2", basis: "Net roof area plus 5\xA0% cuts" },
      {
        id: `underlayment-${roofMaterial}-${lowPitchMetal ? "low-pitch-sealed" : sealedTiles ? "sealed" : "standard"}`,
        role: underlayment,
        quantity: area * 1.1,
        unit: "m\xB2",
        basis: "Continuous secondary water barrier"
      },
      {
        id: "front-bearing-cap",
        role: "Bevelled front bearing cap",
        quantity: model.width / 1e3,
        unit: "m",
        basis: "Continuous bearing over the front wall framing; specify section and fixings separately"
      },
      { id: "roof-fasteners", role: "Roofing fasteners, closures & seals", quantity: 1, unit: "allowance", basis: "System-specific; verify with supplier" },
      { id: "eave-soffit", role: "Vented eaves soffit / rafter-tail protection", quantity: widthWithOverhang * frontOverhang / 1e6, unit: "m\xB2", basis: "Front overhang area; coordinate ventilation with the roof system" },
      ...roofMaterial === "tiles" ? [
        { id: "verge-cap", role: "Timber verge cap", quantity: vergeLength, unit: "m", basis: "Both verges; dimensions to be verified" },
        { id: "verge-fillet", role: "Verge support fillet", quantity: vergeLength, unit: "m", basis: "Both verges; dimensions and fixing to be verified" },
        { id: "verge-underflashing", role: "Verge underflashing / underlay upstand", quantity: vergeLength, unit: "m", basis: "Allowance; confirm the selected roof system" }
      ] : [],
      { id: "verge-flashing", role: "Metal verge flashing", quantity: vergeLength, unit: "m", basis: roofMaterial === "tiles" ? "Cap flashing on both verges" : "Both sloping roof edges" },
      { id: "eave-flashing", role: "Metal eave drip flashing (Fotpl\xE5t)", quantity: edgeLength, unit: "m", basis: "Directs water into the gutter" },
      ...roofMaterial === "tiles" ? [
        {
          id: "eave-yep-strip",
          role: "Remsa av YEP 2500",
          quantity: edgeLength,
          unit: "m",
          basis: "Separate eave strip beneath the fotpl\xE5t; confirm strip width and laps with the tile system supplier"
        }
      ] : [],
      { id: "wall-abutment", role: "Standing flashing (st\xE5ndskiva) at house wall", quantity: edgeLength, unit: "m", basis: "Tie into the wall drainage layer behind the cladding; verify upstand, ends and laps" },
      { id: "gutter", role: "Half-round gutter", quantity: edgeLength, unit: "m", basis: `${drainage.gutterWidth} mm wide at the front eave` },
      { id: "downpipe", role: "Downpipe and outlet", quantity: 1, unit: "set", basis: `${drainage.pipeDiameter} mm diameter with a ${drainage.gutterWidth}/${drainage.pipeDiameter} outlet at the right-hand end` },
      { id: "fascia-fasteners", role: "Corrosion-resistant trim fixings", quantity: 1, unit: "allowance", basis: "For fascia, bargeboards and flashings" }
    ];
  }

  // js/number-format.js
  function createNumberFormat(options) {
    const formatter = new Intl.NumberFormat("en", options);
    return {
      format(value) {
        return formatter.formatToParts(value).map((part) => {
          if (part.type === "group") return "\u202F";
          if (part.type === "percentSign") return `\xA0${part.value}`;
          return part.value;
        }).join("");
      }
    };
  }

  // js/controls.js
  var dimension = createNumberFormat({ maximumFractionDigits: 0 });
  var windowSizeStep = 100;
  var timberSections = deromeCatalogue.filter((item) => item.family === "frame");
  var timberWidths = [...new Set(timberSections.map((item) => item.width))];
  var timberDepths = [...new Set(timberSections.map((item) => item.depth))].sort((a, b) => a - b);
  var trimWidths = [0, ...deromeCatalogue.filter((item) => item.family === "panel").map((item) => item.width)];
  var boardWidths = trimWidths.filter((value) => value > 0);
  var windowModules = Array.from({ length: 11 }, (_, i) => 500 + i * windowSizeStep);
  function createControls($) {
    const layerMenu = $("wall-layers");
    const roofPresets = [...layerMenu.querySelectorAll("[data-roof-preset]")];
    const roofMaterial = $("roof-material");
    const roofFinish = $("roof-finish");
    const footingLayout = $("footing-layout");
    const layerOptions = layerMenu.querySelector(".layer-options");
    const roofOptions = layerMenu.querySelector(".roof-options");
    if (!layerOptions || !roofOptions) throw new Error("The drawing layer controls are missing.");
    const wallLayers = [
      ["trim", "Opening trim", "#f7f8ee"],
      ["cover", "Cover boards", "var(--porch-color)"],
      ["base", "Base boards", "var(--porch-base-color)"],
      ["nailers", "Horizontal nailers", "#a87147"],
      ["counter", "Vertical counter-battens", "#ba8f61"],
      ["wind", "Wind barrier", "#739489"],
      ["exterior", "Exterior insulation (optional)", "#c1ad79", false],
      ["studs", "Studs, plates & headers", "#d9ab76"],
      ["cavity", "Stud-bay insulation", "#efd382"],
      ["vapour", "Vapour control", "#8ba8c9"],
      ["chipboard", "Chipboard (sp\xE5nskiva)", "#bd986d"],
      ["gypsum", "Drywall", "#ecebe3"]
    ];
    const wallVisibility = Object.fromEntries(wallLayers.map(([key, , , checked = true]) => [key, checked]));
    const wallGroups = [
      ["trim", "Opening trim", ["trim"]],
      ["base", "Cladding baseboards", ["base"]],
      ["cover", "Cladding coverboards", ["cover"]],
      ["nailers", "Battens", ["nailers", "counter"]],
      ["wind", "Wind barrier", ["wind"]],
      ["studs", "Wall framing", ["studs"]],
      ["cavity", "Wall insulation", ["cavity"]],
      ["exterior", "Exterior insulation (optional)", ["exterior"]],
      ["gypsum", "Interior lining & vapour control", ["vapour", "chipboard", "gypsum"]]
    ];
    function layerOption(container, key, label, colour, kind) {
      const row = document.createElement("label");
      row.className = "view-toggle";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.dataset[kind] = key;
      input.setAttribute("aria-controls", "drawing");
      const swatch = document.createElement("i");
      swatch.className = "swatch";
      swatch.style.background = colour;
      swatch.setAttribute("aria-hidden", "true");
      row.append(input, swatch, label);
      container.append(row);
      return input;
    }
    const wallInputs = Object.fromEntries(wallGroups.map(([key, label, members]) => {
      const colour = wallLayers.find(([layer]) => layer === key)[2];
      return [key, { input: layerOption(layerOptions, key, label, colour, "wallLayer"), members }];
    }));
    const roofInputs = Object.fromEntries([
      ["covering", "Roof covering", "#a9573f"],
      ["sideEdge", "Side roof edges", "#a3a8a9"],
      ["frontEdge", "Front roof edge", "#555b5c"],
      ["battens", "Tile battens & counter-battens", "#ba8f61"],
      ["underlay", "Roof underlay", "#57575a"],
      ["deck", "Roof decking", "#d5aa76"],
      ["framing", "Rafters & wall ledger", "#d9ab76"],
      ["insulation", "Roof insulation & ventilation baffle", "#efd382"],
      ["vapour", "Ceiling vapour control", "#8ba8c9"],
      ["ceilingBattens", "Ceiling battens", "#c49b71"],
      ["ceiling", "Ceiling lining", "#ecebe3"]
    ].map(([key, label, colour]) => [key, layerOption(roofOptions, key, label, colour, "roofLayer")]));
    const doorButton = $("toggle-door");
    const groundButton = $("toggle-ground");
    const doorHanding = $("door-handing");
    const doorWindow = $("door-window");
    const fields = {};
    const windowSides = ["front", "right"];
    const windowMuntins = {};
    const houseWindowPresence = {};
    const houseWindows = {
      houseLeft: { label: "Left house window", sill: 1390, width: 1300, height: 1100 },
      houseExtraLeft: { label: "Additional left house window", offset: 1050, sill: 1390, width: 700, height: 1100 },
      houseUpper: { label: "Upper house window", offset: 3244, sill: 3490, width: 700, height: 500 },
      houseExtraRight: { label: "Additional right house window", offset: 5150, sill: 1390, width: 700, height: 1100 },
      houseRight: { label: "Right house window", offset: 7188, sill: 1390, width: 1300, height: 1100 }
    };
    const houseBasementWindows = {
      houseBasementLeft: { label: "Left basement window", offset: -1100, sill: 150, width: 900, height: 300 },
      houseBasementExtraLeft: { label: "Additional left basement window", offset: 1050, sill: 150, width: 700, height: 300 },
      houseBasementExtraRight: { label: "Additional right basement window", offset: 5150, sill: 150, width: 700, height: 300 },
      houseBasementRight: { label: "Right basement window", offset: 7388, sill: 150, width: 900, height: 300 }
    };
    function makeField(group, [key, title, initial, min = 0, unit = "mm", max = 5e4, step = unit === "mm" ? 1 : "any", choices]) {
      const label = document.createElement("label");
      label.textContent = title;
      const box = document.createElement("span");
      box.className = "number";
      const input = document.createElement(choices ? "select" : "input");
      Object.assign(input, { name: key, id: key, required: true });
      input.dataset.initial = initial;
      if (choices) {
        for (const value of choices) input.add(new Option(`${dimension.format(value)} ${unit}`, value, value === initial, value === initial));
      } else {
        Object.assign(input, {
          type: "number",
          min,
          max,
          step,
          defaultValue: initial,
          inputMode: unit === "mm" ? "numeric" : "decimal"
        });
        input.dataset.unit = unit;
      }
      const fieldTitle = windowSides.includes(group) ? `${group} window: ${title.toLowerCase().replace(/^window /, "")}` : Object.hasOwn(houseWindows, group) ? `${houseWindows[group].label}: ${title.toLowerCase()}` : Object.hasOwn(houseBasementWindows, group) ? `${houseBasementWindows[group].label}: ${title.toLowerCase()}` : group === "houseCladding" ? `Existing house: ${title.toLowerCase()}` : title;
      input.setAttribute("aria-label", unit ? `${fieldTitle} (${unit === "mm" ? "millimetres" : "degrees"})` : fieldTitle);
      const suffix = document.createElement("span");
      suffix.className = "unit";
      suffix.textContent = unit;
      suffix.setAttribute("aria-hidden", "true");
      box.append(input);
      if (!choices) box.append(suffix);
      label.append(box);
      fields[key] = input;
      return label;
    }
    function addFields(group, specs) {
      for (const spec of specs) {
        $(group).append(makeField(group, spec));
      }
    }
    const stockSize = (key, title, initial, choices) => [key, title, initial, Math.min(...choices), "mm", Math.max(...choices), 1, choices];
    const windowSize = (key, title, initial) => stockSize(key, title, initial, windowModules);
    const measuredWindowSize = (key, title, initial, max) => [key, title, initial, 100, "mm", max, 1];
    addFields("slab", [
      ["width", "Slab width", 2800, 1200, "mm", 6e3, 1],
      ["length", "Slab length", 2200, 1200, "mm", 6e3, 1],
      ["slabHeight", "Slab height", 139, 0, "mm", 399, 1],
      ["slabDepth", "Slab depth", 1, 1, "mm", 399, 1],
      ["drip", "Drip", 60, 0, "mm", 399, 1]
    ]);
    addFields("footings", [
      stockSize("footingDiameter", "Pier diameter", 251, [150, 190, 251, 302, 403]),
      ["footingDepth", "Pier depth", 400, 300, "mm", 3e3, 1]
    ]);
    addFields("door", [
      stockSize("doorWidth", "Door opening width", 1e3, [800, 900, 1e3, 1100]),
      stockSize("doorHeight", "Door opening height", 2100, [2e3, 2100, 2200]),
      ["doorThickness", "Door leaf thickness", 70, 40, "mm", 100, 1],
      ["offset", "Offset from house", 550, 0, "mm", 5e3, 1]
    ]);
    for (const side of windowSides) {
      addFields(side, [
        windowSize(side + "Width", "Window width", 900),
        windowSize(side + "Height", "Window height", 1e3),
        [side + "Bottom", "Bottom clearance", 900, 0, "mm", 2e4],
        [side + "Left", "Left clearance", side === "front" ? 805 : 528, 0, "mm", 6e3]
      ]);
      const label = document.createElement("label");
      label.textContent = "Muntins (spr\xF6js)";
      const select = document.createElement("select");
      select.id = `${side}-muntins`;
      select.setAttribute("aria-label", `${side} window muntins`);
      for (const [value, { label: option }] of Object.entries(muntinPatterns)) {
        select.add(new Option(option, value, value === "cross", value === "cross"));
      }
      label.append(select);
      $(side).append(label);
      windowMuntins[side] = select;
    }
    addFields("trims", [stockSize("trimWidth", "Trim width", 95, trimWidths)]);
    const trimLabel = document.createElement("label");
    trimLabel.textContent = "Trim colour";
    const trimColour = document.createElement("input");
    Object.assign(trimColour, { id: "trim-colour", type: "color", defaultValue: "#f5efe1" });
    trimColour.setAttribute("aria-label", "Opening trim colour");
    trimLabel.append(trimColour);
    $("trims").append(trimLabel);
    addFields("walls", [
      ["frontWallHeight", "Front wall height", 2350, 2e3, "mm", 3500, 1]
    ]);
    addFields("roof", [
      ["pitch", "Roof angle", 14, 0, "\xB0", 60],
      ["frontOverhang", "Front overhang", 350, 0, "mm", 1e3, 1],
      ["doorSideOverhang", "Door-side overhang (left)", 180, 0, "mm", 1e3, 1],
      ["rightOverhang", "Right side overhang", 180, 0, "mm", 1e3, 1],
      ["flashingHeight", "Standing flashing height", 150, 50, "mm", 500, 1]
    ]);
    addFields("roofTiles", [
      stockSize("tileWidth", "Tile covering width", 300, Object.keys(tileSystems).map(Number)),
      ["tileLength", "Exposed tile length / batten gauge", 310, 310, "mm", 375, 1],
      ["tileRise", "Tile profile rise", 55, 15, "mm", 100, 1]
    ]);
    addFields("studs", [
      ["studSpacing", "Stud spacing", 600, 300, "mm", 600, 1],
      stockSize("studWidth", "Stud width", 45, timberWidths),
      stockSize("studDepth", "Stud depth", 95, timberDepths)
    ]);
    addFields("rafters", [
      ["rafterSpacing", "Maximum main rafter spacing", 600, 300, "mm", 600, 1],
      stockSize("rafterWidth", "Rafter width", 45, timberWidths),
      stockSize("rafterDepth", "Rafter depth", 170, timberDepths)
    ]);
    addFields("housePosition", [
      ["slabOriginOffset", "Origin to slab left edge", 3494, -4e4, "mm", 4e4, 1]
    ]);
    function addWindowRows(table, windows, basement) {
      for (const [key, values] of Object.entries(windows)) {
        const row = document.createElement("tr");
        row.dataset.window = key;
        const heading = document.createElement("th");
        heading.scope = "row";
        heading.textContent = values.label.replace(/ (house|basement) window$/, "");
        const presenceCell = document.createElement("td");
        const present = document.createElement("input");
        Object.assign(present, { type: "checkbox", id: key + "Present", defaultChecked: true });
        present.setAttribute("aria-label", `${values.label} present`);
        houseWindowPresence[key] = present;
        presenceCell.append(present);
        row.append(heading, presenceCell);
        const specs = [
          measuredWindowSize(key + "Width", "Width", values.width, basement ? 3e3 : 4e3),
          measuredWindowSize(key + "Height", "Height", values.height, basement ? 1500 : 3e3),
          values.offset === void 0 ? null : [
            key === "houseRight" ? "houseWindowGap" : key + "Offset",
            "Left edge from window reference",
            values.offset,
            -4e4,
            "mm",
            4e4,
            1
          ],
          [key + "Sill", basement ? "Sill height above base bottom" : "Sill height above ground", values.sill, 0, "mm", basement ? 3e3 : 12400, 1]
        ];
        for (const spec of specs) {
          const cell2 = document.createElement("td");
          if (spec) {
            makeField(key, spec);
            const input = fields[spec[0]];
            cell2.append(input);
          }
          row.append(cell2);
        }
        $(table).append(row);
      }
    }
    addWindowRows("house-window-rows", houseWindows, false);
    addWindowRows("basement-window-rows", houseBasementWindows, true);
    addFields("houseWall", [
      ["houseWallLeft", "Wall left edge from origin", -505, -4e4, "mm", 4e4, 1],
      ["houseWallWidth", "House wall width", 10798, 3e3, "mm", 3e4, 1],
      ["houseWallHeight", "House wall height above ground", 4540, 2500, "mm", 12400, 1],
      ["houseBaseHeight", "Concrete base height", 600, 0, "mm", 3e3, 1],
      ["houseBaseRecession", "Basement recession", 100, 0, "mm", 500, 1]
    ]);
    addFields("houseCladding", [
      stockSize("houseBaseBoardWidth", "Base-board width", 150, [...boardWidths, 150].sort((a, b) => a - b)),
      stockSize("houseCoverBoardWidth", "Cover-board width", 40, [30, 40, ...boardWidths])
    ]);
    addFields("houseEntry", [
      ["houseEntryWidth", "Entry width", 2e3, 400, "mm", 1e4, 1],
      ["houseEntryDepth", "Entry depth", 1200, 200, "mm", 1e4, 1],
      ["houseEntryOffset", "Entry centre from origin", 4894, -4e4, "mm", 4e4, 1]
    ]);
    addFields("hedge", [
      ["hedgeDistance", "Distance from house", 3500, 500, "mm", 2e4, 1],
      ["hedgeHeight", "Hedge height", 1500, 300, "mm", 5e3, 1]
    ]);
    addFields("propertyLine", [
      ["propertyLineDistance", "Distance from house", 3500, 0, "mm", 2e4, 1]
    ]);
    function syncTimberSizes() {
      for (const prefix of ["stud", "rafter"]) {
        const depth = fields[prefix + "Depth"];
        const previous = Number(depth.value);
        const choices = timberSections.filter((item) => item.width === Number(fields[prefix + "Width"].value)).map((item) => item.depth);
        const next = choices.reduce((best, value) => Math.abs(value - previous) < Math.abs(best - previous) ? value : best);
        depth.replaceChildren(...choices.map((value) => new Option(`${value} mm`, value, String(value) === depth.dataset.initial, value === next)));
      }
    }
    syncTimberSizes();
    return {
      layerMenu,
      roofPresets,
      footingLayout,
      wallLayers,
      wallVisibility,
      wallInputs,
      roofInputs,
      doorButton,
      groundButton,
      doorHanding,
      doorWindow,
      roofMaterial,
      roofFinish,
      fields,
      windowSides,
      trimColour,
      houseWindows,
      houseBasementWindows,
      houseWindowPresence,
      windowMuntins,
      syncTimberSizes
    };
  }

  // js/bom.js
  var kerf = 3;
  var roles = {
    stud: "Studs",
    "wall-plate": "Wall plates",
    "window-sill": "Window sills",
    "opening-header": "Opening headers"
  };
  var locations = {
    Studs: "Wall framing",
    "Wall plates": "Wall framing",
    "Window sills": "Wall framing",
    "Opening headers": "Wall framing",
    "Base cladding boards": "Porch cladding (base boards)",
    "Cover cladding boards": "Porch cladding (cover boards)",
    "Vertical counter-battens": "Behind porch cladding (counter-battens)",
    "Horizontal nailers": "Behind porch cladding (nailers)",
    "Window trim": "Porch window surrounds",
    "Opening trim": "Porch door surround",
    Rafters: "Roof framing (rafters)",
    "Side bearing rafters": "Roof framing (side bearing rafters)",
    "Fly rafters": "Roof verges (fly rafters)",
    "Roof counter-battens": "Beneath the tiles (counter-battens)",
    "Tile battens": "Beneath the tiles (tile battens)",
    "Verge outriggers": "Roof overhangs (outriggers)",
    "Verge infill blocking": "Roof verges (blocking)",
    "Wall ledger": "Roof-to-house connection (ledger)",
    "Eave fascia": "Front eave (fascia)",
    Bargeboards: "Roof verges (vindskivor)",
    "Ceiling battens": "Porch ceiling (battens)"
  };
  function lumberLocations(cuts) {
    return [...new Set(cuts.map(({ role }) => locations[role] ?? role))].sort();
  }
  function takeoff(model) {
    const {
      width,
      length,
      studWidth,
      studDepth,
      studSpacing,
      frontWallHeight,
      rear,
      slope,
      windows,
      offset,
      doorWidth,
      doorHeight,
      rafterWidth,
      rafterDepth,
      drip,
      houseBaseBoardWidth,
      houseCoverBoardWidth
    } = model;
    const factor = Math.hypot(1, slope);
    const cuts = [];
    function add(role, family, width2, depth, length2) {
      if (length2 <= 0) return;
      cuts.push({ role, family, width: width2, depth, length: Math.ceil(length2 - 1e-8) });
    }
    const start = houseFacadeOffset(model);
    const door = { start: start + offset, end: start + offset + doorWidth, bottom: 0, top: doorHeight };
    const sideTop = (u) => rear + slope * (start - u);
    const walls = [
      { key: "door", end: sideFrameEnd(model), face: length, top: sideTop, op: door },
      { key: "front", end: width, face: width, top: () => frontWallHeight, op: windows.front },
      { key: "right", end: sideFrameEnd(model), face: length, top: sideTop, op: windows.right }
    ];
    for (const { key, end, face, top, op } of walls) {
      const framingStart = key === "front" ? 0 : sideFrameStart(model);
      for (const { a, b, low, high, kind } of wallMembers(framingStart, end, top, op, studWidth, studSpacing, key !== "door")) {
        const height = (u) => clippedHeight(top, high, u) - clippedHeight(top, low, u);
        if (Math.max(height(a), height(b)) <= 0) continue;
        const cut = kind === "stud" ? Math.max(height(a), height(b)) : high(a) === top(a) && high(b) === top(b) && kind === "wall-plate" ? Math.hypot(b - a, top(b) - top(a)) : b - a;
        add(roles[kind], "frame", studWidth, studDepth, cut);
      }
      const shift = key === "front" ? -porchExteriorDepth : 0;
      const cladding = claddingLayout(face + porchExteriorDepth - shift, houseBaseBoardWidth, houseCoverBoardWidth);
      if (!cladding) throw new Error(`Cladding boards do not fit the ${key} wall.`);
      for (const [layer, role, stockWidth, depth] of [
        ["base", "Base cladding boards", houseBaseBoardWidth, 22],
        ["cover", "Cover cladding boards", houseCoverBoardWidth, 22],
        ["counter", "Vertical counter-battens", 48, 25]
      ]) {
        const spans = layer === "counter" ? counterBattenSpans(face) : cladding[layer];
        const base = layer === "counter" ? 0 : -drip;
        for (const [from, to] of spans) {
          const a = from + (layer === "counter" ? 0 : shift), b = to + (layer === "counter" ? 0 : shift);
          const head = top(Math.max(0, a));
          const put = (cut) => add(role, layer === "counter" ? "batten" : "panel", stockWidth, depth, cut);
          if (a >= op.start && b <= op.end) {
            if (key !== "door") put(Math.min(head, op.bottom) - base);
            put(head - op.top);
          } else put(head - base);
        }
      }
      for (let z = 0; z < top(0); z += 600) {
        const run = slope && key !== "front" ? Math.min(face, start + (rear - z) / slope) : face;
        const nailer = (cut) => add("Horizontal nailers", "batten", 48, 25, cut);
        if (z >= op.bottom && z + 48 <= op.top && run > op.start) {
          nailer(op.start);
          nailer(run - op.end);
        } else nailer(run);
      }
      const trimWidth = model.trimWidth;
      if (key !== "door") {
        for (const board of porchWindowTrim(op, { start: key === "front" ? 0 : start, end: face, top }, model.wallThickness, trimWidth)) {
          add("Window trim", "panel", board.width, board.thickness, board.length);
        }
      } else if (trimWidth > 0) {
        for (const u of [op.start, op.end]) add("Opening trim", "panel", trimWidth, 22, Math.min(top(u), op.top) - op.bottom);
        const span = Math.min(face, op.end + trimWidth) - Math.max(0, op.start - trimWidth);
        add("Opening trim", "panel", trimWidth, 22, span);
      }
    }
    const roof = roofFrame(model);
    for (const { kind } of roof.rafters) {
      const role = kind === "rafter" ? "Rafters" : kind === "bearing-rafter" ? "Side bearing rafters" : "Fly rafters";
      add(role, "frame", rafterWidth, rafterDepth, roof.rafterLength);
      if (model.roofMaterial === "tiles") add("Roof counter-battens", "batten", rafterWidth, 25, roof.slopedRun);
    }
    if (model.roofMaterial === "tiles") {
      for (let i = 0; i < Math.ceil(roof.slopedRun / model.tileLength - 1e-8); i++) {
        add("Tile battens", "batten", 38, 25, model.roofWidth);
      }
    }
    const ripStock = (width2, depth) => Math.min(...deromeCatalogue.filter((item) => item.family === "frame" && item.width === width2 && item.depth >= depth).map((item) => item.depth));
    for (const { left, right } of roof.outriggers) {
      add("Verge outriggers", "frame", outriggerWidth, ripStock(outriggerWidth, roof.drop + slope * outriggerWidth), right - left);
    }
    for (const { start: start2, end } of roof.vergeBlocking) {
      add("Verge infill blocking", "frame", rafterWidth, ripStock(rafterWidth, roof.drop / factor), (end - start2) * factor);
    }
    add("Wall ledger", "frame", roofLedgerDepth, roofLedgerSection(model).height, model.roofWidth);
    add("Eave fascia", "panel", fascia.depth, fascia.thickness, model.roofWidth);
    for (const size of [bargeboard.lower, bargeboard.upper]) {
      for (let i = 0; i < 2; i++) add("Bargeboards", "panel", size, bargeboard.thickness, roof.slopedRun);
    }
    const inside = model.wallThickness - porchExteriorDepth;
    for (let y = start; y < length - inside; y += 400) {
      add("Ceiling battens", "service", 45, 28, width - 2 * inside);
    }
    return cuts;
  }
  function matchLumber({ family, width, depth }, catalogue = deromeCatalogue) {
    const rippable = family === "panel" || family === "service" || family === "batten";
    return catalogue.filter((item) => item.family === family && item.depth === depth && (rippable ? item.width >= width : item.width === width)).sort((a, b) => a.width - b.width)[0];
  }
  function allocate(cuts, variants, minimumLength) {
    const boards = [];
    const missing = [];
    for (const cut of cuts) {
      const usable = (length) => length === cut.length || length >= cut.length + kerf;
      let best;
      for (const board of boards) {
        if (usable(board.left) && (!best || board.left < best.left)) best = board;
      }
      if (!best) {
        const stock = variants.find((item) => item.length >= minimumLength && usable(item.length));
        if (!stock) {
          missing.push(cut);
          continue;
        }
        best = { stock, left: stock.length, cuts: [] };
        boards.push(best);
      }
      best.left = Math.max(0, best.left - cut.length - kerf);
      best.cuts.push(cut);
    }
    return { boards, missing };
  }
  function planLumber(requirements, catalogue = deromeCatalogue) {
    const pools = /* @__PURE__ */ new Map();
    for (const cut of requirements) {
      const product2 = matchLumber(cut, catalogue);
      const key = product2 ?? `${cut.family}:${cut.width}:${cut.depth}`;
      if (!pools.has(key)) pools.set(key, { product: product2, cuts: [] });
      pools.get(key).cuts.push(cut);
    }
    return [...pools.values()].flatMap(({ product: product2, cuts }) => {
      const variants = [...product2?.stock ?? []].sort((a, b) => a.length - b.length);
      cuts.sort((a, b) => b.length - a.length);
      let plan = allocate(cuts, variants, 0);
      const metres = ({ boards }) => boards.reduce((sum, board) => sum + board.stock.length, 0);
      for (const { length } of variants.slice(1)) {
        const candidate = allocate(cuts, variants, length);
        if (candidate.missing.length === plan.missing.length && (metres(candidate) < metres(plan) || metres(candidate) === metres(plan) && candidate.boards.length < plan.boards.length)) plan = candidate;
      }
      const rows = /* @__PURE__ */ new Map();
      for (const { stock, cuts: cuts2 } of plan.boards) {
        if (!rows.has(stock.sku)) rows.set(stock.sku, { product: product2, stock, cuts: [], boards: [] });
        const row = rows.get(stock.sku);
        row.cuts.push(...cuts2);
        row.boards.push(cuts2);
      }
      const stockRows = [...rows.values()].sort((a, b) => a.stock.length - b.stock.length);
      if (plan.missing.length) stockRows.push({ product: product2, cuts: plan.missing, boards: [] });
      return stockRows;
    });
  }
  function buildBom(model) {
    return planLumber(takeoff(model));
  }

  // js/lumber-prices.js
  var lumberPriceDate = "2026-12-03";
  var hornbach = (amount, path) => ({
    amount,
    url: `https://www.hornbach.se/p/${path}/`,
    basis: "Hornbach retail estimate",
    unit: "metre"
  });
  var kBygg = (piecePrice, length, path) => ({
    amount: Math.round(piecePrice / length * 100) / 100,
    url: `https://k-bygg.se/produkt/${path}`,
    basis: "K-Bygg retail estimate",
    unit: "metre"
  });
  var c24Short = kBygg(85, 2.5, "regel-obh-45x70x2500-gran-c24/7322660079138");
  var prices = {
    "frame:45:70": c24Short,
    "frame:45:95": hornbach(30.75, "regel-45x95x3600-mm-c24/5116758"),
    "frame:45:120": hornbach(39.95, "regel-45x120x3600-mm-c24/5116761"),
    "frame:45:145": hornbach(51.65, "regel-45x145x3600-mm-c24/8552046"),
    "frame:45:170": hornbach(60.45, "regel-45x170x3600-mm-c24/8552048"),
    "frame:45:195": hornbach(65.95, "regel-45x195x3600-mm-c24/8552050"),
    "frame:45:220": hornbach(76.95, "regel-45x220x3600-mm-c24/8552052"),
    "frame:45:245": kBygg(629, 5.4, "regel-obh-45x245x5400-gran-c24/7340011920182"),
    "frame:70:70": {
      ...c24Short,
      amount: Math.round(c24Short.amount * 70 / 45 * 100) / 100,
      basis: "70 \xD7 70 proxy \xB7 scaled from K-Bygg 45 \xD7 70 C24"
    },
    "panel:70:22": hornbach(14.95, "ytterpanel-obehandlad-22x70x4200-mm/8350902"),
    "panel:95:22": hornbach(16.95, "ytterpanel-obehandlad-22x95x3000-mm/8350903"),
    "panel:120:22": hornbach(20.95, "ytterpanel-obehandlad-22x120x3000-mm/8350887"),
    "panel:145:22": hornbach(26.95, "ytterpanel-obehandlad-22x145x4200mm/8350891"),
    "panel:170:22": hornbach(30.95, "ytterpanel-obehandlad-22x170x4200-mm/8350893"),
    "panel:195:22": hornbach(37.95, "ytterpanel-obehandlad-22x195x4200-mm/8350894"),
    "batten:36:25": hornbach(6.95, "lakt-25x36x3600mm-g4-0-g4-3/5116786"),
    "batten:48:25": hornbach(8.75, "lakt-25x48x3600-mm-g4-0-g4-3/5116782"),
    "service:70:28": hornbach(18.45, "glespanel-28x70x4200-mm/8212211")
  };
  function lumberPrice({ family, width, depth }) {
    return prices[`${family}:${width}:${depth}`];
  }

  // js/roof-prices.js
  var roofPriceDate = "2026-12-03";
  var hornbach2 = (amount, path, basis = "Hornbach retail reference") => ({
    amount,
    url: `https://www.hornbach.se/p/${path}/`,
    basis
  });
  var sealed = hornbach2(
    85,
    "underlagsduk-mataki-haloten-steel-easyfix-3-1x12m/6102868",
    "Sealed underlay allowance; confirm the membrane and seams for your roof system"
  );
  var prices2 = {
    "covering-tiles": hornbach2(100, "takpanna-benders-palema-benderit-2-kupig-tegelrod/5135056", "Benders Palema price rounded from 98.21 SEK/m\xB2"),
    "covering-standingSeam": {
      amount: 389,
      url: "https://www.xn--pltgrossisten-qfb.se/takplat/trend/",
      basis: "Pl\xE5tgrossisten Plannja Trend 475 click-seam price reference"
    },
    "covering-standingSeam-low-pitch": {
      amount: 550,
      url: "https://www.xn--pltgrossisten-qfb.se/takplat/plannja-trend-275/",
      basis: "Double-seam materials allowance benchmarked against 559 SEK/m\xB2 narrow click-seam panels; these are not a low-pitch substitute"
    },
    "roof-deck": hornbach2(170, "raspontlucka-20x540x3600-mm-c14/8350899", "R\xE5spont decking price rounded from 169.24 SEK/m\xB2"),
    "underlayment-standingSeam-standard": hornbach2(83.25, "underlagsduk-mataki-haloten-steel-easyfix-3-1x12m/6102868"),
    "underlayment-standingSeam-low-pitch-sealed": sealed,
    "underlayment-tiles-standard": hornbach2(41.69, "underlagspapp-mataki-yap-2200-14-0-67x15m/5108188"),
    "underlayment-tiles-sealed": sealed,
    "front-bearing-cap": hornbach2(40, "regel-45x120x3600-mm-c24/5116761", "Timber stock allowance before bevel cutting; confirm the required section"),
    "roof-fasteners": hornbach2(
      500,
      "takpanneskruv-benders-palema-rostfri-4-8x75mm-100-pack/7991946",
      "Budget for system fasteners and seals, based on a 399 SEK screw pack plus a seal allowance"
    ),
    "metal-fasteners": hornbach2(
      500,
      "farmarskruv-precit-4-8x35mm-svart-250-pack/8457265",
      "Budget for system fasteners, clips and seals; a 220 SEK screw pack is a price benchmark only"
    ),
    "eave-soffit": hornbach2(
      260,
      "ytterpanel-grundmalad-22x95x3000-mm/8343217",
      "Soffit materials allowance: primed boards at 21.95 SEK/m plus ventilation trim"
    ),
    "verge-cap": hornbach2(22, "ytterpanel-grundmalad-22x95x3000-mm/8343217"),
    "verge-fillet": hornbach2(9, "lakt-25x48x3600-mm-g4-0-g4-3/5116782", "Batten stock price rounded; confirm the section"),
    "verge-underflashing": hornbach2(44, "nock-ranndalsremsa-mataki-haloten-0-5x15m/6754178", "Membrane strip price proxy (659 SEK per 15 m roll)"),
    "verge-flashing": hornbach2(90, "vindskivebeslag-lindab-visk-110x2000mm-svart/5143562"),
    "eave-flashing": hornbach2(85, "fotplat-lindab-svart-50x150x2000mm/5099602"),
    "eave-yep-strip": hornbach2(
      8.34,
      "underlagspapp-mataki-yap-2200-14-0-67x15m/5108188",
      "Budget proxy only: 0.20 m of strip width at 41.69 SEK/m\xB2; source YEP 2500 separately"
    ),
    "wall-abutment": hornbach2(
      160,
      "vagganslutning-precit-2000x30x0-5mm-antracit/12515989",
      "Custom st\xE5ndskiva allowance; standard wall flashing at 69.50 SEK/m is a lower-cost benchmark"
    ),
    gutter: hornbach2(
      180,
      "hangranna-lindab-svart-125x4000mm/5099499",
      "125 mm gutter at 73.75 SEK/m plus an allowance for brackets, ends and a joiner"
    ),
    downpipe: hornbach2(
      750,
      "stupror-lindab-silvermetallic-87x2500mm/7799021",
      "87 mm pipe at 259 SEK plus a 125/87 outlet, bends, clips and discharge fitting"
    ),
    "fascia-fasteners": hornbach2(
      200,
      "tt-trallskruv-thuresson-fastening-4-2x55mm-rostfritt-stal-a2-250-pack/8023358",
      "Trim fixing allowance; stainless wood screws and compatible flashing fixings"
    )
  };
  function roofPrice(id, material) {
    return prices2[id === "roof-fasteners" && material === "standingSeam" ? "metal-fasteners" : id];
  }

  // js/storage.js
  var STORAGE_KEY = "farstu-designer-settings-v1";
  var LUMBER_QUOTES_KEY = "farstu-derome-quotes-v1";
  var ROOF_QUOTES_KEY = "farstu-roof-quotes-v1";
  var PERMIT_SETTINGS_KEY = "farstu-permit-settings-v1";
  function clearLocalConfiguration() {
    try {
      for (const key of [LUMBER_QUOTES_KEY, ROOF_QUOTES_KEY, PERMIT_SETTINGS_KEY, STORAGE_KEY]) {
        localStorage.removeItem(key);
      }
      return "";
    } catch (error) {
      console.error("Unable to clear local Farstu configuration.", error);
      return "Local configuration could not be fully deleted. Check browser storage settings and try again.";
    }
  }
  function loadSettings() {
    try {
      const serialized = localStorage.getItem(STORAGE_KEY);
      if (serialized === null) return { value: null, error: "" };
      const value = JSON.parse(serialized);
      if (!value || value.version !== 1 || typeof value.fields !== "object" || value.fields === null || Array.isArray(value.fields)) {
        return { value: null, error: "Saved settings are not recognized; defaults were loaded." };
      }
      return { value, error: "" };
    } catch (error) {
      console.error("Unable to load saved designer settings.", error);
      return { value: null, error: "Saved settings could not be read; defaults were loaded." };
    }
  }
  function saveSettings(value) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      return "";
    } catch (error) {
      console.error("Unable to save designer settings.", error);
      return "Settings could not be saved in this browser.";
    }
  }
  function downloadSettings(value) {
    let url;
    let link;
    try {
      const file = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
      url = URL.createObjectURL(file);
      link = document.createElement("a");
      link.href = url;
      link.download = "farstu-designer-settings.json";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1e3);
      return "Settings exported as farstu-designer-settings.json.";
    } catch (error) {
      if (link?.isConnected) link.remove();
      if (url) URL.revokeObjectURL(url);
      console.error("Unable to export designer settings.", error);
      return "Settings could not be exported in this browser.";
    }
  }

  // js/bom-view.js
  var maxQuote = 1e7;
  var validQuote = (amount) => amount === null || Number.isFinite(amount) && amount >= 0 && amount <= maxQuote;
  var number = createNumberFormat({ maximumFractionDigits: 3 });
  var money = createNumberFormat({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var invalidQuoteMessage = `Enter a quote from 0 to ${number.format(maxQuote)} SEK or leave the field blank. The previous quote is unchanged.`;
  var crossSection = (item) => item.family === "frame" ? `${item.width} \xD7 ${item.depth}` : `${item.depth} \xD7 ${item.width}`;
  function cell(row, value, className) {
    const td = row.insertCell();
    td.textContent = value;
    if (className) td.className = className;
    return td;
  }
  function priceSource(estimate) {
    const source = document.createElement("a");
    if (estimate) {
      source.href = estimate.url;
      source.textContent = estimate.basis;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
    }
    return source;
  }
  function readQuotes(status) {
    try {
      const text = localStorage.getItem(LUMBER_QUOTES_KEY);
      if (text === null) return /* @__PURE__ */ new Map();
      const quotes = JSON.parse(text);
      if (!Array.isArray(quotes) || !quotes.every((entry) => Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string" && ["piece", "metre"].includes(entry[1]?.unit) && validQuote(entry[1].amount))) {
        throw new Error("Unrecognized quote format.");
      }
      return new Map(quotes);
    } catch (error) {
      console.warn("Derome quotes could not be loaded.", error);
      status.textContent = "Saved quotes could not be loaded. You can enter them again.";
      return /* @__PURE__ */ new Map();
    }
  }
  function readRoofQuotes(status) {
    try {
      const text = localStorage.getItem(ROOF_QUOTES_KEY);
      if (text === null) return /* @__PURE__ */ new Map();
      const quotes = JSON.parse(text);
      if (!Array.isArray(quotes) || !quotes.every((entry) => Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string" && validQuote(entry[1]))) {
        throw new Error("Unrecognized roof quote format.");
      }
      return new Map(quotes);
    } catch (error) {
      console.warn("Roof quotes could not be loaded.", error);
      status.textContent = "Saved roof quotes could not be loaded. You can enter them again.";
      return /* @__PURE__ */ new Map();
    }
  }
  function createBomView($) {
    const bom = $("bom-view");
    const status = $("bom-status"), priceStatus = $("bom-price-status"), total = $("bom-total");
    const body = $("bom-rows");
    const time = $("bom-catalogue-date");
    const priceTime = $("bom-price-date");
    const roofBody = $("roof-rows");
    const roofTotal = $("roof-total");
    const roofPriceStatus = $("roof-price-status");
    const roofPriceTime = $("roof-price-date");
    time.dateTime = time.textContent = catalogueDate;
    priceTime.dateTime = priceTime.textContent = lumberPriceDate;
    roofPriceTime.dateTime = roofPriceTime.textContent = roofPriceDate;
    const quotes = readQuotes(priceStatus);
    const roofQuotes = readRoofQuotes(roofPriceStatus);
    let quoteError = priceStatus.textContent, roofQuoteError = roofPriceStatus.textContent;
    let latest, rendered, valid;
    function showPriceStatus(status2, fields, error) {
      const invalid = fields.some(({ input }) => input?.hasAttribute("aria-invalid"));
      status2.textContent = [invalid ? invalidQuoteMessage : "", error].filter(Boolean).join(" ");
    }
    function render() {
      if (!latest) {
        status.textContent = "No valid design is available.";
        return;
      }
      status.textContent = valid ? "" : "Showing the last valid design. Fix the highlighted parameters in Designer to update this estimate.";
      if (latest === rendered) return;
      const rows = buildBom(latest);
      const roofRows = buildRoofSchedule(latest);
      const fragment = document.createDocumentFragment();
      const roofFragment = document.createDocumentFragment();
      const priceFields = [];
      const roofPriceFields = [];
      function refreshTotals() {
        let subtotal = 0, priced = 0, unpriced = 0, unmatched = 0;
        for (const { row, output, input, unit, estimate, source, reset } of priceFields) {
          if (!row.stock) {
            unmatched += row.cuts.length;
            continue;
          }
          const override = quotes.get(row.stock.sku);
          const quote = override ?? estimate;
          const amount = quote?.amount;
          if (!input.hasAttribute("aria-invalid")) {
            if (input !== document.activeElement) input.value = amount ?? "";
            unit.value = quote?.unit ?? "piece";
          }
          source.hidden = Boolean(override) || !estimate;
          reset.hidden = !override || !estimate;
          if (amount == null) {
            output.textContent = "Quote needed";
            unpriced++;
          } else {
            const factor = quote.unit === "metre" ? row.stock.length * row.boards.length / 1e3 : row.boards.length;
            const cost = Math.round(amount * factor * 100) / 100;
            output.textContent = money.format(cost);
            subtotal += cost;
            priced++;
          }
        }
        const partial = unpriced || unmatched;
        total.textContent = `${partial ? "Partial lumber estimate" : "Estimated lumber total"}: ${priced ? `${money.format(subtotal)} SEK` : "not yet priced"}${unpriced ? ` \xB7 ${unpriced} unpriced rows` : ""}${unmatched ? ` \xB7 ${unmatched} pieces need stock` : ""}`;
        showPriceStatus(priceStatus, priceFields, quoteError);
      }
      function refreshRoofTotals(changedId) {
        let subtotal = 0, priced = 0, unpriced = 0;
        for (const { row, output, input, estimate, reset } of roofPriceFields) {
          const overridden = roofQuotes.has(row.id);
          const amount = overridden ? roofQuotes.get(row.id) : estimate?.amount;
          if (row.id === changedId || !input.hasAttribute("aria-invalid")) {
            if (input !== document.activeElement) input.value = amount ?? "";
            input.removeAttribute("aria-invalid");
          }
          reset.hidden = !overridden || !estimate;
          if (amount == null) {
            output.textContent = "Quote needed";
            unpriced++;
          } else {
            const cost = Math.round(amount * row.quantity * 100) / 100;
            output.textContent = money.format(cost);
            subtotal += cost;
            priced++;
          }
        }
        roofTotal.textContent = `${unpriced ? "Partial roof estimate" : "Estimated roof total"}: ${priced ? `${money.format(subtotal)} SEK` : "not yet priced"}${unpriced ? ` \xB7 ${unpriced} unpriced rows` : ""}`;
        showPriceStatus(roofPriceStatus, roofPriceFields, roofQuoteError);
      }
      for (const row of rows) {
        let persistQuotes = function() {
          quoteError = "";
          try {
            localStorage.setItem(LUMBER_QUOTES_KEY, JSON.stringify([...quotes]));
          } catch (error) {
            console.warn("Lumber quotes could not be saved.", error);
            quoteError = "Your quote was applied but could not be saved in this browser.";
          }
          refreshTotals();
        }, saveQuote = function() {
          if (!input.validity.valid) {
            input.setAttribute("aria-invalid", "true");
            showPriceStatus(priceStatus, priceFields, quoteError);
            return;
          }
          input.removeAttribute("aria-invalid");
          quotes.set(row.stock.sku, { amount: input.value === "" ? null : input.valueAsNumber, unit: unit.value });
          persistQuotes();
        };
        const tr = document.createElement("tr");
        fragment.append(tr);
        const material = document.createElement("th");
        material.scope = "row";
        material.textContent = row.product ? `${crossSection(row.product)} ${row.product.name}` : `${crossSection(row.cuts[0])} ${row.cuts[0].family} timber`;
        tr.append(material);
        cell(tr, lumberLocations(row.cuts).join("; "));
        const ripWidths = [...new Set(row.cuts.filter((cut) => cut.width < row.product?.width).map((cut) => cut.width))].sort((a, b) => a - b);
        if (ripWidths.length) {
          const rip = document.createElement("div");
          rip.textContent = `Rip stock to ${ripWidths.join(" / ")} mm`;
          material.append(rip);
        }
        const length = cell(tr, "", "numeric");
        if (row.stock) {
          const link = document.createElement("a");
          link.href = row.stock.url;
          link.textContent = number.format(row.stock.length);
          link.title = `Derome stock ${row.stock.sku}`;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          length.append(link);
        } else {
          material.classList.add("bom-flag");
          const reason = row.product ? "No listed length fits" : "Section not listed";
          length.textContent = `${reason} \xB7 longest ${number.format(Math.max(...row.cuts.map((cut) => cut.length)))} mm`;
        }
        cell(tr, row.stock ? number.format(row.boards.length) : `${number.format(row.cuts.length)} needed`, "numeric");
        const quoteCell = cell(tr, "\u2014");
        const output = cell(tr, "\u2014", "numeric");
        if (!row.stock) {
          priceFields.push({ row, output });
          continue;
        }
        quoteCell.textContent = "";
        const controls = document.createElement("div");
        controls.className = "bom-quote";
        const input = document.createElement("input");
        Object.assign(input, { type: "number", step: "any", min: "0", max: String(maxQuote), inputMode: "decimal" });
        input.setAttribute("aria-label", `Quoted SEK for ${crossSection(row.product)}, ${row.stock.length} mm`);
        const unit = document.createElement("select");
        unit.setAttribute("aria-label", `Quote unit for ${crossSection(row.product)}, ${row.stock.length} mm`);
        unit.add(new Option("per piece", "piece"));
        unit.add(new Option("per metre", "metre"));
        controls.append(input, unit);
        const estimate = lumberPrice(row.product);
        const source = priceSource(estimate);
        const reset = document.createElement("button");
        reset.type = "button";
        reset.textContent = "Use estimate";
        quoteCell.append(controls, source, reset);
        priceFields.push({ row, output, input, unit, estimate, source, reset });
        input.addEventListener("change", saveQuote);
        unit.addEventListener("change", saveQuote);
        reset.addEventListener("click", () => {
          input.removeAttribute("aria-invalid");
          quotes.delete(row.stock.sku);
          persistQuotes();
        });
      }
      for (const item of roofRows) {
        let persistRoofQuote = function() {
          roofQuoteError = "";
          try {
            localStorage.setItem(ROOF_QUOTES_KEY, JSON.stringify([...roofQuotes]));
          } catch (error) {
            console.warn("Roof quotes could not be saved.", error);
            roofQuoteError = "Your roof quote was applied but could not be saved in this browser.";
          }
          refreshRoofTotals(item.id);
        };
        const tr = document.createElement("tr");
        roofFragment.append(tr);
        const role = document.createElement("th");
        role.scope = "row";
        role.textContent = item.role;
        tr.append(role);
        cell(tr, number.format(item.quantity), "numeric");
        cell(tr, item.unit);
        const quoteCell = cell(tr, "");
        const input = document.createElement("input");
        Object.assign(input, { type: "number", step: "any", min: "0", max: String(maxQuote), inputMode: "decimal" });
        input.setAttribute("aria-label", `Quoted SEK per ${item.unit} for ${item.role}`);
        const reset = document.createElement("button");
        reset.type = "button";
        reset.textContent = "Use estimate";
        quoteCell.append(input, reset);
        const output = cell(tr, "\u2014", "numeric");
        const basis = cell(tr, item.basis);
        const estimate = roofPrice(item.id, latest.roofMaterial);
        if (estimate) {
          const reference = document.createElement("div");
          reference.append(priceSource(estimate));
          basis.append(reference);
        }
        roofPriceFields.push({ row: item, output, input, estimate, reset });
        input.addEventListener("change", () => {
          if (!input.validity.valid) {
            input.setAttribute("aria-invalid", "true");
            showPriceStatus(roofPriceStatus, roofPriceFields, roofQuoteError);
            return;
          }
          roofQuotes.set(item.id, input.value === "" ? null : input.valueAsNumber);
          persistRoofQuote();
        });
        reset.addEventListener("click", () => {
          roofQuotes.delete(item.id);
          persistRoofQuote();
        });
      }
      body.replaceChildren(fragment);
      roofBody.replaceChildren(roofFragment);
      refreshTotals();
      refreshRoofTotals();
      rendered = latest;
    }
    return { render, update(model, isValid) {
      latest = model;
      valid = isValid;
      if (!bom.hidden) render();
    } };
  }

  // js/drawing-svg.js
  var layers = {
    WALLS_EXISTING: 'fill="none" stroke="#647078" stroke-width=".28"',
    HIDDEN_FOUNDATION: 'fill="none" stroke="#56616a" stroke-width=".24" stroke-dasharray="1.5 .8"',
    STRUCTURE_NEW: 'fill="none" stroke="#17252e" stroke-width=".42"',
    CENTERLINES: 'fill="none" stroke="#56616a" stroke-width=".18" stroke-dasharray="2 .6 .35 .6"',
    DIMENSIONS: 'fill="none" stroke="#25343d" stroke-width=".19"',
    ANNOTATIONS: 'fill="none" stroke="#25343d" stroke-width=".25"',
    VERIFICATION_FLAGS: 'fill="none" stroke="#9e3227" stroke-width=".4"',
    TITLE_BLOCK: 'fill="none" stroke="#25343d" stroke-width=".28"'
  };
  var n = (value) => Number(value.toFixed(3));
  var esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;"
  })[char]);
  var integer = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 });
  var mm = integer.format;
  var decimal = (value, places = 1) => value.toLocaleString("sv-SE", {
    minimumFractionDigits: places,
    maximumFractionDigits: places
  });
  var level = (z) => `${z < 0 ? "\u2212" : "+"}${(Math.abs(z) / 1e3).toFixed(3)}`;
  function createSheet(id, title, site, date) {
    const content = Object.fromEntries(Object.keys(layers).map((key) => [key, []]));
    const clips = [];
    const navigationTargets = [];
    const add = (layer, shape) => content[layer].push(shape);
    const line = (layer, x1, y1, x2, y2, attrs = "") => add(layer, `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" ${attrs}/>`);
    const rect = (layer, x, y, w, h, attrs = "") => add(layer, `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" ${attrs}/>`);
    const poly = (layer, points, attrs = "", close = false) => {
      const tag = close ? "polygon" : "polyline";
      add(layer, `<${tag} points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}" ${attrs}/>`);
    };
    const text = (layer, x, y, label, { size = 2.8, weight = 400, anchor = "start", rotate = 0, attrs = "" } = {}) => {
      const color = layer === "VERIFICATION_FLAGS" ? "#9e3227" : "#17252e";
      add(layer, `<text x="${n(x)}" y="${n(y)}" fill="${color}" stroke="none" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}"${rotate ? ` transform="rotate(${rotate} ${n(x)} ${n(y)})"` : ""} ${attrs}>${esc(label)}</text>`);
    };
    const note = (x, y, rows, size = 2.8) => rows.forEach((row, i) => text("ANNOTATIONS", x, y + i * 4.7, row, { size }));
    const heading = (x, y, label) => text("ANNOTATIONS", x, y, label, { size: 3.6, weight: 700 });
    const cloud = (x, y, w, label) => {
      const h = 8, count = Math.ceil(w / 6), step = w / count;
      const horizontal = Array(count).fill(`q ${step / 2} -2.6 ${step} 0`).join(" ");
      const back = Array(count).fill(`q ${-step / 2} 2.6 ${-step} 0`).join(" ");
      add("VERIFICATION_FLAGS", `<path d="M ${x} ${y} ${horizontal} q 3.6 4 0 ${h} ${back} q -3.6 -4 0 ${-h} Z" fill="#fff"/>`);
      text("VERIFICATION_FLAGS", x + w / 2, y + 5.2, label, { size: 2.75, weight: 700, anchor: "middle" });
    };
    const pending = (rows, x = 14, y = 228) => {
      text("VERIFICATION_FLAGS", x, y, "Pending Verification / Komplettering", { weight: 700 });
      note(x, y + 4.5, rows, 2.6);
    };
    const view = (ox, oy, scale) => {
      const pt = (u, v) => [ox + u / scale, oy - v / scale];
      const dimension2 = (a, b, offset, label, vertical) => {
        const [x1, y1] = pt(...a), [x2, y2] = pt(...b);
        const q = vertical ? x1 + offset : y1 + offset;
        const p1 = vertical ? [q, y1] : [x1, q], p2 = vertical ? [q, y2] : [x2, q];
        const layer = "DIMENSIONS";
        line(layer, x1, y1, ...p1);
        line(layer, x2, y2, ...p2);
        line(layer, ...p1, ...p2);
        for (const [x3, y3] of [p1, p2]) line(layer, x3 - 0.9, y3 + 0.9, x3 + 0.9, y3 - 0.9);
        const [x, y] = vertical ? [q - 1.3, (y1 + y2) / 2] : [(x1 + x2) / 2, q - 1.3];
        text(layer, x, y, label, { size: 2.6, anchor: "middle", rotate: vertical ? -90 : 0 });
      };
      return {
        line: (layer, u, v, a, b, attrs) => line(layer, ...pt(u, v), ...pt(a, b), attrs),
        rect: (layer, u, v, w, h, attrs) => rect(layer, ...pt(u, v + h), w / scale, h / scale, attrs),
        poly: (layer, points, attrs, close) => poly(layer, points.map((point) => pt(...point)), attrs, close),
        circle(layer, u, v, r) {
          const [x, y] = pt(u, v);
          add(layer, `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r / scale)}"/>`);
        },
        label: (layer, u, v, label, opts) => text(layer, ...pt(u, v), label, opts),
        horizontal: (u, a, v, offset, label = mm(Math.abs(a - u))) => dimension2([u, v], [a, v], offset, label, false),
        vertical: (v, b, u, offset, label = mm(Math.abs(b - v))) => dimension2([u, v], [u, b], offset, label, true),
        pt
      };
    };
    const t = "TITLE_BLOCK";
    rect(t, 7, 7, 406, 283);
    line(t, 7, 25, 413, 25);
    line(t, 7, 251, 413, 251);
    line(t, 7, 275, 413, 275);
    line(t, 270, 251, 270, 275);
    line(t, 371, 251, 371, 275);
    text(t, 14, 19, title, { size: 6, weight: 700 });
    text(t, 406, 18, "FARSTU  /  PRELIMIN\xC4RT UNDERLAG", { size: 3.2, weight: 700, anchor: "end" });
    text(t, 14, 257, `NY FARSTU  \xB7  ${site.address || "Adress ej angiven"}`, { size: 3.5, weight: 700 });
    text(t, 14, 263, `Fastighetsbeteckning: ${site.propertyId || "ej angiven"}`);
    text(t, 14, 270, "M\xE5tt i mm, niv\xE5er i m relativt FG. B\xE4rverk, inf\xE4stning och grundl\xE4ggning verifieras.");
    text(t, 275, 257, "Skala (A3): se respektive vy", { weight: 700, attrs: 'data-paper-scale=""' });
    text(t, 275, 263, `Datum: ${date}`);
    text(t, 275, 270, `Ritad av: ${site.drawnBy || "Farstu Designer"}`);
    text(t, 392, 266, id, { size: 8, weight: 700, anchor: "middle" });
    text(t, 14, 284, "F\xD6RHANDSKOPIA / EJ BYGGHANDLING", { size: 3.7, weight: 700 });
    text(t, 406, 284, "ISO A3", { anchor: "end", attrs: 'data-paper-format=""' });
    return {
      line,
      rect,
      poly,
      text,
      note,
      heading,
      cloud,
      pending,
      view,
      viewport(label, x, y, w, h, scale, draw) {
        const clipId = `${id}-clip-${clips.length}`;
        const gap = 7;
        clips.push(`<clipPath id="${clipId}" data-zoom-viewport="" data-zoom-label="${esc(label)}" data-model-scale="${scale}"><rect x="${x}" y="${y + gap}" width="${w}" height="${h - gap}"/></clipPath>`);
        navigationTargets.push(`<rect data-navigate="${clipId}" x="${x}" y="${y + gap}" width="${w}" height="${h - gap}" fill="transparent" tabindex="0" role="group" aria-label="${esc(label)}"/>`);
        const starts = Object.entries(content).map(([key, shapes]) => [key, shapes.length]);
        draw();
        for (const [key, start] of starts) {
          const shapes = content[key].splice(start);
          if (shapes.length) add(key, `<g clip-path="url(#${clipId})"><g data-zoom-view="${clipId}">${shapes.join("")}</g></g>`);
        }
        add("ANNOTATIONS", `<g data-view-scale="${clipId}" transform="translate(${x + 1} ${y + 4.5})">
        <text data-scale-label="" stroke="none" fill="#17252e" font-size="2.8" font-weight="700"/>
        <rect data-scale-bar="" x="27" y="-1.6" width="0" height="1.5"/>
        <rect data-scale-bar="" x="27" y="-1.6" width="0" height="1.5" fill="#25343d"/>
        <text data-scale-distance="" stroke="none" fill="#17252e" font-size="2.5"/>
      </g>`);
      },
      hatch: `fill="url(#${id}-hatch)"`,
      svg: () => `<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" role="group" aria-label="${esc(`${id} ${title}`)}" font-family="Arial, sans-serif">
<title>${esc(`${id} ${title}`)}</title>
<defs><pattern id="${id}-hatch" width="2.5" height="2.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2.5" stroke="#7b858b" stroke-width=".24"/></pattern>${clips.join("")}</defs>
<rect width="420" height="297" fill="#fff"/>
${Object.entries(layers).map(([key, attrs]) => `<g id="${id}-${key}" data-layer="${key}" ${attrs}>${content[key].join("")}</g>`).join("\n")}
${navigationTargets.join("\n")}
</svg>`
    };
  }

  // js/roof-planning.js
  var planningTopics = [
    {
      title: "1. Structural checks",
      fields: [
        { key: "roofDeadLoad", label: "Roof dead load (kN/m\xB2)", initial: null, min: 0, max: 20, step: 0.01, unit: "kN/m\xB2" },
        { key: "roofDriftLoad", label: "Additional snow drift load at house (kN/m\xB2)", initial: null, min: 0, max: 50, step: 0.01, unit: "kN/m\xB2" },
        { key: "roofUplift", label: "Roof wind uplift pressure (kN/m\xB2)", initial: null, min: 0, max: 20, step: 0.01, unit: "kN/m\xB2" },
        { key: "roofSlidingSnow", label: "Snow from higher roof", initial: "", options: ["No exposure identified", "Specialist assessment needed"] }
      ],
      review: (model, site) => [
        `Ground snow load: ${site.snow} kN/m\xB2${site.defaults.includes("snow") ? " (assumed)" : " (entered)"}. This is not a roof snow load.`,
        ...loadInputs(site),
        "Have the designer check load combinations, snow drift and sliding snow, wind pressure/suction, bearing, deflection, connections and overhangs. Modelled stock sizes are not verified."
      ]
    },
    {
      title: "2. Roof support at the house",
      fields: [
        { key: "ledgerBacking", label: "House wall backing observed at ledger", initial: "", options: ["Structural timber located", "Structural masonry located", "No suitable backing found"] },
        { key: "rearSupport", label: "Proposed rear roof support", initial: "", options: ["Ledger", "Independent beam and posts"] }
      ],
      review: (model, site) => [
        `House backing: ${site.ledgerBacking || "survey needed"}. Rear support: ${site.rearSupport || "not selected"}.`,
        ...site.rearSupport === "Independent beam and posts" ? ["The model still shows a ledger. Draw a rear beam, posts, bracing and designed footings before using this alternative. Keep a separate weatherproof joint at the house."] : [site.ledgerBacking && site.ledgerBacking !== "No suitable backing found" ? "Backing is recorded, not verified. Check condition, anchor embedment, edge distances and how the existing wall and foundation carry the reactions." : "Do not rely on the ledger until sound structural backing is verified. Consider an independently supported rear beam if none is suitable."],
        "Specify rear rafter connectors and front uplift ties; do not fix through cladding alone."
      ]
    },
    {
      title: "3. Bracing, headers and slab anchorage",
      fields: [
        { key: "wallBracing", label: "Proposed wall bracing system", initial: "", options: ["Structural sheathing", "Engineered frame or straps"] },
        { key: "slabAnchorage", label: "Slab anchorage detail reference", initial: "", maxLength: 65 }
      ],
      review: (model, site) => [
        `Bracing: ${site.wallBracing || "not selected"}. Slab detail: ${site.slabAnchorage || "not supplied"}.`,
        ...model.windows?.front ? [
          `Front wall rough spans beside the window: ${Math.round(model.windows.front.start)} and ${Math.round(model.width - model.windows.front.end)} mm. These include the jamb and corner framing; they are not rated bracing lengths.`
        ] : [],
        "Trace lateral loads and uplift from the roof through the braced walls and hold-downs into the foundation. Specify panel edges and fixings, engineered headers and bearings, sill anchors and a capillary break."
      ]
    },
    {
      title: "4. Roof-to-house waterproofing",
      fields: [
        { key: "requiredUpstand", label: "Selected roof system minimum flashing upstand (mm)", initial: null, min: 1, max: 1e3 }
      ],
      review: (model, site) => {
        const { left, right, bottom } = standingFlashing(model);
        const clearances = model.houseOpenings.filter(
          (window2) => window2.left < right && window2.right > left && window2.head > bottom
        ).map((window2) => window2.sill - bottom);
        const height = Math.max(model.flashingHeight, site.requiredUpstand ?? 0);
        return [
          model.roofMaterial === "tiles" ? "Tiles: show separate underflashing and standing flashing. Verify laps, tile closures and the upstand for this system; the Tr\xE4Guiden 300 mm tile example is a reference, not a universal rule." : "Standing seam: use the metal supplier\u2019s wall termination, including the underlay turn-up, counterflashing and seam end treatments.",
          `Modelled upstand: ${model.flashingHeight} mm. ${site.requiredUpstand === null ? "System minimum not entered." : `Entered system minimum: ${site.requiredUpstand} mm.`}`,
          ...height > model.flashingHeight ? ["Modelled flashing is below the entered minimum."] : [],
          ...clearances.some((clearance) => clearance <= height) ? ["Flashing or entered minimum reaches an existing window opening. Check trim and sill flashing too."] : [],
          "Tie into the drainage layer behind the house cladding and drain both ends outward."
        ];
      }
    },
    {
      title: "5. Ventilation and airtightness",
      fields: [
        { key: "porchHeating", label: "Porch heating strategy", initial: "", options: ["Heated", "Unheated"] },
        { key: "highVentDetail", label: "High-level ventilation detail reference", initial: "", maxLength: 65 }
      ],
      review: (model, site) => [
        `Heating strategy: ${site.porchHeating || "not selected"}.`,
        ...site.porchHeating === "Heated" ? [
          "Vented concept: detail a screened low-eave inlet, a continuous clear cavity and a weather-protected outlet at the high wall, not at a ridge.",
          `High outlet detail: ${site.highVentDetail || "not supplied"}. Verify free area, insulation and moisture design, and seal the ceiling air/vapour layer to the walls and around penetrations.`
        ] : [site.porchHeating === "Unheated" ? "Check drying and condensation for the unheated enclosure; do not assume the heated roof build-up applies." : "Decide whether the porch will be heated before specifying the insulation, vapour control or ventilation."]
      ]
    },
    {
      title: "6. Eave and verge construction",
      fields: [
        { key: "gutterSupport", label: "Proposed gutter bracket support", initial: "", options: ["Fascia", "Rafters"] },
        { key: "roofDischarge", label: "Downpipe discharge destination", initial: "", maxLength: 65 }
      ],
      review: (model, site) => [
        `Bracket support: ${site.gutterSupport || "not selected"}. Discharge: ${site.roofDischarge || "not specified; route away from the foundation"}.`,
        "Carry secondary drainage over the drip flashing into the gutter. Verify bracket backing and spacing, falls, overflow and any soffit screening.",
        model.roofMaterial === "tiles" ? "Tiles: install the separate Remsa av YEP 2500 (8) under the Fotpl\xE5t (4), then lap the main underlay over the flashing into the gutter. Verify compatibility, widths and laps with the selected system. Also detail the raised first batten, supplier-specific gauge, verge underflashing and tile restraint." : "Standing seam: show the folded edge and continuous fixing strip or the approved system equivalent.",
        `Overhangs are measured from slab edges: front ${model.frontOverhang} mm; sides ${model.doorSideOverhang} / ${model.rightOverhang} mm.`
      ],
      diagrams: (model) => [
        { title: model.roofMaterial === "tiles" ? "Tile eave: Fotpl\xE5t (4) over Remsa av YEP 2500 (8), with main underlay lapped over the flashing" : "Eave: underlay drains over drip flashing into gutter", paths: [
          "M12 24 L103 54 L112 63",
          "M12 34 L94 61 V90 H84 V58",
          "M102 69 Q122 108 143 69",
          "M94 75 H107",
          ...model.roofMaterial === "tiles" ? ["M65 47 L94 57", "M76 45 V32 H84 V48"] : []
        ] },
        model.roofMaterial === "tiles" ? { title: "Tile verge: underflashing turns up behind the verge cap", paths: [
          "M12 67 H106 V40",
          "M12 76 H99 V102 H112 V53",
          "M86 46 H120 V83",
          "M12 53 H86"
        ] } : { title: "Metal verge: folded cap engages a continuous fixing strip", paths: [
          "M12 67 H107 V45",
          "M12 76 H99 V102 H112 V50",
          "M12 61 H87 L105 40 H120 V87 H114 V81"
        ] }
      ]
    },
    {
      title: "7. Roof safety and snow above the entrance",
      fields: [
        { key: "porchSnowExposure", label: "Porch roof snow path near entrance", initial: "", options: ["No exposure identified", "Door or approach exposed"] },
        { key: "houseSnowExposure", label: "House roof snow path near entrance", initial: "", options: ["No exposure identified", "Door or approach exposed"] },
        { key: "roofSafetyDetail", label: "Roof access or snow protection detail reference", initial: "", maxLength: 65 }
      ],
      review: (model, site) => [
        `Porch roof: ${site.porchSnowExposure || "not assessed"}. Existing roof: ${site.houseSnowExposure || "not assessed"}.`,
        ...site.porchSnowExposure === "Door or approach exposed" || site.houseSnowExposure === "Door or approach exposed" ? ["Snow or ice exposure recorded. Assess protection or change the discharge path before finalising the entrance layout."] : !site.porchSnowExposure || !site.houseSnowExposure ? ["Assess both roof slopes, the door and the full approach; an unchecked roof is not assumed safe."] : ["No exposure has been entered for either roof; confirm these observations with the roof designer."],
        `Safety detail: ${site.roofSafetyDetail || "not supplied"}. If guards, access or anchors are required, show their position, compatible fixings and structural backing.`
      ]
    }
  ];
  function loadInputs(site) {
    const load = (value, label) => `${label}: ${value === null ? "not entered" : `${value} kN/m\xB2 (entered)`}.`;
    return [
      load(site.roofDeadLoad, "Roof dead load"),
      load(site.roofDriftLoad, "Additional snow drift"),
      load(site.roofUplift, "Wind uplift"),
      `Snow from higher roof: ${site.roofSlidingSnow || "not assessed"}.`
    ];
  }

  // js/permit-settings.js
  var permitFields = [
    { key: "address", label: "Site address", initial: "", maxLength: 65 },
    { key: "propertyId", label: "Property ID / Fastighetsbeteckning", initial: "", maxLength: 65 },
    { key: "drawnBy", label: "Drawn by", initial: "", maxLength: 32 },
    { key: "frontDirection", label: "Porch front faces", initial: "south", options: ["south", "west", "north", "east"] },
    ...["North", "South", "East", "West"].map((label) => ({
      key: label.toLowerCase(),
      label: `${label} boundary distance (mm, from slab edge)`,
      initial: 4500,
      min: 0,
      max: 1e5
    })),
    { key: "houseDepth", label: "Existing house plan depth (mm)", initial: 8e3, min: 1e3, max: 3e4 },
    { key: "ridge", label: "Existing house ridge height (mm above existing grade)", initial: 6500, min: 0, max: 2e4 },
    { key: "existingGrade", label: "Existing ground offset (mm relative to FG)", initial: -140, min: -4e3, max: 1e3 },
    { key: "newGrade", label: "New ground offset (mm relative to FG)", initial: -140, min: -4e3, max: 1e3 },
    { key: "frost", label: "Frost depth (mm below new grade)", initial: 1100, min: 0, max: 4e3 },
    { key: "snow", label: "Ground snow load (kN/m\xB2; default G\xF6teborg)", initial: 1.5, min: 0, max: 15, step: 0.1, unit: "kN/m\xB2" },
    ...planningTopics.flatMap((topic) => topic.fields)
  ];
  function permitSettings(values = {}, slabHeight = 139) {
    const defaults = [];
    const settings = {};
    for (const { key, initial, min, max, maxLength, options } of permitFields) {
      const value = values[key];
      if (options) {
        settings[key] = options.includes(value) ? value : initial;
        if (!options.includes(value)) defaults.push(key);
      } else if (typeof initial === "string") {
        settings[key] = typeof value === "string" ? value.trim().slice(0, maxLength) : initial;
      } else if (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max) {
        settings[key] = value;
      } else {
        settings[key] = key === "existingGrade" || key === "newGrade" ? -slabHeight : initial;
        defaults.push(key);
      }
    }
    return { ...settings, defaults };
  }

  // js/foundation.js
  function pierLayout({ width, length, footingColumns, footingRows, footingDiameter }) {
    const radius = footingDiameter / 2;
    const inset = radius + Math.min(
      100,
      (width - footingColumns * footingDiameter) / 4,
      (length - footingRows * footingDiameter) / 4
    );
    const axis = (span, count) => Array.from({ length: count }, (_, i) => inset + i * (span - 2 * inset) / (count - 1));
    return { radius, columns: axis(width, footingColumns), rows: axis(length, footingRows) };
  }

  // js/drawings.js
  var existing = "WALLS_EXISTING";
  var structure = "STRUCTURE_NEW";
  var hidden = "HIDDEN_FOUNDATION";
  var centre = "CENTERLINES";
  var labels = "ANNOTATIONS";
  var gray = 'fill="#e8ebec"';
  var glass = 'fill="#e8f4f7"';
  var dashed = 'stroke-dasharray="2 1"';
  var roofFill = { terracotta: "#bd7960", classicRed: "#a65b55", darkGray: "#797d80", matteBlack: "#5e6165" };
  var roofColor = { terracotta: "terrakotta", classicRed: "klassiskt r\xF6d", darkGray: "m\xF6rkgr\xE5", matteBlack: "mattsvart" };
  var directions = ["south", "west", "north", "east"];
  var swedishDirection = { north: "norr", south: "s\xF6der", east: "\xF6ster", west: "v\xE4ster" };
  var orientation = (site) => {
    const i = directions.indexOf(site.frontDirection);
    return { front: directions[i], left: directions[(i + 1) % 4], rear: directions[(i + 2) % 4], right: directions[(i + 3) % 4] };
  };
  var crosshair = (v, x, y, r) => {
    v.line(centre, x - r, y, x + r, y);
    v.line(centre, x, y - r, x, y + r);
  };
  function drawingModel(m, site) {
    const face = houseFacadeOffset(m), flashing = standingFlashing(m);
    const door = { start: face + m.offset, end: face + m.offset + m.doorWidth, bottom: 0, top: m.doorHeight };
    const entry = m.houseEntryOffset - m.slabOriginOffset;
    const groundLevel = -m.slabHeight;
    const slabThickness = m.slabHeight + m.slabDepth;
    return {
      ...m,
      face,
      flashing,
      door,
      entry,
      groundLevel,
      slabThickness,
      roofTop: flashing.bottom - 2,
      roofFront: flashing.bottom - 2 - m.slope * (m.length + m.frontOverhang - face),
      area: m.width * m.length / 1e6,
      pier: pierLayout(m),
      pierBottom: -slabThickness - m.footingDepth,
      frostLevel: site.newGrade - site.frost,
      ridge: site.existingGrade + site.ridge,
      tread: m.slabHeight > 0 ? { x: -300, start: Math.max(0, door.start - 100), end: Math.min(m.length, door.end + 100), z: groundLevel / 2 } : null
    };
  }
  function sitePlan(m, site, date) {
    const s = createSheet("A-1", "Situationsplan", site, date);
    const { width: w, length: l, houseA, houseB, face } = m;
    const dir = orientation(site);
    const west = -site[dir.left], east = w + site[dir.right], north = site[dir.rear], south = -l - site[dir.front];
    const left = Math.min(west, houseA), right = Math.max(east, houseB);
    const top = Math.max(north, site.houseDepth - face), bottom = south;
    const fits = right - left <= 99200 && top - bottom <= 64e3;
    const v = fits ? s.view(143 - (left + right) / 800, 127 + (top + bottom) / 800, 400) : s.view(143 - w / 800, 140, 400);
    const frame = fits ? { west, east, north, south } : {
      west: Math.max(west, w / 2 - 49e3),
      east: Math.min(east, w / 2 + 49e3),
      north: Math.min(north, 39e3),
      south: Math.max(south, -27e3)
    };
    const edges = [
      [west === frame.west, frame.west, frame.south, frame.west, frame.north],
      [east === frame.east, frame.east, frame.south, frame.east, frame.north],
      [north === frame.north, frame.west, frame.north, frame.east, frame.north],
      [south === frame.south, frame.west, frame.south, frame.east, frame.south]
    ];
    s.viewport("Situationsplan", 14, 40, 275, 184, 400, () => {
      v.rect(existing, houseA, -face, houseB - houseA, site.houseDepth, gray);
      v.rect(structure, 0, -l, w, l, s.hatch);
      for (const [visible, x, y, a, b] of edges) if (visible) v.line(centre, x, y, a, b);
      if (north === frame.north) v.label(labels, frame.west, north + 900, "Tomtgr\xE4ns");
      if (north === frame.north && north !== 0) v.vertical(0, north, w * 0.65, 3);
      if (south === frame.south && site[dir.front]) v.vertical(-l, south, w * 0.65, 3);
      if (west === frame.west && site[dir.left]) v.horizontal(west, 0, -l * 0.55, 5);
      if (east === frame.east && site[dir.right]) v.horizontal(w, east, -l * 0.55, 5);
    });
    s.heading(14, 35, "Schematisk tomt");
    const rotation = 90 * directions.indexOf(dir.front);
    const compass = `transform="rotate(${rotation} 389 54)"`;
    s.text(labels, 389, 41, "N", { weight: 700, anchor: "middle" });
    s.poly(labels, [[389, 46], [386, 57], [389, 54], [392, 57]], `fill="#25343d" ${compass}`, true);
    s.line(labels, 389, 53, 389, 62, compass);
    s.rect(labels, 295, 35, 109, 93);
    s.heading(300, 43, "Ytor och avst\xE5nd");
    s.note(300, 51, [
      `Plattarea (modell): ${decimal(m.area, 2)} m\xB2`,
      "BTA och eventuell \xD6A verifieras separat.",
      "",
      `Norr ${mm(site.north)} \xB7 S\xF6der ${mm(site.south)}`,
      `\xD6ster ${mm(site.east)} \xB7 V\xE4ster ${mm(site.west)}`,
      "Avst\xE5nd fr\xE5n plattans ytterkant (mm)."
    ]);
    s.rect(existing, 300, 97, 8, 4, gray);
    s.text(labels, 311, 100, "Befintlig byggnad");
    s.rect(structure, 300, 106, 8, 4, s.hatch);
    s.text(labels, 311, 109, "Ny farstu");
    s.line(centre, 300, 118, 308, 118);
    s.text(labels, 311, 119, "Tomtgr\xE4ns");
    s.cloud(296, 136, 107, "KONTROLLERAS MOT NYBYGGNADSKARTA");
    const close = Math.min(site.north, site.south, site.east, site.west) < 4500;
    if (close) s.cloud(296, 150, 107, "OBS: TOMTGR\xC4NS N\xC4RMARE \xC4N 4,5 m");
    const crosses = houseA < west || houseB > east || site.houseDepth - face > north;
    if (crosses) s.cloud(296, 178, 107, "BEFINTLIG BYGGNAD KORSAR SKISSGR\xC4NS");
    if (close) s.note(296, 199, ["Kontrollera lovplikt och om skriftligt", "grannemedgivande \xE4r m\xF6jligt.", "Inget medgivande ing\xE5r i denna handling."], 2.6);
    s.pending([
      `Ers\xE4tt skissgr\xE4nser och huskontur med kommunens kartunderlag. Front mot ${swedishDirection[dir.front]}${site.defaults.includes("frontDirection") ? " (antaget)" : ""}.`,
      `${site.defaults.some((key) => ["north", "south", "west", "east", "houseDepth"].includes(key)) ? "Schablonm\xE5tt anv\xE4nds. " : ""}${!site.address || !site.propertyId ? "Adress och fastighetsbeteckning kompletteras. " : ""}${fits ? "Kontrollera utspr\xE5ng, avst\xE5nd och aream\xE4tning." : "Gr\xE4nser utanf\xF6r ritf\xE4lt visas bara som m\xE5tt i tabell."}`,
      "Kontrollera lov-/anm\xE4lningsplikt, BTA/\xD6A och tidigare tillbyggnader med byggnadsn\xE4mnden."
    ]);
    return s.svg();
  }
  function floorPlan(m, site, date) {
    const s = createSheet("A-2", "Planritning & grundplan", site, date);
    const { width: w, length: l, wallThickness: t, face, door, windows, tread } = m;
    const v = s.view(105 - w / 200, 104 - l / 200, 100);
    const f = s.view(297 - w / 100, 133 - l / 100, 50);
    s.heading(14, 35, "01  Planritning");
    s.heading(181, 35, m.pier.columns.length ? "02  Platta, stomlinjer & plintar" : "02  Platta & stomlinjer");
    const rear = (view, showEntry = false) => {
      const a = Math.max(m.houseA, -500), b = Math.min(m.houseB, w + 500);
      if (b <= a) return;
      const e1 = Math.max(a, m.entry - m.houseEntryWidth / 2), e2 = Math.min(b, m.entry + m.houseEntryWidth / 2);
      for (const [x, end] of showEntry && e1 < e2 ? [[a, e1], [e2, b]] : [[a, b]]) {
        if (end > x) view.rect(existing, x, -face, end - x, t + face, gray);
      }
      if (showEntry && e1 < e2) {
        const depth = Math.min(m.houseEntryDepth, 1800);
        view.poly(existing, [[e1, -face], [e1, depth - face], [e2, depth - face], [e2, -face]]);
      }
    };
    s.viewport("Planritning", 14, 39, 161, 117, 100, () => {
      v.rect(structure, 0, -l, w, l);
      rear(v, true);
      const [outer, inner] = wallCore(m);
      const sideStart = sideFrameStart(m);
      const walls = [
        {
          start: sideStart,
          end: l - t + porchExteriorDepth,
          framingEnd: sideFrameEnd(m),
          opening: door,
          outline: (a, b, d, attr, inset = 0) => v.rect(structure, inset, -b, d, b - a, attr)
        },
        {
          start: sideStart,
          end: l - t + porchExteriorDepth,
          framingEnd: sideFrameEnd(m),
          opening: windows.right,
          outline: (a, b, d, attr, inset = 0) => v.rect(structure, w - d - inset, -b, d, b - a, attr)
        },
        {
          start: 0,
          end: w,
          framingEnd: w,
          opening: windows.front,
          outline: (a, b, d, attr, inset = 0) => v.rect(structure, a, -l + inset, b - a, d, attr)
        }
      ];
      for (const { start, end, framingEnd, opening, outline } of walls) {
        const corner = opening === windows.front ? porchExteriorDepth : 0;
        outline(start - corner, opening.start, t, s.hatch, -porchExteriorDepth);
        outline(opening.end, end + corner, t, s.hatch, -porchExteriorDepth);
        if (opening !== door) outline(opening.start, opening.end, t * 0.46, glass, -porchExteriorDepth);
        for (const [a, b] of wallPosts(start, framingEnd, opening, m.studWidth, m.studSpacing)) {
          if (b <= opening.start || a >= opening.end) outline(a, b, inner - outer, 'fill="#7a807d" stroke-width=".13"', outer);
        }
      }
      const rtl = m.doorHanding === "rtl";
      const hinge = -(rtl ? door.end : door.start), direction = rtl ? 1 : -1;
      if (tread) v.rect(structure, tread.x, -tread.end, -tread.x, tread.end - tread.start, gray);
      v.line(structure, -porchExteriorDepth, hinge, -porchExteriorDepth - m.doorWidth, hinge);
      v.poly(structure, Array.from({ length: 25 }, (_, i) => {
        const angle = i * Math.PI / 48;
        return [-porchExteriorDepth - m.doorWidth * Math.sin(angle), hinge + direction * m.doorWidth * Math.cos(angle)];
      }), 'stroke-width=".23"');
      v.rect(centre, -m.doorSideOverhang, -l - m.frontOverhang, m.roofWidth, l + m.frontOverhang - face);
      v.line(centre, w / 2, 150, w / 2, -l - m.frontOverhang - 130);
      v.label(labels, w / 2, -l - m.frontOverhang - 470, "A", { anchor: "middle", weight: 700 });
      v.label(labels, w / 2, 490, "A", { anchor: "middle", weight: 700 });
      v.horizontal(0, w, -l, 15);
      v.vertical(0, -l, w, 17);
      v.label(labels, w * 0.5, -l * 0.51, `Plattarea ${decimal(m.area, 2)} m\xB2`, { anchor: "middle", size: 2.3 });
    });
    const { columns, rows } = m.pier;
    s.viewport("Grundplan", 181, 39, 222, 165, 50, () => {
      f.rect(structure, 0, -l, w, l);
      rear(f);
      f.line(structure, 0, -face, w, -face, 'stroke-width=".75"');
      f.label(labels, w / 2, -face + 450, "Anslutningslinje mot hus", { anchor: "middle" });
      for (const x of columns) for (const y of rows) {
        f.circle(structure, x, -y, m.pier.radius);
        crosshair(f, x, -y, m.pier.radius + 100);
      }
      for (let i = 1; i < columns.length; i++) f.horizontal(columns[i - 1], columns[i], -l, 9);
      for (let i = 1; i < rows.length; i++) f.vertical(-rows[i - 1], -rows[i], w, 10);
      if (tread) {
        f.rect(structure, tread.x, -tread.end, -tread.x, tread.end - tread.start, gray);
        f.label(labels, tread.x - 150, -(tread.start + tread.end) / 2, "Trappsteg", { anchor: "end", size: 2.6 });
      }
    });
    s.note(14, 160, ["Gr\xE5 v\xE4gg: befintlig byggnad (utsnitt).", "Streckad kontur: takutspr\xE5ng. A\u2013A: sektion.", "Fyllda markeringar: modellens v\xE4ggreglar."]);
    const foundationNotes = [
      `Platta ${mm(m.slabThickness)} mm \xB7 ${columns.length ? `${columns.length} \xD7 ${rows.length} plintar \xD8${mm(m.footingDiameter)}` : "inga plintar i modellen"}${tread ? " \xB7 modellens entr\xE9steg, stegdjup 300 mm" : ""}.`
    ];
    const outsideRise = tread ? tread.z - site.newGrade : null;
    if (tread) foundationNotes.push(`Stegh\xF6jd: ${mm(outsideRise)} mm (mark till steg) / ${mm(-tread.z)} mm (steg till FG).`);
    s.note(181, 207, foundationNotes, 2.6);
    s.cloud(14, 185, 143, "OBS: VERIFIERA SP\xC4NNVIDDER, B\xC4RLINA OCH INF\xC4STNING");
    s.pending([
      columns.length ? "Modellen har betongplatta p\xE5 plintar; golvbj\xE4lkar (riktning/c/c) \xE4r inte modellerade eller f\xF6reskrivna." : "Inga plintar i modellen; grundl\xE4ggning projekteras. Golvbj\xE4lkar \xE4r inte modellerade eller f\xF6reskrivna.",
      columns.length ? "Takets bakre upplag (b\xE4rlina eller balk), plattans armering, sp\xE4nnvidder och plintreaktioner dimensioneras separat." : "Takets bakre upplag, plattans armering, sp\xE4nnvidder och grundl\xE4ggning dimensioneras separat.",
      outsideRise === null ? "Kontrollera entr\xE9ns tillg\xE4nglighet och niv\xE5skillnader p\xE5 plats." : `${outsideRise <= 0 ? "Ny mark ligger i eller \xF6ver modellsteget. " : ""}Kontrollera trappans geometri, tillg\xE4nglighet, niv\xE5skillnader och fasts\xE4ttning p\xE5 plats.`
    ]);
    return s.svg();
  }
  function groundLines(v, site, a, b) {
    v.line(hidden, a, site.existingGrade, b, site.existingGrade);
    v.line(labels, a, site.newGrade, site.newGrade === site.existingGrade ? (a + b) / 2 : b, site.newGrade, 'stroke-width=".42"');
    v.line(centre, a, 0, b, 0);
    v.label(labels, b, 200, "+0.000 / FG", { anchor: "end", size: 2.45 });
  }
  function piersInElevation(v, m, positions, bottom) {
    for (const u of positions) {
      v.rect(hidden, u - m.pier.radius, m.pierBottom, m.footingDiameter, m.footingDepth);
      if (bottom < m.pierBottom) {
        v.rect(hidden, u - m.pier.radius, bottom, m.footingDiameter, m.pierBottom - bottom, 'stroke-dasharray=".5 .8"');
      }
    }
  }
  function elevations(m, site, date) {
    const s = createSheet("A-3", "Fasadritningar \u2013 ber\xF6rda fasader", site, date);
    const { width: w, length: l, face, door, windows, ridge } = m;
    const dir = orientation(site);
    const roof = `fill="${roofFill[m.roofFinish] || "#92989c"}"`;
    const houseTop = m.houseWallHeight + m.groundLevel;
    const baseTop = m.houseBaseHeight + m.groundLevel;
    const min = Math.min(m.houseA, -m.doorSideOverhang), max = Math.max(m.houseB, w + m.rightOverhang);
    const front = s.view(203 - (min + max) / 200, 125, 100);
    const frontWindow = (v, op) => {
      v.rect(structure, op.start, op.bottom, op.end - op.start, op.top - op.bottom, glass);
      v.line(structure, (op.start + op.end) / 2, op.bottom, (op.start + op.end) / 2, op.top, 'stroke-width=".19"');
    };
    s.heading(14, 35, `01  Fasad mot ${swedishDirection[dir.front]} / front`);
    s.heading(14, 155, `02  Fasad mot ${swedishDirection[dir.left]} / d\xF6rrsida`);
    s.heading(158, 155, `03  Fasad mot ${swedishDirection[dir.right]}`);
    s.heading(304, 155, "D3  Tak mot befintlig v\xE4gg");
    s.viewport("Fasad / front", 13, 39, 394, 100, 100, () => {
      front.rect(existing, m.houseA, baseTop, m.houseB - m.houseA, houseTop - baseTop, 'fill="#f0f0ef"');
      if (m.houseBaseHeight) front.rect(existing, m.houseA, m.groundLevel, m.houseB - m.houseA, m.houseBaseHeight, gray);
      if (ridge > houseTop) {
        front.rect(existing, m.houseA, houseTop, m.houseB - m.houseA, ridge - houseTop, dashed);
      }
      for (const { left, right, sill, head } of m.houseOpenings) {
        front.rect(existing, left, sill, right - left, head - sill, glass);
      }
      if (m.houseBaseHeight) for (const { left, right, sill, head } of m.basementOpenings) {
        front.rect(existing, left, sill + m.groundLevel, right - left, head - sill, glass);
      }
      piersInElevation(front, m, m.pier.columns, m.frostLevel);
      front.rect(structure, 0, -m.slabThickness, w, m.slabThickness, gray);
      front.rect(structure, -porchExteriorDepth, -m.drip, w + 2 * porchExteriorDepth, m.frontWallHeight + m.drip, 'fill="#f8f6ec"');
      front.rect(structure, -m.doorSideOverhang, m.eave, m.roofWidth, m.roofTop - m.eave, roof);
      frontWindow(front, windows.front);
      groundLines(front, site, min - 700, max + 700);
      if (ridge) front.vertical(site.existingGrade, ridge, min, -13, `Bef. nock ${mm(site.ridge)} \xF6ver mark`);
      front.vertical(0, m.roofTop, max, 12, `Ny takanslutning ${level(m.roofTop)}`);
    });
    const e = l + m.frontOverhang;
    const sideHouse = (v, sign) => v.poly(existing, [[0, m.groundLevel], [0, baseTop], [sign * face, baseTop], [sign * face, houseTop]]);
    const sideRoof = (v, sign, end = e) => {
      const rise = (e - end) * m.slope;
      v.poly(structure, [[sign * face, m.rear], [sign * end, m.eave + rise], [sign * end, m.roofFront + rise], [sign * face, m.roofTop]], roof, true);
      v.line(structure, sign * face, m.flashing.bottom, sign * face, m.flashing.top, 'stroke-width=".65"');
    };
    for (const [east, x] of [[false, 83], [true, 228]]) {
      const sign = east ? -1 : 1;
      const v = s.view(x - sign * e / 200, 201, 100);
      const span = (a2, b2) => [Math.min(sign * a2, sign * b2), b2 - a2];
      const a = Math.min(sign * -850, sign * (e + 700)), b = Math.max(sign * -850, sign * (e + 700));
      s.viewport(east ? "Fasad / right" : "Fasad / door side", east ? 158 : 13, 157, 140, 61, 100, () => {
        sideHouse(v, sign);
        piersInElevation(v, m, m.pier.rows.map((y) => sign * y), m.frostLevel);
        const [slabStart, slabWidth] = span(0, l);
        v.rect(structure, slabStart, -m.slabThickness, slabWidth, m.slabThickness, gray);
        const bottom = [[face, -m.drip]];
        if (!east && m.drip > 0) bottom.push([door.start, -m.drip], [door.start, 0], [door.end, 0], [door.end, -m.drip]);
        bottom.push([l + porchExteriorDepth, -m.drip], [l + porchExteriorDepth, m.frontWallHeight], [face, m.rear]);
        v.poly(structure, bottom.map(([y, z]) => [sign * y, z]), 'fill="#f8f6ec"', true);
        sideRoof(v, sign);
        if (east) v.label(labels, -face + 340, m.flashing.top, "D3", { weight: 700 });
        const op = east ? windows.right : door;
        const [start, width] = span(op.start, op.end);
        if (east) frontWindow(v, { ...op, start, end: start + width });
        else {
          v.rect(structure, start, 0, width, op.top, 'fill="#e1e4dc"');
          if (m.doorWindow !== "none") v.rect(structure, start + width * 0.23, op.top * 0.49, width * 0.54, op.top * 0.39, glass);
          if (m.tread) v.rect(structure, treadSide(m.tread, sign), m.groundLevel, m.tread.end - m.tread.start, m.tread.z - m.groundLevel, gray);
        }
        groundLines(v, site, a, b);
        v.vertical(0, m.roofFront, sign * e, east ? -5 : 6, `Takfot ${level(m.roofFront)}`);
      });
    }
    const detail = s.view(376 + face / 20, 188 + (m.rear + m.flashing.top) / 40, 20);
    s.viewport("D3 / right roof-to-wall connection", 303, 157, 104, 61, 20, () => {
      detail.line(existing, -face, m.rear - 300, -face, Math.min(houseTop, m.flashing.top + 180));
      sideRoof(detail, -1, Math.min(e, face + 900));
      const { bottom, apronRun } = m.flashing;
      detail.line(structure, -face, bottom, -face - apronRun, bottom - m.slope * apronRun, 'stroke-width=".7"');
      const mid = (bottom + m.flashing.top) / 2;
      detail.line(labels, -face, mid, -face + 100, mid);
      detail.label(labels, -face + 135, mid - 12, "St\xE5ndskiva", { size: 2.45 });
      detail.label(labels, -face + 135, mid - 100, `${mm(m.flashingHeight)} mm`, { size: 2.45 });
    });
    s.note(15, 221, [m.pier.columns.length ? "Befintlig marklinje: streckad  \xB7  Ny marklinje: heldragen  \xB7  Plintar under mark: streckade; prickat visar bed\xF6mt tj\xE4ldjup." : "Befintlig marklinje: streckad  \xB7  Ny marklinje: heldragen  \xB7  Inga plintar i modellen."], 2.55);
    s.note(211, 228, [
      `Taklutning ${decimal(m.pitch, Number.isInteger(m.pitch) ? 0 : 2)}\xB0 \xB7 ${m.roofMaterial === "tiles" ? "betongpannor" : isLowPitchMetal(m.roofMaterial, m.pitch) ? "dubbelfalsad bandpl\xE5t" : "bandt\xE4ckt pl\xE5t"}, ${roofColor[m.roofFinish] || "kul\xF6r ej angiven"}.`,
      "St\xE5ende tr\xE4panel, kul\xF6r och s\xE4kerhetsglas verifieras."
    ], 2.6);
    s.cloud(274, 141, 130, "KONTROLLERAS: MARK, HUSNOCK OCH V\xC4DERSTRECK");
    s.pending([
      `Befintlig mark ${level(site.existingGrade)} \xB7 Ny mark ${level(site.newGrade)} \xB7 Befintlig nock ${level(ridge)} (takprofil schematisk).`,
      "Verifiera niv\xE5er, fasadkul\xF6r (NCS) och behov av h\xE4rdat/laminerat s\xE4kerhetsglas."
    ]);
    return s.svg();
  }
  var treadSide = ({ start, end }, sign) => Math.min(sign * start, sign * end);
  function sectionDetails(s, m, site) {
    const a = s.view(229, 106, 20);
    s.heading(213, 35, "D1  Upplag mot befintlig v\xE4gg");
    const run = 610, fall = m.slope * run, { rafters: depth, underlay, covering } = roofAssembly(m);
    const ledgerFall = m.slope * roofLedgerDepth;
    const ledger = roofLedgerSection(m);
    s.viewport("D1 / wall connection", 213, 40, 54, 75, 20, () => {
      a.rect(existing, -180, -260, 180, 680, gray);
      a.poly(structure, [
        [roofLedgerDepth, -ledgerFall],
        [run, -fall],
        [run, depth - fall],
        [roofLedgerDepth, depth - ledgerFall]
      ], s.hatch, true);
      a.rect(structure, 0, ledger.bottom, roofLedgerDepth, ledger.height, gray);
      if (site.rearSupport !== "Independent beam and posts") {
        const joint = ledger.bottom + ledger.height / 2;
        a.line(hidden, -100, joint, roofLedgerDepth, joint);
      }
      a.poly(structure, [[0, depth], [run, depth - fall], [run, underlay - fall], [0, underlay]], gray, true);
      if (covering > underlay) a.line(structure, 0, covering, run, covering - fall);
      const { apronRun } = m.flashing, base = m.flashing.bottom - m.rear;
      a.poly(structure, [
        [0, base + m.flashingHeight],
        [0, base],
        [apronRun, base - m.slope * apronRun]
      ], 'stroke-width=".7"');
      a.poly(hidden, [[0, underlay + 70], [0, underlay], [apronRun, underlay - m.slope * apronRun]]);
    });
    s.note(269, 54, [
      "Anslutningspl\xE5t / st\xE5ndskiva bakom panel.",
      `Pl\xE5th\xF6jd i modell: ${mm(m.flashingHeight)} mm.`,
      m.roofMaterial === "tiles" ? "Pannor: separat underbeslag; uppvik streckat." : "Bandpl\xE5t: uppvik streckat; systemdetalj kr\xE4vs.",
      ...isLowPitchMetal(m.roofMaterial, m.pitch) ? ["T\xE4t underlagst\xE4ckning p\xE5 r\xE5spont."] : [],
      `Takregel ${mm(m.rafterWidth)} \xD7 ${mm(m.rafterDepth)} mm (modell).`,
      site.rearSupport === "Independent beam and posts" ? "Balk och stolpar valda som alternativ; b\xE4rlina visas endast som modellreferens." : `B\xE4rlina ${mm(roofLedgerDepth)} \xD7 ${mm(ledger.height)} mm. Streckad inf\xE4stning \xE4r schematisk.`,
      "Verifiera v\xE4ggstomme, upplag och lastv\xE4g.",
      ...ledger.overshoot > 1e-8 ? ["Takregel g\xE5r nedanf\xF6r st\xF6rsta listade b\xE4rlina."] : []
    ]);
    if (!m.pier.columns.length) {
      s.note(213, 124, [
        "Inga plintar i modellen. Grundl\xE4ggning projekteras.",
        "Konstruktionsvirke: C24 (f\xF6rslag, verifieras).",
        "NTR/A vid markkontakt; NTR/AB ovan mark",
        "d\xE4r tr\xE4skydd beh\xF6vs. Fuktskydd projekteras."
      ], 2.6);
      return;
    }
    const b = s.view(229, 174, 20);
    s.heading(213, 119, "D2  Platta / plint och princip f\xF6r plintj\xE4rn");
    s.viewport("D2 / footing", 213, 124, 54, 89, 20, () => {
      b.rect(structure, -160, -m.slabThickness, 640, m.slabThickness, s.hatch);
      b.rect(structure, (m.studDepth - m.footingDiameter) / 2, -m.slabThickness - 360, m.footingDiameter, 360, gray);
      b.rect(structure, 0, 0, m.studDepth, 180, s.hatch);
      b.poly(hidden, [[-20, -45], [-20, 85], [m.studDepth + 20, 85], [m.studDepth + 20, -45]]);
    });
    s.note(269, 142, [
      `Betongplatta ${mm(m.slabThickness)} mm, plint \xD8${mm(m.footingDiameter)} mm.`,
      "Streckat: plintj\xE4rn f\xF6r ev. separat stolpe.",
      "Inte modellerat; inte ett utf\xF6randebeslag.",
      "Konstruktionsvirke: C24 (f\xF6rslag, verifieras).",
      "NTR/A vid markkontakt; NTR/AB ovan mark",
      "d\xE4r tr\xE4skydd beh\xF6vs. Fuktskydd projekteras."
    ]);
  }
  function section(m, site, date) {
    const s = createSheet("A-4", "Sektionsritning & konstruktionsdetaljer", site, date);
    const v = s.view(101 - m.length / 100, 153, 50);
    const e = m.length + m.frontOverhang;
    s.heading(14, 35, "A\u2013A  Sektion genom farstu och husanslutning");
    s.viewport("Section A\u2013A", 12, 40, 190, 155, 50, () => {
      const baseTop = m.houseBaseHeight + m.groundLevel;
      const wallTop = m.houseWallHeight + m.groundLevel;
      if (m.houseBaseHeight > 0) v.rect(existing, -400, m.groundLevel, 400, m.houseBaseHeight, gray);
      v.rect(existing, -400, baseTop, 400 + m.face, wallTop - baseTop, gray);
      v.rect(structure, 0, -m.slabThickness, m.length, m.slabThickness, s.hatch);
      const window2 = m.windows.front;
      const cutsWindow = window2.start <= m.width / 2 && m.width / 2 <= window2.end;
      const front = m.length + porchExteriorDepth - m.wallThickness;
      if (cutsWindow) {
        v.rect(structure, front, 0, m.wallThickness, window2.bottom, s.hatch);
        v.rect(structure, front, window2.top, m.wallThickness, m.frontWallHeight - window2.top, s.hatch);
        v.line(structure, front + m.wallThickness / 2, window2.bottom, front + m.wallThickness / 2, window2.top);
      } else v.rect(structure, front, 0, m.wallThickness, m.frontWallHeight, s.hatch);
      const [a, b] = roofFrame(m).frontBearing;
      v.poly(structure, [
        [a, m.frontWallHeight],
        [b, m.frontWallHeight],
        [b, m.frontWallHeight + m.slope * (m.length - b)],
        [a, m.frontWallHeight + m.slope * (m.length - a)]
      ], gray, true);
      v.poly(structure, [[m.face, m.rear], [e, m.eave], [e, m.roofFront], [m.face, m.roofTop]], s.hatch, true);
      if (site.porchHeating === "Heated") {
        const { baffle, rafters } = roofAssembly(m);
        const path = (baffle + rafters) / 2;
        v.line(hidden, m.face, m.rear + path, e, m.eave + path);
      }
      const { board, gutter, apron, drip, yepStrip } = roofEaveProfile(m);
      const eaveHeight = m.eave + roofAssembly(m).covering;
      const eavePoints = (points) => points.map(([y, z]) => [e + y, eaveHeight + z]);
      v.poly(structure, eavePoints(board), s.hatch, true);
      v.poly(structure, eavePoints(gutter), 'stroke-width=".45"');
      if (yepStrip) v.poly(structure, eavePoints(yepStrip), 'data-eave-part="yep-strip" stroke="#666957" stroke-width=".28"');
      v.poly(structure, eavePoints([...apron, drip]), 'data-eave-part="fotplat" stroke-width=".45"');
      v.line(structure, m.face, m.flashing.bottom, m.face, m.flashing.top, 'stroke-width=".75"');
      const cutPier = m.pier.columns.some((x) => Math.abs(x - m.width / 2) <= m.pier.radius);
      piersInElevation(v, m, m.pier.rows, m.frostLevel);
      if (cutPier) for (const y of m.pier.rows) {
        v.rect(structure, y - m.pier.radius, m.pierBottom, m.footingDiameter, m.footingDepth, s.hatch);
      }
      groundLines(v, site, -650, e + 250);
      v.vertical(0, m.frontWallHeight, front, -9, `Rumsh\xF6jd ca ${mm(m.frontWallHeight)} till takregel`);
      v.label(labels, m.face + 120, m.roofTop + 220, "D1", { weight: 700 });
      if (m.pier.rows.length) v.label(labels, m.pier.rows[0] - 120, -m.slabThickness - 160, "D2", { weight: 700, anchor: "end" });
    });
    s.note(14, 198, [
      m.pier.columns.length ? `Modell: betongplatta ${mm(m.slabThickness)} mm; plintbotten ${level(m.pierBottom)}.` : `Modell: betongplatta ${mm(m.slabThickness)} mm; inga plintar. Grundl\xE4ggning projekteras.`,
      `Tj\xE4lfritt djup (underlag): ${mm(site.frost)} mm under ny mark, niv\xE5 ${level(m.frostLevel)}.`,
      "Takreglar: fasat upplag p\xE5 framv\xE4gg. Takutspr\xE5ng: konsolreglar vid gavlarna enligt stomplan.",
      ...m.roofMaterial === "tiles" ? ["Takfot: fotpl\xE5t (4) \xF6ver separat remsa av YEP 2500 (8)."] : [],
      site.porchHeating === "Heated" ? "Streckat: luftv\xE4g fr\xE5n takfot till h\xF6gt utlopp. Fukts\xE4kerhet projekteras." : "Takfot: takfotsbr\xE4da vid regel\xE4ndarna, fotpl\xE5t ned i utv\xE4ndig h\xE4ngr\xE4nna."
    ], 2.65);
    sectionDetails(s, m, site);
    if (m.pier.columns.length && m.frostLevel < m.pierBottom) s.cloud(13, 215, 160, "KONTROLLERAS: PLINTBOTTEN \xD6VER ANTAGET TJ\xC4LDJUP");
    s.cloud(213, 215, 189, `OBS: VERIFIERA DIMENSIONERING / SN\xD6ZON ${decimal(site.snow)} kN/m\xB2`);
    s.pending([
      "Dimensionera upplag, avv\xE4xlingar, tak- och v\xE4ggstabilisering, konsolreglar och syllankare.",
      "Projektera fuktskydd vid tak, f\xF6nster, d\xF6rr och syll samt grundl\xE4ggning, frostskydd och eventuellt r\xE4cke.",
      site.porchSnowExposure === "Door or approach exposed" || site.houseSnowExposure === "Door or approach exposed" ? "Sn\xF6rasrisk vid entr\xE9 noterad. Projektera skydd, taks\xE4kerhet och inf\xE4stning." : "Verifiera sn\xF6ras fr\xE5n b\xE5da taken, taks\xE4kerhet och inf\xE4stning vid behov.",
      "Verifiera till\xE4mpliga regler: bl.a. BFS 2024:6 och BFS 2024:8, eller \xE4ldre regler d\xE4r \xF6verg\xE5ngen medger det."
    ]);
    return s.svg();
  }
  var sheets = [sitePlan, floorPlan, elevations, section];
  function compileDrawings(model, values = {}, date = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE")) {
    const site = permitSettings(values, model.slabHeight);
    const drawing = drawingModel(model, site);
    return sheets.map((generate, i) => ({ id: `A-${i + 1}`, svg: generate(drawing, site, date) }));
  }

  // js/wheel-zoom.js
  function wheelZoom(event, scale, maximum = 4, minimum = 1) {
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 240 : 1;
    return Math.max(minimum, Math.min(maximum, scale * Math.exp(-event.deltaY * unit * 2e-3)));
  }

  // js/zoom-strokes.js
  function preserveZoomStrokes(root) {
    const strokes = [];
    for (const element of root.querySelectorAll("path, line, polyline, polygon, rect, circle, ellipse, text")) {
      if (element.hasAttribute("data-zoom-stroke")) continue;
      const style = getComputedStyle(element);
      if (style.stroke === "none") continue;
      strokes.push([element, style.strokeWidth]);
    }
    for (const [element, width] of strokes) {
      element.style.setProperty("--original-stroke-width", width);
      element.style.strokeWidth = "calc(var(--original-stroke-width) * var(--detail-zoom-inverse, 1) * var(--preview-zoom-inverse, 1))";
      element.setAttribute("data-zoom-stroke", "");
    }
  }

  // js/drawings-view.js
  var papers = { A3: [420, 297], A4: [297, 210] };
  var ratioFormat = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 });
  var clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function updateScale(viewport, factor, paperFactor = 1) {
    const svg = viewport.ownerSVGElement;
    const legend = svg.querySelector(`[data-view-scale="${viewport.id}"]`);
    const denominator = Number(viewport.dataset.modelScale) / factor;
    const ratio = Math.round(denominator / paperFactor);
    legend.querySelector("[data-scale-label]").textContent = `1:${ratioFormat.format(ratio)}`;
    const maxLength = (bounds(viewport).width < 70 ? 12 : 32) * denominator;
    const step = 10 ** Math.floor(Math.log10(maxLength));
    const length = step * (maxLength >= 5 * step ? 5 : maxLength >= 2 * step ? 2 : 1);
    const half = length / denominator / 2;
    const [left, right] = legend.querySelectorAll("[data-scale-bar]");
    left.setAttribute("width", half);
    right.setAttribute("x", 27 + half);
    right.setAttribute("width", half);
    const distance = legend.querySelector("[data-scale-distance]");
    distance.setAttribute("x", 29 + 2 * half);
    distance.textContent = length >= 1e3 ? `${ratioFormat.format(length / 1e3)} m` : `${length} mm`;
  }
  function bounds(viewport) {
    const rect = viewport.firstElementChild;
    return {
      x: rect.x.baseVal.value,
      y: rect.y.baseVal.value,
      width: rect.width.baseVal.value,
      height: rect.height.baseVal.value
    };
  }
  function createDrawingsView($) {
    const panel2 = $("drawings-view"), host = $("permit-sheets"), selector = $("permit-sheet");
    const status = $("drawings-status"), print = $("print-permit-sheets"), download = $("download-permit-svgs");
    const paperSelect = $("permit-paper");
    const dialog = $("permit-dialog"), form = $("permit-form"), fieldset = $("permit-fields");
    const planningFields = $("roof-planning-fields"), planning = $("roof-planning");
    const layouts = /* @__PURE__ */ new WeakMap();
    let values = {}, model, valid = false, renderedModel, renderedValues, storageStatus = "", exportStatus = "";
    let originalSheets = [], previewSheets, gesture;
    try {
      const saved = JSON.parse(localStorage.getItem(PERMIT_SETTINGS_KEY));
      if (saved && typeof saved === "object" && !Array.isArray(saved)) values = saved;
    } catch (error) {
      console.error("Unable to load site and permit settings.", error);
      storageStatus = "Site settings could not be read; drawing defaults are in use.";
    }
    const groups = new Map(planningTopics.map((topic) => {
      const group = document.createElement("fieldset");
      const legend = document.createElement("legend");
      const inputs = document.createElement("div");
      legend.textContent = topic.title;
      inputs.className = "permit-fields";
      group.append(legend, inputs);
      planningFields.append(group);
      return [topic, inputs];
    }));
    const fields = permitFields.map((spec) => {
      const field = document.createElement("label");
      const input = document.createElement(spec.options ? "select" : "input");
      input.name = spec.key;
      if (spec.options) {
        input.add(new Option(spec.key === "frontDirection" ? "South (assumed)" : "Not entered", ""));
        for (const option of spec.options) input.add(new Option(option[0].toUpperCase() + option.slice(1), option));
      } else if (spec.min !== void 0) {
        Object.assign(input, { type: "number", min: spec.min, max: spec.max, step: spec.step || 1 });
        input.dataset.unit = spec.unit ?? "mm";
      } else {
        input.maxLength = spec.maxLength;
      }
      field.append(spec.label, input);
      const topic = planningTopics.find((topic2) => topic2.fields.includes(spec));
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
        model ? valid ? "" : "Designer has invalid values. Showing the last valid model; correct the errors to export." : "No valid Designer model is available yet.",
        storageStatus,
        exportStatus
      ].filter(Boolean).join(" ");
      if (!model || model === renderedModel && values === renderedValues) return;
      const site = permitSettings(values, model.slabHeight);
      planning.replaceChildren(...planningTopics.map((topic) => {
        const section2 = document.createElement("section");
        const heading = document.createElement("h3");
        heading.textContent = topic.title;
        const list = document.createElement("ul");
        for (const text of topic.review(model, site)) {
          const item = document.createElement("li");
          item.textContent = text;
          list.append(item);
        }
        section2.append(heading, list);
        for (const { title, paths } of topic.diagrams?.(model) ?? []) {
          const figure = document.createElement("figure");
          const caption = document.createElement("figcaption");
          const ns = "http://www.w3.org/2000/svg";
          const svg = document.createElementNS(ns, "svg");
          svg.setAttribute("viewBox", "0 0 150 110");
          svg.setAttribute("width", "240");
          svg.style.maxWidth = "100%";
          svg.setAttribute("aria-hidden", "true");
          for (const d of paths) {
            const path = document.createElementNS(ns, "path");
            path.setAttribute("d", d);
            path.setAttribute("fill", "none");
            path.setAttribute("stroke", "currentColor");
            svg.append(path);
          }
          caption.textContent = `${title} (schematic, not to scale).`;
          figure.append(svg, caption);
          section2.append(figure);
        }
        return section2;
      }));
      const sheets2 = compileDrawings(model, values).map(({ id, svg }) => {
        const sheet = document.createElement("div");
        sheet.className = "permit-sheet";
        sheet.dataset.sheet = id;
        sheet.innerHTML = svg;
        return sheet;
      });
      gesture = void 0;
      host.replaceChildren(...sheets2);
      for (const viewport of host.querySelectorAll("[data-zoom-viewport]")) fitViewport(viewport);
      originalSheets = sheets2.map((sheet) => {
        const copy = sheet.cloneNode(true);
        for (const target of copy.querySelectorAll("[data-navigate]")) target.remove();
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
      const groups2 = viewport.ownerSVGElement.querySelectorAll(`[data-zoom-view="${viewport.id}"]`);
      const boxes = [...groups2].map((group) => group.getBBox());
      const left = Math.min(...boxes.map((b) => b.x)), right = Math.max(...boxes.map((b) => b.x + b.width));
      const top = Math.min(...boxes.map((b) => b.y)), bottom = Math.max(...boxes.map((b) => b.y + b.height));
      const scale = 0.9 * Math.min(box.width / (right - left), box.height / (bottom - top));
      const fit = {
        scale,
        x: box.x + (box.width - scale * (left + right)) / 2,
        y: box.y + (box.height - scale * (top + bottom)) / 2
      };
      viewport.dataset.fittedZoom = scale;
      layouts.set(viewport, { groups: groups2, left, right, top, bottom, fit });
      for (const group of groups2) preserveZoomStrokes(group);
      transformViewport(viewport, fit);
    }
    function transformViewport(viewport, next) {
      const box = bounds(viewport), layout = layouts.get(viewport);
      const { scale } = next;
      const place = (value, a, b) => clamp(value, Math.min(a, b), Math.max(a, b));
      const x = place(next.x, box.x + 1 - scale * layout.left, box.x + box.width - 1 - scale * layout.right);
      const y = place(next.y, box.y + 1 - scale * layout.top, box.y + box.height - 1 - scale * layout.bottom);
      for (const group of layout.groups) {
        group.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
        group.style.setProperty("--detail-zoom-inverse", 1 / scale);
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
      transformViewport(viewport, {
        scale,
        x: point.x - (point.x - previous.x) * ratio,
        y: point.y - (point.y - previous.y) * ratio
      });
    }
    function zoomSelected(viewport, factor) {
      const box = bounds(viewport);
      zoomAt(viewport, state(viewport).scale * factor, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    function panSelected(viewport, dx, dy) {
      const previous = state(viewport), box = bounds(viewport);
      transformViewport(viewport, {
        ...previous,
        x: previous.x + dx * box.width * 0.05,
        y: previous.y + dy * box.height * 0.05
      });
    }
    function sheetPoint(svg, event) {
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    }
    function viewportAt(svg, point) {
      return [...svg.querySelectorAll("[data-zoom-viewport]")].find((viewport) => {
        const box = bounds(viewport);
        return point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
      });
    }
    selector.addEventListener("change", () => {
      gesture = void 0;
      showSelectedSheet();
    });
    host.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target.dataset?.navigate;
      if (!target) return;
      const viewport = event.target.ownerSVGElement.getElementById(target);
      const actions = {
        "+": () => zoomSelected(viewport, 1.25),
        "=": () => zoomSelected(viewport, 1.25),
        "-": () => zoomSelected(viewport, 1 / 1.25),
        ArrowLeft: () => panSelected(viewport, -1, 0),
        ArrowRight: () => panSelected(viewport, 1, 0),
        ArrowUp: () => panSelected(viewport, 0, -1),
        ArrowDown: () => panSelected(viewport, 0, 1),
        Home: () => transformViewport(viewport, layouts.get(viewport).fit)
      };
      if (!actions[event.key]) return;
      event.preventDefault();
      actions[event.key]();
    });
    host.addEventListener("wheel", (event) => {
      if (!event.ctrlKey || !event.deltaY) return;
      const svg = event.target.closest("svg");
      const point = svg && sheetPoint(svg, event);
      const viewport = point && viewportAt(svg, point);
      if (!viewport) return;
      event.preventDefault();
      const fitted = layouts.get(viewport).fit.scale;
      zoomAt(viewport, wheelZoom(event, state(viewport).scale, fitted * 4, fitted / 2), point);
    }, { passive: false });
    host.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const svg = event.target.closest("svg");
      const point = svg && sheetPoint(svg, event);
      const viewport = point && viewportAt(svg, point);
      if (!viewport || gesture && (gesture.svg !== svg || gesture.viewport !== viewport || gesture.points.size >= 2)) return;
      if (!gesture) gesture = { svg, viewport, points: /* @__PURE__ */ new Map() };
      gesture.points.set(event.pointerId, point);
      svg.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    host.addEventListener("pointermove", (event) => {
      if (!gesture?.points.has(event.pointerId)) return;
      const point = sheetPoint(gesture.svg, event);
      if (!point) return;
      const before = [...gesture.points.values()];
      gesture.points.set(event.pointerId, point);
      const after = [...gesture.points.values()], previous = state(gesture.viewport);
      if (after.length === 1) {
        transformViewport(gesture.viewport, {
          ...previous,
          x: previous.x + after[0].x - before[0].x,
          y: previous.y + after[0].y - before[0].y
        });
      } else {
        const centre2 = (points) => ({ x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 });
        const distance = (points) => Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        const oldDistance = distance(before);
        if (!oldDistance) return;
        const a = centre2(before), b = centre2(after);
        const scale = limitZoom(gesture.viewport, previous.scale * distance(after) / oldDistance);
        const ratio = scale / previous.scale;
        transformViewport(gesture.viewport, {
          scale,
          x: b.x - (a.x - previous.x) * ratio,
          y: b.y - (a.y - previous.y) * ratio
        });
      }
      event.preventDefault();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      host.addEventListener(type, (event) => {
        if (!gesture?.points.delete(event.pointerId)) return;
        if (!gesture.points.size) gesture = void 0;
      });
    }
    $("show-permit-dialog").addEventListener("click", () => {
      const site = permitSettings(values, model?.slabHeight);
      for (const { spec, input } of fields) {
        const assumed = site.defaults.includes(spec.key);
        input.value = assumed ? "" : site[spec.key] ?? "";
        if (!spec.options) input.placeholder = assumed && site[spec.key] !== null ? String(site[spec.key]) : "";
      }
      dialog.showModal();
    });
    $("cancel-permit").addEventListener("click", () => dialog.close());
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      values = Object.fromEntries(fields.filter(({ input }) => input.value.trim() !== "").map(({ spec, input }) => [spec.key, input.type === "number" ? input.valueAsNumber : input.value.trim()]));
      try {
        localStorage.setItem(PERMIT_SETTINGS_KEY, JSON.stringify(values));
        storageStatus = "";
      } catch (error) {
        console.error("Unable to save site and permit settings.", error);
        storageStatus = "Site settings updated for this visit but could not be saved in this browser.";
      }
      dialog.close();
      render();
    });
    print.addEventListener("click", () => {
      if (!valid || previewSheets) return;
      const paper = paperSelect.value;
      const [width, height] = papers[paper];
      const paperFactor = Math.min(width / papers.A3[0], height / papers.A3[1]);
      const sheets2 = originalSheets.map((original) => {
        const sheet = original.cloneNode(true);
        const svg = sheet.firstElementChild;
        svg.setAttribute("width", `${width}mm`);
        svg.setAttribute("height", `${height}mm`);
        svg.querySelector("[data-paper-scale]").textContent = `Skala (${paper}): se respektive vy`;
        svg.querySelector("[data-paper-format]").textContent = `ISO ${paper}`;
        for (const viewport of svg.querySelectorAll("[data-zoom-viewport]")) {
          updateScale(viewport, Number(viewport.dataset.fittedZoom), paperFactor);
        }
        return sheet;
      });
      previewSheets = [...host.children];
      host.replaceChildren(...sheets2);
      document.body.dataset.permitPaper = paper;
      document.body.classList.add("printing-permit");
      window.print();
    });
    window.addEventListener("afterprint", () => {
      if (!previewSheets) return;
      host.replaceChildren(...previewSheets);
      previewSheets = void 0;
      delete document.body.dataset.permitPaper;
      document.body.classList.remove("printing-permit");
      render();
    });
    download.addEventListener("click", () => {
      if (!valid) return;
      const urls = [];
      let link;
      try {
        const serializer = new XMLSerializer();
        for (const sheet of originalSheets) {
          const svg = serializer.serializeToString(sheet.firstElementChild);
          const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
          urls.push(url);
          link = document.createElement("a");
          link.href = url;
          link.download = `farstu-${sheet.dataset.sheet}.svg`;
          document.body.append(link);
          link.click();
          link.remove();
        }
        setTimeout(() => urls.forEach((url) => URL.revokeObjectURL(url)), 1e3);
        exportStatus = "";
      } catch (error) {
        if (link?.isConnected) link.remove();
        urls.forEach((url) => URL.revokeObjectURL(url));
        console.error("Unable to export SVG drawings.", error);
        exportStatus = "SVG drawings could not be exported in this browser.";
      }
      render();
    });
    return {
      render,
      update(next, isValid) {
        if (isValid) model = next;
        valid = isValid;
        if (!panel2.hidden) render();
      }
    };
  }

  // js/construction-steps.js
  var mm2 = (value) => `${mm(value)} mm`;
  var esc2 = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;"
  })[char]);
  function spacingChain(centres, x, baseline, firstY, member, distanceScale = 1) {
    const lanes = [];
    const dimensions = [];
    const style = `${member}-spacing`;
    for (let i = 1; i < centres.length; i++) {
      const start = centres[i - 1], end = centres[i];
      const startX = x(start), endX = x(end), middle = (startX + endX) / 2;
      const label = mm(Math.abs(end - start) * distanceScale);
      const halfWidth = Math.max(12, label.length * 3);
      let lane = lanes.findIndex((right) => middle - halfWidth > right + 5);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = middle + halfWidth;
      const y = firstY + lane * 18;
      const arrow = Math.min(5, (endX - startX) / 3);
      const wing = Math.min(2.5, arrow);
      dimensions.push(`<g data-centre-start="${start}" data-centre-end="${end}">
      <line class="${style}-extension" x1="${startX}" y1="${baseline + 4}" x2="${startX}" y2="${y + 3}"/>
      <line class="${style}-extension" x1="${endX}" y1="${baseline + 4}" x2="${endX}" y2="${y + 3}"/>
      <line class="${style}-dimension" x1="${startX}" y1="${y}" x2="${endX}" y2="${y}"/>
      <path class="spacing-arrows" d="M ${startX} ${y} l ${arrow} ${-wing} v ${2 * wing} z
        M ${endX} ${y} l ${-arrow} ${-wing} v ${2 * wing} z"/>
      <text class="${style}-label" x="${middle}" y="${y - 4}" text-anchor="middle">${label}</text>
    </g>`);
    }
    return { html: dimensions.join(""), endY: firstY + lanes.length * 18 };
  }
  function centreSpacing(centres, x, baseline, firstY, member) {
    const { html, endY } = spacingChain(centres, x, baseline, firstY, member);
    const style = `${member}-spacing`;
    return {
      height: endY + 34,
      html: `${html}
      <text class="${style}-caption" x="130" y="${endY}">PROJECTED ${member.toUpperCase()} SPACING (mm c/c)</text>
      <text class="spacing-key" x="130" y="${endY + 14}">Dashed guides mark member centres; arrows measure centre to centre.</text>`
    };
  }
  function wallDefinitions(model) {
    const face = houseFacadeOffset(model);
    const start = sideFrameStart(model);
    const sideTop = (u) => model.rear - model.slope * (u + start - face);
    const door = {
      start: face + model.offset - start,
      end: face + model.offset + model.doorWidth - start,
      bottom: 0,
      top: model.doorHeight
    };
    const sideLength = sideFrameEnd(model) - start;
    const rightWindow = model.windows.right;
    return [
      {
        id: "front",
        title: "Front wall",
        length: model.width,
        top: () => model.frontWallHeight,
        opening: model.windows.front,
        openingType: "Window",
        window: true
      },
      {
        id: "left",
        title: "Left wall \xB7 door side",
        length: sideLength,
        top: sideTop,
        opening: door,
        openingType: "Door",
        window: false
      },
      {
        id: "right",
        title: "Right wall \xB7 window side",
        length: sideLength,
        top: sideTop,
        opening: { ...rightWindow, start: rightWindow.start - start, end: rightWindow.end - start },
        openingType: "Window",
        window: true
      }
    ];
  }
  function frameDrawing(model, wall) {
    const { studWidth, studDepth, studSpacing } = model;
    const members = wallMembers(
      0,
      wall.length,
      wall.top,
      wall.opening,
      studWidth,
      studSpacing,
      wall.window
    );
    const width = 610, left = 130, baseline = 275;
    const maxHeight = Math.max(wall.top(0), wall.top(wall.length));
    const scale = Math.min(390 / wall.length, 195 / maxHeight);
    const x = (u) => left + u * scale;
    const y = (z) => baseline - z * scale;
    const shapes = members.map(({ a, b, low, high, kind }) => {
      const bottomA = clippedHeight(wall.top, low, a);
      const bottomB = clippedHeight(wall.top, low, b);
      const topA = Math.max(bottomA, clippedHeight(wall.top, high, a));
      const topB = Math.max(bottomB, clippedHeight(wall.top, high, b));
      if (topA === bottomA && topB === bottomB) return "";
      const points = `${x(a)},${y(bottomA)} ${x(b)},${y(bottomB)} ${x(b)},${y(topB)} ${x(a)},${y(topA)}`;
      return `<polygon class="frame-member member-${kind}" data-member="${kind}" points="${points}"/>`;
    }).join("");
    const opening = wall.opening;
    const openingShape = `<rect class="rough-opening" x="${x(opening.start)}" y="${y(opening.top)}" width="${(opening.end - opening.start) * scale}" height="${(opening.top - opening.bottom) * scale}"/>`;
    const studHeights = members.filter((member) => member.kind === "stud").map((member) => {
      const centre2 = (member.a + member.b) / 2;
      const bottom = clippedHeight(wall.top, member.low, centre2);
      const top = Math.max(bottom, clippedHeight(wall.top, member.high, centre2));
      return { centre: centre2, bottom, top, length: top - bottom };
    }).filter((member) => member.length > 0);
    let candidates = studHeights;
    if (wall.id === "front") {
      candidates = studHeights.filter((member) => member.centre >= opening.start - 2 * studWidth && member.centre <= opening.end + 2 * studWidth);
    }
    const seenLengths = /* @__PURE__ */ new Set();
    const dimensionedStuds = [];
    for (const member of candidates) {
      const length = Math.round(member.length);
      if (seenLengths.has(length)) continue;
      seenLengths.add(length);
      dimensionedStuds.push(member);
    }
    const labelGroups = [
      dimensionedStuds.filter((member) => member.centre <= wall.length / 2),
      dimensionedStuds.filter((member) => member.centre > wall.length / 2)
    ];
    let lastHeightLabelY = 0;
    const studHeightDimensions = labelGroups.map((group, side) => {
      let previousY = y(maxHeight) - 4;
      const edgeX = side ? x(wall.length) + 6 : left - 6;
      const labelX = edgeX + (side ? 5 : -5);
      return group.sort((a, b) => b.top + b.bottom - (a.top + a.bottom)).map((member) => {
        const centreX = x(member.centre), middleY = y((member.top + member.bottom) / 2);
        const labelY = Math.max(middleY, previousY + 13);
        previousY = labelY;
        lastHeightLabelY = Math.max(lastHeightLabelY, labelY);
        return `<path class="stud-height-leader" d="M ${centreX} ${middleY} L ${edgeX} ${labelY}"/>
        <circle class="stud-height-marker" cx="${centreX}" cy="${middleY}" r="1.5"/>
        <text class="stud-height-label" x="${labelX}" y="${labelY + 3}" text-anchor="${side ? "start" : "end"}">${mm2(member.length)}</text>`;
      }).join("");
    }).join("");
    const studCentres = [...new Set(studHeights.map((member) => Number(member.centre.toFixed(3))))].sort((a, b) => a - b);
    const spacing = centreSpacing(studCentres, x, baseline, Math.max(baseline + 65, lastHeightLabelY + 24), "stud");
    const ticks = `
    <line class="dimension" x1="${left}" y1="${baseline + 8}" x2="${left}" y2="${baseline + 35}"/>
    <line class="dimension" x1="${x(wall.length)}" y1="${baseline + 8}" x2="${x(wall.length)}" y2="${baseline + 35}"/>
    <line class="dimension" x1="${left}" y1="${baseline + 30}" x2="${x(wall.length)}" y2="${baseline + 30}"/>
    <path class="dimension" d="M ${left} ${baseline + 30} l 6 -3 v 6 z M ${x(wall.length)} ${baseline + 30} l -6 -3 v 6 z"/>
    <text class="dimension-label" x="${(left + x(wall.length)) / 2}" y="${baseline + 25}">${mm2(wall.length)}</text>
    <line class="dimension" x1="40" y1="${y(maxHeight)}" x2="${left - 4}" y2="${y(maxHeight)}"/>
    <line class="dimension" x1="40" y1="${baseline}" x2="${left - 4}" y2="${baseline}"/>
    <line class="dimension" x1="42" y1="${y(maxHeight)}" x2="42" y2="${baseline}"/>
    <path class="dimension" d="M 42 ${y(maxHeight)} l -3 6 h 6 z M 42 ${baseline} l -3 -6 h 6 z"/>
    <text class="dimension-label" x="30" y="${(y(maxHeight) + baseline) / 2}" transform="rotate(-90 30 ${(y(maxHeight) + baseline) / 2})">${mm2(maxHeight)}</text>`;
    const originLabel = wall.id === "front" ? "x=0 at left end, viewed from outside" : "x=0 at house end, viewed from outside";
    const openingLabel = `${wall.openingType} rough opening: ${mm2(opening.end - opening.start)} W \xD7 ${mm2(opening.top - opening.bottom)} H; sill +${mm2(opening.bottom)}, head +${mm2(opening.top)}; x=${mm2(opening.start)} to ${mm2(opening.end)}.`;
    const slopeLabel = wall.id === "front" ? `Top: ${mm2(wall.top(0))} high` : `Top slopes ${mm2(wall.top(0))} to ${mm2(wall.top(wall.length))}`;
    return {
      html: `<figure class="construction-frame construction-wall" aria-labelledby="construction-${wall.id}-title">
      <figcaption>
        <h3 id="construction-${wall.id}-title">${esc2(wall.title)}</h3>
        <p>${mm2(wall.length)} long \xB7 ${slopeLabel}</p>
      </figcaption>
      <svg viewBox="0 0 ${width} ${Math.max(400, spacing.height)}" role="img" tabindex="0" aria-label="${esc2(`${wall.title} framing elevation, ${mm2(wall.length)} long, with stud centre spacings. ${openingLabel} Click or press Enter to enlarge.`)}">
        <line class="wall-datum" x1="${left - 8}" y1="${baseline}" x2="${x(wall.length) + 8}" y2="${baseline}"/>
        ${shapes}
        ${openingShape}
        ${studHeightDimensions}
        ${ticks}
        ${spacing.html}
        <text class="opening-label" x="${x((opening.start + opening.end) / 2)}" y="${y((opening.top + opening.bottom) / 2)}" text-anchor="middle">${wall.openingType.toUpperCase()}</text>
        <text class="drawing-caption" x="${left}" y="22">OUTSIDE ELEVATION \xB7 ${esc2(originLabel.toUpperCase())}</text>
      </svg>
      <p class="construction-opening">${esc2(openingLabel)}</p>
      <p class="construction-coordinates">Coordinates in mm; z=0 at top of slab.</p>
      <p class="construction-members">Studs: ${mm2(studWidth)} \xD7 ${mm2(studDepth)} @ ${mm2(studSpacing)} c/c \xB7 wall ${mm2(model.wallThickness)} thick.</p>
      <p class="construction-coordinates">Verify header-to-jamb load transfer, joined wall corners, bracing or structural sheathing, and sill anchors into the slab.</p>
      <p class="construction-members">The header bears on jack studs beside full-height king studs. Short studs follow the wall grid above the header${wall.window ? " and below the sill" : ""}.</p>
    </figure>`
    };
  }
  function roofDimension(start, end, y, label) {
    return `<line class="dimension" x1="${start}" y1="${y}" x2="${end}" y2="${y}"/>
    <path class="dimension" d="M ${start} ${y - 4} v 8 M ${end} ${y - 4} v 8"/>
    <text class="dimension-label" x="${(start + end) / 2}" y="${y - 6}" text-anchor="middle">${esc2(label)}</text>`;
  }
  function roofFigure(id, title, caption, height, drawing, note) {
    return `<figure class="construction-frame construction-roof" aria-labelledby="construction-${id}-title">
    <figcaption>
      <h3 id="construction-${id}-title">${title}</h3>
      <p>${caption}</p>
    </figcaption>
    <svg viewBox="0 0 610 ${height}" role="img" tabindex="0" aria-label="${esc2(`${title}: ${caption}. Click or press Enter to enlarge.`)}">
      ${drawing}
    </svg>
    <p class="construction-members">${note}</p>
  </figure>`;
  }
  function roofDrawings(model) {
    const { roofWidth, doorSideOverhang, slope, pitch, rafterWidth, rafterDepth, rafterSpacing } = model;
    const ledgerDepth = roofLedgerDepth;
    const ledger = roofLedgerSection(model);
    const roofLeft = -doorSideOverhang;
    const roofRight = roofLeft + roofWidth;
    const frame = roofFrame(model);
    const { run, depth: projectedDepth, rafterLength } = frame;
    const rear = houseFacadeOffset(model);
    const [outside, inside] = wallCore(model);
    const planScale = Math.min(390 / roofWidth, 195 / run);
    const x = (u) => 130 + (u - roofLeft) * planScale;
    const house = 72, eave = house + run * planScale;
    const ledgerEnd = house + ledgerDepth * planScale;
    const y = (u) => house + (u - rear) * planScale;
    const timber = (kind, a, b, start, end, attrs = "") => `<rect class="frame-member member-${kind}" data-member="${kind}" ${attrs} x="${x(a)}" y="${y(start)}" width="${(b - a) * planScale}" height="${(end - start) * planScale}"/>`;
    const connection = (kind, u, v) => `<circle class="roof-connection" data-connection="${kind}" cx="${x(u)}" cy="${y(v)}" r="2"/>`;
    const spacing = centreSpacing(frame.rafters.map(({ x: x2 }) => x2 + rafterWidth / 2), x, eave, eave + 55, "rafter");
    const leftRows = frame.outriggers.filter((row) => row.left === roofLeft + rafterWidth);
    const rightRows = frame.outriggers.filter((row) => row.right === roofRight - rafterWidth);
    const slopedScale = Math.hypot(1, slope);
    const vergeDimensions = (rows, side) => {
      if (!rows.length) return "";
      const right = side === "right";
      const centres = rows.map(({ start, end }) => (start + end) / 2);
      if (right) centres.reverse();
      const direction = right ? -1 : 1;
      const chain = spacingChain(centres, (u) => direction * y(u), 0, 18, "outrigger", slopedScale);
      return `<g data-outrigger-edge="${side}" transform="translate(${x(right ? roofRight : roofLeft)} 0) rotate(${direction * 90})">${chain.html}</g>`;
    };
    const outriggerCaption = frame.outriggers.length ? `<text class="outrigger-spacing-caption" x="130" y="${spacing.height - 6}">VERGE OUTRIGGER SPACING ALONG ROOF SLOPE (mm c/c)</text>` : "";
    const plan = roofFigure(
      "roof-plan",
      "Roof framing plan",
      `${mm2(roofWidth)} wide \xB7 ${mm2(run)} horizontal run`,
      spacing.height + (outriggerCaption ? 14 : 0),
      `
    <text class="drawing-caption" x="130" y="22">TOP VIEW \xB7 EXISTING HOUSE AT TOP</text>
    ${roofDimension(x(roofLeft), x(roofLeft + roofWidth), house - 12, mm2(roofWidth))}
    <g transform="translate(${x(roofLeft) - (leftRows.length ? 85 : 25)} ${eave}) rotate(-90)">
      ${roofDimension(0, eave - house, 0, `${mm2(run)} run`)}
    </g>
    <rect class="frame-member member-roof-ledger" data-member="roof-ledger" x="${x(roofLeft)}" y="${house}" width="${roofWidth * planScale}" height="${ledgerEnd - house}"/>
    ${[outside, model.width - inside].map((a) => timber("side-wall-bearing", a, a + model.studDepth, rear, frame.frontBearing[0])).join("")}
    ${timber("front-bearing", 0, model.width, ...frame.frontBearing)}
    ${frame.rafters.map(({ x: x2, kind }) => timber("rafter", x2, x2 + rafterWidth, frame.start, frame.end, `data-role="${kind}"`)).join("")}
    ${frame.outriggers.map(({ left, right, start, end }) => timber("outrigger", left, right, start, end)).join("")}
    ${frame.vergeBlocking.map(({ x: x2, start, end }) => timber("verge-blocking", x2, x2 + rafterWidth, start, end)).join("")}
    ${frame.rafters.filter(({ kind }) => kind !== "fly-rafter").map(({ x: x2 }) => connection("rear-hanger", x2 + rafterWidth / 2, frame.start) + connection("front-uplift-tie", x2 + rafterWidth / 2, (frame.frontBearing[0] + frame.frontBearing[1]) / 2)).join("")}
    <text class="drawing-caption" x="130" y="${eave + 20}">FRONT EAVE</text>
    ${vergeDimensions(leftRows, "left")}
    ${vergeDimensions(rightRows, "right")}
    ${spacing.html}
    ${outriggerCaption}`,
      `Main rafters: ${mm2(rafterWidth)} \xD7 ${mm2(rafterDepth)}. ${frame.bays} equal bays at ${mm2(frame.mainSpacing)} c/c between side-wall bearing lines (${mm2(rafterSpacing)} maximum). The front bearing cap follows the roof slope.
    ${frame.outriggers.length ? "Each fly rafter connects at several outrigger rows. Each outrigger crosses a lowered side bearing rafter and ties back to an inboard rafter. Verify the cantilevers, backspans and all three connections for snow and wind uplift. " : ""}
    Dots identify proposed rear hanger and front uplift-tie locations, not fastener counts. Design ledger anchors into sound house framing, and continuous bracing and anchorage to the slab.`
    );
    const sectionScale = Math.min(390 / run, 195 / (slope * run + projectedDepth));
    const sx = (u) => 130 + u * sectionScale;
    const sy = (u, depth) => 75 + (slope * u + projectedDepth - depth) * sectionScale;
    const member = (kind, a, b) => `<polygon class="frame-member member-${kind}" data-member="${kind}" points="${sx(a)},${sy(a, 0)} ${sx(b)},${sy(b, 0)} ${sx(b)},${sy(b, projectedDepth)} ${sx(a)},${sy(a, projectedDepth)}"/>`;
    const mid = (run + ledgerDepth) / 2;
    const [capStart, capEnd] = frame.frontBearing.map((u) => u - rear);
    const capBottom = sy(0, -slope * (model.length - rear));
    const section2 = roofFigure(
      "roof-section",
      "Roof framing side section",
      `${pitch}\xB0 pitch \xB7 ${mm2(rafterLength)} sloped rafter length`,
      340,
      `
    <text class="drawing-caption" x="130" y="22">SIDE SECTION \xB7 HOUSE TO FRONT EAVE</text>
    <text class="drawing-caption" x="118" y="71" text-anchor="end">LEDGER</text>
    <path class="ledger-leader" d="M 121 68 L ${sx(ledgerDepth / 2)} ${sy(0, ledger.top)}"/>
    <polygon class="frame-member member-roof-ledger" data-member="roof-ledger"
      points="${sx(0)},${sy(0, ledger.bottom)} ${sx(ledgerDepth)},${sy(0, ledger.bottom)}
      ${sx(ledgerDepth)},${sy(0, ledger.top)} ${sx(0)},${sy(0, ledger.top)}"/>
    ${member("rafter", ledgerDepth, run)}
    <polygon class="frame-member member-front-bearing" data-member="front-bearing"
      points="${sx(capStart)},${capBottom} ${sx(capEnd)},${capBottom} ${sx(capEnd)},${sy(capEnd, 0)} ${sx(capStart)},${sy(capStart, 0)}"/>
    <text class="dimension-label" x="${sx(mid)}" y="${sy(mid, projectedDepth) - 10}" text-anchor="middle"
      transform="rotate(${pitch} ${sx(mid)} ${sy(mid, projectedDepth) - 10})">${mm2(rafterLength)} along slope</text>
    ${roofDimension(sx(0), sx(run), 315, `${mm2(run)} horizontal run`)}`,
      `Full roof length along the slope: ${mm2(frame.slopedRun)}. Rafter cut from ledger face to eave: ${mm2(rafterLength)}.
    Wall ledger (b\xE4rlina): ${mm2(roofWidth)} long \xB7 ${mm2(ledgerDepth)} \xD7 ${mm2(ledger.height)}.
    ${ledger.overshoot > 1e-8 ? `Rafters project ${mm2(Math.ceil(ledger.overshoot))} mm below the largest listed ledger. ` : ""}Verify the section, backing, hangers and fixings separately.`
    );
    return plan + section2;
  }
  function createFramingView($) {
    const panel2 = $("construction-view");
    const host = $("construction-drawings");
    const status = $("construction-status");
    let model, renderedModel, valid = false;
    function render() {
      status.textContent = model ? valid ? "" : "Designer has invalid values. Showing the last valid framing model." : "No valid Designer model is available yet.";
      if (!model || model === renderedModel) return;
      host.innerHTML = wallDefinitions(model).map((wall) => frameDrawing(model, wall).html).join("") + roofDrawings(model);
      renderedModel = model;
    }
    return {
      update(nextModel, isValid) {
        if (nextModel) model = nextModel;
        valid = isValid;
        if (!panel2.hidden) render();
      },
      render
    };
  }

  // js/touch-gestures.js
  function trackTouchGestures(surface, { start = () => true, drag, pinch }) {
    const points = /* @__PURE__ */ new Map();
    const centre2 = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const distance = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
    const position = (event) => ({ x: event.clientX, y: event.clientY });
    surface.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "touch" || points.size >= 2 || !start()) return;
      points.set(event.pointerId, position(event));
      surface.setPointerCapture(event.pointerId);
    });
    surface.addEventListener("pointermove", (event) => {
      if (!points.has(event.pointerId)) return;
      const before = [...points.values()];
      points.set(event.pointerId, position(event));
      const after = [...points.values()];
      if (after.length === 1) drag(after[0].x - before[0].x, after[0].y - before[0].y);
      else {
        const oldDistance = distance(before), newDistance = distance(after);
        pinch(centre2(before), centre2(after), oldDistance && newDistance ? newDistance / oldDistance : 1);
      }
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      surface.addEventListener(type, (event) => points.delete(event.pointerId));
    }
    return () => points.clear();
  }

  // js/image-zoom.js
  function createImageZoomView($) {
    const dialog = $("image-zoom-dialog");
    const title = $("image-zoom-title");
    const viewport = $("image-zoom-viewport");
    const visual = $("image-zoom-visual");
    const level2 = $("image-zoom-level");
    let scale = 1;
    const clearTouch = trackTouchGestures(viewport, {
      drag(dx, dy) {
        viewport.scrollLeft -= dx;
        viewport.scrollTop -= dy;
      },
      pinch(before, after, factor) {
        const svg = visual.querySelector("svg");
        if (!svg) return;
        const old = svg.getBoundingClientRect();
        const ratio = setScale(scale * factor);
        const next = svg.getBoundingClientRect();
        viewport.scrollLeft += next.left + (before.x - old.left) * ratio - after.x;
        viewport.scrollTop += next.top + (before.y - old.top) * ratio - after.y;
      }
    });
    function setScale(next) {
      const previous = scale;
      scale = Math.max(1, Math.min(4, next));
      applyScale();
      return scale / previous;
    }
    function applyScale() {
      const svg = visual.querySelector("svg");
      if (!svg) return;
      const box = svg.viewBox.baseVal;
      if (!box.width || !box.height) return;
      const availableWidth = Math.max(100, viewport.clientWidth - 32);
      const availableHeight = Math.max(100, viewport.clientHeight - 32);
      const fitScale = Math.min(availableWidth / box.width, availableHeight / box.height);
      preserveZoomStrokes(svg);
      svg.style.setProperty("--preview-zoom-inverse", 1 / scale);
      svg.style.width = `${box.width * fitScale * scale}px`;
      svg.style.height = `${box.height * fitScale * scale}px`;
      level2.textContent = `${Math.round(scale * 100)}%`;
    }
    function open(source) {
      const figure = source.closest(".construction-frame");
      const copy = source.cloneNode(true);
      copy.removeAttribute("id");
      copy.removeAttribute("tabindex");
      copy.removeAttribute("aria-describedby");
      title.textContent = figure?.querySelector("h3")?.textContent || document.getElementById("drawing-title")?.textContent || "Enlarged drawing";
      visual.className = figure ? "image-zoom-visual construction-frame" : "image-zoom-visual";
      visual.replaceChildren(copy);
      scale = 1;
      dialog.showModal();
      requestAnimationFrame(applyScale);
    }
    document.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      const source = event.target.closest(".construction-frame svg");
      if (source && !dialog.contains(source)) open(source);
    });
    document.addEventListener("keydown", (event) => {
      if (!["Enter", " "].includes(event.key) || !(event.target instanceof Element)) return;
      const source = event.target.closest(".construction-frame svg");
      if (!source || dialog.contains(source)) return;
      event.preventDefault();
      open(source);
    });
    $("image-zoom-in").addEventListener("click", () => setScale(scale * 1.25));
    $("image-zoom-out").addEventListener("click", () => setScale(scale / 1.25));
    $("image-zoom-reset").addEventListener("click", () => setScale(1));
    $("image-zoom-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", clearTouch);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    window.addEventListener("resize", () => {
      if (dialog.open) applyScale();
    });
  }

  // js/scene-depth.js
  var epsilon = 1e-6;
  var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function partition(parts, plane) {
    const negative = [], on = [], positive = [];
    for (const part of parts) {
      const points = part.points;
      const distances = points.map((p) => dot(plane.normal, p) - plane.offset);
      const pos = distances.some((d) => d > epsilon), neg = distances.some((d) => d < -epsilon);
      if (part === plane || !pos && !neg) on.push(part);
      else if (!neg) positive.push(part);
      else if (!pos) negative.push(part);
      else {
        const a = [], b = [], segment = points.length === 2;
        for (let i = 0; i < points.length; i++) {
          const j = (i + 1) % points.length, d = distances[i], e = distances[j];
          if (d >= -epsilon) a.push(points[i]);
          if (d <= epsilon) b.push(points[i]);
          if ((!segment || !i) && (d > epsilon && e < -epsilon || d < -epsilon && e > epsilon)) {
            const p = points[i].map((v, k) => v + (points[j][k] - v) * d / (d - e));
            a.push(p);
            b.push(p);
          }
        }
        if (a.length >= (segment ? 2 : 3)) positive.push({ ...part, points: a });
        if (b.length >= (segment ? 2 : 3)) negative.push({ ...part, points: b });
      }
    }
    return [negative, on, positive];
  }
  function depthTree(parts, eye) {
    if (!parts.length) return null;
    const plane = parts.reduce((a, b) => (b.area || 0) > (a.area || 0) ? b : a, parts[parts.length >> 1]);
    const [negative, on, positive] = partition(parts, plane);
    const forward = dot(plane.normal, eye) > 0;
    return {
      plane,
      on,
      forward,
      far: depthTree(forward ? negative : positive, eye),
      near: depthTree(forward ? positive : negative, eye)
    };
  }
  function visitDepthTree(tree, moving, eye, visit) {
    if (!tree) {
      if (moving.length) visitDepthTree(depthTree(moving, eye), [], eye, visit);
      return;
    }
    const [negative, on, positive] = moving.length ? partition(moving, tree.plane) : [[], [], []];
    visitDepthTree(tree.far, tree.forward ? negative : positive, eye, visit);
    tree.on.forEach(visit);
    on.forEach(visit);
    visitDepthTree(tree.near, tree.forward ? positive : negative, eye, visit);
  }

  // js/workspace-tabs.js
  function createWorkspaceTabs($, views) {
    const entries = views.map(({ button, panel: panel2, onShow }) => ({ button: $(button), panel: $(panel2), onShow }));
    function show(active) {
      for (const entry of entries) {
        const open = entry === active;
        entry.panel.hidden = !open;
        entry.button.setAttribute("aria-pressed", String(open));
      }
      active.onShow?.();
    }
    for (const entry of entries) entry.button.addEventListener("click", () => show(entry));
  }

  // js/numeric-limits.js
  var format = createNumberFormat({ maximumFractionDigits: 6 });
  var typingDelay = 650;
  function numericLimitMessage(input, unit = "") {
    const { rangeUnderflow, rangeOverflow } = input.validity;
    const bound = (value) => `${format.format(Number(value))}${unit === "\xB0" ? unit : unit ? ` ${unit}` : ""}`;
    if (rangeUnderflow) return `Minimum: ${bound(input.min)}.`;
    if (rangeOverflow) return `Maximum: ${bound(input.max)}.`;
    return "";
  }
  function watchNumericLimits(messageFor, onSettled) {
    const feedback = document.createElement("span");
    feedback.id = "numeric-limit-feedback";
    feedback.className = "numeric-limit-feedback";
    feedback.setAttribute("role", "status");
    let described, shownFor, pending, timer;
    function clearFeedback() {
      shownFor = void 0;
      if (described) {
        const ids = (described.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((id) => id && id !== feedback.id);
        if (ids.length) described.setAttribute("aria-describedby", ids.join(" "));
        else described.removeAttribute("aria-describedby");
        described = void 0;
      }
      feedback.remove();
      feedback.textContent = "";
    }
    function show(input) {
      shownFor = input;
      const message = input.isConnected && messageFor(input);
      if (!message) return;
      const anchor = input.closest(".number, .bom-quote") ?? input;
      anchor.after(feedback);
      feedback.textContent = message;
      const ids = input.getAttribute("aria-describedby");
      input.setAttribute("aria-describedby", ids ? `${ids} ${feedback.id}` : feedback.id);
      described = input;
    }
    function settle(input) {
      clearTimeout(timer);
      pending = void 0;
      onSettled(input);
      show(input);
    }
    document.addEventListener("input", ({ target }) => {
      if (!(target instanceof HTMLInputElement) || target.type !== "number") return;
      if (pending && pending !== target) settle(pending);
      clearTimeout(timer);
      clearFeedback();
      if (document.activeElement === target) {
        pending = target;
        timer = setTimeout(() => settle(target), typingDelay);
      } else {
        pending = void 0;
        queueMicrotask(() => {
          if (!pending) {
            clearFeedback();
            show(target);
          }
        });
      }
    }, true);
    document.addEventListener("focusout", ({ target }) => {
      if (pending === target) settle(target);
    });
    document.addEventListener("change", ({ target }) => {
      if (!(target instanceof HTMLInputElement) || target.type !== "number") return;
      if (pending === target) settle(target);
      else {
        clearFeedback();
        show(target);
      }
    });
    document.addEventListener("reset", ({ target }) => {
      if (pending?.form === target) {
        clearTimeout(timer);
        pending = void 0;
      }
      if (described?.form === target) clearFeedback();
    }, true);
    document.addEventListener("close", ({ target }) => {
      if (described && target.contains(described)) clearFeedback();
    }, true);
    return {
      pending: () => pending,
      refresh(form) {
        if (shownFor?.form !== form) return;
        const input = shownFor;
        clearFeedback();
        show(input);
      }
    };
  }

  // js/designer.js
  var houseTrim = 95;
  function initDesigner() {
    const $ = (id) => {
      const element = document.getElementById(id);
      if (!element) throw new Error(`Required page element "#${id}" is missing.`);
      return element;
    };
    const form = $("settings");
    const svg = $("drawing");
    const { width: drawingWidth, height: drawingHeight } = svg.viewBox.baseVal;
    const viewCentre = new DOMPoint(drawingWidth / 2, drawingHeight / 2);
    const {
      layerMenu,
      roofPresets,
      footingLayout,
      wallLayers,
      wallVisibility,
      wallInputs,
      roofInputs,
      doorButton,
      groundButton,
      doorHanding,
      doorWindow,
      roofMaterial,
      roofFinish,
      fields,
      windowSides,
      trimColour,
      houseWindows,
      houseBasementWindows,
      houseWindowPresence,
      windowMuntins,
      syncTimberSizes
    } = createControls($);
    const legacyBasementFields = new Set(Object.keys(houseBasementWindows).flatMap((key) => ["Width", "Height", "Offset", "Sill"].map((suffix) => key + suffix)));
    const roofGuidance = $("roof-guidance");
    const tileLayoutGuidance = $("tile-layout-guidance");
    const roofLayoutGuidance = $("roof-layout-guidance");
    const storageStatus = $("storage-status");
    const exportButton = $("export-settings");
    const bom = createBomView($);
    const drawings = createDrawingsView($);
    const framing = createFramingView($);
    createImageZoomView($);
    createWorkspaceTabs($, [
      { button: "show-designer", panel: "designer-view" },
      { button: "show-bom", panel: "bom-view", onShow: () => {
        if (!flushParameterUpdate()) bom.render();
      } },
      { button: "show-drawings", panel: "drawings-view", onShow: () => {
        if (!flushParameterUpdate()) drawings.render();
      } },
      { button: "show-construction", panel: "construction-view", onShow: () => {
        if (!flushParameterUpdate()) framing.render();
      } }
    ]);
    const dimensions = createNumberFormat({ maximumFractionDigits: 2 });
    const millimetres = createNumberFormat({ maximumFractionDigits: 0 });
    const fmt = (n2) => dimensions.format(n2);
    const mm3 = (n2) => `${millimetres.format(n2)} mm`;
    const houseColor = "var(--house-color)";
    const glassColor = "#80a9b0";
    const footingColor = "#8c88a5";
    let latest;
    let view = "3d";
    let groundHidden = false;
    const houseButton = $("toggle-house");
    let houseHidden = false;
    let persistenceEnabled = true;
    let settingsValid = false;
    let parameterTimer;
    let onlyWindowSupportErrors = false;
    let doorAngle = 0;
    let doorOpen = false;
    let doorAnimation = 0;
    let paintDoor;
    const activeSection = () => form.querySelector(".parameter-group[open] .parameter-section[open] .fields")?.id;
    let guideSection = activeSection();
    let guideField;
    let guideTimer;
    let paintMeasurements;
    let drawingLayer;
    let zoom = 1, zoomX = 0, zoomY = 0;
    let panX = 0, panY = 0;
    let wheelGesture, orbitFocus, pickOrbitFocus, projectOrbitFocus;
    let pointer;
    const defaultCamera = { azimuth: Math.PI / 4, elevation: Math.atan(0.66 / Math.SQRT2) };
    const cameraViews = {
      "3d": defaultCamera,
      front: { azimuth: 0, elevation: 0 },
      left: { azimuth: Math.PI / 2, elevation: 0 },
      right: { azimuth: -Math.PI / 2, elevation: 0 },
      plan: { azimuth: 0, elevation: Math.PI / 2 }
    };
    let cameraAngle = { ...defaultCamera };
    let cameraAnimation = 0;
    let cameraTransition = false;
    function orbitProjection({ azimuth, elevation }) {
      const sinA = Math.sin(azimuth), cosA = Math.cos(azimuth);
      const sinE = Math.sin(elevation), cosE = Math.cos(elevation);
      return ([x, y, z]) => [
        0.866 * Math.SQRT2 * (cosA * x + sinA * y),
        (sinE * (-sinA * x + cosA * y) - cosE * z) / Math.cos(defaultCamera.elevation)
      ];
    }
    function syncWallInputs() {
      for (const { input, members } of Object.values(wallInputs)) {
        input.checked = members.some((key) => wallVisibility[key]);
        input.indeterminate = input.checked && members.some((key) => !wallVisibility[key]);
      }
    }
    let roofDisplay;
    function applyRoofPreset(preset) {
      roofDisplay = preset;
      for (const button of roofPresets) button.setAttribute("aria-pressed", String(button.dataset.roofPreset === preset));
      if (preset === "custom") return;
      for (const [key, input] of Object.entries(roofInputs)) {
        input.checked = preset === "tiles" || preset === "rafters" && key === "framing";
      }
    }
    syncWallInputs();
    applyRoofPreset("tiles");
    function applyZoom() {
      if (!drawingLayer) return;
      if (zoom !== 1) preserveZoomStrokes(drawingLayer);
      drawingLayer.style.setProperty("--detail-zoom-inverse", 1 / zoom);
      applyDrawingTransform();
    }
    function applyDrawingTransform() {
      drawingLayer.setAttribute("transform", `translate(${zoomX + panX} ${zoomY + panY}) scale(${zoom})`);
    }
    function setZoom(next, x, y) {
      const ratio = next / zoom;
      zoomX = Math.max(drawingWidth * (1 - next), Math.min(0, x - (x - zoomX) * ratio));
      zoomY = Math.max(drawingHeight * (1 - next), Math.min(0, y - (y - zoomY) * ratio));
      zoom = next;
      applyZoom();
      paintMeasurements?.();
    }
    function showMeasurements(field, repaint = true) {
      clearTimeout(guideTimer);
      guideField = field;
      guideTimer = guideSection ? setTimeout(() => {
        guideTimer = void 0;
        if (repaint) paintMeasurements?.();
      }, 6e3) : void 0;
      paintMeasurements?.();
    }
    function setDoor(open, animate = true) {
      cancelAnimationFrame(doorAnimation);
      doorOpen = open;
      doorButton.textContent = open ? "Close door" : "Open door";
      const start = doorAngle;
      const end = open ? Math.PI / 2 : 0;
      const duration = 550 * Math.abs(end - start) / (Math.PI / 2);
      if (!animate || duration === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        doorAngle = end;
        paintDoor?.();
        return;
      }
      const started = performance.now();
      const frame = (now) => {
        const t = Math.max(0, Math.min(1, (now - started) / duration));
        doorAngle = start + (end - start) * (t * t * (3 - 2 * t));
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
    function restoreSettings(saved2) {
      if (!saved2 || saved2.version !== 1 || !saved2.fields || !saved2.layers) return false;
      const hasOption = (select, value) => [...select.options].some((option) => option.value === value);
      const savedRoofMaterial = saved2.roofMaterial && hasOption(roofMaterial, saved2.roofMaterial) ? saved2.roofMaterial : Number(saved2.fields.pitch) < 14 ? "standingSeam" : roofMaterial.value;
      const savedRoofFinish = saved2.roofFinish ?? roofFinish.value;
      const savedFields = { ...saved2.fields };
      if (Number(savedFields.rafterSpacing) > 600 && Number(savedFields.rafterSpacing) <= 1200) {
        savedFields.rafterSpacing = "600";
        cappedRafterSpacing = true;
      }
      if (savedFields.slabOriginOffset === void 0 && savedFields.houseWindowGap === void 0 && savedFields.houseWallLeft === void 0) {
        const oldValue = (key, fallback) => {
          const value = savedFields[key] === void 0 ? fallback : savedFields[key];
          return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : NaN;
        };
        const width = oldValue("width"), leftWidth = oldValue("houseLeftWidth");
        const leftOffset = oldValue("houseLeftOffset"), rightOffset = oldValue("houseRightOffset");
        const rightWidth = oldValue("houseRightWidth"), wallWidth = oldValue("houseWallWidth");
        const slabThickness = oldValue("slabThickness");
        const origin = width / 2 + leftOffset - leftWidth / 2;
        const converted = {
          slabOriginOffset: -origin,
          houseWindowGap: width / 2 + rightOffset - rightWidth / 2 - origin - leftWidth,
          houseWallLeft: (width - wallWidth) / 2 - origin,
          houseUpperOffset: width / 2 + oldValue("houseUpperOffset") - origin,
          houseBasementLeftOffset: width / 2 + oldValue("houseBasementLeftOffset", "-4244") - origin,
          houseBasementRightOffset: width / 2 + oldValue("houseBasementRightOffset", "4244") - origin,
          houseWallHeight: oldValue("houseWallHeight") + slabThickness
        };
        for (const key of ["houseLeft", "houseRight", "houseUpper"]) converted[key + "Sill"] = oldValue(key + "Sill") + slabThickness;
        if (Object.values(converted).some((value) => !Number.isFinite(value))) return false;
        for (const [key, value] of Object.entries(converted)) savedFields[key] = String(value);
        migratedHouseReference = true;
      }
      const legacyTrims = savedFields.trimWidth === void 0 && saved2.trimColour === void 0;
      const savedTrimColour = legacyTrims ? saved2.trimColours?.door : saved2.trimColour;
      if (typeof savedTrimColour !== "string" || !/^#[\da-f]{6}$/i.test(savedTrimColour)) return false;
      if (legacyTrims) {
        savedFields.trimWidth = savedFields.doorTrimWidth;
        adjustedTrims = ["front", "right"].some((key) => {
          const colour = saved2.trimColours?.[key];
          return Number(saved2.fields[key + "TrimWidth"]) !== Number(savedFields.trimWidth) || typeof colour !== "string" || colour.toLowerCase() !== savedTrimColour.toLowerCase();
        });
      }
      if (savedFields.rightOverhang === void 0 && savedFields.roofWidth === void 0 && savedFields.doorSideOverhang === void 0) {
        const overhang = savedFields.sideOverhang;
        if (typeof overhang !== "string" || overhang.trim() === "" || !Number.isFinite(Number(overhang)) || Number(overhang) < 0 || Number(overhang) > 1e3) return false;
        savedFields.doorSideOverhang = overhang;
        savedFields.rightOverhang = overhang;
        adjustedRoofSettings = true;
      } else if (savedFields.rightOverhang === void 0) {
        const values = ["roofWidth", "width", "doorSideOverhang"].map((key) => savedFields[key]);
        if (values.some((value) => typeof value !== "string" || value.trim() === "" || !Number.isFinite(Number(value)))) return false;
        const [total, slab, left] = values.map((value) => Math.round(Number(value)));
        savedFields.rightOverhang = String(total - slab - left);
        adjustedRoofSettings = true;
      }
      if (savedRoofMaterial !== saved2.roofMaterial) adjustedRoofSettings = true;
      if (savedRoofMaterial === "standingSeam" && Number(savedFields.pitch) < 6) {
        savedFields.pitch = "6";
        adjustedRoofSettings = true;
      }
      if (savedFields.houseEntryOffset === void 0) {
        const centre2 = Number(savedFields.slabOriginOffset) + Number(savedFields.width) / 2;
        const left = Number(savedFields.houseWallLeft) + 1e3;
        const right = Number(savedFields.houseWallLeft) + Number(savedFields.houseWallWidth) - 1e3;
        savedFields.houseEntryOffset = String(Math.round(Math.max(left, Math.min(right, centre2))));
      }
      if (savedFields.propertyLineDistance === void 0) savedFields.propertyLineDistance = savedFields.hedgeDistance;
      if (savedFields.slabHeight === void 0) {
        const { slabThickness, slabDepth = fields.slabDepth.dataset.initial } = savedFields;
        if ([slabThickness, slabDepth].some((value) => typeof value !== "string" || value.trim() === "" || !Number.isFinite(Number(value)))) return false;
        const thickness = Number(slabThickness), depth = Number(slabDepth);
        if (thickness < 80 || thickness > 400 || depth < 1 || Math.round(depth) >= Math.round(thickness)) return false;
        savedFields.slabHeight = String(Math.round(thickness) - Math.round(depth));
        addedSlabDepth = savedFields.slabDepth === void 0;
        savedFields.slabDepth = String(Math.round(depth));
        if (thickness !== Math.round(thickness) || depth !== Math.round(depth)) roundedMillimetres = true;
      }
      if (savedFields.drip === void 0) {
        const defaultDrip = Number(fields.drip.dataset.initial);
        const drip = Math.min(defaultDrip, Math.round(Number(savedFields.slabHeight)));
        savedFields.drip = String(drip);
        reducedDefaultDrip = drip < defaultDrip;
      }
      for (const side of windowSides) {
        if (savedFields[side + "Left"] !== void 0) continue;
        const anchor = saved2.anchors?.[side];
        if (!["Bottom", "Top"].includes(anchor)) return false;
        const numeric = (key) => {
          const value = savedFields[key];
          return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : NaN;
        };
        const width = numeric(side + "Width");
        const thickness = savedFields.wallThickness === void 0 ? porchWallLining({ studDepth: numeric("studDepth") }).gypsum[1] + porchExteriorDepth : numeric("wallThickness");
        const face = numeric("houseBaseHeight") > 0 ? numeric("houseBaseRecession") : 0;
        const span = side === "front" ? numeric("width") - 2 * thickness : numeric("length") - thickness - face;
        const left = (span - width) / 2;
        if (!Number.isFinite(left)) return false;
        savedFields[side + "Left"] = String(Math.ceil(left));
        if (anchor === "Top") {
          const clearance = numeric(side + "Top");
          if (!Number.isFinite(clearance) || clearance < 0 || clearance > 5e3) return false;
          const end = face + left + width;
          const roof = side === "front" ? numeric("frontWallHeight") : numeric("frontWallHeight") + Math.tan(numeric("pitch") * Math.PI / 180) * (numeric("length") - end);
          const bottom = roof - numeric(side + "Height") - clearance;
          if (!Number.isFinite(bottom)) return false;
          savedFields[side + "Bottom"] = String(Math.round(bottom));
        }
        migratedWindowClearances = true;
      }
      const windowReference = Number(savedFields.houseLeftWidth);
      for (const [prefix, fraction, reference] of [
        ["houseExtraLeft", 0.3, "houseLeft"],
        ["houseExtraRight", 0.7, "houseRight"],
        ["houseBasementExtraLeft", 0.3, "houseBasementLeft"],
        ["houseBasementExtraRight", 0.7, "houseBasementRight"]
      ]) {
        if (savedFields[prefix + "Offset"] === void 0) {
          addedHouseWindows = true;
          const centre2 = Math.round(Number(savedFields.houseWallLeft) + fraction * Number(savedFields.houseWallWidth));
          const width = Number(savedFields[prefix + "Width"] ?? fields[prefix + "Width"].dataset.initial);
          savedFields[prefix + "Offset"] = String(saved2.windowReference === "mainLeftRightEdge" ? centre2 - windowReference - width / 2 : centre2);
        }
        for (const suffix of ["Width", "Height", "Sill"]) {
          if (savedFields[prefix + suffix] === void 0) {
            savedFields[prefix + suffix] = suffix === "Width" ? fields[prefix + suffix].dataset.initial : savedFields[reference + suffix] ?? fields[reference + suffix].dataset.initial;
          }
        }
      }
      if (saved2.windowReference === void 0) {
        for (const key of [...Object.keys(houseWindows), ...Object.keys(houseBasementWindows)]) {
          if (key === "houseLeft" || key === "houseRight") continue;
          const centre2 = savedFields[key + "Offset"] ?? { houseBasementLeft: "650", houseBasementRight: "9138" }[key];
          if (typeof centre2 !== "string" || centre2.trim() === "") return false;
          const width = Number(savedFields[key + "Width"] ?? fields[key + "Width"].dataset.initial);
          savedFields[key + "Offset"] = String(Number(centre2) - windowReference - width / 2);
        }
      } else if (saved2.windowReference !== "mainLeftRightEdge") return false;
      for (const [key, input] of Object.entries(fields)) {
        const value = ([
          "houseBaseRecession",
          "doorThickness",
          "flashingHeight",
          "houseEntryWidth",
          "houseEntryDepth",
          "houseEntryOffset",
          "houseBaseBoardWidth",
          "houseCoverBoardWidth"
        ].includes(key) || legacyBasementFields.has(key)) && savedFields[key] === void 0 ? input.dataset.initial : savedFields[key];
        if (typeof value !== "string" || value.trim() === "" || !Number.isFinite(Number(value))) return false;
        if (input.tagName === "SELECT") {
          if (Number(value) < 0 || Number(value) > 5e4 || Number(value) === 0 && !hasOption(input, "0")) return false;
          const choices = key === "studDepth" || key === "rafterDepth" ? [...new Set(timberSections.map((item) => item.depth))] : [...input.options].map((option) => Number(option.value));
          const nearest = choices.reduce((best, n2) => Math.abs(n2 - Number(value)) < Math.abs(best - Number(value)) ? n2 : best);
          savedFields[key] = String(nearest);
          if (nearest !== Number(value)) adjustedStockSizes.push(key);
        } else {
          if (Number(value) < Number(input.min) || Number(value) > Number(input.max)) return false;
          const next = key === "pitch" ? Number(value) : Math.round(Number(value));
          if (next !== Number(value)) roundedMillimetres = true;
          savedFields[key] = String(next);
        }
      }
      if (savedRoofMaterial === "tiles" && Number(savedFields.tileLength) > tileGaugeLimit(Number(savedFields.pitch))) {
        savedFields.tileLength = String(tileGaugeLimit(Number(savedFields.pitch)));
        adjustedRoofSettings = true;
      }
      for (const prefix of ["stud", "rafter"]) {
        const width = Number(savedFields[prefix + "Width"]), depth = Number(savedFields[prefix + "Depth"]);
        if (!timberSections.some((item) => item.width === width && item.depth === depth)) {
          const choices = timberSections.filter((item) => item.width === width);
          savedFields[prefix + "Depth"] = String(choices.reduce((best, item) => Math.abs(item.depth - depth) < Math.abs(best.depth - depth) ? item : best).depth);
          adjustedStockSizes.push(prefix + "Depth");
        }
      }
      const savedLayers = { ...saved2.layers, chipboard: saved2.layers.chipboard ?? saved2.layers.osb };
      for (const key of Object.keys(wallVisibility)) {
        if (typeof savedLayers[key] !== "boolean") return false;
      }
      const savedRoofLayers = { ...saved2.roofLayers };
      if (!Object.hasOwn(savedRoofLayers, "sideEdge") && !Object.hasOwn(savedRoofLayers, "frontEdge")) {
        savedRoofLayers.sideEdge = savedRoofLayers.frontEdge = savedRoofLayers.covering;
      }
      if (saved2.roofDisplay === "custom" && !Object.keys(roofInputs).every((key) => typeof savedRoofLayers[key] === "boolean")) return false;
      if (!hasOption(footingLayout, saved2.footingLayout) || !(saved2.roofDisplay === "custom" || roofPresets.some((b) => b.dataset.roofPreset === saved2.roofDisplay)) || !hasOption(roofMaterial, savedRoofMaterial) || !hasOption(roofFinish, savedRoofFinish) || !hasOption(doorHanding, saved2.doorHanding) || !["3d", "front", "left", "right", "plan"].includes(saved2.view) || typeof saved2.groundHidden !== "boolean" || saved2.houseHidden !== void 0 && typeof saved2.houseHidden !== "boolean") return false;
      if (saved2.windowMuntins !== void 0 && !Object.entries(windowMuntins).every(([key, input]) => hasOption(input, saved2.windowMuntins?.[key]))) return false;
      if (saved2.houseWindowPresence !== void 0 && !Object.keys(houseWindowPresence).every((key) => typeof saved2.houseWindowPresence?.[key] === "boolean")) return false;
      if (saved2.doorWindow !== void 0 && !hasOption(doorWindow, saved2.doorWindow)) return false;
      for (const [key, input] of Object.entries(fields)) {
        if (key !== "studDepth" && key !== "rafterDepth") {
          input.value = savedFields[key];
        }
      }
      syncTimberSizes();
      fields.studDepth.value = savedFields.studDepth;
      fields.rafterDepth.value = savedFields.rafterDepth;
      trimColour.value = savedTrimColour;
      if (saved2.windowMuntins) {
        for (const [key, input] of Object.entries(windowMuntins)) input.value = saved2.windowMuntins[key];
      }
      for (const [key, input] of Object.entries(houseWindowPresence)) {
        input.checked = saved2.houseWindowPresence?.[key] ?? input.defaultChecked;
      }
      for (const key of Object.keys(wallVisibility)) wallVisibility[key] = savedLayers[key];
      syncWallInputs();
      footingLayout.value = saved2.footingLayout;
      applyRoofPreset(saved2.roofDisplay);
      if (saved2.roofDisplay === "custom") {
        for (const [key, input] of Object.entries(roofInputs)) input.checked = savedRoofLayers[key];
      }
      roofMaterial.value = savedRoofMaterial;
      roofFinish.value = savedRoofFinish;
      doorHanding.value = saved2.doorHanding;
      if (saved2.doorWindow !== void 0) doorWindow.value = saved2.doorWindow;
      view = saved2.view;
      groundHidden = saved2.groundHidden;
      houseHidden = saved2.houseHidden ?? false;
      return true;
    }
    function settingsSnapshot() {
      return {
        version: 1,
        windowReference: "mainLeftRightEdge",
        fields: Object.fromEntries(Object.entries(fields).map(([key, input]) => [key, input.value])),
        trimColour: trimColour.value,
        windowMuntins: Object.fromEntries(Object.entries(windowMuntins).map(([key, input]) => [key, input.value])),
        houseWindowPresence: Object.fromEntries(Object.entries(houseWindowPresence).map(([key, input]) => [key, input.checked])),
        layers: { ...wallVisibility },
        footingLayout: footingLayout.value,
        roofDisplay,
        ...roofDisplay === "custom" && {
          roofLayers: Object.fromEntries(Object.entries(roofInputs).map(([key, input]) => [key, input.checked]))
        },
        roofMaterial: roofMaterial.value,
        roofFinish: roofFinish.value,
        doorHanding: doorHanding.value,
        doorWindow: doorWindow.value,
        view,
        groundHidden,
        houseHidden
      };
    }
    function persistSettings() {
      storageStatus.textContent = saveSettings(settingsSnapshot());
    }
    function updateDrawings() {
      drawings.update(settingsValid ? {
        ...latest,
        doorHanding: doorHanding.value,
        doorWindow: doorWindow.value
      } : void 0, settingsValid);
      framing.update(settingsValid ? latest : void 0, settingsValid);
    }
    const fieldProblems = /* @__PURE__ */ new Map();
    let deferredValidation = false;
    const numericFeedback = watchNumericLimits((input) => numericLimitMessage(input, input.form === form ? input === fields.pitch ? "\xB0" : "mm" : input.closest(".bom-table") ? "SEK" : "") || (parameterTimer === void 0 ? fieldProblems.get(input.id) : ""), () => {
      if (deferredValidation && parameterTimer === void 0) update();
    });
    function compatibleRightOverhangs() {
      const { width, doorSideOverhang, tileWidth, rightOverhang } = fields;
      if (roofMaterial.value !== "tiles" || ![width, doorSideOverhang, tileWidth].every((input) => input.validity.valid)) return [];
      const baseWidth = Number(width.value) + Number(doorSideOverhang.value);
      const step = Number(tileWidth.value);
      const range = roofWidthRange(Number(width.value), Number(doorSideOverhang.value), step, Number(rightOverhang.max));
      const options = [];
      for (let total = range.min; total <= range.max; total += step) options.push(total - baseWidth);
      return options;
    }
    function fitRightOverhang(options = compatibleRightOverhangs()) {
      const right = fields.rightOverhang;
      if (options.length && right.validity.valid) {
        const current = right.valueAsNumber;
        right.value = String(options.reduce((best, value) => Math.abs(value - current) <= Math.abs(best - current) ? value : best));
      }
    }
    function flushParameterUpdate() {
      if (parameterTimer === void 0) return false;
      clearTimeout(parameterTimer);
      parameterTimer = void 0;
      update();
      numericFeedback.refresh(form);
      return true;
    }
    function syncSlabHeightMin() {
      fields.slabHeight.min = fields.drip.validity.valid ? fields.drip.value : "0";
    }
    function update(adjustRightOverhang = false) {
      syncSlabHeightMin();
      tileLayoutGuidance.textContent = "";
      roofLayoutGuidance.textContent = "";
      tileLayoutGuidance.hidden = roofMaterial.value !== "tiles";
      const tiled = roofMaterial.value === "tiles";
      const roofStep = Number(fields.tileWidth.value);
      const options = compatibleRightOverhangs();
      const tileOverhangs = options.length ? `Right side overhangs that fit whole tile columns: ${options.map(fmt).join(", ")} mm.` : "";
      if (adjustRightOverhang) fitRightOverhang(options);
      const bad = /* @__PURE__ */ new Set();
      const messages = /* @__PURE__ */ new Set();
      const supportMessages = /* @__PURE__ */ new Set();
      fieldProblems.clear();
      function flag(message, ...keys) {
        messages.add(message);
        for (const key of keys) {
          bad.add(key);
          if (!fieldProblems.has(key)) fieldProblems.set(key, message);
        }
      }
      const [footingColumns, footingRows] = footingLayout.value.split("x").map(Number);
      const v = { footingColumns, footingRows };
      for (const [key, input] of Object.entries(fields)) {
        v[key] = input.value === "" ? NaN : Number(input.value);
        if (!input.validity.valid || !Number.isFinite(v[key]) || input.tagName === "SELECT" && ![...input.options].some((option) => option.value === input.value)) {
          const label = input.getAttribute("aria-label");
          const bound = numericLimitMessage(input, key === "pitch" ? "\xB0" : "mm");
          flag(key === "slabHeight" && input.validity.rangeUnderflow ? `Slab height must be at least the drip (${mm3(Number(input.min))}).` : input.tagName === "SELECT" ? `Choose a listed standard size for ${label}.` : bound ? `${label}: ${bound}` : input.validity.stepMismatch ? `${label} must be in increments of ${input.step} mm.` : `${label} must be between ${input.min} and ${input.max}.`, key);
          v[key] = NaN;
        }
      }
      const slope = Math.tan(v.pitch * Math.PI / 180);
      const pitchGuidance = roofPitchGuidance(roofMaterial.value, v.pitch);
      roofGuidance.textContent = pitchGuidance.valid ? pitchGuidance.message : "";
      roofGuidance.classList.toggle(
        "roof-guidance-warning",
        pitchGuidance.valid && (isLowPitchMetal(roofMaterial.value, v.pitch) || roofMaterial.value === "tiles" && v.pitch < 22)
      );
      if (!pitchGuidance.valid) flag(pitchGuidance.message, "pitch", "roof-material");
      if (roofMaterial.value === "tiles" && Number.isFinite(v.pitch) && v.tileLength > tileGaugeLimit(v.pitch)) {
        flag(
          `At ${fmt(v.pitch)}\xB0 these tiles need a batten gauge from 310 to ${tileGaugeLimit(v.pitch)} mm. Reduce the exposed tile length.`,
          "tileLength"
        );
      }
      const planRecession = houseFacadeOffset(v);
      const rear = v.frontWallHeight + slope * (v.length - planRecession);
      const eave = v.frontWallHeight - slope * v.frontOverhang;
      const inside = porchWallLining(v).gypsum[1];
      v.wallThickness = inside + porchExteriorDepth;
      const sideSpan = v.length - inside;
      const frontSpan = v.width - 2 * inside;
      if (sideSpan <= 0 || frontSpan <= 0) flag("The wall thickness leaves no clear interior span.", "studDepth", "width", "length");
      if (v.houseBaseHeight + 1 > v.houseWallHeight) {
        flag("The concrete base must end below the top of the existing house wall.", "houseBaseHeight", "houseWallHeight");
      }
      const noPiers = footingColumns === 0 && footingRows === 0;
      if (!noPiers && (![2, 3].includes(footingColumns) || ![2, 3].includes(footingRows))) {
        flag("Choose a pier grid from the list.", footingLayout.id);
      } else if (!noPiers && (footingColumns * v.footingDiameter >= v.width || footingRows * v.footingDiameter >= v.length)) {
        flag(
          `The ${footingColumns} \xD7 ${footingRows} pier grid does not fit under this slab without touching. Choose a smaller grid, reduce the pier diameter, or enlarge the slab.`,
          footingLayout.id,
          "footingDiameter"
        );
      }
      const cladding = {};
      const narrowOverlap = [];
      for (const [key, label, dimension2] of [
        ["house", "existing house", "houseWallWidth"],
        ["front", "porch front", "width"],
        ["side", "porch sides", "length"]
      ]) {
        if (bad.has(dimension2) || bad.has("houseBaseBoardWidth") || bad.has("houseCoverBoardWidth")) continue;
        const span = v[dimension2] + (key === "house" ? 0 : key === "front" ? 2 * porchExteriorDepth : porchExteriorDepth);
        const layout = cladding[key] = claddingLayout(span, v.houseBaseBoardWidth, v.houseCoverBoardWidth);
        if (!layout) {
          flag(
            `Cladding cannot fit the ${label} with full-width boards and covered gaps. Choose different board widths.`,
            dimension2,
            "houseBaseBoardWidth",
            "houseCoverBoardWidth"
          );
        } else if (layout.overlap < recommendedCladdingOverlap - 1e-8) {
          narrowOverlap.push(label);
        }
      }
      for (const prefix of ["stud", "rafter"]) {
        if (!timberSections.some((item) => item.width === v[prefix + "Width"] && item.depth === v[prefix + "Depth"])) {
          flag(`Choose a listed timber section for the ${prefix}s.`, prefix + "Width", prefix + "Depth");
        }
      }
      if (v.studWidth >= v.studSpacing) flag("Stud width must be less than the centre-to-centre spacing.", "studWidth", "studSpacing");
      if (v.rafterWidth >= v.rafterSpacing) flag("Rafter width must be less than the centre-to-centre spacing.", "rafterWidth", "rafterSpacing");
      const { rightOverhang } = v;
      v.roofWidth = v.width + v.doorSideOverhang + rightOverhang;
      if (tileOverhangs && Number.isFinite(v.roofWidth) && v.roofWidth % roofStep !== 0) {
        flag(tileOverhangs, "rightOverhang", "doorSideOverhang", "width", "tileWidth");
      }
      if (2 * v.rafterWidth > v.roofWidth) flag("The two edge rafters do not fit within the roof width.", "rafterWidth", "rightOverhang");
      const doorEnd = planRecession + v.offset + v.doorWidth;
      if (doorEnd > sideSpan) flag("The left-side door extends into the front wall.", "offset", "doorWidth", "length", "studDepth");
      if (v.doorHeight > rear - slope * (doorEnd - planRecession)) flag("The left-side door reaches above the roofline at its front edge.", "doorHeight", "frontWallHeight", "pitch");
      if (eave <= 0) flag("The front roof edge reaches slab level. Reduce the pitch or front overhang, or raise the front wall.", "pitch", "frontOverhang", "frontWallHeight");
      const windows = {};
      for (const side of windowSides) {
        const w = v[side + "Width"];
        const h = v[side + "Height"];
        const isFront = side === "front";
        const span = isFront ? frontSpan : sideSpan - planRecession;
        const start = isFront ? inside + v[side + "Left"] : sideSpan - v[side + "Left"] - w;
        const end = start + w;
        const available = (isFront ? v.frontWallHeight : rear - slope * (end - planRecession)) - h;
        if (w > span) flag(`The ${side} window is wider than its clear wall span.`, side + "Width", isFront ? "width" : "length", "studDepth");
        if (v[side + "Left"] + w > span) flag(`The ${side} window extends beyond its clear wall span.`, side + "Left", side + "Width", isFront ? "width" : "length");
        const bottom = v[side + "Bottom"];
        if (bottom > available + 1e-8) flag(`The ${side} window does not fit between the slab and the roofline.`, side + "Height", side + "Bottom", side + "Left");
        if (bottom <= 2 * v.studWidth) {
          const message = `Raise the ${side} window: leave space for cripple studs between the sill and bottom plate.`;
          supportMessages.add(message);
          flag(message, side + "Bottom", "studWidth");
        }
        windows[side] = { start, end, bottom, top: bottom + h };
        if (Number.isFinite(v.studSpacing) && Number.isFinite(v.studWidth)) {
          const top2 = isFront ? () => v.frontWallHeight : (u) => rear - slope * (u - planRecession);
          const issues = openingFrameIssues(
            isFront ? 0 : sideFrameStart(v),
            isFront ? v.width : sideFrameEnd(v),
            top2,
            windows[side],
            v.studWidth,
            v.studSpacing
          );
          if (issues.length) {
            const message = `Cannot frame the ${side} window: ${issues.join("; ")}. Adjust the opening or wall dimensions.`;
            supportMessages.add(message);
            flag(message, side + "Left", side + "Bottom", side + "Width", side + "Height", "studWidth");
          }
        }
      }
      const origin = -v.slabOriginOffset;
      const houseA = origin + v.houseWallLeft, houseB = houseA + v.houseWallWidth;
      const entryCentre = origin + v.houseEntryOffset;
      if (entryCentre - v.houseEntryWidth / 2 < houseA || entryCentre + v.houseEntryWidth / 2 > houseB) {
        flag(
          "The existing entry extends beyond the sides of the house wall.",
          "houseEntryWidth",
          "houseEntryOffset",
          "houseWallLeft",
          "houseWallWidth"
        );
      }
      const windowReference = origin + v.houseLeftWidth;
      const houseOpenings = Object.keys(houseWindows).filter((key) => houseWindowPresence[key].checked).map((key) => {
        const left = key === "houseLeft" ? origin : windowReference + (key === "houseRight" ? v.houseWindowGap : v[key + "Offset"]);
        const right = left + v[key + "Width"];
        const sill = v[key + "Sill"] - v.slabHeight;
        const head = sill + v[key + "Height"];
        if (left < houseA || right > houseB) {
          flag(
            `${houseWindows[key].label} extends beyond the sides of the house wall.`,
            "houseWallLeft",
            "houseWallWidth",
            key + "Width",
            key === "houseRight" ? "houseWindowGap" : key + "Offset"
          );
        }
        if (head > v.houseWallHeight - v.slabHeight) {
          flag(`${houseWindows[key].label} extends above the house wall.`, "houseWallHeight", key + "Height", key + "Sill");
        }
        return { key, left, right, sill, head };
      });
      const basementOpenings = Object.entries(houseBasementWindows).filter(([key]) => houseWindowPresence[key].checked).map(([key, { label }]) => {
        const left = windowReference + v[key + "Offset"];
        const right = left + v[key + "Width"];
        const sill = v[key + "Sill"];
        const head = sill + v[key + "Height"];
        if (left < houseA || right > houseB) {
          flag(`${label} extends beyond the sides of the house wall.`, "houseWallLeft", "houseWallWidth", key + "Width", key + "Offset");
        }
        if (v.houseBaseHeight > 0 && head > v.houseBaseHeight) {
          flag(`${label} extends beyond the concrete base.`, "houseBaseHeight", key + "Height", key + "Sill");
        }
        return { key, left, right, sill, head };
      });
      const draft = numericFeedback.pending();
      deferredValidation = draft?.form === form && fieldProblems.has(draft.id);
      if (!deferredValidation && Number.isFinite(v.roofWidth)) {
        roofLayoutGuidance.textContent = `Total roof width: ${mm3(v.roofWidth)}.${tileOverhangs ? ` ${tileOverhangs}` : ""}`;
      } else if (!deferredValidation) {
        roofLayoutGuidance.textContent = tileOverhangs;
      }
      for (const [key, input] of Object.entries({
        ...fields,
        [footingLayout.id]: footingLayout,
        "roof-material": roofMaterial
      })) {
        if (!deferredValidation && bad.has(key)) input.setAttribute("aria-invalid", "true");
        else input.removeAttribute("aria-invalid");
      }
      onlyWindowSupportErrors = messages.size > 0 && messages.size === supportMessages.size;
      $("status").textContent = !deferredValidation && messages.size ? `${latest ? "Showing the last valid drawing." : "No valid drawing yet."} ${[...messages].join(" ")}` : "";
      if (messages.size) {
        settingsValid = false;
        bom.update(latest, false);
        updateDrawings();
        return false;
      }
      settingsValid = true;
      if (roofMaterial.value === "tiles") {
        const tile = tileSystems[v.tileWidth];
        tileLayoutGuidance.textContent = `${tile.label}: ${mm3(tile.width)} wide \xD7 ${mm3(tile.length)} long; ${mm3(tile.width - v.tileWidth)} side overlap and ${mm3(tile.length - v.tileLength)} headlap. Layout: ${v.roofWidth / v.tileWidth} whole covering modules \xD7 ${mm3(v.tileWidth)} = ${mm3(v.roofWidth)} roof width. Maximum batten gauge at this pitch: ${mm3(tileGaugeLimit(v.pitch))}.`;
      }
      $("cladding-warning").textContent = narrowOverlap.length ? `Cladding warning: overlap is below ${recommendedCladdingOverlap} mm per side on the ${narrowOverlap.join(", ")}. Verify the detail before building.` : "";
      latest = {
        ...v,
        cladding,
        houseA,
        houseB,
        rightOverhang,
        windows,
        houseOpenings,
        basementOpenings,
        slope,
        rear,
        eave,
        roofMaterial: roofMaterial.value,
        roofFinish: roofFinish.value
      };
      $("pier-legend").hidden = noPiers;
      const flashing = standingFlashing(latest);
      const top = v.houseWallHeight - v.slabHeight;
      const ledger = roofLedgerSection(latest);
      const ledgerLeft = -v.doorSideOverhang, ledgerRight = ledgerLeft + v.roofWidth;
      const backingIssues = [];
      if (ledgerLeft < houseA || ledgerRight > houseB || rear + ledger.top > top || planRecession > 0 && rear + ledger.bottom < v.houseBaseHeight - v.slabHeight) {
        backingIssues.push("part of the ledger lies outside the modeled fa\xE7ade backing");
      }
      const intersectsLedger = (left, right, sill, head) => left < ledgerRight && right > ledgerLeft && sill < rear + ledger.top && head > rear + ledger.bottom;
      if (houseOpenings.some(({ left, right, sill, head }) => intersectsLedger(left, right, sill, head))) {
        backingIssues.push("a house window crosses the ledger line");
      }
      if (intersectsLedger(entryCentre - v.houseEntryWidth / 2, entryCentre + v.houseEntryWidth / 2, 0, Math.min(v.doorHeight, top))) {
        backingIssues.push("the house entry crosses the ledger line");
      }
      $("roof-support-warning").textContent = backingIssues.length ? `Roof support warning: ${backingIssues.join("; ")}. Do not assume a fixing into cladding or across an opening.` : "";
      const facade = { start: houseA, end: houseB, top: () => top };
      const touching = houseOpenings.filter((window2) => {
        const op = { start: window2.left, end: window2.right, bottom: window2.sill, top: window2.head };
        const sill = windowSillFlashing(op, facade, 145, houseTrim);
        const head = openingHeadFlashing(op, facade, houseTrim);
        const surround = [
          [Math.max(houseA, window2.left - houseTrim), Math.min(houseB, window2.right + houseTrim), window2.sill, Math.min(top, window2.head + houseTrim), 22],
          [sill.start, sill.end, sill.drip - sill.lip, window2.sill + sill.lip, sillProjection]
        ];
        if (head.visible) {
          surround.push([head.start, head.end, head.top - 10, head.top, sillProjection]);
        }
        return surround.some(([left, right, bottom, top2, projection]) => flashing.left <= right && flashing.right >= left && flashing.bottom - slope * projection <= top2 && flashing.top >= bottom);
      });
      $("flashing-warning").textContent = touching.length ? `Warning: the standing flashing (st\xE5ndskiva) or its apron touches or overlaps the existing ${touching.map((window2) => houseWindows[window2.key].label.toLowerCase().replace(" house", "")).join(", ")} or its surround. Adjust the roof or window layout and consult a roofer.` : "";
      const sideWall = { start: planRecession, end: v.length, top: (u) => rear - slope * (u - planRecession) };
      const openings = [
        ["front window", windows.front, { start: 0, end: v.width, top: () => v.frontWallHeight }, v.width],
        ["right window", windows.right, sideWall, sideFrameEnd(v)],
        ["door", { start: doorEnd - v.doorWidth, end: doorEnd, bottom: 0, top: v.doorHeight }, sideWall, sideFrameEnd(v)]
      ];
      const flashingWarnings = [], frameWarnings = [];
      for (const [label, opening, wall, frameEnd] of openings) {
        const head = openingHeadFlashing(
          opening,
          wall,
          v.trimWidth,
          label !== "door" && v.trimWidth > 0 ? windowCapOverhang : 0
        );
        const issues = [];
        if (!head.visible) issues.push("no room for the schematic head flashing");
        if (head.clipped) issues.push("head flashing or casing is clipped at the wall edge");
        if (label !== "door" && windowSillFlashing(opening, wall, v.wallThickness, v.trimWidth).clipped) {
          issues.push("sill flashing is clipped at the wall edge");
        }
        if (issues.length) flashingWarnings.push(`${label}: ${issues.join("; ")}`);
        const frame = openingFrameIssues(
          wall === sideWall ? sideFrameStart(v) : 0,
          frameEnd,
          wall.top,
          opening,
          v.studWidth,
          v.studSpacing
        );
        if (frame.length) frameWarnings.push(`${label}: ${frame.join("; ")}`);
      }
      $("window-flashing-warning").textContent = flashingWarnings.length ? `Warning: ${flashingWarnings.join(". ")}. Adjust the opening, trim or roof; have the full weatherproofing detail designed by a professional.` : "";
      $("opening-frame-warning").textContent = frameWarnings.length ? `Framing warning: ${frameWarnings.join(". ")}. Review the opening layout with a structural engineer.` : "";
      bom.update(latest, true);
      updateDrawings();
      $("area").textContent = `${fmt(v.width * v.length / 1e6)} m\xB2`;
      $("rear").textContent = mm3(rear);
      $("rise").textContent = mm3(slope * (v.length - planRecession));
      const footingSummary = noPiers ? "No piers; foundation design must be verified." : `${footingColumns * footingRows} piers (${footingColumns} \xD7 ${footingRows}): ${mm3(v.footingDiameter)} diameter by ${mm3(v.footingDepth)} deep below the slab.`;
      $("assembly").textContent = `Slab: ${mm3(v.slabHeight)} above ground, ${mm3(v.slabDepth)} below (${mm3(v.slabHeight + v.slabDepth)} total). Walls: ${mm3(v.wallThickness)} thick. ${footingSummary}`;
      render();
      return true;
    }
    function render(persist = true) {
      if (!latest) return;
      if (persist) orbitFocus = void 0;
      const {
        width: W,
        length: L,
        frontWallHeight: H,
        rear: R,
        eave: E,
        frontOverhang: F,
        roofWidth,
        doorSideOverhang,
        rightOverhang,
        slabHeight,
        slabDepth,
        drip,
        wallThickness: T,
        footingColumns,
        footingRows,
        footingDiameter,
        footingDepth,
        cladding,
        windows,
        houseOpenings,
        basementOpenings,
        houseA,
        houseB,
        houseWallHeight: houseHeightAboveGround,
        houseBaseHeight,
        houseBaseRecession,
        slabOriginOffset,
        houseCoverBoardWidth,
        houseEntryWidth,
        houseEntryDepth,
        houseEntryOffset,
        hedgeDistance,
        hedgeHeight,
        propertyLineDistance,
        offset,
        doorWidth,
        doorHeight,
        doorThickness,
        pitch,
        slope,
        studSpacing,
        studWidth,
        studDepth,
        rafterSpacing,
        rafterWidth,
        rafterDepth,
        tileWidth,
        tileLength,
        tileRise,
        roofMaterial: material,
        roofFinish: finish
      } = latest;
      const visible = (key) => wallVisibility[key];
      const roofTiles = roofInputs.covering.checked;
      const roofSideEdge = roofInputs.sideEdge.checked;
      const roofFrontEdge = roofInputs.frontEdge.checked;
      const roofFraming = roofInputs.framing.checked;
      roofInputs.battens.disabled = material !== "tiles";
      const roofPaint = {
        terracotta: "#a9573f",
        classicRed: "#96362e",
        darkGray: "#45494a",
        matteBlack: "#292c2d"
      }[finish];
      const tileTones = finish === "matteBlack" || finish === "darkGray" ? ["#292c2d", "#3a3e3f", "#484c4d", "#55595a", "#494d4e", "#3b3f40", "#303435", "#252829"] : finish === "classicRed" ? ["#7a3028", "#8e382f", "#a44437", "#b14c3d", "#a34235", "#923a31", "#80332c", "#702c25"] : ["#8f4938", "#ab5c47", "#c37759", "#ce8162", "#bf6f53", "#ab5a46", "#964b39", "#824233"];
      const tileEdgeTones = finish === "matteBlack" || finish === "darkGray" ? ["#292c2d", "#45494a"] : finish === "classicRed" ? ["#7a3028", "#a44437"] : ["#a14f3d", "#c0755a"];
      const timberOnly = visible("studs") && wallLayers.every(([key]) => key === "studs" || !visible(key));
      const iso = view === "3d" || cameraTransition;
      const side = iso || view === "left" ? "left" : "right";
      const plan = !iso && view === "plan";
      const front = !iso && view === "front";
      const sideElevation = !iso && (view === "left" || view === "right");
      const { azimuth, elevation } = cameraAngle;
      const sinA = Math.sin(azimuth), cosA = Math.cos(azimuth);
      const sinE = Math.sin(elevation), cosE = Math.cos(elevation);
      const camera = [-sinA * cosE, cosA * cosE, sinE];
      const raw = iso ? orbitProjection(cameraAngle) : plan ? ([x, y]) => [x, y] : front ? ([x, , z]) => [x, -z] : ([, y, z]) => [side === "left" ? y : -y, -z];
      const shapes = [];
      const doorTrimFaces = [];
      const labels2 = [];
      const dims = [];
      const face = (points, fill, extra = {}) => shapes.push(["polygon", points, { class: "face", fill, ...extra }]);
      const line = (a, b, cls, extra = {}) => shapes.push(["line", [a, b], { class: cls, ...extra }]);
      const propertyLine = (a, b) => {
        line(a, b, "property-line-halo");
        line(a, b, "property-line");
      };
      const note = (at, text, dy = 0, anchor = "middle") => labels2.push({ at, text, dy, anchor });
      const dimension2 = (a, b, gap, text) => dims.push({ a, b, gap, text });
      const ground = (x, y) => [x, y, 0];
      const roofLeft = -doorSideOverhang, roofRight = roofLeft + roofWidth;
      const groundLevel = -slabHeight;
      const houseWallHeight = houseHeightAboveGround + groundLevel;
      const housePlanRecession = houseFacadeOffset(latest);
      const houseAt = (x, z) => [x, housePlanRecession, z];
      const houseBaseAt = (x, z) => [x, 0, z];
      const assembly = roofAssembly({ rafterDepth, slope, roofMaterial: material });
      const roofDepth = assembly.covering;
      const tileRun = tileLength / assembly.vertical;
      const frame = roofFrame(latest);
      const eaveY = frame.end;
      const eaveProfile = roofEaveProfile(latest);
      const eavePoint = (x, [y, z]) => [x, eaveY + y, E + roofDepth + z];
      const rafterStart = frame.start;
      const roof = [
        [roofLeft, housePlanRecession, R + roofDepth],
        [roofRight, housePlanRecession, R + roofDepth],
        [roofRight, L + F, E + roofDepth],
        [roofLeft, L + F, E + roofDepth]
      ];
      const roofAt = (x, y, offset2 = 0) => [x, y, R - slope * (y - housePlanRecession) + roofDepth + offset2];
      const flashing = standingFlashing(latest);
      const slab = [ground(0, 0), ground(W, 0), ground(W, L), ground(0, L)];
      const frontAt = (x, z) => [x, L, z];
      const sideAt = (x) => (y, z) => [x, y, z];
      const slabBase = groundLevel - slabDepth;
      const roofFootprint = roof.map(([x, y]) => [x, y, groundLevel]);
      const houseBaseTop = groundLevel + houseBaseHeight;
      const baseBoardFace = housePlanRecession - houseBoardThickness;
      const stripped = {
        start: Math.max(-porchExteriorDepth, houseA),
        end: Math.min(W + porchExteriorDepth, houseB),
        bottom: Math.max(0, houseBaseTop),
        top: Math.min(R, houseWallHeight)
      };
      const stripFacade = stripped.start < stripped.end && stripped.bottom < stripped.top;
      const atBaseBoard = (x, z) => [x, baseBoardFace, z];
      const houseBaseColor = "#d5d5d5";
      const entryCentre = houseEntryOffset - slabOriginOffset;
      const entryLeft = entryCentre - houseEntryWidth / 2, entryRight = entryCentre + houseEntryWidth / 2;
      const entryHead = Math.min(doorHeight, houseWallHeight);
      const entryBack = housePlanRecession - houseEntryDepth;
      const footingBase = slabBase - footingDepth;
      const cameraTarget = [W / 2, (housePlanRecession + L) / 2, H / 2];
      const cameraDistance = 3 * Math.max(W, L, H);
      const eyePosition = cameraTarget.map((value, i) => value + camera[i] * cameraDistance);
      const epsilon2 = 1e-6;
      const behindHouse = iso && camera[1] < -epsilon2;
      const lookingFromBelow = iso && camera[2] < 0;
      const underground = iso && eyePosition[2] < groundLevel;
      const { radius: pierRadius, rows: pierRows, columns: pierColumns } = pierLayout(latest);
      const gradeMargin = Math.min(350, W * 0.2, L * 0.2);
      const planA = Math.max(houseA, -1e3), planB = Math.min(houseB, W + 1e3);
      const gradeLeft = Math.min(roofLeft - gradeMargin, plan ? planA : houseA);
      const gradeRight = Math.max(roofRight + gradeMargin, plan ? planB : houseB);
      const hedgeHalfDepth = 450;
      const topHedgeCentre = housePlanRecession + hedgeDistance;
      const propertyY = housePlanRecession + propertyLineDistance;
      const sideGradeEnd = Math.max(L + F, topHedgeCentre + hedgeHalfDepth, propertyY) + gradeMargin;
      const frontGradeLeft = Math.min(0, roofLeft) - gradeMargin;
      const frontGradeRight = Math.max(W, roofRight) + gradeMargin;
      const gradeEnd = Math.max(L + F, iso || !groundHidden ? propertyY : 0, plan ? topHedgeCentre + hedgeHalfDepth : 0) + gradeMargin;
      const grade = [
        [gradeLeft, 0, groundLevel],
        [gradeRight, 0, groundLevel],
        [gradeRight, gradeEnd, groundLevel],
        [gradeLeft, gradeEnd, groundLevel]
      ];
      const door = { start: housePlanRecession + offset, end: housePlanRecession + offset + doorWidth, bottom: 0, top: doorHeight };
      const rtl = doorHanding.value === "rtl";
      const hingeY = rtl ? door.end : door.start;
      const swingPoint = (angle, distance, height = 0) => [-porchExteriorDepth - Math.sin(angle) * distance, hingeY + (rtl ? -1 : 1) * Math.cos(angle) * distance, height];
      const doorPoint = (angle, distance, depth, height) => {
        const [x, y, z] = swingPoint(angle, distance, height);
        return [x + Math.cos(angle) * depth, y + (rtl ? -1 : 1) * Math.sin(angle) * depth, z];
      };
      const swingArc = Array.from({ length: 25 }, (_, i) => swingPoint(i * Math.PI / 48, doorWidth));
      const doorVisible = plan || iso || view === "left";
      const wallTop = (y) => R - slope * (y - housePlanRecession);
      const frontTop = () => H;
      const frontSection = (u, d, z) => [u, L - d, z];
      const sideSection = (which) => (u, d, z) => [which === "left" ? d : W - d, u, z];
      const core = studDepth;
      const [outer, coreEnd] = wallCore(latest);
      const outside = -porchExteriorDepth;
      const layerDepth = (fraction) => outside + porchExteriorDepth * fraction;
      const bands = {
        trim: [outside, outside],
        cover: [outside, layerDepth(0.15)],
        base: [layerDepth(0.15), layerDepth(0.31)],
        nailers: [layerDepth(0.31), layerDepth(0.49)],
        counter: [layerDepth(0.49), layerDepth(0.65)],
        wind: [layerDepth(0.65), layerDepth(0.72)],
        exterior: [layerDepth(0.72), outer],
        studs: [outer, coreEnd],
        cavity: [outer, coreEnd],
        ...porchWallLining(latest)
      };
      const wallColour = Object.fromEntries(wallLayers.map(([key, , colour]) => [key, colour]));
      const lumber = (points, kind, color = "#d9ab76", extra = {}) => face(points, color, { class: `face lumber ${kind}`, ...extra });
      const subtract = (a, b) => a.map((v, i) => v - b[i]);
      const dot2 = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
      const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
      function plane(points) {
        const origin = points[0];
        for (let i = 1; i < points.length - 1; i++) {
          const n2 = cross(subtract(points[i], origin), subtract(points[i + 1], origin));
          const length = Math.hypot(...n2);
          if (length > epsilon2) return n2.map((v) => v / length);
        }
      }
      function clip(polygon, axis, limit, keepLess) {
        const result = [];
        for (let i = 0; i < polygon.length; i++) {
          const a = polygon[i], b = polygon[(i + 1) % polygon.length];
          const da = (a[axis] - limit) * (keepLess ? -1 : 1);
          const db = (b[axis] - limit) * (keepLess ? -1 : 1);
          if (da >= 0) result.push(a);
          if (da < 0 && db > 0 || da > 0 && db < 0) {
            result.push(a.map((value, j) => value + (b[j] - value) * da / (da - db)));
          }
        }
        return result;
      }
      function timberPrism(outer2, inner, kind, colour, extra, returnColours = ["#f1cb9a", "#b3875c"], eye = camera) {
        const centre2 = outer2[0].map((_, i) => outer2.reduce((sum, p, j) => sum + p[i] + inner[j][i], 0) / (2 * outer2.length));
        const sides = outer2.map((p, i) => {
          const j = (i + 1) % outer2.length;
          return [p, outer2[j], inner[j], inner[i]];
        });
        for (const [i, points] of [outer2, inner, ...sides].entries()) {
          const n2 = plane(points);
          if (!n2 || dot2(n2, eye) * dot2(n2, subtract(points[0], centre2)) <= epsilon2) continue;
          lumber(
            points,
            i < 2 ? kind : `${kind} lumber-return`,
            i < 2 ? colour : returnColours[i === 4 ? 0 : 1],
            extra
          );
        }
      }
      const wallPosts2 = (start, end, op) => wallPosts(start, end, op, studWidth, studSpacing);
      function drawWallFrame(at, start, end, top, op, isWindow) {
        const members = wallMembers(start, end, top, op, studWidth, studSpacing, isWindow);
        const height = (fn, u) => clippedHeight(top, fn, u);
        if (visible("studs")) for (const { a, b, low, high, kind } of members) {
          const al = height(low, a), bl = height(low, b);
          const ah = Math.max(al, height(high, a)), bh = Math.max(bl, height(high, b));
          if (ah === al && bh === bl) continue;
          const quad = (d) => [at(a, d, al), at(b, d, bl), at(b, d, bh), at(a, d, ah)];
          const outer2 = quad(0);
          const attrs = { "data-layer": "studs" };
          if (iso) timberPrism(outer2, quad(core), kind, "#d9ab76", attrs);
          else lumber(outer2, kind, "#d9ab76", attrs);
        }
        if (visible("cavity")) {
          members.push({ a: op.start, b: op.end, low: () => op.bottom, high: () => op.top });
          const cuts = [.../* @__PURE__ */ new Set([start, end, ...members.flatMap(({ a, b }) => [a, b])])].sort((a, b) => a - b);
          for (let i = 1; i < cuts.length; i++) {
            const a = cuts[i - 1], b = cuts[i], mid = (a + b) / 2;
            const stack = members.filter((m) => m.a < mid && m.b > mid).sort((p, q) => height(p.low, mid) - height(q.low, mid));
            let al = 0, bl = 0;
            for (const { low, high } of [...stack, { low: top, high: top }]) {
              const ah = Math.max(al, height(low, a)), bh = Math.max(bl, height(low, b));
              if (ah > al || bh > bl) {
                const d = Math.min(1, core / 2);
                face(
                  [at(a, d, al), at(b, d, bl), at(b, d, bh), at(a, d, ah)],
                  wallColour.cavity,
                  { class: "face insulation-bay", "data-layer": "cavity" }
                );
              }
              al = Math.max(ah, height(high, a));
              bl = Math.max(bh, height(high, b));
            }
          }
        }
      }
      const rafterPositions = frame.rafters.map(({ x }) => x);
      function roofMember(left, right, start, end, low, high, kind, colour, attrs = {}) {
        if (end <= start || right <= left || high <= low) return;
        const top = [[left, start], [right, start], [right, end], [left, end]].map(([x, y]) => roofAt(x, y, high - roofDepth));
        const timber = ["rafter", "roof-deck-board", "roof-tile-batten", "roof-counter-batten", "ceiling-batten"].includes(kind);
        timberPrism(top, top.map(([x, y, z]) => [x, y, z - (high - low)]), kind, colour, attrs, timber ? void 0 : [colour, colour]);
      }
      function drawRafters() {
        for (const { x, kind, height } of frame.rafters) {
          roofMember(x, x + rafterWidth, rafterStart, eaveY, 0, height, "rafter", "#efc693", {
            "data-member": kind,
            ...kind === "fly-rafter" && { "data-roof-side": x === roofLeft ? "left" : "right" }
          });
        }
        for (const { left, right, start, end } of frame.outriggers) {
          roofMember(left, right, start, end, frame.depth - frame.drop, frame.depth, "roof-outrigger", "#b98350");
        }
        for (const { x, start, end } of frame.vergeBlocking) {
          roofMember(x, x + rafterWidth, start, end, frame.depth - frame.drop, frame.depth, "roof-verge-blocking", "#d9ab76");
        }
        const { top, bottom } = roofLedgerSection(latest);
        const ledger = (z) => [
          [roofLeft, housePlanRecession],
          [roofRight, housePlanRecession],
          [roofRight, rafterStart],
          [roofLeft, rafterStart]
        ].map(([x, y]) => [x, y, R + z]);
        timberPrism(ledger(top), ledger(bottom), "roof-ledger", "#b98052", {});
      }
      function drawFrontBearingCap() {
        const [a, b] = frame.frontBearing;
        const end = (x) => [[x, a, H], [x, b, H], [x, b, wallTop(b)], [x, a, wallTop(a)]];
        timberPrism(end(0), end(W), "roof-front-bearing", "#b98052", {});
      }
      function drawRoofAssembly() {
        if (roofFraming || visible("studs")) drawFrontBearingCap();
        const { vertical, rafters, deck, underlay, counterBattens, covering, baffle } = assembly;
        if (roofInputs.ceiling.checked) {
          const inside = T - porchExteriorDepth;
          roofMember(inside, W - inside, housePlanRecession, L - inside, -44 * vertical, -31 * vertical, "ceiling-lining", "#ecebe3");
        }
        if (roofInputs.ceilingBattens.checked) {
          const inside = T - porchExteriorDepth;
          for (let y = housePlanRecession; y < L - inside; y += 400) {
            roofMember(inside, W - inside, y, Math.min(y + 45, L - inside), -31 * vertical, -3 * vertical, "ceiling-batten", "#c49b71");
          }
        }
        if (roofInputs.vapour.checked) {
          roofMember(0, W, housePlanRecession, L, -3 * vertical, 0, "ceiling-vapour-control", "#8ba8c9");
        }
        if (roofInputs.insulation.checked) {
          for (let i = 1; i < rafterPositions.length; i++) {
            const left = Math.max(0, rafterPositions[i - 1] + rafterWidth), right = Math.min(W, rafterPositions[i]);
            roofMember(left, right, rafterStart, L, 0, baffle - 3 * vertical, "roof-insulation", "#efd382");
            roofMember(left, right, rafterStart, L, baffle - 3 * vertical, baffle, "roof-ventilation-baffle", "#739489");
          }
        }
        if (roofFraming) drawRafters();
        if (roofInputs.deck.checked) {
          const boardRun = 120 / vertical;
          for (let y = eaveY; y > housePlanRecession; y -= boardRun) {
            roofMember(roofLeft, roofRight, Math.max(housePlanRecession, y - boardRun), y, rafters, deck, "roof-deck-board", "#d5aa76");
          }
        }
        if (roofInputs.underlay.checked) {
          roofMember(roofLeft, roofRight, housePlanRecession, eaveY, deck, underlay, "roof-underlay", "#57575a");
        }
        if (material === "tiles" && roofInputs.battens.checked) {
          for (const x of rafterPositions) {
            roofMember(x, x + rafterWidth, housePlanRecession, eaveY, underlay, counterBattens, "roof-counter-batten", "#ba8f61");
          }
          for (let y = eaveY; y > housePlanRecession; y -= tileRun) {
            roofMember(roofLeft, roofRight, Math.max(housePlanRecession, y - 38 / vertical), y, counterBattens, covering, "roof-tile-batten", "#c99c68");
          }
        }
      }
      function wallStrip(at, start, end, top, base, openings, wall) {
        return function strip(a, b, low, high, fill, kind, opacity = 1, layer2) {
          a = Math.max(start, a);
          b = Math.min(end, b);
          low = Math.max(base, low);
          if (b <= a || high <= low) return;
          const cuts = [a, b];
          for (const { start: start2, end: end2, bottom, top: top2 } of openings) {
            if (bottom >= high || top2 <= low) continue;
            if (start2 > a && start2 < b) cuts.push(start2);
            if (end2 > a && end2 < b) cuts.push(end2);
          }
          cuts.sort((x, y) => x - y);
          for (let i = 1; i < cuts.length; i++) {
            let patch = function(bottom, ceiling) {
              if (ceiling <= bottom || top(x) <= bottom) return;
              const roofFall = top(x) - top(y);
              const clippedY = top(y) < bottom ? x + (y - x) * (top(x) - bottom) / roofFall : y;
              const upper = [x, clippedY];
              if (top(x) > ceiling && top(clippedY) < ceiling) {
                upper.splice(1, 0, x + (y - x) * (top(x) - ceiling) / roofFall);
              }
              face(
                [at(x, bottom), at(clippedY, bottom), ...upper.reverse().map((u) => at(u, Math.min(ceiling, top(u))))],
                fill,
                {
                  class: `cladding-facet ${kind}`,
                  "fill-opacity": opacity,
                  ...layer2 && { "data-layer": layer2 },
                  ...wall && { "data-wall": wall }
                }
              );
            };
            const x = cuts[i - 1], y = cuts[i];
            if (y <= x) continue;
            const holes = openings.filter((op) => op.start < y && op.end > x).sort((p, q) => p.bottom - q.bottom);
            let z = low;
            for (const hole of holes) {
              patch(z, Math.min(high, hole.bottom));
              z = Math.max(z, hole.top);
            }
            patch(z, high);
          }
        };
      }
      const houseBoards = {
        base: cladding.house.base.map(([a, b]) => [houseA + a, houseA + b]),
        cover: cladding.house.cover.map(([a, b]) => [houseA + a, houseA + b])
      };
      function houseCladding(at, bottom, openings) {
        const high = houseWallHeight;
        const strip = wallStrip(at, houseA, houseB, () => high, bottom, stripFacade ? [...openings, stripped] : openings);
        if (stripFacade) {
          const exposed = wallStrip(atBaseBoard, stripped.start, stripped.end, () => stripped.top, stripped.bottom, openings);
          for (const [i, [a, b]] of houseBoards.base.entries()) {
            exposed(a, b, stripped.bottom, stripped.top, "hsl(var(--cladding-hue) 65% 82%)", "house-cladding-base house-cladding-exposed");
            if (i) exposed(houseBoards.base[i - 1][1], a, stripped.bottom, stripped.top, "#000", "house-cladding-gap");
          }
        }
        const edge = Math.min(22, cladding.house.pitch * 0.08, houseCoverBoardWidth * 0.2);
        for (const [a, b] of houseBoards.base) {
          strip(a, b, bottom, high, "#b99b63", "house-cladding-base", 0.13);
        }
        for (const [i, [a, b]] of houseBoards.cover.entries()) {
          strip(a, b, bottom, high, i % 3 ? "hsl(var(--cladding-hue) 80% 94%)" : "hsl(var(--cladding-hue) 75% 84%)", "cladding-cover", 0.28);
          strip(a, a + edge, bottom, high, "hsl(var(--cladding-hue) 80% 94%)", "cladding-highlight", 0.62);
          strip(b - edge / 2, b, bottom, high, "#795a35", "cladding-return", 0.28);
          strip(b, b + edge, bottom, high, "#64492d", "cladding-shadow", 0.27);
          strip(b - edge * 2, b - edge * 1.7, bottom, high, "#754e2c", "cladding-grain", 0.14);
          strip(a, b, bottom, bottom + 12, "#745430", "cladding-drip", 0.5);
        }
      }
      function foundation(at, end, slabColor) {
        if (slabHeight > 0) {
          face([at(0, groundLevel), at(end, groundLevel), at(end, 0), at(0, 0)], slabColor, { class: "face slab-edge" });
        }
        face(
          [at(0, slabBase), at(end, slabBase), at(end, groundLevel), at(0, groundLevel)],
          "#895650",
          { class: "face slab-edge slab-buried" }
        );
      }
      function drawEntryStep() {
        if (slabHeight === 0 || !iso && view === "right") return;
        const a = Math.max(0, door.start - 100), b = Math.min(L, door.end + 100);
        const tread = groundLevel / 2, outer2 = -300;
        const top = [[outer2, a, tread], [outer2, b, tread], [0, b, tread], [0, a, tread]];
        const bottom = top.map(([x, y]) => [x, y, groundLevel]);
        const riser = (a2, b2, edge) => face(
          [bottom[a2], bottom[b2], top[b2], top[a2]],
          "#9ba59a",
          { class: "face step-riser", "data-step-edge": edge }
        );
        if (iso || view === "left") riser(0, 1, "outer");
        if (iso || front) riser(1, 2, "front");
        if (iso) {
          riser(2, 3, "slab");
          riser(3, 0, "rear");
          face(bottom, "#7f897f", { class: "face step-bottom" });
        }
        if (iso || plan) face(top, "#b98d61", { class: "face step-tread" });
      }
      function drawDownspout() {
        if (behindHouse) return;
        const [, y, bottom] = eavePoint(W, eaveProfile.outlet);
        const r = drainage.pipeDiameter / 2, x = Math.min(W, roofRight - r);
        const wallY = L + r + 15, angles = 12;
        const foot = Math.min(35, bottom - 30), drop = bottom - foot;
        const elbow = bottom - Math.min(200, drop / 3);
        const path = [[y, bottom], [y, elbow], [wallY, elbow - Math.min(90, drop / 3)], [wallY, foot], [wallY + 85, foot - 30]];
        const normals = path.slice(1).map(([v, z], i) => Math.atan2(v - path[i][0], path[i][1] - z));
        const rings = path.map(([v, z], i) => {
          const a = normals[Math.max(0, i - 1)], b = normals[Math.min(i, normals.length - 1)];
          const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a)), mid = a + turn / 2;
          return Array.from({ length: angles }, (_, j) => {
            const angle = j * 2 * Math.PI / angles, offset2 = r * Math.sin(angle) / Math.cos(turn / 2);
            return [x + r * Math.cos(angle), v + offset2 * Math.cos(mid), z + offset2 * Math.sin(mid)];
          });
        });
        for (let i = 1; i < rings.length; i++) for (let j = 0; j < angles; j++) {
          const k = (j + 1) % angles;
          const shade = Math.round(218 + 24 * Math.cos((j + 0.5) * 2 * Math.PI / angles));
          const points = [rings[i - 1][j], rings[i - 1][k], rings[i][k], rings[i][j]];
          const eye = iso ? camera : front ? [0, 1, 0] : [side === "left" ? -1 : 1, 0, 0];
          const normal = plane(points);
          if (normal && dot2(normal, eye) < -epsilon2) face(
            points,
            `rgb(${shade},${shade},${shade})`,
            { class: "downspout", "data-pipe-segment": i }
          );
        }
        face(rings.at(-1), "#667073", { class: "downspout" });
      }
      function drawGutter() {
        const { gutter } = eaveProfile;
        if (iso || front) {
          const strips = gutter.slice(1).map((b, i) => [gutter[i], b, i]);
          for (const [a, b, i] of strips) {
            face(
              [eavePoint(roofLeft, a), eavePoint(roofRight, a), eavePoint(roofRight, b), eavePoint(roofLeft, b)],
              i < 4 ? "#d9dfdf" : "#f3f5f5",
              { class: "eave-gutter" }
            );
          }
        }
        if (iso || !front) {
          const x = (iso ? camera[0] < 0 : side === "left") ? roofLeft : roofRight;
          face(gutter.map((point) => eavePoint(x, point)), "#e4e9e9", { class: "face eave-gutter eave-gutter-end" });
        }
      }
      function tileProfileStrips(count) {
        const waves = tileSystems[tileWidth].waves;
        const facets = tileTones.length * waves;
        const heights = Array.from({ length: facets + 1 }, (_, i) => i % tileTones.length === 0 ? 0 : tileRise * Math.abs(Math.sin(Math.PI * waves * i / facets)));
        const strips = [];
        for (let tile = 0; tile < count; tile++) {
          const x = roofLeft + tile * tileWidth;
          for (let i = 0; i < facets; i++) {
            strips.push({
              a: x + tileWidth * i / facets,
              b: x + tileWidth * (i + 1) / facets,
              h1: heights[i],
              h2: heights[i + 1],
              tone: tileTones[i % tileTones.length]
            });
          }
        }
        return strips;
      }
      let tileStrips;
      function drawTiles() {
        const start = roofLeft, end = roofRight, eaveY2 = L + F;
        const count = Math.round(roofWidth / tileWidth);
        const courses = Math.ceil((eaveY2 - housePlanRecession) / tileRun);
        const elevation2 = !iso && !front;
        if (elevation2 ? courses > 80 : count > 65 || iso && count * courses > 1800) {
          const centre2 = (housePlanRecession + eaveY2) / 2;
          note(roofAt(W / 2, centre2), "Tile profiles too dense to show", -10);
          return;
        }
        const at = (x, y, h) => roofAt(x, y, h);
        if (elevation2) {
          const x = side === "left" ? start : end;
          for (let row = 0; row < courses; row++) {
            const b = eaveY2 - row * tileRun;
            const a = Math.max(housePlanRecession, b - tileRun);
            const shoulder = b - Math.min((b - a) * 0.22, 55);
            face(
              [at(x, a, 0), at(x, b, 0), at(x, b, tileRise), at(x, shoulder, tileRise), at(x, a, tileRise * 0.6)],
              tileEdgeTones[row % 2],
              { class: "face tile-course-side" }
            );
          }
          return;
        }
        const strips = tileStrips = tileProfileStrips(count);
        if (iso) {
          for (const { a, b, h1, h2, tone } of strips) {
            face([at(a, housePlanRecession, h1), at(b, housePlanRecession, h2), at(b, eaveY2, h2), at(a, eaveY2, h1)], tone, { class: "tile-facet" });
          }
          for (let row = 1; row < courses; row++) {
            const y = eaveY2 - row * tileRun;
            const points = [at(strips[0].a, y, strips[0].h1), ...strips.map(({ b, h2 }) => at(b, y, h2))];
            shapes.push(["polyline", points, { class: "tile-joint" }]);
          }
        }
        for (const { a, b, h1, h2, tone } of strips) {
          face([at(a, eaveY2, 0), at(b, eaveY2, 0), at(b, eaveY2, h2), at(a, eaveY2, h1)], tone, { class: "tile-facet tile-profile" });
        }
      }
      function drawRoofCovering() {
        if (material === "tiles") {
          drawTiles();
          return;
        }
        const span = roofWidth;
        const spacing = Math.max(350, span / 120);
        for (let x = roofLeft + spacing; x < roofRight; x += spacing) {
          line(roofAt(x, housePlanRecession, 8), roofAt(x, L + F, 8), "roof-standing-seam");
          if (isLowPitchMetal(material, pitch) && x + 10 < roofRight) {
            line(roofAt(x + 10, housePlanRecession, 9), roofAt(x + 10, L + F, 9), "roof-standing-seam");
          }
        }
      }
      function drawStandingFlashing() {
        const { left, right, bottom, top, coverRise, apronRun } = flashing;
        const apron = housePlanRecession + apronRun;
        const metal = "#a08a88";
        const rear = (x) => roofAt(x, housePlanRecession, coverRise + 2);
        const edge = (x, h) => roofAt(x, apron, h + 2);
        if (tileStrips) {
          for (const { a, b: b2, h1, h2: h22 } of tileStrips) {
            face([rear(a), rear(b2), edge(b2, h22), edge(a, h1)], metal, { class: "roof-abutment-facet" });
          }
          const profile = tileStrips.map(({ a, h1 }) => edge(a, h1));
          const { b, h2 } = tileStrips.at(-1);
          shapes.push([
            "polyline",
            [rear(left), ...profile, edge(b, h2), rear(right), rear(left)],
            { class: "roof-abutment-flashing", fill: "none" }
          ]);
        } else {
          face(
            [rear(left), rear(right), edge(right, coverRise), edge(left, coverRise)],
            metal,
            { class: "face roof-abutment-flashing" }
          );
        }
        if (sideElevation) {
          line([0, housePlanRecession, bottom], [0, housePlanRecession, top], "roof-standing-flashing-edge", { stroke: metal });
        } else {
          face(
            [
              [left, housePlanRecession + 1, bottom],
              [right, housePlanRecession + 1, bottom],
              [right, housePlanRecession + 1, top],
              [left, housePlanRecession + 1, top]
            ],
            metal,
            { class: "face roof-standing-flashing" }
          );
        }
      }
      function drawRafterTails() {
        if (iso ? camera[1] <= epsilon2 : !front) return;
        for (const { x, height } of frame.rafters) {
          face([
            roofAt(x, eaveY, -roofDepth + 10),
            roofAt(x + rafterWidth, eaveY, -roofDepth + 10),
            roofAt(x + rafterWidth, eaveY, height - roofDepth - 10),
            roofAt(x, eaveY, height - roofDepth - 10)
          ], "#c18a5f", { class: "face roof-rafter-tail" });
        }
      }
      function drawBargeboards(farSide) {
        const { thickness, lower, upper, overlap } = bargeboard;
        const top = material === "tiles" ? tileRise + 14 : 18;
        const lowerTop = top - upper + overlap;
        const eye = iso ? camera : front ? [0, 1, 0] : [side === "left" ? -1 : 1, 0, 0];
        const wood = trimColour.value;
        for (const [edge, direction] of [[roofLeft, 1], [roofRight, -1]]) {
          if (!iso && direction * eye[0] > epsilon2 !== farSide) continue;
          const sideFace = (offset2, bottom, top2) => {
            const x = edge + direction * offset2;
            return [
              roofAt(x, housePlanRecession, bottom),
              roofAt(x, eaveY, bottom),
              roofAt(x, eaveY, top2),
              roofAt(x, housePlanRecession, top2)
            ];
          };
          const boards = [[0, lowerTop - lower, lowerTop], [-thickness, top - upper, top]];
          if (!iso && farSide) boards.reverse();
          for (const [inner, bottom, top2] of boards) {
            timberPrism(
              sideFace(inner - thickness, bottom, top2),
              sideFace(inner, bottom, top2),
              "roof-bargeboard-panel",
              wood,
              {},
              [wood, wood],
              eye
            );
          }
        }
      }
      function drawEaveFascia() {
        const [back, outer2, bottom, heel] = eaveProfile.board;
        timberPrism(
          [eavePoint(roofLeft, back), eavePoint(roofRight, back), eavePoint(roofRight, outer2), eavePoint(roofLeft, outer2)],
          [eavePoint(roofLeft, heel), eavePoint(roofRight, heel), eavePoint(roofRight, bottom), eavePoint(roofLeft, bottom)],
          "roof-eave-fascia",
          trimColour.value,
          {},
          [trimColour.value, trimColour.value]
        );
      }
      function drawEaveFlashing() {
        const start = roofLeft, end = roofRight;
        const metal = "#555b5c";
        const [inboard, edge] = eaveProfile.apron;
        const flashingStrip = (a, b, cls) => face(
          [eavePoint(start, a), eavePoint(end, a), eavePoint(end, b), eavePoint(start, b)],
          metal,
          { class: cls }
        );
        if (eaveProfile.yepStrip) {
          const [inner, outer2] = eaveProfile.yepStrip;
          face(
            [eavePoint(start, inner), eavePoint(end, inner), eavePoint(end, outer2), eavePoint(start, outer2)],
            "#666957",
            { class: "face roof-eave-yep-strip" }
          );
        }
        flashingStrip(inboard, edge, "face roof-eave-flashing");
        flashingStrip(edge, eaveProfile.drip, "face roof-eave-flashing roof-eave-drip");
      }
      function drawVergeFlashing() {
        const vergeMetal = "#a3a8a9";
        const { thickness } = bargeboard;
        const tiles = material === "tiles";
        const top = tiles ? tileRise + 14 : 18;
        for (const [edge, direction] of [[roofLeft, 1], [roofRight, -1]]) {
          const at = (x, y, z) => roofAt(edge + direction * x, y, z);
          const panel2 = (a, b, colour, kind) => face([
            at(a[0], housePlanRecession, a[1]),
            at(a[0], eaveY, a[1]),
            at(b[0], eaveY, b[1]),
            at(b[0], housePlanRecession, b[1])
          ], colour, { class: `face ${kind}` });
          const wood = trimColour.value, outer2 = -2 * thickness - 8;
          const wing = tiles ? 100 : 55;
          if (tiles) panel2([-2 * thickness, top - 2], [wing, top - 8], wood, "roof-verge-cap");
          panel2([outer2, top + 2], [wing, top - 4], vergeMetal, "roof-verge-flashing");
          panel2([outer2, top + 2], [outer2, top - 24], vergeMetal, "roof-verge-flashing");
          panel2([wing, top - 4], [wing + 15, tiles ? tileRise + 2 : 8], vergeMetal, "roof-verge-flashing");
        }
      }
      function drawPiers() {
        const pier = (points) => face(points, footingColor, { class: "face pier" });
        const ring = (x, y, z, start, turn, steps) => Array.from({ length: steps + 1 }, (_, i) => {
          const angle = start + turn * i / steps;
          return [x + pierRadius * Math.cos(angle), y + pierRadius * Math.sin(angle), z];
        });
        if (iso || plan) {
          const centres = pierColumns.flatMap((x) => pierRows.map((y) => [x, y]));
          for (const [x, y] of centres) {
            if (plan) {
              pier(ring(x, y, slabBase, 0, 2 * Math.PI, 36));
            } else {
              const base = ring(x, y, footingBase, Math.atan2(camera[1], camera[0]) - Math.PI / 2, Math.PI, 18);
              const top = base.map(([u, v]) => [u, v, slabBase]);
              for (let i = 1; i < base.length; i++) {
                face([base[i - 1], base[i], top[i], top[i - 1]], footingColor, { class: "pier", style: "stroke:none" });
                line(base[i - 1], base[i], "pier");
                line(top[i - 1], top[i], "pier");
              }
              line(base[0], top[0], "pier");
              line(base.at(-1), top.at(-1), "pier");
            }
          }
        } else {
          const at = front ? frontAt : sideAt(side === "left" ? 0 : W);
          for (const u of front ? pierColumns : pierRows) {
            const a = u - pierRadius, b = u + pierRadius;
            pier([at(a, footingBase), at(b, footingBase), at(b, slabBase), at(a, slabBase)]);
          }
        }
      }
      function drawHouseEntry() {
        face(
          [
            [entryLeft, housePlanRecession, 0],
            [entryRight, housePlanRecession, 0],
            [entryRight, entryBack, 0],
            [entryLeft, entryBack, 0]
          ],
          "#cbd1ce",
          { class: "face house-entry-floor" }
        );
        const going = 250, rise = 175, handrailGap = 50;
        for (const [left, right, direction, stepRise, colour] of [
          [entryLeft, entryCentre - handrailGap / 2, "up", rise, "#e4ba89"],
          [entryCentre + handrailGap / 2, entryRight, "down", -rise, "#d9ab76"]
        ]) {
          for (let i = 0; i < 2; i++) {
            const front2 = entryBack - i * going, back = front2 - going, z = (i + 1) * stepRise;
            const attrs = { "data-direction": direction, "data-step": i + 1 };
            face(
              [[left, front2, z], [right, front2, z], [right, back, z], [left, back, z]],
              colour,
              { class: "face house-entry-stair", ...attrs }
            );
            if (iso) face(
              [[left, front2, i * stepRise], [right, front2, i * stepRise], [right, front2, z], [left, front2, z]],
              colour,
              { class: "face house-entry-riser", ...attrs }
            );
          }
        }
      }
      const entryOpening = { start: entryLeft, end: entryRight, bottom: 0, top: entryHead };
      const windowsAt = (windows2, z) => windows2.map((w) => ({ start: w.left, end: w.right, bottom: z + w.sill, top: z + w.head }));
      function houseSurface(at, bottom, top, colour, cls, holes, { left = houseA, right = houseB, ghost = false } = {}) {
        if (left >= right || bottom >= top) return;
        const rectangle = (a, b, low, high) => {
          if (a >= b) return;
          const points = [at(a, low), at(b, low), at(b, high), at(a, high)];
          face(points, colour, { class: cls, ...iso && { style: "stroke:none" }, ...ghost && { opacity: 0.5 } });
          if (!iso || ghost) return;
          for (const [i, edge] of [low === bottom, b === right, high === top, a === left].entries()) {
            if (edge) line(points[i], points[(i + 1) % 4], "face");
          }
        };
        if (!iso) {
          rectangle(left, right, bottom, top);
          return;
        }
        const openings = [...holes].sort((a, b) => a.start - b.start);
        const levels = [.../* @__PURE__ */ new Set([top, bottom, ...openings.flatMap((op) => [op.top, op.bottom]).filter((z) => bottom < z && z < top)])].sort((a, b) => b - a);
        for (let i = 1; i < levels.length; i++) {
          const low = levels[i], high = levels[i - 1];
          let start = left;
          for (const op of openings) {
            if (op.top <= low || op.bottom >= high) continue;
            rectangle(start, Math.min(right, op.start), low, high);
            start = Math.max(start, op.end);
          }
          rectangle(start, right, low, high);
        }
      }
      function drawRearHouseWall() {
        const bounds3 = { left: Math.max(0, houseA), right: Math.min(W, houseB), ghost: true };
        const top = Math.min(R, houseWallHeight);
        const cls = "face house-wall-cutaway";
        houseSurface(
          houseBaseAt,
          0,
          Math.min(houseBaseTop, top),
          houseBaseColor,
          cls,
          [...windowsAt(basementOpenings, groundLevel), entryOpening],
          bounds3
        );
        houseSurface(
          houseAt,
          Math.max(0, houseBaseTop),
          top,
          houseColor,
          cls,
          [...windowsAt(houseOpenings, 0), entryOpening],
          bounds3
        );
      }
      function drawHouseFacade() {
        const section2 = (u, d, z) => [u, housePlanRecession - d, z];
        const baseSection = (u, d, z) => [u, -d, z];
        const facade = { start: houseA, end: houseB, top: () => houseWallHeight };
        const upperHoles = windowsAt(houseOpenings, 0);
        if (iso) upperHoles.push(entryOpening);
        function houseWindowFace(points, colour, attrs) {
          if (!iso || points.every((p) => p[0] <= entryLeft) || points.every((p) => p[0] >= entryRight) || points.every((p) => p[2] <= 0) || points.every((p) => p[2] >= entryHead)) {
            face(points, colour, attrs);
            return;
          }
          const between = clip(clip(points, 0, entryLeft, false), 0, entryRight, true);
          for (const part of [
            clip(points, 0, entryLeft, true),
            clip(points, 0, entryRight, false),
            clip(between, 2, 0, true),
            clip(between, 2, entryHead, false)
          ]) {
            if (part.length >= 3 && plane(part)) face(part, colour, attrs);
          }
        }
        if (houseBaseHeight > 0) {
          houseSurface(
            houseBaseAt,
            groundLevel,
            houseBaseTop,
            houseBaseColor,
            "face house-concrete-base",
            [...windowsAt(basementOpenings, groundLevel), entryOpening]
          );
          if (houseBaseRecession > 0) {
            const spans = iso && houseBaseTop >= 0 && houseBaseTop < entryHead ? [[houseA, entryLeft], [entryRight, houseB]] : [[houseA, houseB]];
            for (const [left, right] of spans) if (left < right) {
              face(
                [
                  houseBaseAt(left, houseBaseTop),
                  houseBaseAt(right, houseBaseTop),
                  houseAt(right, houseBaseTop),
                  houseAt(left, houseBaseTop)
                ],
                "#c5c6b8",
                { class: "face house-base-reveal" }
              );
            }
            face(
              [
                houseBaseAt(houseA, groundLevel),
                houseBaseAt(houseA, houseBaseTop),
                houseAt(houseA, houseBaseTop),
                houseAt(houseA, groundLevel)
              ],
              "#b9bbb2",
              { class: "face house-base-return" }
            );
            face(
              [
                houseBaseAt(houseB, groundLevel),
                houseAt(houseB, groundLevel),
                houseAt(houseB, houseBaseTop),
                houseBaseAt(houseB, houseBaseTop)
              ],
              "#b9bbb2",
              { class: "face house-base-return" }
            );
          }
        }
        houseSurface(
          houseAt,
          houseBaseTop,
          houseWallHeight,
          houseColor,
          "face house-facade",
          stripFacade ? [...upperHoles, stripped] : upperHoles
        );
        houseCladding(houseAt, houseBaseTop, upperHoles);
        if (houseBaseHeight > 0) {
          for (const w of basementOpenings) {
            drawWindow(
              houseWindowFace,
              baseSection,
              {
                start: w.left,
                end: w.right,
                bottom: groundLevel + w.sill,
                top: groundLevel + w.head
              },
              facade,
              { key: w.key, pattern: "cross", thickness: 145, trim: 0, flashing: false }
            );
          }
        }
        for (const w of houseOpenings) {
          drawWindow(
            houseWindowFace,
            section2,
            { start: w.left, end: w.right, bottom: w.sill, top: w.head },
            facade,
            { key: w.key, pattern: "cross", thickness: 145, trim: houseTrim, trimColour: "#f5efe1" }
          );
        }
        if (front) note(houseAt(houseA, houseWallHeight), "Existing house", -9, "start");
      }
      function drawSideWallBasementJunction(which) {
        if (!sideElevation || houseBaseRecession <= 0 || houseBaseHeight <= 0 || !visible("cover")) return;
        const x = which === "left" ? 0 : W;
        const at = (y, z) => [x, y, z];
        const foundationTop = Math.min(0, houseBaseTop);
        const foundationBottom = groundHidden ? slabBase : groundLevel;
        if (foundationTop > foundationBottom) {
          face([
            at(0, foundationBottom),
            at(housePlanRecession, foundationBottom),
            at(housePlanRecession, foundationTop),
            at(0, foundationTop)
          ], "#8e9b92", { class: "face side-wall-basement-junction", "data-layer": "cover" });
        }
        const wallBottom = Math.max(0, slabBase);
        if (houseBaseTop > wallBottom) {
          face([
            at(0, wallBottom),
            at(housePlanRecession, wallBottom),
            at(housePlanRecession, houseBaseTop),
            at(0, houseBaseTop)
          ], wallColour.cover, { class: "face side-wall-basement-junction", "data-layer": "cover" });
        }
        line(
          at(0, foundationBottom),
          at(0, houseBaseTop),
          "face",
          { "data-layer": "cover" }
        );
      }
      function doorTrim(at, key, op, wall) {
        const width = latest.trimWidth;
        if (!width) return;
        const { top: wallTop2 } = wall;
        const start = Math.max(wall.start, op.start - width), end = Math.min(wall.end, op.end + width);
        const high = op.top + width;
        const colour = trimColour.value;
        function board(a, b, base, top) {
          if (b <= a) return;
          const inner = [a, b];
          if (wallTop2(a) > top && wallTop2(b) < top) {
            inner.splice(1, 0, a + (b - a) * (wallTop2(a) - top) / (wallTop2(a) - wallTop2(b)));
          }
          const point = (u, z) => at(u, Math.min(z, wallTop2(u)));
          if (Math.min(top, wallTop2(a)) <= base) return;
          const points = [point(a, base), point(b, base), ...inner.reverse().map((u) => point(u, top))];
          const normal = plane(points);
          if (normal) doorTrimFaces.push({
            points,
            original: points,
            normal,
            offset: dot2(normal, points[0]),
            attrs: { fill: colour, class: "face opening-trim", "data-trim": key, "data-layer": "trim" }
          });
        }
        board(start, op.start, op.bottom, op.top);
        board(op.end, end, op.bottom, op.top);
        board(start, end, op.top, high);
      }
      function drawWall(section2, length, top, op, name) {
        const isSide = name !== "front";
        const framingStart = isSide ? sideFrameStart(latest) : 0;
        const framingEnd = isSide ? sideFrameEnd(latest) : length;
        const wallStart = shapes.length;
        const boards = cladding[isSide ? "side" : "front"];
        for (const [key] of [...wallLayers].reverse()) {
          if (!visible(key) || key === "trim" || key === "cavity") continue;
          const [depth] = bands[key];
          const at2 = (u, z) => section2(u, depth, z);
          if (key === "studs") {
            drawWallFrame((u, d, z) => section2(u, depth + d, z), framingStart, framingEnd, top, op, name !== "door");
            continue;
          }
          const cladding2 = key === "cover" || key === "base";
          const start = isSide ? 0 : Math.min(0, cladding2 ? outside : depth);
          const end = isSide ? length - (cladding2 ? outside : depth) : length - start;
          const low = cladding2 ? -drip : 0;
          const opening = cladding2 && name === "door" ? { ...op, bottom: low } : op;
          const strip = wallStrip(at2, start, end, top, low, [opening], name);
          const high = top(0);
          const paint = (a, b, l, h, fill = wallColour[key], part = "wall-layer", alpha = 1) => strip(a, b, l, h, fill, part, alpha, key);
          if (cladding2 || key === "counter") {
            const shift = cladding2 && !isSide ? outside : 0;
            for (const [from, to] of cladding2 ? boards[key] : counterBattenSpans(end)) {
              const a = from + shift, b = to + shift;
              paint(a, b, low, high, wallColour[key], `cladding-${key}`);
              if (!cladding2) continue;
              const edge = Math.min(13, (b - a) * 0.2);
              paint(a, a + edge, low, high, "hsl(var(--cladding-hue) 80% 90%)", "cladding-highlight", 0.62);
              paint(b - edge, b, low, high, "#785938", "cladding-return", 0.4);
              if (key === "cover") paint(a + (b - a) * 0.58, a + (b - a) * 0.63, low, high, "#754e2c", "cladding-grain", 0.14);
              paint(a, b, low, low + 12, "#745430", "cladding-drip", 0.5);
            }
          } else if (key === "nailers") {
            for (let z = 0; z < high; z += 600) {
              paint(start, end, z, z + 48);
            }
          } else {
            paint(start, end, 0, high);
            if (key === "wind" || key === "chipboard" || key === "gypsum") {
              for (let u = 1200; u < end; u += 1200) paint(u, u + 7, 0, high, "#394735", "sheet-joint", 0.3);
            }
          }
        }
        if (!visible("studs") && visible("cavity")) {
          drawWallFrame((u, d, z) => section2(u, bands.studs[0] + d, z), framingStart, framingEnd, top, op, name !== "door");
        }
        if (isSide && stripFacade && baseBoardFace !== 0) {
          const members = shapes.splice(wallStart);
          for (const shape of members) {
            const [tag, points, attrs] = shape;
            if (attrs["data-layer"] === "studs" || attrs["data-layer"] === "cavity" || points.every((p) => p[1] > Math.max(0, baseBoardFace)) || points.every((p) => p[0] < stripped.start || p[0] > stripped.end) || points.every((p) => p[2] < stripped.bottom)) {
              shapes.push(shape);
              continue;
            }
            const upper = clip(points, 2, stripped.bottom, false);
            const fitted = baseBoardFace > 0 ? clip(upper, 1, baseBoardFace, false) : upper.map(([x, y, z]) => [x, y === 0 ? baseBoardFace : y, z]);
            const pieces = [fitted];
            if (points.some((p) => p[2] < stripped.bottom)) pieces.push(clip(points, 2, stripped.bottom, true));
            for (const part of pieces) if (part.length >= 3 && plane(part)) shapes.push([tag, part, attrs]);
          }
        }
        const outerSection = (u, d, z) => section2(u, d + outside, z);
        const at = (u, z) => outerSection(u, 0, z);
        const openingWall = { start: isSide ? housePlanRecession : 0, end: length, top };
        if (name === "door") {
          if (visible("trim")) {
            doorTrim(at, name, op, openingWall);
            drawOpeningHead((points, fill) => face(
              points.map((point) => outerSection(...point)),
              fill,
              { class: "face window-head", "data-door-part": "head-flashing" }
            ), op, openingWall, latest.trimWidth);
          }
          face(
            [at(op.start, 0), at(op.end, 0), at(op.end, op.top), at(op.start, op.top)],
            "none",
            { class: "face door-opening" }
          );
        } else {
          if (timberOnly) {
            face(
              [at(op.start, op.bottom), at(op.end, op.bottom), at(op.end, op.top), at(op.start, op.top)],
              "none",
              { class: "face opening-guide window-opening" }
            );
          } else {
            drawWindow(face, outerSection, op, openingWall, {
              key: name,
              pattern: windowMuntins[name].value,
              thickness: T,
              trim: visible("trim") ? latest.trimWidth : 0,
              trimColour: trimColour.value,
              traditionalTrim: true
            });
          }
        }
      }
      function planWall(at, end, opening, keyForTrim) {
        const isDoor = keyForTrim === "door";
        const isFront = keyForTrim === "front";
        const boards = cladding[isFront ? "front" : "side"];
        const framingStart = isFront ? 0 : sideFrameStart(latest);
        const framingEnd = isFront ? end : sideFrameEnd(latest);
        const posts = wallPosts2(framingStart, framingEnd, opening);
        function part(key, a, b, d, e) {
          const coreLayer = key === "studs" || key === "cavity";
          const isCladding = key === "cover" || key === "base";
          const finish2 = coreLayer ? framingEnd : isFront ? end - Math.min(0, isCladding ? outside : d) : L - (isCladding ? outside : d);
          const x = isDoor ? (d + e) / 2 : W - (d + e) / 2;
          const contact = isFront ? Math.min(0, isCladding ? outside : d) : coreLayer ? framingStart : stripFacade && x >= stripped.start && x <= stripped.end && (x <= entryLeft || x >= entryRight) ? baseBoardFace : 0;
          if (a === 0) a = Math.min(0, contact);
          for (const [start2, stop] of [[contact, opening.start], [opening.end, finish2]]) {
            const lo = Math.max(a, start2), hi = Math.min(b, stop);
            if (hi > lo) face(
              [at(lo, d), at(hi, d), at(hi, e), at(lo, e)],
              wallColour[key],
              { class: "cladding-facet wall-plan", "data-layer": key }
            );
          }
        }
        for (const [key] of wallLayers) {
          if (!visible(key) || key === "trim") continue;
          const [d, e] = bands[key];
          if (key === "cover" || key === "base" || key === "counter") {
            const shift = isFront && key !== "counter" ? outside : 0;
            for (const [a, b] of key === "counter" ? counterBattenSpans(isFront ? end : L - d) : boards[key]) part(key, a + shift, b + shift, d, e);
          } else if (key === "studs") {
            for (const [a, b] of posts) part(key, a, b, d, e);
          } else if (key === "cavity") {
            let a = framingStart;
            for (const [b, c] of posts) {
              part(key, a, b, d, e);
              a = c;
            }
            part(key, a, framingEnd, d, e);
          } else {
            part(key, 0, isFront ? end - Math.min(0, d) : L - d, d, e);
          }
        }
        if (visible("trim")) {
          const width = latest.trimWidth;
          for (const [edge, dir] of [[opening.start, -1], [opening.end, 1]]) {
            const u = Math.max(keyForTrim === "front" ? 0 : housePlanRecession, Math.min(end, edge + dir * width));
            if (u !== edge) line(
              at(edge, outside),
              at(u, outside),
              "opening-trim",
              { "data-layer": "trim", stroke: trimColour.value, "stroke-width": 2.5 }
            );
          }
        }
        if (isDoor || timberOnly) {
          line(
            at(opening.start, outside + T / 2),
            at(opening.end, outside + T / 2),
            isDoor ? "door-opening" : "window-opening",
            { style: "stroke:#9a693c;stroke-width:1.7;stroke-dasharray:4 4" }
          );
          return;
        }
        const { gap, setBack, jamb, rim, glassDepth } = windowProfile(opening, T);
        const l = opening.start + gap, r = opening.end - gap;
        const partWindow = (a, b, d, e, fill, part2) => face(
          [at(a, d + outside), at(b, d + outside), at(b, e + outside), at(a, e + outside)],
          fill,
          { class: `window-detail window-${part2}`, "data-window": keyForTrim, "data-window-part": part2 }
        );
        partWindow(l, l + rim, setBack, setBack + jamb, "#ecebe0", "frame");
        partWindow(r - rim, r, setBack, setBack + jamb, "#ecebe0", "frame");
        partWindow(l + rim, r - rim, setBack, glassDepth, glassColor, "glass");
        const { start, end: sillEnd } = windowSillFlashing(
          opening,
          { start: keyForTrim === "front" ? 0 : housePlanRecession, end },
          T,
          visible("trim") ? latest.trimWidth : 0
        );
        partWindow(start, sillEnd, -sillProjection, 0, "#aebec1", "sill");
      }
      function drawHedge() {
        const points = (profile) => profile.map(([offset2, height]) => [0, topHedgeCentre + offset2 * hedgeHalfDepth, groundLevel + hedgeHeight * height]);
        face(points([
          [-1, 0],
          [-1, 0.89],
          [-0.97, 0.95],
          [-0.88, 0.98],
          [-0.62, 0.99],
          [-0.4, 0.98],
          [-0.2, 1],
          [0.18, 1],
          [0.42, 0.98],
          [0.68, 0.99],
          [0.89, 0.97],
          [0.97, 0.94],
          [1, 0.88],
          [1, 0]
        ]), "#617c4d", { class: "face hedge-bush" });
        face(points([
          [-0.83, 0.77],
          [-0.7, 0.89],
          [-0.38, 0.93],
          [-0.08, 0.91],
          [0.22, 0.95],
          [0.62, 0.92],
          [0.83, 0.77],
          [0.48, 0.8],
          [0.13, 0.77],
          [-0.22, 0.81],
          [-0.52, 0.75]
        ]), "#789363", { class: "hedge-highlight" });
      }
      function drawHedgePlanting() {
        const plantScale = 1.2;
        const plant = (centre2, profile, colour, kind) => face(
          profile.map(([offset2, height]) => [0, topHedgeCentre - hedgeHalfDepth - centre2 + offset2 * plantScale, groundLevel + height * plantScale]),
          colour,
          { class: `hedge-plant ${kind}` }
        );
        for (const [centre2, size] of [[200, 0.85], [460, 1]]) {
          for (const [reach, height, colour] of [
            [-170, 176, "#416c45"],
            [-112, 267, "#518052"],
            [-32, 310, "#648d52"],
            [84, 260, "#527949"],
            [162, 192, "#3f6840"]
          ]) {
            plant(centre2, [
              [0, 0],
              [reach * 0.18 - 10, height * 0.49],
              [reach * 0.45 - 19, height * 0.72],
              [reach * 0.6 - 16, height * 0.91],
              [reach, height],
              [reach * 0.78 + 15, height * 0.79],
              [reach * 0.52 + 18, height * 0.62],
              [reach * 0.27 + 10, height * 0.33]
            ].map(([x, z]) => [x * size, z * size]), colour, "fern-frond");
          }
        }
        for (const [centre2, height, colour] of [
          [70, 156, "#e1bd60"],
          [110, 205, "#c484ad"],
          [310, 170, "#e1bd60"],
          [365, 145, "#b586b8"],
          [550, 196, "#c484ad"]
        ]) {
          plant(centre2, [[0, 0], [-4, height], [4, height], [7, 0]], "#496c40", "flower-stem");
          plant(centre2, [[2, height * 0.32], [34, height * 0.55], [18, height * 0.34]], "#5d894e", "flower-leaf");
          plant(centre2, Array.from({ length: 20 }, (_, i) => {
            const angle = 2 * Math.PI * i / 20;
            const radius = i % 4 === 2 ? 14 : 32;
            return [radius * Math.cos(angle), height + radius * Math.sin(angle)];
          }), colour, "flower-bloom");
        }
      }
      if (!groundHidden && !lookingFromBelow) {
        if (iso || plan) {
          face(grade, "#c5dda6", { class: "ground-plane" });
          face(roofFootprint, "#739c58", { class: "roof-ground-projection" });
          if (iso) propertyLine([gradeLeft, propertyY, groundLevel], [gradeRight, propertyY, groundLevel]);
        } else {
          if (front) line(frontAt(frontGradeLeft, groundLevel), frontAt(frontGradeRight, groundLevel), "ground-line");
          else line([0, 0, groundLevel], [0, sideGradeEnd, groundLevel], "ground-line");
          line(roofFootprint[0], roofFootprint[front ? 1 : 3], "roof-ground-projection-edge");
        }
      }
      if (plan) {
        face(
          [
            ground(gradeLeft, topHedgeCentre - hedgeHalfDepth),
            ground(gradeRight, topHedgeCentre - hedgeHalfDepth),
            ground(gradeRight, topHedgeCentre + hedgeHalfDepth),
            ground(gradeLeft, topHedgeCentre + hedgeHalfDepth)
          ],
          "#617c4d",
          { class: "face hedge-plan" }
        );
        const houseFace = housePlanRecession;
        const entryVisible = !houseHidden && entryRight > planA && entryLeft < planB && planA < planB;
        const wallSpans = houseHidden ? [] : entryVisible ? [[planA, Math.min(planB, entryLeft)], [Math.max(planA, entryRight), planB]] : [[planA, planB]];
        face(slab, "#f8f6e8", { class: "slab-plan" });
        for (const [a, b] of [[ground(0, 0), ground(0, L)], [ground(0, L), ground(W, L)], [ground(W, L), ground(W, 0)]]) {
          line(a, b, "slab-plan-edge");
        }
        const rearSpans = entryVisible ? [[0, Math.max(0, Math.min(W, entryLeft))], [Math.max(0, Math.min(W, entryRight)), W]] : [[0, W]];
        for (const [start, end] of rearSpans) {
          if (start < end) line(ground(start, 0), ground(end, 0), "slab-plan-edge", { "data-edge": "rear" });
        }
        for (const [start, end] of wallSpans) {
          if (start < end) face([
            ground(start, -T),
            ground(end, -T),
            ground(end, houseFace),
            ground(start, houseFace)
          ], houseColor, { class: "face house-plan" });
        }
        for (const [kind, inner, outer2, colour] of [
          ["base", houseBoardThickness, 2 * houseBoardThickness, "hsl(var(--cladding-hue) 65% 82%)"],
          ["cover", 0, houseBoardThickness, "hsl(var(--cladding-hue) 75% 91%)"],
          ["gap", houseBoardThickness, 2 * houseBoardThickness, "#000"]
        ]) {
          const boards = kind === "gap" ? houseBoards.base.slice(1).map(([a], i) => [houseBoards.base[i][1], a]) : houseBoards[kind];
          const spans = !stripFacade ? kind === "gap" ? [] : wallSpans : kind === "cover" ? wallSpans.flatMap(([a, b]) => [[a, Math.min(b, stripped.start)], [Math.max(a, stripped.end), b]]) : kind === "gap" ? wallSpans.map(([a, b]) => [Math.max(a, stripped.start), Math.min(b, stripped.end)]) : wallSpans;
          for (const [a, b] of boards) {
            for (const [start, end] of spans) {
              const left = Math.max(start, a), right = Math.min(end, b);
              if (left < right) face(
                [
                  ground(left, houseFace - inner),
                  ground(right, houseFace - inner),
                  ground(right, houseFace - outer2),
                  ground(left, houseFace - outer2)
                ],
                colour,
                { class: "house-cladding-plan", "data-house-layer": kind }
              );
            }
          }
        }
        if (entryVisible) drawHouseEntry();
        if (groundHidden) drawPiers();
        if (groundHidden && (roofTiles || roofFraming)) face(roof, "none", { style: `stroke:${roofPaint}`, "stroke-dasharray": "7 5" });
        planWall((u, d) => ground(d, u), L - T, door, "door");
        planWall((u, d) => ground(W - d, u), L - T, windows.right, "right");
        planWall((u, d) => ground(u, L - d), W, windows.front, "front");
        drawEntryStep();
        if (roofFraming && !roofTiles) {
          drawFrontBearingCap();
          drawRafters();
        }
        shapes.push(["door-leaf", []]);
        if (!houseHidden && planA < planB && !entryVisible) note(ground((planA + planB) / 2, (houseFace - T) / 2), "Existing house", -7);
      } else {
        if (!houseHidden) {
          if (iso) drawHouseEntry();
          if (behindHouse) drawRearHouseWall();
          else if (iso || front) drawHouseFacade();
        }
        if (groundHidden && !underground) drawPiers();
        if (iso) {
          if (!lookingFromBelow) face(slab, "#cbd0cc", { class: "face slab-top" });
          drawWall(sideSection("right"), L, wallTop, windows.right, "right");
        }
        if (iso || front) {
          if (!iso || camera[1] >= 0 || lookingFromBelow) foundation(frontAt, W, "#aab4aa");
          if (iso && (camera[1] < 0 || lookingFromBelow)) foundation((x, z) => [x, 0, z], W, "#aab4aa");
          drawWall(frontSection, W, frontTop, windows.front, "front");
          if (front) {
            const baseline = groundHidden ? pierColumns.length ? footingBase : slabBase : groundLevel;
            dimension2(frontAt(0, baseline), frontAt(W, baseline), [0, 38], mm3(W));
          }
        }
        if (iso || !front) {
          if (!iso && !houseHidden) {
            if (houseBaseHeight > 0) {
              line(
                [0, 0, groundLevel],
                [0, 0, houseBaseTop],
                "house-concrete-base",
                { stroke: houseBaseColor, "stroke-width": 2.5 }
              );
              if (houseBaseRecession > 0) {
                line(
                  [0, 0, groundLevel],
                  [0, housePlanRecession, groundLevel],
                  "house-concrete-base",
                  { stroke: houseBaseColor, "stroke-width": 2.5 }
                );
                line(
                  [0, 0, houseBaseTop],
                  [0, housePlanRecession, houseBaseTop],
                  "house-base-reveal",
                  { stroke: "#858b81", "stroke-width": 1.7 }
                );
              }
            }
            line(
              [0, housePlanRecession, houseBaseTop],
              [0, housePlanRecession, houseWallHeight],
              "face",
              { style: "stroke:#778a7b;stroke-width:1.7;stroke-dasharray:5 4" }
            );
            note([0, housePlanRecession, houseWallHeight], "Existing house", -9);
          }
          foundation(sideAt(iso ? camera[0] >= 0 ? W : 0 : side === "right" ? W : 0), L, "#8e9b92");
          if (lookingFromBelow) foundation(sideAt(camera[0] >= 0 ? 0 : W), L, "#8e9b92");
          drawWall(sideSection(side), L, wallTop, side === "left" ? door : windows.right, side === "left" ? "door" : "right");
        }
        if (sideElevation) drawSideWallBasementJunction(side);
        drawEntryStep();
        if (doorVisible) shapes.push(["door-leaf", []]);
        drawRoofAssembly();
        if (roofFrontEdge) drawRafterTails();
        if (roofSideEdge && !iso) drawBargeboards(true);
        if (roofTiles) {
          if (iso || front) face(roof, roofPaint, { class: "face roof-covering" });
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
        if (front) dimension2(frontAt(0, 0), frontAt(0, H), [-43, 0], mm3(H));
      }
      if (sideElevation) {
        propertyLine([0, propertyY, groundLevel], [0, propertyY, groundLevel + Math.max(2e3, hedgeHeight + 250)]);
      } else if (front || plan && !groundHidden) {
        propertyLine([roofLeft - gradeMargin, propertyY, groundLevel], [roofRight + gradeMargin, propertyY, groundLevel]);
      }
      const bounds2 = [...shapes.flatMap(([, points]) => points), ...roof];
      if (iso) bounds2.push([0, 0, slabBase], [W, 0, slabBase], [W, L, slabBase], [0, L, slabBase]);
      if (iso || plan) bounds2.push(...grade);
      else if (front) bounds2.push(frontAt(frontGradeLeft, groundLevel), frontAt(frontGradeRight, groundLevel));
      else bounds2.push([0, sideGradeEnd, groundLevel]);
      if (!plan && pierColumns.length) bounds2.push([0, 0, footingBase], [W, L, footingBase], [0, L, footingBase]);
      if (doorVisible) {
        for (let i = 0; i <= 24; i++) {
          for (const distance of [0, doorWidth]) for (const depth of [0, doorThickness]) {
            for (const height of [0, doorHeight]) bounds2.push(doorPoint(i * Math.PI / 48, distance, depth, height));
          }
        }
      }
      const defaultRaw = ([x, y, z]) => [0.866 * (x + y), 0.33 * (y - x) - z];
      const fitBounds = iso ? [
        ...grade,
        ...roof,
        [houseA, housePlanRecession, houseWallHeight],
        [houseB, housePlanRecession, houseWallHeight],
        [0, 0, footingBase],
        [W, L, footingBase]
      ] : bounds2;
      const unscaled = fitBounds.map(iso ? defaultRaw : raw);
      const xs = unscaled.map(([x]) => x), ys = unscaled.map(([, y]) => y);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      const fitCentre = iso ? defaultRaw(cameraTarget) : [(minX + maxX) / 2, (minY + maxY) / 2];
      const scale = iso ? Math.min(
        310 / Math.max(1, Math.abs(minX - fitCentre[0]), Math.abs(maxX - fitCentre[0])),
        187.5 / Math.max(1, Math.abs(minY - fitCentre[1]), Math.abs(maxY - fitCentre[1]))
      ) : Math.min(620 / Math.max(1, maxX - minX), 375 / Math.max(1, maxY - minY));
      const projectedCentre = iso ? raw(cameraTarget) : fitCentre;
      const project = (point) => {
        const [x, y] = raw(point);
        return [410 + (x - projectedCentre[0]) * scale, 246 + (y - projectedCentre[1]) * scale];
      };
      const facePoints = iso ? /* @__PURE__ */ new WeakMap() : null;
      if (iso) {
        projectOrbitFocus = (point) => orbitProjection(cameraAngle)(subtract(point, cameraTarget)).map((value) => value * scale);
        pickOrbitFocus = () => {
          const x = ((viewCentre.x - zoomX - panX) / zoom - 410) / scale / (0.866 * Math.SQRT2);
          const y = ((viewCentre.y - zoomY - panY) / zoom - 246) / scale * Math.cos(defaultCamera.elevation);
          const origin = [
            cameraTarget[0] + x * cosA - y * sinE * sinA,
            cameraTarget[1] + x * sinA + y * sinE * cosA,
            cameraTarget[2] - y * cosE
          ];
          const point = new DOMPoint((viewCentre.x - zoomX - panX) / zoom, (viewCentre.y - zoomY - panY) / zoom);
          for (const polygon of [...layer.querySelectorAll("polygon")].reverse()) {
            const points = facePoints.get(polygon);
            if (!points || !polygon.isPointInFill(point)) continue;
            const normal = plane(points);
            if (!normal) continue;
            const incidence = dot2(normal, camera);
            if (Math.abs(incidence) <= epsilon2) continue;
            const distance = dot2(normal, subtract(points[0], origin)) / incidence;
            return origin.map((value, i) => value + distance * camera[i]);
          }
          return origin;
        };
      }
      const ns = "http://www.w3.org/2000/svg";
      const group = document.createDocumentFragment();
      const layer = document.createElementNS(ns, "g");
      layer.setAttribute("class", "drawing-layer");
      function node(tag, attrs, text, parent = layer) {
        const el = document.createElementNS(ns, tag);
        for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
        if (text !== void 0) el.textContent = text;
        parent.append(el);
        return el;
      }
      function stroke(a, b, attrs, parent = layer) {
        node("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...attrs }, void 0, parent);
      }
      function measurementSpecs(section2) {
        if (houseHidden && section2?.startsWith("house")) return [];
        const m = (key, label, a, b, visible2 = true, value = latest[key], gap = [0, -12]) => ({ key, label, a, b, visible: visible2, value, gap, vertical: a[2] !== b[2] && a[0] === b[0] && a[1] === b[1] });
        const left = view === "left", right = view === "right";
        const onFacade = iso || front;
        const x = pierColumns[0], y = pierRows[pierRows.length - 1];
        switch (section2) {
          case "slab":
            return [
              m("width", "Slab width", [0, L, 0], [W, L, 0], iso || front || plan, W, [0, 16]),
              m("length", "Slab length", [0, 0, 0], [0, L, 0], !front, L, plan ? [-15, 0] : [0, 28]),
              m("slabHeight", "Slab height", [0, L, groundLevel], [0, L, 0], !plan, slabHeight, [-16, 0]),
              m("slabDepth", "Slab depth", [0, L, groundLevel], [0, L, slabBase], !plan, slabDepth, [16, 0]),
              m("drip", "Drip", [W, L, 0], [W, L, -drip], !plan, drip, [16, 0])
            ];
          case "footings":
            return !pierColumns.length ? [] : [
              m(
                "footingDiameter",
                "Pier diameter",
                front || plan ? [x - pierRadius, y, slabBase] : [x, y - pierRadius, slabBase],
                front || plan ? [x + pierRadius, y, slabBase] : [x, y + pierRadius, slabBase],
                groundHidden
              ),
              m("footingDepth", "Pier depth", [x, y, footingBase], [x, y, slabBase], groundHidden && !plan, footingDepth, [-12, 0])
            ];
          case "door":
            return [
              m("doorWidth", "Door width", [0, door.start, 0], [0, door.end, 0], doorVisible),
              m("doorHeight", "Door height", [0, door.start, 0], [0, door.start, door.top], iso || left, doorHeight, [-14, 0]),
              m("doorThickness", "Leaf thickness", [0, hingeY, door.top], [doorThickness, hingeY, door.top], plan || iso, doorThickness),
              m("offset", "Offset from house", [0, housePlanRecession, 0], [0, door.start, 0], doorVisible, offset, [0, 12]),
              m(
                "trimWidth",
                "Trim width",
                [0, door.start - latest.trimWidth, door.top / 2],
                [0, door.start, door.top / 2],
                visible("trim") && (iso || left) && latest.trimWidth <= door.start
              )
            ];
          case "front":
          case "right": {
            const w = windows[section2], isFront = section2 === "front";
            const at = isFront ? frontAt : sideAt(W);
            const usable = isFront ? onFacade : right;
            return [
              m(section2 + "Width", "Window width", at(w.start, w.top), at(w.end, w.top), usable || plan),
              m(section2 + "Height", "Window height", at(w.start, w.bottom), at(w.start, w.top), usable, void 0, [-14, 0]),
              m(section2 + "Bottom", "Bottom clearance", at(w.end, 0), at(w.end, w.bottom), usable, w.bottom, [12, 0]),
              m(section2 + "Left", "Left clearance", at(isFront ? T : L - T, w.bottom), at(isFront ? w.start : w.end, w.bottom), usable || plan, latest[section2 + "Left"], [0, 12]),
              m(
                "trimWidth",
                "Trim width",
                at(w.start - latest.trimWidth, (w.bottom + w.top) / 2),
                at(w.start, (w.bottom + w.top) / 2),
                visible("trim") && usable && latest.trimWidth <= w.start
              )
            ];
          }
          case "trims":
            return measurementSpecs(left ? "door" : right ? "right" : "front").filter((spec) => spec.key === "trimWidth");
          case "walls": {
            return [
              m("frontWallHeight", "Front wall height", [0, L, 0], [0, L, H], !plan, H, [-25, 0])
            ];
          }
          case "studs": {
            const w = windows.front;
            const posts = wallPosts2(0, W, w).filter(([a, b]) => a < w.start || b > w.end);
            const pair = posts.findIndex(([a, b], i) => i > 0 && Math.abs((a + b - posts[i - 1][0] - posts[i - 1][1]) / 2 - studSpacing) < 1e-3);
            const centre2 = ([a, b]) => (a + b) / 2;
            const p = posts[0] || [0, studWidth], z = H * 0.4;
            const exposed = visible("studs") && (plan || onFacade && !["cover", "base", "wind", "exterior"].some(visible));
            const at = (u, z2) => frontSection(u, bands.studs[0], z2);
            return [
              m(
                "studSpacing",
                "Stud centres",
                at(pair > 0 ? centre2(posts[pair - 1]) : 0, z),
                at(pair > 0 ? centre2(posts[pair]) : studSpacing, z),
                exposed && pair > 0
              ),
              m("studWidth", "Stud width", at(p[0], z), at(p[1], z), exposed && p[1] - p[0] === studWidth),
              m("studDepth", "Stud depth", at(p[0], z), frontSection(p[0], bands.studs[1], z), exposed && !front)
            ];
          }
          case "roof":
            return [
              { key: "pitch", label: "Roof pitch", value: pitch, angle: true },
              m("frontOverhang", "Front overhang", [0, L, E + roofDepth], [0, L + F, E + roofDepth], !front),
              m("doorSideOverhang", "Door-side overhang", [0, L, E + roofDepth], [roofLeft, L, E + roofDepth], onFacade || plan),
              m("rightOverhang", "Right side overhang", [W, L, E + roofDepth], [roofRight, L, E + roofDepth], onFacade || plan),
              m("rightOverhang", "Opposite overhang", [W, L, E + roofDepth], [roofRight, L, E + roofDepth], onFacade || plan, rightOverhang),
              m(
                "flashingHeight",
                "Standing flashing height",
                [roofLeft, housePlanRecession, flashing.bottom],
                [roofLeft, housePlanRecession, flashing.top],
                roofTiles && !plan,
                latest.flashingHeight,
                [-12, 0]
              )
            ];
          case "roofTiles": {
            const y2 = L + F, x2 = roofLeft, z = E + roofDepth;
            return [
              m("tileWidth", "Tile covering width", [x2, y2, z], [x2 + tileWidth, y2, z], roofTiles && material === "tiles" && onFacade && tileWidth <= roofWidth),
              m("tileLength", "Exposed tile length", [x2, y2, z], [x2, y2 - tileRun, z + slope * tileRun], roofTiles && material === "tiles" && (iso || left || right) && tileRun <= y2 - housePlanRecession),
              m(
                "tileRise",
                "Profile rise",
                [x2 + tileWidth / (2 * tileSystems[tileWidth].waves), y2, z],
                [x2 + tileWidth / (2 * tileSystems[tileWidth].waves), y2, z + tileRise],
                roofTiles && material === "tiles" && !plan && tileWidth / 2 <= roofWidth,
                tileRise,
                [8, 0]
              )
            ];
          }
          case "rafters": {
            const [a, b] = frame.rafters.filter(({ kind }) => kind !== "fly-rafter");
            const c = a.x + rafterWidth / 2, d = b.x + rafterWidth / 2, z = E + assembly.rafters;
            const visible2 = roofFraming && (onFacade || plan);
            const perpendicular = rafterDepth / Math.hypot(1, slope);
            const startY = (housePlanRecession + L + F) / 2, startZ = wallTop(startY);
            return [
              m("rafterSpacing", "Main rafter centres", [c, L + F, z], [d, L + F, z], visible2, d - c),
              m("rafterWidth", "Rafter width", [roofLeft, L + F, z], [roofLeft + rafterWidth, L + F, z], visible2),
              m(
                "rafterDepth",
                "Rafter depth",
                [roofLeft, startY, startZ],
                [roofLeft, startY + slope * perpendicular, startZ + perpendicular],
                roofFraming && (left || right),
                rafterDepth
              )
            ];
          }
          case "housePosition":
            return [
              m(
                "slabOriginOffset",
                "Origin to slab left edge",
                houseAt(-slabOriginOffset, slabBase),
                houseAt(0, slabBase),
                onFacade,
                slabOriginOffset,
                [0, 20]
              )
            ];
          case "houseWall":
            return [
              m(
                "houseWallLeft",
                "Wall left edge from origin",
                houseAt(-slabOriginOffset, slabBase),
                houseAt(houseA, slabBase),
                onFacade,
                latest.houseWallLeft,
                [0, 20]
              ),
              m("houseWallWidth", "House wall width", houseAt(houseA, houseWallHeight), houseAt(houseB, houseWallHeight), onFacade),
              m("houseWallHeight", "House wall height", houseAt(houseB, groundLevel), houseAt(houseB, houseWallHeight), onFacade, houseHeightAboveGround, [15, 0]),
              m(
                "houseBaseHeight",
                "Concrete base height",
                houseBaseAt(houseA, groundLevel),
                houseBaseAt(houseA, houseBaseTop),
                onFacade,
                houseBaseHeight,
                [-15, 0]
              ),
              m(
                "houseBaseBoardWidth",
                "House base-board width",
                ...houseBoards.base[0].map((x2) => houseAt(x2, houseBaseTop)),
                onFacade
              ),
              m(
                "houseCoverBoardWidth",
                "House cover-board width",
                ...houseBoards.cover[0].map((x2) => houseAt(x2, houseBaseTop)),
                onFacade
              )
            ];
          case "houseEntry": {
            const centre2 = houseEntryOffset - slabOriginOffset;
            const left2 = centre2 - houseEntryWidth / 2, right2 = centre2 + houseEntryWidth / 2;
            const face2 = housePlanRecession;
            return [
              m("houseEntryWidth", "Entry width", ground(left2, face2 - houseEntryDepth), ground(right2, face2 - houseEntryDepth), plan),
              m("houseEntryDepth", "Entry depth", ground(left2, face2), ground(left2, face2 - houseEntryDepth), plan, houseEntryDepth, [-15, 0]),
              m("houseEntryOffset", "Entry centre from origin", ground(-slabOriginOffset, face2), ground(centre2, face2), plan)
            ];
          }
          case "hedge":
            return [
              m(
                "hedgeDistance",
                "Distance from house",
                [0, housePlanRecession, groundLevel],
                [0, topHedgeCentre, groundLevel],
                sideElevation || plan,
                hedgeDistance,
                plan ? [-15, 0] : [0, 17]
              ),
              m(
                "hedgeHeight",
                "Hedge height",
                [0, topHedgeCentre, groundLevel],
                [0, topHedgeCentre, groundLevel + hedgeHeight],
                sideElevation,
                hedgeHeight,
                side === "left" ? [20, 0] : [-20, 0]
              )
            ];
          case "propertyLine":
            return [
              m(
                "propertyLineDistance",
                "Property line from house",
                [0, housePlanRecession, groundLevel],
                [0, propertyY, groundLevel],
                sideElevation || plan,
                propertyLineDistance,
                plan ? [-15, 0] : [0, 17]
              )
            ];
          default: {
            const windowReference = latest.houseLeftWidth - slabOriginOffset;
            const basement = basementOpenings.find((w2) => w2.key === section2);
            if (basement) {
              const sill = groundLevel + basement.sill, head = groundLevel + basement.head;
              return [
                m(section2 + "Width", "Window width", houseBaseAt(basement.left, head), houseBaseAt(basement.right, head), onFacade),
                m(section2 + "Height", "Window height", houseBaseAt(basement.left, sill), houseBaseAt(basement.left, head), onFacade, void 0, [-12, 0]),
                m(section2 + "Offset", "Left edge from window reference", houseBaseAt(windowReference, sill), houseBaseAt(basement.left, sill), onFacade, void 0, [0, 13]),
                m(section2 + "Sill", "Sill height", houseBaseAt(basement.right, groundLevel), houseBaseAt(basement.right, sill), onFacade, void 0, [13, 0])
              ];
            }
            const w = houseOpenings.find((w2) => w2.key === section2);
            if (!w) return [];
            const offsetKey = section2 === "houseRight" ? "houseWindowGap" : section2 + "Offset";
            return [
              m(section2 + "Width", "Window width", houseAt(w.left, w.head), houseAt(w.right, w.head), onFacade),
              m(section2 + "Height", "Window height", houseAt(w.left, w.sill), houseAt(w.left, w.head), onFacade, void 0, [-12, 0]),
              ...section2 !== "houseLeft" ? [m(
                offsetKey,
                "Left edge from window reference",
                houseAt(windowReference, w.sill),
                houseAt(w.left, w.sill),
                onFacade,
                void 0,
                [0, 13]
              )] : [],
              m(section2 + "Sill", "Sill height", houseAt(w.right, groundLevel), houseAt(w.right, w.sill), onFacade, void 0, [13, 0])
            ];
          }
        }
      }
      function drawMeasurements() {
        svg.querySelector(".measurement-guides")?.remove();
        if (!guideTimer) return;
        const specs = measurementSpecs(guideSection).filter((spec) => !guideField || spec.key === guideField);
        if (!specs.length) return;
        const overlay = node("g", { class: "measurement-guides", "aria-hidden": "true" }, void 0, svg);
        const guide = (tag, attrs, text) => node(tag, attrs, text, overlay);
        const panel2 = { x: 12, y: 12, width: 222, height: 32 + specs.length * 24, rx: 8 };
        function guidePath(d, opacity = 1) {
          guide("path", { class: "guide-halo", d, opacity });
          guide("path", { class: "guide-arrow", d, opacity });
        }
        function arrow([x, y], [u, v]) {
          const n2 = Math.hypot(u - x, v - y);
          const dx = (u - x) / n2, dy = (v - y) / n2;
          const tip = (a, b, dir) => `M${a + dx * dir * 5 - dy * 3},${b + dy * dir * 5 + dx * 3} L${a},${b} L${a + dx * dir * 5 + dy * 3},${b + dy * dir * 5 - dx * 3}`;
          guidePath(`M${x},${y} L${u},${v} ${tip(x, y, 1)} ${tip(u, v, -1)}`);
        }
        function badge(x, y, i) {
          guide("circle", { cx: x, cy: y, r: 8, class: "guide-badge" });
          guide("text", { x, y, class: "guide-number" }, i + 1);
        }
        const rows = specs.map((spec, i) => {
          if (!spec.visible) return { spec, i, inset: true };
          const zoomPoint = ([x, y]) => [x * zoom + zoomX + panX, y * zoom + zoomY + panY];
          const a = zoomPoint(project(spec.a)), b = zoomPoint(project(spec.b));
          const p = a.map((v, j) => v + spec.gap[j]), q = b.map((v, j) => v + spec.gap[j]);
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const overlapsPanel = Math.min(p[0], q[0]) - 9 < panel2.x + panel2.width && Math.min(p[1], q[1]) - 9 < panel2.y + panel2.height;
          if (d < 17 || overlapsPanel || [p, q].some(([x, y]) => x < 12 || x > 808 || y < 12 || y > 513)) return { spec, i, inset: true };
          guidePath(`M${a.join(",")} L${p.join(",")} M${b.join(",")} L${q.join(",")}`, 0.45);
          arrow(p, q);
          badge((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, i);
          return { spec, i, inset: false };
        });
        guide("rect", { ...panel2, class: "guide-panel" });
        guide("text", { x: 25, y: 33, class: "guide-key guide-title" }, rows.some((row) => row.inset) ? "Measurements \xB7 inset as needed" : "Measurements");
        rows.forEach(({ spec, i, inset }) => {
          const y = 53 + i * 24;
          if (!inset) badge(30, y - 4, i);
          else if (spec.angle) {
            guidePath(`M18,${y + 4} H47 M18,${y + 4} L44,${y - 11} M31,${y + 4} A13,13 0 0 0 29,${y - 3}`);
          } else if (spec.value === 0) {
            guide("circle", { cx: 32, cy: y - 4, r: 3, class: "guide-badge" });
          } else if (spec.vertical || spec.key === "rafterDepth") arrow([32, y - 12], [32, y + 4]);
          else arrow([20, y - 4], [44, y - 4]);
          guide("text", { x: 54, y, class: "guide-key" }, `${spec.label}: ${spec.angle ? `${fmt(spec.value)}\xB0` : mm3(spec.value)}`);
        });
      }
      function drawDoorLeaf() {
        if (plan) {
          const path = swingArc.map((p, i) => `${i ? "L" : "M"}${project(p).join(",")}`).join(" ");
          node("path", { d: path, fill: "none", stroke: "#9a693c", "stroke-dasharray": "4 4" });
        }
        const leafAttrs = {
          class: "door-leaf",
          opacity: timberOnly && !plan ? ".5" : "1",
          "data-thickness": doorThickness,
          "data-door-window": doorWindow.value
        };
        const leaf = iso ? null : node("g", leafAttrs);
        const w = doorWidth, h = doorHeight, d = doorThickness;
        const surfaces = [
          { name: "outer", normal: [0, -1, 0], points: [[0, 0, 0], [w, 0, 0], [w, 0, h], [0, 0, h]], colour: "#f5ead7", depth: 0 },
          { name: "inner", normal: [0, 1, 0], points: [[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]], colour: "#e7d8bd", depth: d },
          { name: "hinge", normal: [-1, 0, 0], points: [[0, 0, 0], [0, d, 0], [0, d, h], [0, 0, h]], colour: "#365b4b" },
          { name: "latch", normal: [1, 0, 0], points: [[w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]], colour: "#294c3d" },
          { name: "top", normal: [0, 0, 1], points: [[0, 0, h], [w, 0, h], [w, d, h], [0, d, h]], colour: "#64816d" },
          { name: "bottom", normal: [0, 0, -1], points: [[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0]], colour: "#294c3d" }
        ];
        const inset = Math.min(42, w * 0.15, h * 0.12);
        for (const surface of surfaces) {
          const polygon = (points, fill, part) => ({
            points,
            attrs: {
              fill,
              class: "face",
              "vector-effect": "non-scaling-stroke",
              "data-door-face": surface.name,
              ...part && { "data-door-part": part }
            }
          });
          surface.parts = [polygon(surface.points, surface.colour)];
          if (surface.depth === void 0) continue;
          const rect = (a, b, low, high, fill, part) => polygon([
            [a, surface.depth, low],
            [b, surface.depth, low],
            [b, surface.depth, high],
            [a, surface.depth, high]
          ], fill, part);
          surface.parts.push(rect(inset, w - inset, inset, h - inset, "#3d6052"));
          const rim = 22;
          if (doorWindow.value === "half-circle") {
            const centre2 = w / 2, radius = w * 0.3, base = h * 0.85 - radius;
            const arch = (r, apron = 0) => [
              ...Array.from({ length: 25 }, (_, i) => [
                centre2 + r * Math.cos(i * Math.PI / 24),
                surface.depth,
                base + r * Math.sin(i * Math.PI / 24)
              ]),
              ...apron ? [[centre2 - r, surface.depth, base - apron], [centre2 + r, surface.depth, base - apron]] : []
            ];
            surface.parts.push(
              polygon(arch(radius + rim, rim), surface.colour, "glazing-frame"),
              polygon(arch(radius), glassColor, "glass")
            );
            const half = 6, reach = Math.sqrt(radius * radius - half * half);
            for (const angle of [Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4]) {
              const sin = Math.sin(angle), cos = Math.cos(angle);
              surface.parts.push(polygon([
                [centre2 - half / sin, surface.depth, base],
                [centre2 + half / sin, surface.depth, base],
                [centre2 + cos * reach + sin * half, surface.depth, base + sin * reach - cos * half],
                [centre2 + cos * reach - sin * half, surface.depth, base + sin * reach + cos * half]
              ], surface.colour, "muntin"));
            }
          } else if (doorWindow.value !== "none") {
            const narrow = doorWindow.value === "vertical";
            const a = w * (narrow ? 0.66 : 0.2), b = w * (narrow ? 0.82 : 0.8);
            const low = h * (narrow ? 0.52 : 0.5), high = h * 0.85;
            surface.parts.push(
              rect(a - rim, b + rim, low - rim, high + rim, surface.colour, "glazing-frame"),
              rect(a, b, low, high, glassColor, "glass")
            );
          }
          surface.parts.push(rect(w * 0.76, w * 0.87, h * 0.425, h * 0.435, "#edf8f7", "handle"));
        }
        const eye = plan ? [0, 0, 1] : iso ? camera : [-1, 0, 0];
        const tree = depthTree(iso ? [...scene, ...doorTrimFaces] : doorTrimFaces, eye);
        const parent = iso ? geometry : leaf;
        visitDepthTree(tree, [], eye, (part) => {
          const previous = parent.lastChild;
          drawShape(part.tag || "polygon", part.points, part.attrs, part.original, parent);
          part.anchor = previous ? previous.nextSibling : parent.firstChild;
        });
        let doorGroups = [];
        paintDoor = () => {
          const sin = Math.sin(doorAngle), cos = Math.cos(doorAngle), direction = rtl ? -1 : 1;
          const polygons = [];
          for (const surface of surfaces) {
            const [u, d2, z] = surface.normal;
            const normal = [-sin * u + cos * d2, direction * (cos * u + sin * d2), z];
            if (dot2(normal, eye) <= epsilon2) continue;
            for (const part of surface.parts) {
              const points = part.points.map(([u2, d3, z2]) => doorPoint(doorAngle, u2, d3, z2));
              polygons.push({ points, original: points, normal, offset: dot2(normal, points[0]), attrs: part.attrs, door: true });
            }
          }
          for (const group2 of doorGroups) group2.remove();
          doorGroups = [];
          let doorGroup;
          visitDepthTree(tree, polygons, eye, (part) => {
            if (part.door) {
              if (!doorGroup) {
                doorGroup = node("g", iso ? leafAttrs : {}, void 0, parent);
                doorGroups.push(doorGroup);
              }
              drawShape("polygon", part.points, part.attrs, part.original, doorGroup);
            } else if (doorGroup && part.anchor) {
              parent.insertBefore(doorGroup, part.anchor);
              doorGroup = void 0;
            }
          });
          if (zoom !== 1 && parent.isConnected) doorGroups.forEach(preserveZoomStrokes);
        };
        paintDoor();
      }
      function drawShape(tag, points, attrs, original, parent = layer) {
        const polygon = points.map(project);
        const coords = polygon.map((p) => p.join(",")).join(" ");
        if (tag === "line") {
          stroke(...polygon, attrs, parent);
          return;
        }
        function polygonNode(style) {
          const element = node(tag, { points: coords, ...attrs, ...style }, void 0, parent);
          if (facePoints && attrs.fill !== "none") facePoints.set(element, original ?? points);
        }
        if (!original || points === original) {
          polygonNode();
          return;
        }
        if (attrs.fill !== "none") polygonNode({ style: `${attrs.style || ""};stroke:none` });
        if (attrs.style === "stroke:none" || attrs.class.includes("cladding-facet") || attrs.class.includes("tile-facet")) return;
        const edges = original.map((p, i) => [p, subtract(original[(i + 1) % original.length], p)]);
        for (let i = 0; i < points.length; i++) {
          const j = (i + 1) % points.length;
          const onEdge = edges.some(([p, d]) => {
            const tolerance2 = epsilon2 * Math.hypot(...d);
            return tolerance2 > 0 && [points[i], points[j]].every((q) => Math.hypot(...cross(subtract(q, p), d)) <= tolerance2);
          });
          if (onEdge) stroke(polygon[i], polygon[j], attrs, parent);
        }
      }
      const names = { "3d": "3D porch sketch", front: "Front elevation", left: "Left elevation", right: "Right elevation", plan: "Top view" };
      node("title", { id: "drawing-title" }, timberOnly ? `${names[view]} \u2014 wall timber` : names[view], group);
      paintDoor = void 0;
      doorButton.disabled = !doorVisible;
      doorButton.title = doorVisible ? "Preview the outward door swing" : "Available in 3D, Left, and Top view";
      const scene = [];
      const geometry = iso ? node("g", { class: "scene-geometry" }) : null;
      for (const [tag, points, attrs] of shapes) {
        if (!iso) {
          if (tag === "door-leaf") drawDoorLeaf();
          else drawShape(tag, points, attrs);
          continue;
        }
        if (tag === "door-leaf") continue;
        if (tag === "polygon") {
          const normal = plane(points);
          if (!normal) continue;
          const offset2 = dot2(normal, points[0]);
          const faces = points.every((p) => Math.abs(dot2(normal, p) - offset2) <= epsilon2) ? [points] : points.slice(2).map((p, i) => [points[0], points[i + 1], p]);
          for (const piece of faces) {
            const n2 = piece === points ? normal : plane(piece);
            if (!n2) continue;
            let area = 0;
            for (let i = 1; i < piece.length - 1; i++) {
              area += dot2(n2, cross(subtract(piece[i], piece[0]), subtract(piece[i + 1], piece[0])));
            }
            scene.push({ tag, points: piece, original: points, attrs, normal: n2, area: Math.abs(area), offset: dot2(n2, piece[0]) });
          }
        } else {
          for (let i = 1; i < points.length; i++) {
            const a = points[i - 1], b = points[i], direction = subtract(b, a);
            const n2 = cross(direction, cross(camera, direction)), length = Math.hypot(...n2);
            if (length <= epsilon2) continue;
            const normal = n2.map((value) => value / length);
            scene.push({ tag: "line", points: [a, b], attrs, normal, offset: dot2(normal, a) });
          }
        }
      }
      if (iso) drawDoorLeaf();
      for (const { a, b, gap, text } of dims) {
        const p = project(a), q = project(b);
        const u = [p[0] + gap[0], p[1] + gap[1]], v = [q[0] + gap[0], q[1] + gap[1]];
        const attrs = { class: "dim" };
        stroke(p, u, attrs);
        stroke(q, v, attrs);
        stroke(u, v, attrs);
        for (const [x, y] of [u, v]) stroke([x - 4, y + 4], [x + 4, y - 4], attrs);
        node("text", {
          x: (u[0] + v[0]) / 2,
          y: (u[1] + v[1]) / 2 + (gap[0] ? 5 : 21),
          "text-anchor": gap[0] < 0 ? "end" : "middle",
          class: "dimension"
        }, text);
      }
      for (const { at, text, dy, anchor } of labels2) {
        const [x, y] = project(at);
        node("text", { x, y: y + dy, "text-anchor": anchor, class: "annotation" }, text);
      }
      group.append(layer);
      if (iso) {
        const axis = node("g", { "class": "camera-axes", "aria-hidden": "true" }, void 0, group);
        const origin = [765, 465];
        for (const [label, vector, colour] of [
          ["X", [-1, 0, 0], "#b04b44"],
          ["Y", [0, 1, 0], "#438653"],
          ["Z", [0, 0, 1], "#366ba4"]
        ]) {
          const [x, y] = raw(vector);
          const end = [origin[0] + x * 30, origin[1] + y * 30];
          stroke(origin, end, { stroke: colour, "stroke-width": 2.5 }, axis);
          node("text", {
            x: end[0],
            y: end[1] - 4,
            fill: colour,
            "text-anchor": "middle",
            "font-size": 13,
            "font-weight": "bold"
          }, label, axis);
        }
      }
      drawingLayer = layer;
      svg.dataset.orbit = String(iso);
      svg.replaceChildren(group);
      applyZoom();
      paintMeasurements = drawMeasurements;
      paintMeasurements();
      groundButton.textContent = groundHidden ? "Show ground" : "Hide ground";
      houseButton.textContent = houseHidden ? "Show house" : "Hide house";
      const framingNotes = [];
      if (visible("studs") && !visible("cover") && !visible("base")) framingNotes.push(`Studs: ${fmt(studWidth)} \xD7 ${mm3(studDepth)} at ${mm3(studSpacing)} centres.`);
      if (roofFraming && !roofTiles) framingNotes.push(`Main rafters: ${fmt(rafterWidth)} \xD7 ${mm3(rafterDepth)} at ${mm3(frame.mainSpacing)} centres (${mm3(rafterSpacing)} maximum).`);
      $("framing-summary").hidden = !framingNotes.length;
      $("framing-summary").textContent = [...framingNotes, "Framing is schematic; member sizes and spans are not structurally verified."].join(" ");
      if (persist && persistenceEnabled && settingsValid && parameterTimer === void 0) persistSettings();
    }
    form.addEventListener("toggle", () => {
      const focused = document.activeElement;
      if (fields[focused.id] === focused && focused.closest(".parameter-group")?.open && focused.closest(".parameter-section")?.open) return;
      const section2 = activeSection();
      if (section2 !== guideSection) {
        guideSection = section2;
        showMeasurements();
      }
    }, true);
    form.addEventListener("focusin", ({ target }) => {
      if (fields[target.id] === target) {
        guideSection = target.closest("tr[data-window]")?.dataset.window || activeSection();
        showMeasurements(target.id);
      }
    });
    function editParameter({ target }) {
      persistenceEnabled = true;
      if (target === doorHanding && doorOpen) setDoor(false, false);
      if (target === fields.studWidth || target === fields.rafterWidth) syncTimberSizes();
      if (target === fields.width) fitRightOverhang();
      if (target === fields.drip) syncSlabHeightMin();
      if (parameterTimer === void 0) parameterTimer = setTimeout(flushParameterUpdate, 500);
      if (fields[target.id] === target) showMeasurements(target.id, false);
    }
    form.addEventListener("input", editParameter);
    form.addEventListener("change", (event) => {
      if (event.target instanceof HTMLSelectElement) editParameter(event);
    });
    window.addEventListener("pagehide", flushParameterUpdate);
    form.addEventListener("submit", (event) => event.preventDefault());
    exportButton.addEventListener("click", () => {
      flushParameterUpdate();
      storageStatus.textContent = settingsValid ? downloadSettings(settingsSnapshot()) : "Correct the highlighted settings before exporting.";
    });
    const resetDialog = $("reset-dialog"), resetStatus = $("reset-status");
    let escapePresses = [];
    window.addEventListener("blur", () => {
      escapePresses = [];
    });
    document.addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.isComposing || event.key !== "Escape" || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
        escapePresses = [];
        return;
      }
      if (event.repeat) return;
      if (resetDialog.open) {
        event.preventDefault();
        resetDialog.close();
        return;
      }
      if (document.querySelector("dialog[open]")) {
        escapePresses = [];
        return;
      }
      escapePresses = escapePresses.filter((time) => event.timeStamp - time < 1e3);
      escapePresses.push(event.timeStamp);
      if (escapePresses.length !== 3) return;
      escapePresses = [];
      event.preventDefault();
      resetStatus.textContent = "";
      resetDialog.showModal();
    });
    $("cancel-reset").addEventListener("click", () => resetDialog.close());
    $("confirm-reset").addEventListener("click", () => {
      resetStatus.textContent = clearLocalConfiguration();
      if (resetStatus.textContent) return;
      clearTimeout(parameterTimer);
      parameterTimer = void 0;
      persistenceEnabled = false;
      window.location.reload();
    });
    const tabs = [...document.querySelectorAll("[data-view]")];
    function resetParameters() {
      for (const input of Object.values(fields)) input.value = input.dataset.initial;
      syncTimberSizes();
      fields.studDepth.value = fields.studDepth.dataset.initial;
      fields.rafterDepth.value = fields.rafterDepth.dataset.initial;
      trimColour.value = trimColour.defaultValue;
      for (const input of Object.values(windowMuntins)) input.value = [...input.options].find((option) => option.defaultSelected).value;
      for (const input of Object.values(houseWindowPresence)) input.checked = input.defaultChecked;
      footingLayout.value = [...footingLayout.options].find((option) => option.defaultSelected).value;
      for (const [key, , , checked = true] of wallLayers) wallVisibility[key] = checked;
      syncWallInputs();
      applyRoofPreset("tiles");
      roofMaterial.value = [...roofMaterial.options].find((option) => option.defaultSelected).value;
      roofFinish.value = [...roofFinish.options].find((option) => option.defaultSelected).value;
      groundHidden = false;
      houseHidden = false;
      cameraAngle = { ...defaultCamera };
      view = "3d";
      for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.view === view));
      clearTimeout(guideTimer);
      guideTimer = void 0;
      doorHanding.selectedIndex = 0;
      doorWindow.value = [...doorWindow.options].find((option) => option.defaultSelected).value;
      setDoor(false, false);
    }
    function fadePreviousView() {
      const stage = svg.parentElement;
      stage.querySelector(".camera-transition")?.remove();
      const previous = svg.cloneNode(true);
      previous.removeAttribute("id");
      previous.removeAttribute("tabindex");
      previous.setAttribute("aria-hidden", "true");
      previous.classList.add("camera-transition");
      for (const element of previous.querySelectorAll("[id]")) element.removeAttribute("id");
      stage.append(previous);
      const animation = previous.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-out" });
      animation.onfinish = () => previous.remove();
      animation.oncancel = () => previous.remove();
    }
    function selectView(target) {
      cancelAnimationFrame(cameraAnimation);
      pointer = void 0;
      orbitFocus = wheelGesture = void 0;
      clearTouch();
      const start = { ...cameraAngle };
      const desired = cameraViews[target];
      const delta = Math.atan2(Math.sin(desired.azimuth - start.azimuth), Math.cos(desired.azimuth - start.azimuth));
      const startZoom = zoom, startX = zoomX, startY = zoomY;
      const startPanX = panX, startPanY = panY;
      for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.view === target));
      const finish = (fade = false) => {
        if (fade && target !== "3d") fadePreviousView();
        cameraAngle = { ...desired };
        cameraTransition = false;
        view = target;
        zoom = 1;
        zoomX = zoomY = 0;
        panX = panY = 0;
        render();
      };
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finish();
        return;
      }
      if (!cameraTransition && view !== "3d") fadePreviousView();
      cameraTransition = true;
      let previousFrame, elapsed = 0;
      const animate = (now) => {
        if (previousFrame !== void 0) elapsed += Math.min(now - previousFrame, 75);
        previousFrame = now;
        const progress = Math.min(1, elapsed / 450);
        const ease = progress * progress * (3 - 2 * progress);
        cameraAngle = {
          azimuth: start.azimuth + delta * ease,
          elevation: start.elevation + (desired.elevation - start.elevation) * ease
        };
        zoom = startZoom + (1 - startZoom) * ease;
        zoomX = startX * (1 - ease);
        zoomY = startY * (1 - ease);
        panX = startPanX * (1 - ease);
        panY = startPanY * (1 - ease);
        if (progress === 1) finish(true);
        else {
          render(false);
          cameraAnimation = requestAnimationFrame(animate);
        }
      };
      cameraAnimation = requestAnimationFrame(animate);
    }
    function orbit(dx, dy) {
      wheelGesture = void 0;
      if (!orbitFocus && (zoom !== 1 || zoomX + panX || zoomY + panY)) orbitFocus = pickOrbitFocus();
      const before = orbitFocus && projectOrbitFocus(orbitFocus);
      cameraAngle.azimuth += dx * 0.01;
      cameraAngle.elevation = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, cameraAngle.elevation + dy * 0.01));
      if (before) {
        const after = projectOrbitFocus(orbitFocus);
        panX += (before[0] - after[0]) * zoom;
        panY += (before[1] - after[1]) * zoom;
      }
      render(false);
    }
    function pan(dx, dy) {
      orbitFocus = wheelGesture = void 0;
      panX += dx;
      panY += dy;
      applyDrawingTransform();
      paintMeasurements?.();
    }
    const clearTouch = trackTouchGestures(svg, {
      start: () => !cameraTransition && !pointer,
      drag(dx, dy) {
        if (view === "3d") orbit(dx, dy);
        else if (zoom > 1) {
          const matrix = svg.getScreenCTM();
          if (!matrix) return;
          const delta = new DOMPoint(dx, dy, 0, 0).matrixTransform(matrix.inverse());
          pan(delta.x, delta.y);
        }
      },
      pinch(before, after, factor) {
        const matrix = svg.getScreenCTM();
        if (!matrix) return;
        const inverse = matrix.inverse();
        const a = new DOMPoint(before.x, before.y).matrixTransform(inverse);
        const b = new DOMPoint(after.x, after.y).matrixTransform(inverse);
        const next = Math.max(1, Math.min(view === "3d" ? 12 : 4, zoom * factor));
        const ratio = next / zoom;
        orbitFocus = wheelGesture = void 0;
        zoomX = view !== "3d" && next === 1 ? 0 : b.x - (a.x - zoomX - panX) * ratio;
        zoomY = view !== "3d" && next === 1 ? 0 : b.y - (a.y - zoomY - panY) * ratio;
        panX = panY = 0;
        zoom = next;
        applyZoom();
        paintMeasurements?.();
      }
    });
    svg.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch" || view !== "3d" || cameraTransition || pointer || !event.isPrimary || event.button !== 0 && event.button !== 1) return;
      if (event.button === 1) event.preventDefault();
      pointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        pan: event.button === 1 || event.shiftKey
      };
      svg.setPointerCapture(event.pointerId);
    });
    svg.addEventListener("pointermove", (event) => {
      if (!pointer || event.pointerId !== pointer.id) return;
      const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!dx && !dy) return;
      if (pointer.pan) {
        const ctm = svg.getScreenCTM();
        if (!ctm) return;
        const inverse = ctm.inverse();
        const delta = new DOMPoint(dx, dy, 0, 0).matrixTransform(inverse);
        pan(delta.x, delta.y);
      } else orbit(dx, dy);
    });
    function endDrag(event) {
      if (!pointer || event.pointerId !== pointer.id) return;
      pointer = void 0;
    }
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", endDrag);
    svg.addEventListener("lostpointercapture", endDrag);
    svg.addEventListener("keydown", (event) => {
      if (view !== "3d" || cameraTransition || event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = {
        ArrowLeft: [-15, 0],
        ArrowRight: [15, 0],
        ArrowUp: [0, -15],
        ArrowDown: [0, 15]
      }[event.key];
      if (!direction) return;
      event.preventDefault();
      if (event.shiftKey) pan(...direction);
      else orbit(...direction);
    });
    svg.addEventListener("wheel", (event) => {
      if (cameraTransition || !event.deltaY || event.ctrlKey || event.metaKey || view !== "3d" && !event.altKey) return;
      event.preventDefault();
      const next = view === "3d" ? wheelZoom(event, zoom, 12) : wheelZoom(event, zoom);
      if (next === zoom) return;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
      const x = Math.max(0, Math.min(drawingWidth, point.x)), y = Math.max(0, Math.min(drawingHeight, point.y));
      if (view !== "3d") {
        setZoom(next, x, y);
        return;
      }
      const continuing = wheelGesture && Math.hypot(wheelGesture.x - event.clientX, wheelGesture.y - event.clientY) < 2;
      const gesture = continuing ? wheelGesture : { anchor: { x, y }, scale: zoom };
      const ratio = next / zoom;
      const atScale = (scale) => {
        const weight = Math.min(1, gesture.scale / scale);
        return {
          x: viewCentre.x + (gesture.anchor.x - viewCentre.x) * weight,
          y: viewCentre.y + (gesture.anchor.y - viewCentre.y) * weight
        };
      };
      const focus = atScale(zoom), target = atScale(next);
      wheelGesture = next === 1 ? void 0 : { ...gesture, x: event.clientX, y: event.clientY };
      orbitFocus = void 0;
      zoomX = target.x - (focus.x - zoomX - panX) * ratio;
      zoomY = target.y - (focus.y - zoomY - panY) * ratio;
      panX = panY = 0;
      zoom = next;
      applyZoom();
      paintMeasurements?.();
    }, { passive: false });
    document.addEventListener("keydown", (event) => {
      const input = event.target;
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || !(input instanceof HTMLInputElement) || input.type !== "number" || input.dataset.unit !== "mm" || input.disabled || input.readOnly || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const up = event.key === "ArrowUp";
      const current = input.valueAsNumber;
      let next;
      if (input === fields.rightOverhang && roofMaterial.value === "tiles") {
        const options = compatibleRightOverhangs();
        next = up ? options.find((value) => !Number.isFinite(current) || value > current) : options.findLast((value) => !Number.isFinite(current) || value < current);
      } else {
        const from = Number.isFinite(current) ? Math.round(current) : 0;
        next = Math.max(Number(input.min), Math.min(Number(input.max), from + (up ? 10 : -10)));
      }
      if (next === void 0 || next === current) return;
      input.value = String(next);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    document.addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== "r" || event.target.isContentEditable || event.target.closest?.("input, textarea, select")) return;
      selectView("3d");
    });
    layerMenu.addEventListener("change", ({ target }) => {
      const wall = wallInputs[target.dataset.wallLayer];
      if (wall) {
        for (const key of wall.members) wallVisibility[key] = wall.input.checked;
        syncWallInputs();
      } else if (roofInputs[target.dataset.roofLayer]) applyRoofPreset("custom");
      else return;
      persistenceEnabled = true;
      render();
    });
    for (const button of layerMenu.querySelectorAll("[data-layer-preset]")) {
      button.addEventListener("click", () => {
        persistenceEnabled = true;
        for (const [key, , , checked = true] of wallLayers) {
          wallVisibility[key] = button.dataset.layerPreset === "finished" ? checked : button.dataset.layerPreset === "timber" && key === "studs";
        }
        syncWallInputs();
        render();
      });
    }
    for (const button of roofPresets) {
      button.addEventListener("click", () => {
        applyRoofPreset(button.dataset.roofPreset);
        persistenceEnabled = true;
        render();
      });
    }
    $("settings").addEventListener("click", () => {
      layerMenu.open = false;
    }, true);
    groundButton.addEventListener("click", () => {
      persistenceEnabled = true;
      groundHidden = !groundHidden;
      render();
    });
    houseButton.addEventListener("click", () => {
      persistenceEnabled = true;
      houseHidden = !houseHidden;
      render();
    });
    doorButton.addEventListener("click", () => setDoor(!doorOpen));
    for (const tab of tabs) tab.addEventListener("click", () => {
      persistenceEnabled = true;
      selectView(tab.dataset.view);
    });
    const saved = loadSettings();
    storageStatus.textContent = saved.error;
    const restored = saved.value ? restoreSettings(saved.value) : false;
    cameraAngle = { ...cameraViews[view] };
    persistenceEnabled = restored && !saved.error;
    if (saved.value && !restored) {
      storageStatus.textContent = "Saved settings are invalid or incomplete; defaults were loaded.";
    }
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.view === view));
    const valid = update(restored && adjustedRoofSettings);
    if (!valid && restored) {
      persistenceEnabled = false;
      if (!onlyWindowSupportErrors) {
        resetParameters();
        storageStatus.textContent = "Saved settings are incompatible; defaults were loaded.";
        update();
      }
    } else if (valid && restored && (adjustedStockSizes.length || adjustedRoofSettings || cappedRafterSpacing || adjustedTrims || migratedHouseReference || roundedMillimetres || addedHouseWindows || migratedWindowClearances || addedSlabDepth || reducedDefaultDrip)) {
      const notices = [];
      if (adjustedStockSizes.length) notices.push(`Saved dimensions adjusted to listed stock sizes: ${adjustedStockSizes.map((key) => `${key} = ${fields[key].value} mm`).join(", ")}. Review these changes before ordering.`);
      if (adjustedRoofSettings) notices.push("Saved roof settings were migrated to separate side overhangs or adjusted to the selected roof covering.");
      if (cappedRafterSpacing) notices.push("Saved rafter spacing was reduced to the 600 mm maximum.");
      if (adjustedTrims) notices.push("Saved opening trims were unified using the door trim width and colour.");
      if (migratedHouseReference) notices.push("Saved house and slab positions were converted to the left-window origin.");
      if (addedHouseWindows) notices.push("Four additional house and basement windows were added with assumed measurements. Review their sizes and positions.");
      if (migratedWindowClearances) notices.push("Porch windows now use left and bottom clearances; former centred positions were rounded to whole millimetres.");
      if (addedSlabDepth) notices.push("Slab depth was set to 1 mm below ground; review the ground level.");
      if (reducedDefaultDrip) notices.push(`Drip was set to ${mm3(Number(fields.drip.value))} to preserve your saved slab height.`);
      if (roundedMillimetres) notices.push("Saved dimensions were rounded to whole millimetres. Review the updated layout.");
      storageStatus.textContent = [...notices, storageStatus.textContent].filter(Boolean).join(" ");
    }
  }

  // js/main.js
  try {
    initDesigner();
  } catch (error) {
    console.error("Farstu Designer failed to start.", error);
    const status = document.getElementById("app-error");
    if (status) {
      status.hidden = false;
      status.textContent = `The designer could not start: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
})();
