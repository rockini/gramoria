// GRAMORIA runtime: WASI shim + in-memory file system + asyncify driver for umoria.wasm
'use strict';
class ExitStatus { constructor(code) { this.code = code; } }

class MoriaRuntime {
  constructor(opts) {
    this.files = opts.files || {};          // name -> Uint8Array
    this.args = opts.args || ['umoria'];
    this.onExit = opts.onExit || (() => {});
    this.onRefresh = opts.onRefresh || (() => {});
    this.onWaitKey = opts.onWaitKey || (() => {});
    this.onBell = opts.onBell || (() => {});
    this.log = opts.log || ((s) => console.log(s));
    this.keys = [];
    this.keyWaiter = null;
    this.fds = new Map();
    this.nextFd = 4;
    this.lastYield = 0;
    this.runAnimDelay = opts.runAnimDelay === undefined ? 30 : opts.runAnimDelay;
    this.refreshHook = opts.refreshHook || null; // may return a Promise to pause
    this.exited = false;
  }
  pushKey(code) {
    this.keys.push(code);
    if (this.keyWaiter) { const w = this.keyWaiter; this.keyWaiter = null; w(); }
  }
  mem() { return new DataView(this.memory.buffer); }
  u8() { return new Uint8Array(this.memory.buffer); }
  str(ptr, len) { return new TextDecoder().decode(this.u8().subarray(ptr, ptr + len)); }
  normPath(p) {
    const parts = [];
    for (const s of p.split('/')) { if (!s || s === '.') continue; if (s === '..') parts.pop(); else parts.push(s); }
    return parts.join('/');
  }
  wasi() {
    const self = this;
    const OK = 0, EBADF = 8, ENOENT = 44, EEXIST = 20, EINVAL = 28;
    return {
      args_sizes_get(argc, bufsz) {
        const dv = self.mem(); dv.setUint32(argc, self.args.length, true);
        dv.setUint32(bufsz, self.args.reduce((a, s) => a + new TextEncoder().encode(s).length + 1, 0), true); return OK;
      },
      args_get(argv, buf) {
        const dv = self.mem(), u8 = self.u8(); let p = buf;
        self.args.forEach((s, i) => { dv.setUint32(argv + i * 4, p, true); const b = new TextEncoder().encode(s); u8.set(b, p); u8[p + b.length] = 0; p += b.length + 1; });
        return OK;
      },
      environ_sizes_get(c, s) { const dv = self.mem(); dv.setUint32(c, 0, true); dv.setUint32(s, 0, true); return OK; },
      environ_get() { return OK; },
      clock_time_get(id, prec, out) {
        const ns = BigInt(Math.round((id === 0 ? Date.now() : performance.now()) * 1e6));
        self.mem().setBigUint64(out, ns, true); return OK;
      },
      fd_prestat_get(fd, buf) {
        if (fd !== 3) return EBADF;
        const dv = self.mem(); dv.setUint8(buf, 0); dv.setUint32(buf + 4, 1, true); return OK;
      },
      fd_prestat_dir_name(fd, p, len) { if (fd !== 3) return EBADF; self.u8()[p] = 46; return OK; },
      fd_fdstat_get(fd, buf) {
        const dv = self.mem();
        let type = fd <= 2 ? 2 : fd === 3 ? 3 : 4;
        if (fd > 3 && !self.fds.has(fd)) return EBADF;
        dv.setUint8(buf, type); dv.setUint16(buf + 2, 0, true);
        dv.setBigUint64(buf + 8, 0xffffffffffffffffn, true); dv.setBigUint64(buf + 16, 0xffffffffffffffffn, true); return OK;
      },
      fd_fdstat_set_flags() { return OK; },
      path_open(dirfd, dirflags, path, plen, oflags, rb, ri, fdflags, fdout) {
        const name = self.normPath(self.str(path, plen));
        const exists = Object.prototype.hasOwnProperty.call(self.files, name);
        if (oflags & 2) { if (name === '' || name === 'data') { const fd = self.nextFd++; self.fds.set(fd, { dir: true }); self.mem().setUint32(fdout, fd, true); return OK; } return ENOENT; }
        if (!exists && !(oflags & 1)) return ENOENT;
        if (exists && (oflags & 4)) return EEXIST;
        if (!exists || (oflags & 8)) self.files[name] = new Uint8Array(0);
        const fd = self.nextFd++;
        self.fds.set(fd, { name, pos: 0, append: !!(fdflags & 1) });
        self.mem().setUint32(fdout, fd, true); return OK;
      },
      fd_close(fd) { if (!self.fds.has(fd)) return EBADF; const f = self.fds.get(fd); self.fds.delete(fd); if (f.name && self.onFileClosed) self.onFileClosed(f.name); return OK; },
      fd_read(fd, iovs, iovcnt, nread) {
        const dv = self.mem(), u8 = self.u8();
        if (fd === 0) { dv.setUint32(nread, 0, true); return OK; }
        const f = self.fds.get(fd); if (!f || f.dir) return EBADF;
        const data = self.files[f.name]; let total = 0;
        for (let i = 0; i < iovcnt; i++) {
          const p = dv.getUint32(iovs + i * 8, true), l = dv.getUint32(iovs + i * 8 + 4, true);
          const n = Math.max(0, Math.min(l, data.length - f.pos));
          u8.set(data.subarray(f.pos, f.pos + n), p); f.pos += n; total += n; if (n < l) break;
        }
        dv.setUint32(nread, total, true); return OK;
      },
      fd_write(fd, iovs, iovcnt, nw) {
        const dv = self.mem(), u8 = self.u8(); let total = 0; const chunks = [];
        for (let i = 0; i < iovcnt; i++) {
          const p = dv.getUint32(iovs + i * 8, true), l = dv.getUint32(iovs + i * 8 + 4, true);
          chunks.push(u8.slice(p, p + l)); total += l;
        }
        if (fd === 1 || fd === 2) { const s = chunks.map(c => new TextDecoder().decode(c)).join(''); if (s.trim()) self.log(s); dv.setUint32(nw, total, true); return OK; }
        const f = self.fds.get(fd); if (!f || f.dir) return EBADF;
        let data = self.files[f.name]; if (f.append) f.pos = data.length;
        const need = f.pos + total;
        if (need > data.length) { const nd = new Uint8Array(need); nd.set(data); data = nd; }
        for (const c of chunks) { data.set(c, f.pos); f.pos += c.length; }
        self.files[f.name] = data; dv.setUint32(nw, total, true); return OK;
      },
      fd_seek(fd, off, whence, out) {
        const f = self.fds.get(fd); if (!f || f.dir) return EBADF;
        const len = self.files[f.name].length; off = Number(off);
        let np = whence === 0 ? off : whence === 1 ? f.pos + off : len + off;
        if (np < 0) return EINVAL; f.pos = np; self.mem().setBigUint64(out, BigInt(np), true); return OK;
      },
      path_filestat_get(fd, flags, path, plen, buf) {
        const name = self.normPath(self.str(path, plen));
        const dv = self.mem();
        const isDir = name === '' || name === 'data';
        if (!isDir && !Object.prototype.hasOwnProperty.call(self.files, name)) return ENOENT;
        for (let i = 0; i < 64; i += 8) dv.setBigUint64(buf + i, 0n, true);
        dv.setUint8(buf + 16, isDir ? 3 : 4); dv.setBigUint64(buf + 24, 1n, true);
        dv.setBigUint64(buf + 32, BigInt(isDir ? 0 : self.files[name].length), true); return OK;
      },
      path_unlink_file(fd, path, plen) {
        const name = self.normPath(self.str(path, plen));
        if (!Object.prototype.hasOwnProperty.call(self.files, name)) return ENOENT;
        delete self.files[name]; return OK;
      },
      proc_exit(code) { throw new ExitStatus(code); },
    };
  }
  env() {
    const self = this;
    return {
      js_getch() {
        if (self.keys.length) return self.keys.shift();
        self.onRefresh(true);
        return new Promise((res) => { self.keyWaiter = res; self.onWaitKey(); }).then(() => self.keys.shift());
      },
      js_refresh() {
        self.onRefresh(false);
        if (self.refreshHook) { const r = self.refreshHook(); if (r instanceof Promise) return r.then(() => 0); }
        return 0;
      },
      js_kbhit(us) {
        if (self.keys.length) { self.keys.shift(); return 1; }
        const now = Date.now();
        if (us === 0 && self.runAnimDelay > 0) {
          self.onRefresh(false);
          return new Promise((res) => setTimeout(res, self.runAnimDelay)).then(() => { self.lastYield = Date.now(); if (self.keys.length) { self.keys.shift(); return 1; } return 0; });
        }
        if (now - self.lastYield > 40) {
          self.onRefresh(false);
          return new Promise((res) => setTimeout(res, 0)).then(() => { self.lastYield = Date.now(); if (self.keys.length) { self.keys.shift(); return 1; } return 0; });
        }
        return 0;
      },
      js_flush() { self.keys.length = 0; },
      js_bell() { self.onBell(); },
    };
  }
  async start(wasmBytes) {
    const imports = { wasi_snapshot_preview1: this.wasi(), env: {} };
    const env = this.env();
    const self = this;
    let state = 0; // 0 normal, 1 unwinding, 2 rewinding
    let pending = null, value = 0;
    for (const [k, fn] of Object.entries(env)) {
      imports.env[k] = (...args) => {
        if (state === 2) { self.ex.asyncify_stop_rewind(); state = 0; return value; }
        const r = fn(...args);
        if (!(r instanceof Promise)) return r;
        pending = r; state = 1; self.ex.asyncify_start_unwind(self.asyncData); return 0;
      };
    }
    const { instance } = await WebAssembly.instantiate(wasmBytes, imports);
    this.ex = instance.exports; this.memory = this.ex.memory;
    this.asyncData = this.ex.web_async_data();
    if (this.ex._initialize) this.ex._initialize();
    const newGame = this.newGame ? 1 : 0;
    try {
      this.ex.web_run(newGame);
      while (state === 1) {
        this.ex.asyncify_stop_unwind();
        value = await pending;
        state = 2; this.ex.asyncify_start_rewind(this.asyncData);
        this.ex.web_run(newGame);
      }
      this.exited = true; this.onExit(0);
    } catch (e) {
      this.exited = true;
      if (e instanceof ExitStatus) this.onExit(e.code); else { this.onExit(-1, e); }
    }
  }
  // Views on exported state
  screen() {
    const p = this.ex.web_screen(); const b = this.memory.buffer;
    return { ch: new Uint8Array(b, p, 1920), attr: new Uint8Array(b, p + 1920, 1920), icon: new Int32Array(b, p + 3840, 96), cy: new Int32Array(b, p + 4224, 2)[0], cx: new Int32Array(b, p + 4224, 2)[1] };
  }
  state() { return new Int32Array(this.memory.buffer, this.ex.web_state(), 48); }
  map() { return new Int32Array(this.memory.buffer, this.ex.web_map(), 66 * 198 * 4); }
}
if (typeof module !== 'undefined') module.exports = { MoriaRuntime, ExitStatus };
