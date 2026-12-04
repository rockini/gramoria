// GRAMORIA front end: isometric renderer, text overlay, keyboard, save/load.
'use strict';
(function () {
  const A = window.GRAMORIA_ASSETS;
  const WASM_B64 = window.GRAMORIA_WASM;
  const DATAFILES = window.GRAMORIA_DATA;

  // ---------------------------------------------------------------- constants
  const MAXW = 198, MAXH = 66;
  const TV = { MISC: 1, CHEST: 2, SLING_AMMO: 10, BOLT: 11, ARROW: 12, SPIKE: 13, LIGHT: 15, BOW: 20, HAFTED: 21, POLEARM: 22, SWORD: 23, DIGGING: 25,
    BOOTS: 30, GLOVES: 31, CLOAK: 32, HELM: 33, SHIELD: 34, HARD_ARMOR: 35, SOFT_ARMOR: 36, AMULET: 40, RING: 45, STAFF: 55, WAND: 65,
    SCROLL1: 70, SCROLL2: 71, POTION1: 75, POTION2: 76, FLASK: 77, FOOD: 80, MAGIC_BOOK: 90, PRAYER_BOOK: 91, GOLD: 100, INVIS_TRAP: 101,
    VIS_TRAP: 102, RUBBLE: 103, OPEN_DOOR: 104, CLOSED_DOOR: 105, UP_STAIR: 107, DOWN_STAIR: 108, SECRET_DOOR: 109 };
  // oggetti_mappa pieces
  const MO = { potion: 0, hardArmor: 1, scroll: 2, softArmor: 3, ring: 4, miscArmor: 5, amulet: 6, shield: 7, wand: 8, sword: 9, staff: 10,
    polearm: 11, chest: 12, hafted: 13, whip: 14, money: 15, bow: 16, crossbow: 17, gems: 18, arrows: 19, bolt: 20, food: 21, skeleton: 22,
    lantern: 23, rope: 24, sling: 25, pebbles: 26, horseshoe: 27, key: 28 };
  const FLOOR = { A: 0, B: 1, C: 2, D: 3, E: 4, rubble: 5, loose: 6, up: 7, down: 8, trap: 9, pit: 10 };
  const STORE_NAMES = [['Emporio', 'General Store'], ['Armeria', 'Armory'], ['Fabbro d\'armi', 'Weaponsmith'], ['Tempio', 'Temple'], ['Alchimista', 'Alchemy shop'], ['Negozio di magia', 'Magic shop']];

  // ---------------------------------------------------------------- images
  const IMG = {};
  function loadImg(url) {
    return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
  }
  async function loadAssets(progress) {
    const jobs = [];
    const put = (obj, key, url) => jobs.push(loadImg(url).then((i) => { obj[key] = i; progress(); }));
    for (const g of ['mon', 'hero', 'vend', 'spell', 'floor', 'wall', 'mapobj']) { IMG[g] = []; A[g].forEach((u, i) => put(IMG[g], i, u)); }
    IMG.items = {};
    for (const sh in A.items) { IMG.items[sh] = []; A.items[sh].forEach((u, i) => put(IMG.items[sh], i, u)); }
    progress.total = jobs.length;
    await Promise.all(jobs);
  }
  // darkened copies for remembered (not currently lit) tiles
  const darkCache = new Map();
  function shade(img, level) {
    if (!img || level >= 0.99) return img;
    const key = img.src.length + ':' + img.src.slice(-40) + ':' + level;
    let c = darkCache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(8,6,20,' + (1 - level) + ')'; x.fillRect(0, 0, c.width, c.height);
    darkCache.set(key, c);
    return c;
  }

  // icon for an inventory item (tval, sub, known flavour)
  const FLAVOURED = new Set([TV.AMULET, TV.RING, TV.STAFF, TV.WAND, TV.SCROLL1, TV.SCROLL2, TV.POTION1, TV.POTION2, TV.FOOD]);
  function mapObjFor(tval, sub) {
    switch (tval) {
      case TV.FOOD: return MO.food; case TV.SWORD: return MO.sword; case TV.POLEARM: return MO.polearm;
      case TV.HAFTED: return MO.hafted; case TV.DIGGING: return MO.hafted;
      case TV.BOW: return sub >= 10 && sub < 20 ? MO.crossbow : (sub === 20 ? MO.sling : MO.bow);
      case TV.ARROW: return MO.arrows; case TV.BOLT: return MO.bolt; case TV.SLING_AMMO: return MO.pebbles;
      case TV.SPIKE: return MO.bolt; case TV.LIGHT: return MO.lantern;
      case TV.BOOTS: case TV.HELM: case TV.GLOVES: return MO.miscArmor; case TV.CLOAK: return MO.softArmor;
      case TV.SOFT_ARMOR: return MO.softArmor; case TV.HARD_ARMOR: return MO.hardArmor; case TV.SHIELD: return MO.shield;
      case TV.RING: return MO.ring; case TV.AMULET: return MO.amulet; case TV.SCROLL1: case TV.SCROLL2: return MO.scroll;
      case TV.POTION1: case TV.POTION2: case TV.FLASK: return MO.potion; case TV.WAND: return MO.wand; case TV.STAFF: return MO.staff;
      case TV.CHEST: return MO.chest; case TV.MISC: return MO.skeleton; case TV.GOLD: return MO.money;
    }
    return -1;
  }
  function itemIcon(tval, sub, known) {
    if (tval === TV.MAGIC_BOOK || tval === TV.PRAYER_BOOK) {
      const order = tval === TV.MAGIC_BOOK ? [0, 2, 4, 6] : [1, 3, 5, 7]; // sheet: B-Magick, B-Handbook, Magick I, Words, Magick II, Chants, Mages', Exorcism
      const idx = order[Math.max(0, Math.min(3, sub - 64))];
      return IMG.items.books[idx];
    }
    if (!FLAVOURED.has(tval) || known) {
      const m = A.itemmap[tval + ':' + sub];
      if (m && IMG.items[m[0]] && IMG.items[m[0]][m[1]]) return IMG.items[m[0]][m[1]];
    }
    const mo = mapObjFor(tval, sub);
    return mo >= 0 ? IMG.mapobj[mo] : null;
  }
  function floorItemImage(tval, sub, known) {
    if (tval === TV.GOLD) { const m = A.itemmap[tval + ':' + sub]; if (m) return IMG.items[m[0]][m[1]]; return IMG.mapobj[MO.money]; }
    if (tval === TV.MAGIC_BOOK || tval === TV.PRAYER_BOOK) return itemIcon(tval, sub, known);
    const mo = mapObjFor(tval, sub);
    return mo >= 0 ? IMG.mapobj[mo] : null;
  }

  // ---------------------------------------------------------------- DOM
  const $ = (id) => document.getElementById(id);
  const cMap = $('map'), cTxt = $('txt');
  const gMap = cMap.getContext('2d'), gTxt = cTxt.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = window.devicePixelRatio || 1; W = window.innerWidth; H = window.innerHeight;
    for (const c of [cMap, cTxt]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); c.style.width = W + 'px'; c.style.height = H + 'px'; }
    dirty = true;
  }
  window.addEventListener('resize', resize);

  // ---------------------------------------------------------------- game state snapshot
  let rt = null;
  let snap = null; // {ch, attr, icon, cy, cx, st, map}
  let dirty = true;
  let zoom = 1.4;
  function takeSnapshot(waiting) {
    if (!rt || !rt.ex) return;
    const s = rt.screen();
    const st = Array.from(rt.state());
    const charGen = st[11] === 1;
    let map = null;
    if (charGen && st[3] > 0) map = rt.map().slice();
    snap = { ch: s.ch.slice(), attr: s.attr.slice(), icon: s.icon.slice(), cy: s.cy, cx: s.cx, st, map, waiting, time: performance.now() };
    trackMovement();
    dirty = true;
  }

  // ---------------------------------------------------------------- movement tweening
  const TWEEN_MS = 110;
  let player = { y: 0, x: 0, fy: 0, fx: 0, t0: 0, level: -1 };
  const mons = new Map(); // slot -> {y,x,fy,fx,t0,cid,seen}
  function trackMovement() {
    const st = snap.st, now = performance.now();
    const lvl = st[0], py = st[1], px = st[2];
    if (lvl !== player.level || Math.abs(py - player.y) + Math.abs(px - player.x) > 2) {
      player = { y: py, x: px, fy: py, fx: px, t0: 0, level: lvl }; mons.clear();
    } else if (py !== player.y || px !== player.x) {
      const cur = interp(player, now);
      player = { y: py, x: px, fy: cur.y, fx: cur.x, t0: now, level: lvl };
    }
    if (!snap.map) return;
    const seen = new Set();
    const m = snap.map;
    for (let y = 0; y < st[3]; y++) for (let x = 0; x < st[4]; x++) {
      const v = m[(y * MAXW + x) * 4 + 2];
      if (!v) continue;
      const slot = v >>> 16, cid = (v & 0xffff) - 1;
      seen.add(slot);
      const o = mons.get(slot);
      if (!o || o.cid !== cid || Math.abs(o.y - y) + Math.abs(o.x - x) > 2) mons.set(slot, { y, x, fy: y, fx: x, t0: 0, cid });
      else if (o.y !== y || o.x !== x) { const c = interp(o, now); mons.set(slot, { y, x, fy: c.y, fx: c.x, t0: now, cid }); }
    }
    for (const k of Array.from(mons.keys())) if (!seen.has(k)) mons.delete(k);
  }
  function interp(o, now) {
    if (!o.t0) return { y: o.y, x: o.x };
    const t = Math.min(1, (now - o.t0) / TWEEN_MS);
    if (t >= 1) return { y: o.y, x: o.x };
    const e = t * (2 - t);
    return { y: o.fy + (o.y - o.fy) * e, x: o.fx + (o.x - o.fx) * e };
  }

  // ---------------------------------------------------------------- layout of the 80x24 text screen
  function layout(store) {
    const side = store ? Math.min(300, W * 0.24) : 0;
    const availW = W - side - 16;
    let cw = availW / 81.5;
    let rh = Math.min(H / 24.5, cw * 2.1);
    cw = Math.min(cw, rh / 1.55);
    const gutter = Math.max(rh * 1.15, cw * 2);
    cw = Math.min(cw, (availW - gutter) / 80);
    const x0 = Math.max(6, (W - side - (80 * cw + gutter)) / 2) + gutter;
    const y0 = Math.max(2, (H - 24 * rh) / 2);
    return { cw, rh, x0, y0, side, gutter, font: Math.round(Math.min(cw * 1.62, rh * 0.78)) };
  }

  // ---------------------------------------------------------------- main draw
  function frame() {
    requestAnimationFrame(frame);
    if (!snap) return;
    const now = performance.now();
    const animating = (player.t0 && now - player.t0 < TWEEN_MS + 20) || Array.from(mons.values()).some((o) => o.t0 && now - o.t0 < TWEEN_MS + 20) || effects.length;
    if (!dirty && !animating) return;
    dirty = false;
    draw(now);
  }

  let effects = [];
  function countMapCells() { let n = 0; for (let i = 0; i < 1920; i++) n += snap.attr[i]; return n; }

  function draw(now) {
    const st = snap.st;
    const store = st[7] >= 0;
    const L = layout(store);
    const mapMode = countMapCells() > 40 && snap.map;
    gMap.setTransform(DPR, 0, 0, DPR, 0, 0);
    gTxt.setTransform(DPR, 0, 0, DPR, 0, 0);
    gMap.fillStyle = '#07060c'; gMap.fillRect(0, 0, W, H);
    gTxt.clearRect(0, 0, W, H);
    if (mapMode && st[0] === 0) drawTown(L);
    else if (mapMode) drawIso(now, L);
    drawText(L, mapMode);
    if (store) drawStoreSide(L, st);
  }

  // ---------------------------------------------------------------- isometric view
  function hash(y, x) { let h = (y * 73856093) ^ (x * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; }
  function cellAt(y, x) { if (y < 0 || x < 0 || y >= snap.st[3] || x >= snap.st[4]) return null; const i = (y * MAXW + x) * 4; return snap.map.subarray(i, i + 4); }
  function featAt(y, x) { const c = cellAt(y, x); return c ? (c[0] >> 8) & 255 : 15; }
  function trAt(y, x) { const c = cellAt(y, x); return c ? c[1] & 255 : 0; }
  function isWallish(y, x) { const f = featAt(y, x); const t = trAt(y, x); return f >= 12 || t === TV.SECRET_DOOR || t === TV.CLOSED_DOOR || t === TV.OPEN_DOOR || t === TV.RUBBLE; }

  function drawIso(now, L) {
    const st = snap.st;
    const TW = 72 * zoom, TH = TW / 2;
    const p = interp(player, now);
    // view centre: right of the side bar
    const viewL = L.x0 + 13 * L.cw, viewR = W, viewT = L.y0 + L.rh, viewB = H - L.rh;
    const ox = (viewL + viewR) / 2 - (p.x - p.y) * TW / 2;
    const oy = (viewT + viewB) / 2 - (p.x + p.y) * TH / 2;
    const toScr = (y, x) => [ox + (x - y) * TW / 2, oy + (x + y) * TH / 2];
    const R = Math.ceil(Math.max(W, H) / TH) + 2;
    const cy = Math.round(p.y), cx = Math.round(p.x);
    const y0 = Math.max(0, cy - R), y1 = Math.min(st[3] - 1, cy + R), x0 = Math.max(0, cx - R), x1 = Math.min(st[4] - 1, cx + R);
    const blind = st[12] === 1;
    const pd = p.x + p.y;
    // entities by depth
    const ents = new Map();
    const addEnt = (d, e) => { const k = Math.ceil(d - 1e-6); if (!ents.has(k)) ents.set(k, []); ents.get(k).push(e); };
    addEnt(p.x + p.y, { kind: 'hero', y: p.y, x: p.x });
    for (const o of mons.values()) { const q = interp(o, now); addEnt(q.x + q.y, { kind: 'mon', y: q.y, x: q.x, cid: o.cid }); }
    // screen effects (bolts, balls): map cells whose screen char differs from the tile symbol
    const fx = [];
    const rp = st[9], cp = st[10];
    for (let r = 1; r < 23; r++) for (let c = 13; c < 80; c++) {
      const i = r * 80 + c; if (!snap.attr[i]) continue;
      const ch = snap.ch[i]; const y = r + rp, x = c + cp; const cell = cellAt(y, x); if (!cell) continue;
      const sym = cell[0] & 255;
      if (ch !== sym && ch !== 32 && ch !== 64 && !(cell[2]) && /[*\-|\\/]/.test(String.fromCharCode(ch))) fx.push({ y, x, ch });
    }
    for (let d = x0 + y0; d <= x1 + y1; d++) {
      for (let y = Math.max(y0, d - x1); y <= Math.min(y1, d - x0); y++) {
        const x = d - y;
        const c = cellAt(y, x); const info = c[0]; const flags = (info >> 16) & 255;
        if (!(flags & 7) || blind) continue;
        const feat = (info >> 8) & 255; const tr = c[1]; const tval = tr & 255, sub = (tr >> 8) & 255, known = (tr >> 16) & 1;
        const [sx, sy] = toScr(y, x);
        if (sx < -TW * 2 || sx > W + TW * 2 || sy < -TH * 6 || sy > H + TH * 4) continue;
        const lvl = (flags & 2) ? 1 : (flags & 1) ? 0.72 : 0.5;
        const wallLike = feat >= 12 || tval === TV.SECRET_DOOR;
        if (!wallLike) drawFloor(y, x, sx, sy, TW, lvl, tval, sub);
        if (wallLike || tval === TV.CLOSED_DOOR || tval === TV.OPEN_DOOR) {
          const front = (x + y) - pd; const near = Math.abs((x - y) - (p.x - p.y)) <= 3;
          const alpha = (front >= 1 && front <= 4 && near) ? 0.45 : 1;
          drawWall(y, x, sx, sy, TW, lvl, feat, tval, alpha);
        }
        if (tval && tval < TV.INVIS_TRAP) {
          const img = floorItemImage(tval, sub, known);
          if (img) { const s = TW * 0.5 / Math.max(img.naturalWidth, img.naturalHeight); const w = img.naturalWidth * s, h = img.naturalHeight * s; gMap.drawImage(shade(img, lvl), sx - w / 2, sy - h * 0.75, w, h); }
        }
      }
      const es = ents.get(d);
      if (es) for (const e of es) drawEntity(e, toScr, TW, st);
    }
    // look / target cursor
    if (snap.waiting && snap.cy >= 1 && snap.cy < 23 && snap.cx >= 13 && snap.attr[snap.cy * 80 + snap.cx]) {
      const y = snap.cy + rp, x = snap.cx + cp;
      if (y !== player.y || x !== player.x) {
        const [sx, sy] = toScr(y, x);
        gMap.strokeStyle = 'rgba(255,230,120,0.9)'; gMap.lineWidth = 2;
        gMap.beginPath(); gMap.moveTo(sx, sy - TH / 2); gMap.lineTo(sx + TW / 2, sy); gMap.lineTo(sx, sy + TH / 2); gMap.lineTo(sx - TW / 2, sy); gMap.closePath(); gMap.stroke();
      }
    }
    for (const f of fx) {
      const [sx, sy] = toScr(f.y, f.x);
      const g = gMap.createRadialGradient(sx, sy - TH * 0.4, 1, sx, sy - TH * 0.4, TW * 0.45);
      g.addColorStop(0, 'rgba(255,255,220,1)'); g.addColorStop(0.35, 'rgba(255,170,60,0.85)'); g.addColorStop(1, 'rgba(255,80,0,0)');
      gMap.fillStyle = g; gMap.beginPath(); gMap.arc(sx, sy - TH * 0.4, TW * 0.45, 0, Math.PI * 2); gMap.fill();
    }
  }

  function drawFloor(y, x, sx, sy, TW, lvl, tval, sub) {
    let idx;
    if (tval === TV.UP_STAIR) idx = FLOOR.up;
    else if (tval === TV.DOWN_STAIR) idx = FLOOR.down;
    else if (tval === TV.RUBBLE) idx = FLOOR.rubble;
    else if (tval === TV.VIS_TRAP) {
      if (sub === 1 || sub === 3 || sub === 4) idx = FLOOR.pit;
      else if (sub === 6 || sub === 9) idx = FLOOR.loose;
      else if (sub === 8 || sub === 11 || sub === 99) idx = FLOOR.E;
      else idx = FLOOR.trap;
    } else { const h = hash(y, x) % 100; idx = h < 72 ? FLOOR.A : h < 82 ? FLOOR.B : h < 90 ? FLOOR.D : FLOOR.C; }
    const img = IMG.floor[idx]; if (!img) return;
    const s = TW / img.naturalWidth;
    const w = TW, h = img.naturalHeight * s;
    // the top diamond of the tile is assumed to occupy the upper part (height = width/2)
    const special = idx >= FLOOR.rubble && idx !== FLOOR.loose && idx !== FLOOR.trap && idx !== FLOOR.pit;
    const topOff = special ? h - (TW * 0.5 + TW * 0.17) : 0;
    gMap.drawImage(shade(img, lvl), sx - w / 2, sy - TW / 4 - topOff, w, h);
  }

  function drawWall(y, x, sx, sy, TW, lvl, feat, tval, alpha) {
    const alongX = isWallish(y, x - 1) || isWallish(y, x + 1);
    const alongY = isWallish(y - 1, x) || isWallish(y + 1, x);
    let variant = 0; const h = hash(y, x) % 100;
    if (h < 8) variant = 1; else if (h < 12) variant = 2; else if (h < 18) variant = 3; else if (h < 21) variant = 4;
    const sym = cellAt(y, x)[0] & 255;
    if (tval === TV.CLOSED_DOOR) variant = 6; else if (tval === TV.OPEN_DOOR) variant = 5;
    else if (sym === 42 /* '*' mineral vein with treasure */) variant = 7;
    const doorish = tval === TV.CLOSED_DOOR || tval === TV.OPEN_DOOR;
    const dirs = [];
    if (doorish) dirs.push(alongX && !alongY ? 'x' : (alongY && !alongX ? 'y' : (alongX ? 'x' : 'y')));
    else { if (alongX || !alongY) dirs.push('x'); if (alongY || !alongX) dirs.push('y'); }
    gMap.globalAlpha = alpha;
    for (const d of dirs) {
      // muri sheet: [0..7] run bottom-left -> top-right (grid y axis), [8..15] run top-left -> bottom-right (grid x axis)
      let idx = (d === 'y' ? 0 : 8) + variant, flip = false;
      if (variant === 7) {
        // only one direction per vein colour exists: quartz = blue crystals, magma = gold; mirror for the other direction
        idx = feat === 14 ? 7 : 15;
        flip = d !== (idx === 7 ? 'y' : 'x');
      }
      const img = IMG.wall[idx]; if (!img) continue;
      const s = (TW * 0.8) / img.naturalWidth;
      const w = img.naturalWidth * s, hh = img.naturalHeight * s;
      const baseY = sy + TW * 0.17; // bottom of the slab footprint
      gMap.save();
      if (flip) { gMap.translate(sx, 0); gMap.scale(-1, 1); gMap.translate(-sx, 0); }
      gMap.drawImage(shade(img, lvl), sx - w / 2, baseY - hh, w, hh);
      gMap.restore();
    }
    gMap.globalAlpha = 1;
  }

  function drawEntity(e, toScr, TW, st) {
    const [sx, sy] = toScr(e.y, e.x);
    let img;
    if (e.kind === 'hero') img = IMG.hero[st[5] * 6 + st[6]];
    else img = IMG.mon[e.cid];
    if (!img) return;
    const s = (TW * 1.05) / Math.max(img.naturalWidth, img.naturalHeight * 0.85);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    gMap.drawImage(img, sx - w / 2, sy + TW * 0.2 - h, w, h);
    if (e.kind === 'hero' && st[14] > 0) {
      const f = Math.max(0, st[13]) / st[14];
      gMap.fillStyle = 'rgba(0,0,0,0.6)'; gMap.fillRect(sx - TW * 0.3, sy + TW * 0.24, TW * 0.6, 5);
      gMap.fillStyle = f > 0.5 ? '#5c5' : f > 0.25 ? '#dc4' : '#e43'; gMap.fillRect(sx - TW * 0.3, sy + TW * 0.24, TW * 0.6 * f, 5);
    }
  }

  // ---------------------------------------------------------------- town menu
  function drawTown(L) {
    const st = snap.st;
    const left = L.x0 + 14 * L.cw, top = L.y0 + 1.5 * L.rh, right = W - 16, bottom = H - 1.5 * L.rh;
    const g = gMap.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, '#2b2340'); g.addColorStop(1, '#0d0b16');
    gMap.fillStyle = g; gMap.fillRect(left, top, right - left, bottom - top);
    gMap.fillStyle = '#f0d890'; gMap.font = 'bold ' + Math.round(L.rh * 1.1) + 'px Georgia, serif'; gMap.textAlign = 'center';
    gMap.fillText('La città', (left + right) / 2, top + L.rh * 1.3);
    gMap.font = Math.round(L.rh * 0.6) + 'px Georgia, serif'; gMap.fillStyle = '#c9c0e0';
    gMap.fillText('Premi 1-6 per entrare in un negozio, 7 per il Word of Recall, > per scendere nel dungeon', (left + right) / 2, top + L.rh * 2.1);
    const areaT = top + L.rh * 2.8, areaB = bottom - L.rh * 3.2;
    const cols = 3, rows = 2, gap = 14;
    const cardW = Math.min(((right - left) - gap * (cols + 1)) / cols, ((areaB - areaT) - gap * (rows + 1)) / rows * 0.95);
    const cardH = Math.min(cardW * 1.05, ((areaB - areaT) - gap * (rows + 1)) / rows);
    const gridW = cols * cardW + (cols - 1) * gap;
    const gx = (left + right) / 2 - gridW / 2;
    for (let i = 0; i < 6; i++) {
      const cx = gx + (i % 3) * (cardW + gap), cy = areaT + gap + Math.floor(i / 3) * (cardH + gap);
      gMap.fillStyle = 'rgba(255,240,200,0.07)'; gMap.strokeStyle = '#8a7340'; gMap.lineWidth = 2;
      roundRect(gMap, cx, cy, cardW, cardH, 10); gMap.fill(); gMap.stroke();
      const owner = st[20 + i];
      const img = IMG.vend[(owner % 6) * 3 + Math.floor(owner / 6)];
      const ih = cardH - L.rh * 2.0;
      if (img) { const s = ih / img.naturalHeight; const w = img.naturalWidth * s; gMap.drawImage(img, cx + cardW / 2 - w / 2, cy + 6, w, ih - 6); }
      const fs = Math.round(Math.min(L.rh * 0.62, cardW / 11));
      gMap.fillStyle = '#ffe9a8'; gMap.font = 'bold ' + fs + 'px Georgia, serif';
      gMap.fillText((i + 1) + ' — ' + STORE_NAMES[i][0], cx + cardW / 2, cy + cardH - L.rh * 1.05);
      gMap.fillStyle = '#b9aee0'; gMap.font = 'italic ' + Math.round(fs * 0.85) + 'px Georgia, serif';
      gMap.fillText(STORE_NAMES[i][1], cx + cardW / 2, cy + cardH - L.rh * 0.4);
    }
    // hero + options
    const hy = bottom - L.rh * 0.6;
    const hero = IMG.hero[st[5] * 6 + st[6]];
    if (hero) { const hh = L.rh * 2.6; const w = hero.naturalWidth * hh / hero.naturalHeight; gMap.drawImage(hero, (left + right) / 2 - w / 2, hy - hh, w, hh); }
    gMap.font = 'bold ' + Math.round(L.rh * 0.65) + 'px Georgia, serif';
    gMap.fillStyle = '#9fd7ff'; gMap.textAlign = 'right';
    gMap.fillText('7 — Word of Recall' + (st[18] > 0 ? ' (livello ' + st[18] + ')' : ''), (left + right) / 2 - L.rh * 2.2, hy - L.rh * 0.8);
    gMap.fillStyle = '#ffb27a'; gMap.textAlign = 'left';
    gMap.fillText('> — Scendi al livello 1', (left + right) / 2 + L.rh * 2.2, hy - L.rh * 0.8);
    gMap.textAlign = 'left';
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------------------------------------------------------------- text overlay
  function drawText(L, mapMode) {
    const g = gTxt;
    g.font = L.font + 'px "DejaVu Sans Mono", Consolas, "Courier New", monospace';
    g.textBaseline = 'middle';
    const ch = snap.ch, attr = snap.attr;
    if (!mapMode) {
      g.fillStyle = 'rgba(10,9,18,0.94)'; g.fillRect(0, 0, W, H);
    } else {
      // side panel, message line and status line backgrounds
      g.fillStyle = 'rgba(10,9,18,0.78)';
      g.fillRect(L.x0 - L.gutter, L.y0 + L.rh, 13 * L.cw + L.gutter, 22 * L.rh);
      g.fillRect(L.x0 - L.gutter, L.y0, 80 * L.cw + L.gutter, L.rh);
      g.fillRect(L.x0 - L.gutter, L.y0 + 23 * L.rh, 80 * L.cw + L.gutter, L.rh);
    }
    for (let r = 0; r < 24; r++) {
      // backgrounds for text drawn over the map area (inventory lists etc.)
      if (mapMode && r >= 1 && r < 23) {
        let c = 13;
        while (c < 80) {
          if (!attr[r * 80 + c] && ch[r * 80 + c] !== 32) {
            let e = c; let gaps = 0;
            while (e < 80 && !attr[r * 80 + e] && (ch[r * 80 + e] !== 32 || gaps < 2)) { if (ch[r * 80 + e] === 32) gaps++; else gaps = 0; e++; }
            const sx = Math.max(13, c - 2);
            g.fillStyle = 'rgba(12,10,24,0.88)'; g.fillRect(L.x0 + sx * L.cw, L.y0 + r * L.rh, (e - sx) * L.cw, L.rh);
            c = e;
          } else c++;
        }
      }
      let line = '';
      for (let c = 0; c < 80; c++) { const i = r * 80 + c; line += (attr[i] && mapMode) ? ' ' : String.fromCharCode(ch[i] || 32); }
      if (!line.trim()) continue;
      g.fillStyle = r === 0 ? '#ffffff' : '#e8e2d0';
      // draw char by char positions to keep the grid exact
      let run = '', runStart = 0;
      const flush = (end) => { if (run.trim()) g.fillText(run, L.x0 + runStart * L.cw, L.y0 + (r + 0.5) * L.rh); run = ''; runStart = end; };
      for (let c = 0; c < 80; c++) { if (line[c] === ' ' && run.endsWith('  ')) { flush(c); runStart = c + 1; continue; } if (!run) runStart = c; run += line[c]; }
      flush(80);
    }
    // icons
    const isz = Math.min(L.rh * 1.05, L.gutter);
    for (let r = 0; r < 24; r++) {
      const kind = snap.icon[r * 4], a = snap.icon[r * 4 + 1], b = snap.icon[r * 4 + 2], col = snap.icon[r * 4 + 3];
      if (!kind) continue;
      let img = null;
      if (kind === 1) img = itemIcon(a, b & 255, (b >> 8) & 1);
      else if (kind === 2) img = IMG.spell[a];
      if (!img) continue;
      const s = isz / Math.max(img.naturalWidth, img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      const x = col >= 2 ? L.x0 + (col - 2) * L.cw + (2 * L.cw - w) / 2 : L.x0 - L.gutter + (L.gutter - w) / 2;
      g.drawImage(img, x, L.y0 + r * L.rh + (L.rh - h) / 2, w, h);
    }
    // cursor
    if (snap.waiting && !(mapMode && attr[snap.cy * 80 + snap.cx])) {
      g.fillStyle = 'rgba(255,230,120,0.75)';
      g.fillRect(L.x0 + snap.cx * L.cw, L.y0 + (snap.cy + 0.85) * L.rh, L.cw, 2);
    }
  }

  function drawStoreSide(L, st) {
    const owner = st[8]; if (owner < 0) return;
    const img = IMG.vend[(owner % 6) * 3 + Math.floor(owner / 6)];
    const x = W - L.side - 8, y = L.y0 + L.rh;
    const w = L.side, h = Math.min(H - 2 * L.rh, w * 1.3);
    if (img) { const s = Math.min(w / img.naturalWidth, h / img.naturalHeight); gTxt.drawImage(img, x + (w - img.naturalWidth * s) / 2, y, img.naturalWidth * s, img.naturalHeight * s); }
  }

  // ---------------------------------------------------------------- keyboard
  const NAVKEYS = { End: '1', ArrowDown: '2', PageDown: '3', ArrowLeft: '4', Clear: '5', ArrowRight: '6', Home: '7', ArrowUp: '8', PageUp: '9' };
  const RLKEYS = { 1: 'b', 2: 'j', 3: 'n', 4: 'h', 5: '.', 6: 'l', 7: 'y', 8: 'k', 9: 'u' };
  function onKey(e) {
    if (!rt || rt.exited) return;
    if (e.altKey || e.metaKey) return;
    let codes = null;
    const k = e.key;
    if (e.ctrlKey && k.length === 1 && /[a-zA-Z\[\]\\^_@]/.test(k)) codes = [k.toUpperCase().charCodeAt(0) & 31];
    else if (k === 'Enter') codes = [13];
    else if (k === 'Escape') codes = [27];
    else if (k === 'Backspace') codes = [8];
    else if (k === 'Delete') codes = [127];
    else if (k === 'Tab') codes = [9];
    else if (NAVKEYS[k] && !(e.code && e.code.startsWith('Numpad') && k.length === 1)) {
      const d = NAVKEYS[k]; const rl = snap && snap.st[26] === 1;
      if (rl) { const c = RLKEYS[d]; codes = [(e.shiftKey && c !== '.' ? c.toUpperCase() : c).charCodeAt(0)]; }
      else codes = e.shiftKey ? [46, d.charCodeAt(0)] : [d.charCodeAt(0)];
    } else if (k.length === 1) codes = [k.charCodeAt(0)];
    else if (k === '+' || k === '-') codes = [k.charCodeAt(0)];
    if (!codes) return;
    e.preventDefault();
    for (const c of codes) rt.pushKey(c);
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('wheel', (e) => { zoom = Math.max(0.5, Math.min(2.2, zoom * (e.deltaY < 0 ? 1.1 : 0.9))); dirty = true; }, { passive: true });

  // ---------------------------------------------------------------- save / load / start
  function b64ToBytes(b64) { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function bytesToB64(u) { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  function download(bytes, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
    a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  let saveName = 'gramoria.sav';

  async function startGame(saveBytes) {
    $('title').style.display = 'none';
    $('end').style.display = 'none';
    const files = {};
    for (const k in DATAFILES) files[k] = b64ToBytes(DATAFILES[k]);
    try { const sc = localStorage.getItem('gramoria.scores'); if (sc) files['scores.dat'] = b64ToBytes(sc); } catch (err) { /* ignore */ }
    if (saveBytes) files['game.sav'] = saveBytes;
    const loadedSave = saveBytes ? files['game.sav'] : null;
    rt = new MoriaRuntime({
      files,
      onRefresh: (waiting) => takeSnapshot(waiting),
      onBell: () => { },
      refreshHook: () => {
        // pause briefly while a bolt / ball animation frame is on screen
        if (!snap || !snap.map) return null;
        const st = snap.st; let fx = false;
        for (let r = 1; r < 23 && !fx; r++) for (let c = 13; c < 80; c++) {
          const i = r * 80 + c; if (!snap.attr[i]) continue; const ch = snap.ch[i];
          if (ch === 42 || ch === 124 || ch === 47 || ch === 92 || ch === 45) { const y = r + st[9], x = c + st[10]; const cell = cellAt(y, x); if (cell && (cell[0] & 255) !== ch) { fx = true; break; } }
        }
        return fx ? new Promise((res) => setTimeout(res, 45)) : null;
      },
      onExit: (code, err) => {
        if (err) console.error(err);
        try { if (rt.files['scores.dat']) localStorage.setItem('gramoria.scores', bytesToB64(rt.files['scores.dat'])); } catch (e2) { /* ignore */ }
        const sav = rt.files['game.sav'];
        const saved = sav && sav !== loadedSave && sav.length > 0;
        showEnd(saved ? sav : null, code, err);
      },
    });
    rt.newGame = !saveBytes;
    const bytes = b64ToBytes(WASM_B64);
    window.addEventListener('beforeunload', beforeUnload);
    rt.start(bytes);
  }
  function beforeUnload(e) { if (rt && !rt.exited) { e.preventDefault(); e.returnValue = ''; } }
  function showEnd(sav, code, err) {
    window.removeEventListener('beforeunload', beforeUnload);
    const el = $('end'); el.style.display = 'flex';
    $('endmsg').textContent = sav ? 'Partita salvata. Il file "' + saveName + '" è stato scaricato: conservalo per riprendere la partita.' :
      (err ? 'Errore inatteso: ' + err : 'La partita è terminata.');
    $('btnDownload').style.display = sav ? 'inline-block' : 'none';
    if (sav) { download(sav, saveName); $('btnDownload').onclick = () => download(sav, saveName); }
  }

  async function init() {
    resize();
    requestAnimationFrame(frame);
    let done = 0;
    const prog = () => { done++; if (prog.total) $('loading').textContent = 'Caricamento grafica… ' + Math.round(done * 100 / prog.total) + '%'; };
    await loadAssets(prog);
    $('loading').style.display = 'none';
    $('menu').style.display = 'flex';
    $('btnNew').onclick = () => startGame(null);
    $('btnLoad').onclick = () => $('fileLoad').click();
    $('fileLoad').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      saveName = f.name.endsWith('.sav') ? f.name : 'gramoria.sav';
      const buf = new Uint8Array(await f.arrayBuffer());
      startGame(buf);
    };
    $('btnAgain').onclick = () => { window.location.reload(); };
  }
  window.addEventListener('load', init);
})();
