// GRAMORIA front end: isometric renderer, text overlay, keyboard, save/load.
'use strict';
(function () {
  const A = window.GRAMORIA_ASSETS;
  const WASM_B64 = window.GRAMORIA_WASM;
  const DATAFILES = window.GRAMORIA_DATA;

  // ---------------------------------------------------------------- constants
  const MAXW = 198, MAXH = 66;
  const INVISIBLE_STALKER = 232; // not drawn, by design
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
    for (const g of ['stat', 'status', 'bolt', 'ball']) { IMG[g] = []; A[g].forEach((u, i) => put(IMG[g], i, u)); }
    for (const grp of ['flav', 'cards', 'bg']) { IMG[grp] = {}; for (const k in A[grp]) { if (Array.isArray(A[grp][k])) { IMG[grp][k] = []; A[grp][k].forEach((u, i) => put(IMG[grp][k], i, u)); } else put(IMG[grp], k, A[grp][k]); } }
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
  // icon of the random appearance (flavour) of an unidentified item; flav = 1 + index in the original table
  function flavourIcon(tval, flav) {
    if (!IMG.flav) return null;
    if (tval === TV.SCROLL1 || tval === TV.SCROLL2) return IMG.flav.ring[0];
    if (!flav) return null;
    switch (tval) {
      case TV.POTION1: case TV.POTION2: return IMG.flav.potion[flav - 1];
      case TV.FOOD: return IMG.flav.mushroom[flav - 1];
      case TV.WAND: return IMG.flav.metal[flav - 1];
      case TV.STAFF: return IMG.flav.wood[flav - 1];
      case TV.AMULET: return IMG.flav.ring[flav];
      case TV.RING: return IMG.flav.ring[11 + flav];
    }
    return null;
  }
  function itemIcon(tval, sub, known, flav) {
    if (tval === TV.MAGIC_BOOK || tval === TV.PRAYER_BOOK) {
      const order = tval === TV.MAGIC_BOOK ? [0, 2, 4, 6] : [1, 3, 5, 7]; // sheet: B-Magick, B-Handbook, Magick I, Words, Magick II, Chants, Mages', Exorcism
      const idx = order[Math.max(0, Math.min(3, sub - 64))];
      return IMG.items.books[idx];
    }
    if (!FLAVOURED.has(tval) || known) {
      const m = A.itemmap[tval + ':' + sub];
      if (m && IMG.items[m[0]] && IMG.items[m[0]][m[1]]) return IMG.items[m[0]][m[1]];
    }
    if (FLAVOURED.has(tval)) { const f = flavourIcon(tval, flav); if (f) return f; }
    const mo = mapObjFor(tval, sub);
    return mo >= 0 ? IMG.mapobj[mo] : null;
  }
  function floorItemImage(tval, sub, known, flav) {
    if (FLAVOURED.has(tval) && !known) { const f = flavourIcon(tval, flav); if (f) return f; }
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
  function layout(store, framed) {
    const side = store ? Math.min(300, W * 0.24) : 0;
    const mx = framed ? Math.max(50, W * 0.055) : 0, my = framed ? Math.max(40, H * 0.075) : 0;
    const H0 = H; H = H0 - 2 * my;
    const availW = W - side - 16 - 2 * mx;
    let cw = availW / 81.5;
    let rh = Math.min(H / 24.5, cw * 2.1);
    cw = Math.min(cw, rh / 1.55);
    const gutter = Math.max(rh * 1.15, cw * 2);
    cw = Math.min(cw, (availW - gutter) / 80);
    const x0 = Math.max(6, (W - side - (80 * cw + gutter)) / 2) + gutter;
    const y0 = Math.max(2, (H - 24 * rh) / 2) + my;
    H = H0;
    return { cw, rh, x0, y0, side, gutter, k: rh * 1.5 / 200, font: Math.round(Math.min(cw * 1.75, rh * 0.74)) };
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
    const sidebar = String.fromCharCode(snap.ch[6 * 80], snap.ch[6 * 80 + 1], snap.ch[6 * 80 + 2]) === 'STR';
    const mapMode = snap.map && st[11] === 1 && (countMapCells() > 40 || (sidebar && countMapCells() > 0));
    const L = layout(store, !mapMode);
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
          const img = floorItemImage(tval, sub, known, (tr >> 17) & 63);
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
    // spell effects: bolt sprites oriented along the flight, explosion sprites for balls and breaths
    const FXIDX = [0, 3, 5, 4, 2, 1, 6]; // MagicSpellFlags -> sheet (missile, fire, frost, lightning, acid, gas, light)
    const fxi = FXIDX[st[29]] !== undefined ? FXIDX[st[29]] : 0;
    const DIRS = { 1: [1, -1], 2: [1, 0], 3: [1, 1], 4: [0, -1], 6: [0, 1], 7: [-1, -1], 8: [-1, 0], 9: [-1, 1] };
    for (const f of fx) {
      const [sx, sy] = toScr(f.y, f.x);
      const ball = st[28] === 2 || fx.length > 2;
      const img = ball ? IMG.ball[fxi] : IMG.bolt[fxi];
      if (!img) continue;
      if (ball) {
        const w = TW * 1.15, h = img.naturalHeight * w / img.naturalWidth;
        gMap.globalAlpha = 0.92; gMap.drawImage(img, sx - w / 2, sy + TH * 0.35 - h, w, h); gMap.globalAlpha = 1;
      } else {
        const d = DIRS[st[30]] || [0, 1];
        const ang = Math.atan2((d[1] + d[0]) * TH / 2, (d[1] - d[0]) * TW / 2);
        const w = TW * 1.25, h = img.naturalHeight * w / img.naturalWidth;
        gMap.save(); gMap.translate(sx, sy - TH * 0.45); gMap.rotate(ang);
        if (Math.abs(ang) > Math.PI / 2) gMap.scale(1, -1);
        gMap.drawImage(img, -w * 0.75, -h / 2, w, h); gMap.restore();
      }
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

  function isOpen(y, x) { const f = featAt(y, x); const t = trAt(y, x); return f < 12 && t !== TV.SECRET_DOOR && t !== TV.CLOSED_DOOR && t !== TV.OPEN_DOOR && t !== TV.RUBBLE; }
  // one slab per wall cell, running along the wall line (never the transverse one)
  function wallDir(y, x) {
    const openY = isOpen(y - 1, x) || isOpen(y + 1, x), openX = isOpen(y, x - 1) || isOpen(y, x + 1);
    const alongX = isWallish(y, x - 1) || isWallish(y, x + 1), alongY = isWallish(y - 1, x) || isWallish(y + 1, x);
    if (openY && !openX) return 'x';
    if (openX && !openY) return 'y';
    if (openX && openY) return alongX && !alongY ? 'x' : alongY && !alongX ? 'y' : 'x';
    // no orthogonal opening: a room corner (floor only on a diagonal) or buried rock
    if (!(isOpen(y - 1, x - 1) || isOpen(y - 1, x + 1) || isOpen(y + 1, x - 1) || isOpen(y + 1, x + 1))) return null;
    return alongX && !alongY ? 'x' : alongY && !alongX ? 'y' : 'x';
  }
  function drawWall(y, x, sx, sy, TW, lvl, feat, tval, alpha) {
    const d = wallDir(y, x);
    if (!d) return;
    let variant = 0; const h = hash(y, x) % 100;
    if (h < 8) variant = 1; else if (h < 12) variant = 2; else if (h < 18) variant = 3; else if (h < 21) variant = 4;
    const sym = cellAt(y, x)[0] & 255;
    if (tval === TV.CLOSED_DOOR) variant = 6; else if (tval === TV.OPEN_DOOR) variant = 5;
    else if (sym === 42 /* '*' mineral vein with treasure */) variant = 7;
    gMap.globalAlpha = alpha;
    {
      // muri sheet: [0..7] run bottom-left -> top-right (grid y axis), [8..15] run top-left -> bottom-right (grid x axis)
      let idx = (d === 'y' ? 0 : 8) + variant, flip = false;
      if (variant === 7) {
        // only one direction per vein colour exists: quartz = blue crystals, magma = gold; mirror for the other direction
        idx = feat === 14 ? 7 : 15;
        flip = d !== (idx === 7 ? 'y' : 'x');
      }
      const img = IMG.wall[idx]; if (!img) { gMap.globalAlpha = 1; return; }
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
    else { if (e.cid === INVISIBLE_STALKER) return; img = IMG.mon[e.cid]; }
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
    drawPopup(gMap, left + L.rh, top + L.rh * 1.2, right - left - 2 * L.rh, bottom - top - 2 * L.rh, L.k);
    gMap.fillStyle = '#5a2a08'; gMap.font = 'bold ' + Math.round(L.rh * 1.1) + 'px ' + FONT; gMap.textAlign = 'center';
    gMap.fillText('La città', (left + right) / 2, top + L.rh * 3.5);
    gMap.font = Math.round(L.rh * 0.6) + 'px ' + FONT; gMap.fillStyle = '#3b2a14';
    gMap.fillText('Premi 1-6 per entrare in un negozio, 7 per il Word of Recall, > per scendere nel dungeon', (left + right) / 2, top + L.rh * 4.3);
    const areaT = top + L.rh * 4.6, areaB = bottom - L.rh * 3.0;
    const cols = 3, rows = 2, gap = 14;
    const cardW = Math.min(((right - left) - gap * (cols + 1)) / cols, ((areaB - areaT) - gap * (rows + 1)) / rows * 0.95);
    const cardH = Math.min(cardW * 1.05, ((areaB - areaT) - gap * (rows + 1)) / rows);
    const gridW = cols * cardW + (cols - 1) * gap;
    const gx = (left + right) / 2 - gridW / 2;
    for (let i = 0; i < 6; i++) {
      const cx = gx + (i % 3) * (cardW + gap), cy = areaT + gap + Math.floor(i / 3) * (cardH + gap);
      gMap.fillStyle = 'rgba(90,50,10,0.10)'; gMap.strokeStyle = '#8a6a30'; gMap.lineWidth = 2;
      roundRect(gMap, cx, cy, cardW, cardH, 10); gMap.fill(); gMap.stroke();
      const owner = st[20 + i];
      const img = IMG.vend[(owner % 6) * 3 + Math.floor(owner / 6)];
      const ih = cardH - L.rh * 2.0;
      if (img) { const s = ih / img.naturalHeight; const w = img.naturalWidth * s; gMap.drawImage(img, cx + cardW / 2 - w / 2, cy + 6, w, ih - 6); }
      const fs = Math.round(Math.min(L.rh * 0.62, cardW / 11));
      gMap.fillStyle = '#4a1e06'; gMap.font = 'bold ' + fs + 'px ' + FONT;
      gMap.fillText((i + 1) + ' — ' + STORE_NAMES[i][0], cx + cardW / 2, cy + cardH - L.rh * 1.05);
      gMap.fillStyle = '#6b5530'; gMap.font = 'italic ' + Math.round(fs * 0.85) + 'px ' + FONT;
      gMap.fillText(STORE_NAMES[i][1], cx + cardW / 2, cy + cardH - L.rh * 0.4);
    }
    // hero + options
    const hy = bottom - L.rh * 0.6;
    const hero = IMG.hero[st[5] * 6 + st[6]];
    if (hero) { const hh = L.rh * 2.6; const w = hero.naturalWidth * hh / hero.naturalHeight; gMap.drawImage(hero, (left + right) / 2 - w / 2, hy - hh, w, hh); }
    gMap.font = 'bold ' + Math.round(L.rh * 0.65) + 'px ' + FONT;
    gMap.fillStyle = '#1d3f7a'; gMap.textAlign = 'right';
    gMap.fillText('7 — Word of Recall' + (st[18] > 0 ? ' (livello ' + st[18] + ')' : ''), (left + right) / 2 - L.rh * 2.2, hy - L.rh * 0.8);
    gMap.fillStyle = '#7a2a08'; gMap.textAlign = 'left';
    gMap.fillText('> — Scendi al livello 1', (left + right) / 2 + L.rh * 2.2, hy - L.rh * 0.8);
    gMap.textAlign = 'left';
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------------------------------------------------------------- text overlay
  const FONT = '"Gramoria", Georgia, serif';
  const INK = '#2b1b0c', INK_HEAD = '#5a2a08', LIGHT = '#f4e8c8';
  // label -> icon (icone_caratteristiche: 0 STR, 1 DEX, 2 INT, 3 WIS, 4 CON, 5 CHR, 6 level, 7 xp, 8 mana, 9 max hp, 10 cur hp, 11 AC, 12 gold)
  const STAT_LABELS = [
    [/\b(STR) : /g, 0], [/\b(INT) : /g, 2], [/\b(WIS) : /g, 3], [/\b(DEX) : /g, 1], [/\b(CON) : /g, 4], [/\b(CHR) : /g, 5],
    [/^(LEV) *:/g, 6], [/^(EXP) *:/g, 7], [/^(MANA)\s?:/g, 8], [/^(MHP) *:/g, 9], [/^(CHP) *:/g, 10], [/^(AC) *:/g, 11], [/^(GOLD)\s?:/g, 12],
    [/\b(Level) +:/g, 6], [/\b(Experience) :/g, 7], [/\b(Gold) +:/g, 12], [/\b(Max Hit Points) :/g, 9], [/\b(Cur Hit Points) :/g, 10],
    [/\b(Cur Mana) +:/g, 8], [/ (Total AC) +:/g, 11],
  ];
  // status line words -> stati icons (0 hungry, 1 blind, 2 confused, 3 poisoned, 4 afraid, 5 paralysed, 6 fast, 7 slow)
  const STATUS_WORDS = [[/\b(Hungry|Weak)\b/g, 0], [/\b(Blind)\b/g, 1], [/\b(Confused)\b/g, 2], [/\b(Poisoned)\b/g, 3], [/\b(Afraid)\b/g, 4],
    [/\b(Paralysed)\b/g, 5], [/\b(Very Fast|Fast)\b/g, 6], [/\b(Very Slow|Slow)\b/g, 7]];

  function rowString(r, mapMode) {
    let line = '';
    for (let c = 0; c < 80; c++) { const i = r * 80 + c; line += (snap.attr[i] && mapMode) ? ' ' : String.fromCharCode(snap.ch[i] || 32); }
    return line;
  }
  // icons that replace labels in a row; the label characters are blanked
  function labelIcons(line, r, sideRow) {
    const out = [];
    const rep = (re, idx, kind) => {
      re.lastIndex = 0; let m;
      while ((m = re.exec(line))) {
        const c0 = m.index + m[0].indexOf(m[1]);
        let c1 = m.index + m[0].length;
        out.push({ c0, c1, img: kind === 'stat' ? IMG.stat[idx] : IMG.status[idx] });
        line = line.slice(0, c0) + ' '.repeat(c1 - c0) + line.slice(c1);
      }
    };
    if (r === 23) for (const [re, i] of STATUS_WORDS) rep(re, i, 'status');
    else for (const [re, i] of STAT_LABELS) { if (re.source.startsWith('^') && !sideRow) continue; rep(re, i, 'stat'); }
    return { line, icons: out };
  }
  // proportional text on the 80 column grid: segments split at 2+ spaces start at their own column
  function drawRow(g, line, xAt, y, maxX, cw) {
    const segs = [];
    // a segment continues over one space, or over two spaces after the end of a sentence
    const re = /\S+(?:(?: |(?<=[.!?])  )\S+)*/g; let m;
    while ((m = re.exec(line))) segs.push({ c: m.index, t: m[0] });
    const pos = [];
    for (let k = 0; k < segs.length; k++) {
      const s = segs[k], x = xAt(s.c);
      const lim = (k + 1 < segs.length ? xAt(segs[k + 1].c) - cw * 0.6 : maxX) - x;
      const letters = (s.t.match(/[A-Za-z0-9]/g) || []).length;
      if (s.t.length >= 3 && letters < s.t.length * 0.4) {
        // ASCII art (title, tombstone): keep it on the character grid
        for (let i = 0; i < s.t.length; i++) if (s.t[i] !== ' ') { g.textAlign = 'center'; g.fillText(s.t[i], xAt(s.c + i) + cw / 2, y); g.textAlign = 'left'; }
        pos.push({ c: s.c, e: s.c + s.t.length, x, grid: true, scale: 1 });
        continue;
      }
      const w = g.measureText(s.t).width;
      if (lim > 4) g.fillText(s.t, x, y, Math.max(4, Math.min(w, lim)));
      pos.push({ c: s.c, e: s.c + s.t.length, x, scale: w > lim ? lim / w : 1 });
    }
    return pos;
  }
  function cursorX(g, pos, line, c, xAt) {
    for (const p of pos) if (c >= p.c && c <= p.e) return p.grid ? xAt(c) : p.x + g.measureText(line.slice(p.c, c)).width * p.scale + (c === p.e && line[c - 1] !== ' ' ? 2 : 0);
    const last = pos.filter((p) => p.e <= c).pop();
    if (last) return last.x + g.measureText(line.slice(last.c, last.e)).width * last.scale + (c - last.e) * g.measureText(' ').width;
    return xAt(c);
  }
  function iconAt(g, img, x, yMid, size) {
    if (!img) return;
    const s = size / Math.max(img.naturalWidth, img.naturalHeight);
    g.drawImage(img, x, yMid - img.naturalHeight * s / 2, img.naturalWidth * s, img.naturalHeight * s);
  }

  // 9-slice of the popup frame (sfondo_popup) around the box x,y,w,h; the crest stays undistorted
  function drawPopup(g, x, y, w, h, k, crest = true) {
    const img = IMG.bg.popup; if (!img) { g.fillStyle = '#e9d3a4'; g.fillRect(x, y, w, h); return; }
    const f = img.naturalWidth / 1672; // source scale
    const S = (v) => v * f;
    const L = 200, R = 200, T = 190, B = 200, SW = 1672, SH = 941;
    const l = L * k, r = R * k, t = T * k, b = B * k;
    const X = x - l * 0.62, Y = y - t * 0.66, Wd = w + (l + r) * 0.62, Hd = h + t * 0.66 + b * 0.62;
    const part = (sx, sy, sw, sh, dx, dy, dw, dh) => { if (dw > 0 && dh > 0) g.drawImage(img, S(sx), S(sy), S(sw), S(sh), dx, dy, dw, dh); };
    part(L, T, SW - L - R, SH - T - B, X + l, Y + t, Wd - l - r, Hd - t - b); // parchment
    // edges
    const crestL = 600, crestR = 1072, crestW = (crestR - crestL) * k;
    const midX = X + Wd / 2;
    if (crest && Wd - l - r > crestW + 4) {
      part(L, 0, crestL - L, T, X + l, Y, midX - crestW / 2 - X - l, t);
      part(crestR, 0, SW - R - crestR, T, midX + crestW / 2, Y, X + Wd - r - midX - crestW / 2, t);
      part(crestL, 0, crestR - crestL, T, midX - crestW / 2, Y, crestW, t);
    } else part(L, 0, crestL - 140 - L, T, X + l, Y, Wd - l - r, t);
    part(L, SH - B, SW - L - R, B, X + l, Y + Hd - b, Wd - l - r, b);
    part(0, T, L, SH - T - B, X, Y + t, l, Hd - t - b);
    part(SW - R, T, R, SH - T - B, X + Wd - r, Y + t, r, Hd - t - b);
    // corners
    part(0, 0, L, T, X, Y, l, t); part(SW - R, 0, R, T, X + Wd - r, Y, r, t);
    part(0, SH - B, L, B, X, Y + Hd - b, l, b); part(SW - R, SH - B, R, B, X + Wd - r, Y + Hd - b, r, b);
  }
  function drawCover(g, img, alpha) {
    if (!img) return;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    g.globalAlpha = alpha || 1;
    g.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    g.globalAlpha = 1;
  }

  // bounding box of text written over the map (inventory, spell lists, ...)
  function overlayBox(mapMode) {
    if (!mapMode) return null;
    let r0 = 99, r1 = -1, c0 = 99, c1 = 0;
    for (let r = 1; r < 23; r++) {
      let first = -1;
      for (let c = 13; c < 80; c++) { const i = r * 80 + c; if (!snap.attr[i] && snap.ch[i] !== 32) { if (first < 0) first = c; c1 = Math.max(c1, c); } }
      if (first < 0) continue;
      r0 = Math.min(r0, r); r1 = Math.max(r1, r);
      let s = first; while (s > 13 && !snap.attr[r * 80 + s - 1]) s--;
      c0 = Math.min(c0, Math.max(s, first - 4));
    }
    if (r1 < 0) return null;
    return { r0, r1, c0: Math.max(13, c0), c1 };
  }

  let clickZones = [];
  function drawText(L, mapMode) {
    const g = gTxt;
    const st = snap.st;
    const fs = L.font;
    g.font = fs + 'px ' + FONT;
    g.textBaseline = 'middle';
    clickZones = [];
    const chargen = st[11] !== 1;
    const menu = chargen ? st[31] : 0;
    const xGrid = (c) => L.x0 + c * L.cw;
    let side = null; // sidebar geometry when the map is shown
    if (!mapMode) {
      if (chargen) drawCover(g, IMG.bg.costruzione);
      else drawPopup(g, L.x0 - L.gutter, L.y0 - L.rh * 0.3, 80 * L.cw + L.gutter, 24.6 * L.rh, L.k);
    } else {
      // left status panel (sfondo_stato), semi-transparent, full height; its text is spread between the crest and the gem
      const img = IMG.bg.stato;
      const px = Math.max(0, L.x0 - L.gutter - 4), pw = L.x0 + 13 * L.cw + 6 - px, py0 = 0, ph = H;
      if (img) { g.globalAlpha = 0.86; g.drawImage(img, px, py0, pw, ph); g.globalAlpha = 1; }
      const sy = ph / img.naturalHeight;
      const top = py0 + 150 * (img.naturalHeight / 1536) * sy, bot = py0 + ph - 150 * (img.naturalHeight / 1536) * sy;
      side = { px, pw, top, rowH: (bot - top) / 22, right: px + pw };
      // message line and status line
      g.fillStyle = 'rgba(12,10,24,0.80)';
      g.fillRect(side.right, 0, W - side.right, L.y0 + L.rh);
      g.fillRect(side.right, L.y0 + 23 * L.rh, W - side.right, H - (L.y0 + 23 * L.rh));
      g.fillStyle = '#b08a3e'; g.fillRect(side.right, L.y0 + L.rh - 1, W - side.right, 1.5); g.fillRect(side.right, L.y0 + 23 * L.rh, W - side.right, 1.5);
    }
    const box = overlayBox(mapMode);
    if (box) {
      const k = L.k * 0.7, bx = xGrid(box.c0), by = L.y0 + box.r0 * L.rh + 2;
      const bw = Math.min(xGrid(box.c1) + L.cw, W - 4 - 200 * k * 0.62 - 4) - bx;
      drawPopup(g, bx, by, bw, (box.r1 - box.r0 + 1) * L.rh, k, false);
    }
    let cursor = null;
    for (let r = 0; r < 24; r++) {
      if (menu && r >= 21) continue; // the choice list is shown as cards
      const raw = rowString(r, mapMode);
      if (!raw.trim()) { if (snap.cy === r) cursor = { x: xGrid(snap.cx), y: L.y0 + (r + 0.85) * L.rh }; continue; }
      let y = L.y0 + (r + 0.5) * L.rh;
      let line = raw;
      // the sidebar part (columns 0-12) of map rows 1-22
      const sideRow = mapMode && r >= 1 && r < 23;
      let xAt = xGrid, maxX = W - L.side - 8;
      if (sideRow) {
        const sl = labelIcons(raw.slice(0, 13), r, true);
        const sy = side.top + (r - 0.5) * side.rowH;
        const sx0 = side.px + side.pw * 0.12, sx1 = side.right - side.pw * 0.1;
        const isz = Math.min(side.rowH * 1.05, L.rh);
        for (const ic of sl.icons) iconAt(g, ic.img, sx0, sy, isz);
        g.fillStyle = LIGHT; g.font = fs + 'px ' + FONT;
        const t = sl.line.trim();
        if (t) {
          if (sl.icons.length) { g.textAlign = 'right'; g.fillText(t, sx1, sy, sx1 - sx0 - isz - 4); g.textAlign = 'left'; }
          else { g.textAlign = 'center'; g.fillText(t, (sx0 + sx1) / 2, sy, sx1 - sx0); g.textAlign = 'left'; }
        }
        line = ' '.repeat(13) + raw.slice(13);
      }
      if (mapMode && (r === 0 || r === 23)) { const off = side.right + 10 - xGrid(0); xAt = (c) => xGrid(c) + off * (1 - c / 80); }
      const li = labelIcons(line, r, false);
      line = li.line;
      // colours
      const overPopup = box && r >= box.r0 && r <= box.r1;
      if (!mapMode) g.fillStyle = r === 0 ? INK_HEAD : INK;
      else if (overPopup && r > 0) g.fillStyle = INK;
      else g.fillStyle = r === 0 ? '#ffffff' : LIGHT;
      g.font = (r === 0 && !mapMode ? 'bold ' : '') + fs + 'px ' + FONT;
      const isz = L.rh * 1.08;
      for (const ic of li.icons) iconAt(g, ic.img, xAt(ic.c0), y, isz);
      const pos = drawRow(g, line, xAt, y, maxX, L.cw);
      if (snap.cy === r) cursor = { x: cursorX(g, pos, line, snap.cx, xAt), y: L.y0 + (r + 0.85) * L.rh };
    }
    // icons next to item / spell lines
    const isz = Math.min(L.rh * 1.05, L.gutter);
    for (let r = 0; r < 24; r++) {
      const kind = snap.icon[r * 4], a = snap.icon[r * 4 + 1], b = snap.icon[r * 4 + 2], col = snap.icon[r * 4 + 3];
      if (!kind) continue;
      let img = null;
      if (kind === 1) img = itemIcon(a, b & 255, (b >> 8) & 1, (b >> 9) & 63);
      else if (kind === 2) img = IMG.spell[a];
      if (!img) continue;
      const s = isz / Math.max(img.naturalWidth, img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      const x = col >= 2 ? L.x0 + (col - 2) * L.cw + (2 * L.cw - w) / 2 : L.x0 - L.gutter + (L.gutter - w) / 2;
      g.drawImage(img, x, L.y0 + r * L.rh + (L.rh - h) / 2, w, h);
    }
    if (menu) drawChoiceCards(g, L, st);
    // cursor
    if (snap.waiting && cursor && !menu && !(mapMode && snap.attr[snap.cy * 80 + snap.cx])) {
      g.fillStyle = mapMode && snap.cy === 0 ? 'rgba(255,230,120,0.85)' : 'rgba(120,60,10,0.85)';
      if (mapMode && snap.cy > 0 && !(box && snap.cy >= box.r0 && snap.cy <= box.r1)) g.fillStyle = 'rgba(255,230,120,0.85)';
      g.fillRect(cursor.x, cursor.y, L.cw * 0.9, 2);
    }
  }

  // character creation: race / sex / class cards instead of the text menu; letters are the original keys
  const CLASS_NAMES = ['Warrior', 'Mage', 'Priest', 'Rogue', 'Ranger', 'Paladin'];
  function drawChoiceCards(g, L, st) {
    const menu = st[31];
    let imgs = [], keys = [];
    if (menu === 1) { imgs = IMG.cards.race.slice(0, 8); keys = 'abcdefgh'.split(''); }
    else if (menu === 2) { imgs = IMG.cards.sex; keys = ['m', 'f']; }
    else if (menu === 3) {
      let k = 0;
      for (let i = 0; i < 6; i++) if (st[32] & (1 << i)) { imgs.push(IMG.cards.class[i]); keys.push(String.fromCharCode(97 + k)); k++; }
    }
    const n = imgs.length; if (!n) return;
    const top = L.y0 + (menu === 3 ? 8.6 : 6.4) * L.rh, bottom = L.y0 + 19.8 * L.rh;
    const left = L.x0 + 1 * L.cw, right = L.x0 + 79 * L.cw;
    const rows = menu === 1 ? 2 : 1, cols = Math.ceil(n / rows), gap = L.rh * 0.45;
    const ar = imgs[0] ? imgs[0].naturalWidth / imgs[0].naturalHeight : 0.8;
    let ch = (bottom - top - gap * (rows - 1)) / rows, cw = ch * ar;
    if (cw * cols + gap * (cols - 1) > right - left) { cw = (right - left - gap * (cols - 1)) / cols; ch = cw / ar; }
    const x0 = (left + right) / 2 - (cw * cols + gap * (cols - 1)) / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + (i % cols) * (cw + gap), y = top + Math.floor(i / cols) * (ch + gap);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
      if (imgs[i]) g.drawImage(imgs[i], x, y, cw, ch);
      g.restore();
      const r = Math.max(11, L.rh * 0.42);
      g.fillStyle = '#7a1e10'; g.beginPath(); g.arc(x + r * 1.2, y + r * 1.2, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#f0d890'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#fff3d0'; g.font = 'bold ' + Math.round(r * 1.3) + 'px ' + FONT; g.textAlign = 'center';
      g.fillText(keys[i], x + r * 1.2, y + r * 1.25); g.textAlign = 'left';
      clickZones.push({ x, y, w: cw, h: ch, key: keys[i].charCodeAt(0) });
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
  window.addEventListener('mousedown', (e) => {
    if (!rt || rt.exited) return;
    for (const z of clickZones) if (e.clientX >= z.x && e.clientX <= z.x + z.w && e.clientY >= z.y && e.clientY <= z.y + z.h) { rt.pushKey(z.key); e.preventDefault(); return; }
  });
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
        return fx ? new Promise((res) => setTimeout(res, (st[28] === 2 ? 220 : 60) * (window.GRAMORIA_FX_SLOW || 1))) : null;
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
