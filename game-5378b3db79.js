'use strict';
const chapters = [
  '未完成的下午',
  '重复的走廊',
  '不存在的第一名',
  '起跑线',
  '浪潮',
  '另一个我',
  '最后一项任务',
];
const labels = {
  dorm: '男生宿舍 · 417',
  hall: '四楼走廊',
  guard: '宿管值班室',
  landing: '西楼梯间',
  square: '校园广场',
  library: '图书馆',
  rank: '档案大厅 · 排行榜',
  service: '个人档案室',
  school: '旧教室',
  memory: '记忆走廊',
  home: '老屋客厅',
  street: '异常校园',
  lab: '图书馆 · 光学室',
  tower: '创业大楼',
  glass: '路线展厅',
  mirror: '镜像宿舍',
  echo: '重复校园',
  relay: '权限维护区',
  stairs: '无限阶梯',
  core: '系统核心',
  office: '办公室',
};
const clamp = (n, min, max) => Math.max(min, Math.min(n, max)),
  mod = (a, n) => ((a % n) + n) % n,
  pad = (n) => String(n).padStart(2, '0');
const copy = (v) => JSON.parse(JSON.stringify(v));
const dev = false;
const prefix = 'behind-v1-' + (dev ? 'dev-' : '');
let storageOK = true;
const cache = {};
function loadSlot(k, d = null) {
  if (!storageOK && Object.hasOwn(cache, k)) return copy(cache[k]);
  try {
    return JSON.parse(localStorage.getItem(prefix + k)) ?? d;
  } catch {
    return cache[k] ?? d;
  }
}
function storeSlot(k, v) {
  cache[k] = copy(v);
  try {
    localStorage.setItem(prefix + k, JSON.stringify(v));
  } catch {
    storageOK = false;
  }
}
let book = loadSlot('book', { endings: [], seen: {}, archive: [], chapters: {}, night: false });
let settings = loadSlot('settings', { music: 5, sfx: 6, amb: 5, low: false, fast: false });
function fresh() {
  return {
    version: 1,
    ch: 0,
    room: 'dorm',
    x: 305,
    y: 291,
    dir: 1,
    time: 0,
    loop: 0,
    SYSTEM_TRUST: 0,
    AUTONOMY: 0,
    EVIDENCE: 0,
    RESET_COUNT: 0,
    EMPATHY: 0,
    CREATIVITY: 0,
    flags: {},
    notes: [],
    items: [],
    hints: {},
    timers: {},
    progress: {},
    pin: 0,
  };
}
let g = fresh(),
  f = g.flags,
  v = g.progress,
  screenMode = 'title',
  overlay = null,
  ending = null,
  t = 0,
  fade = 0,
  banner = 0,
  titleBeat = 0,
  lock = 0,
  knockPulse = 0;
let toast = '',
  toastTime = 0,
  menuIndex = 0,
  focusIndex = 0,
  handTime = 0,
  walking = 0,
  stepTime = 0,
  sit = 0,
  autoWalk = null,
  hotspots = [],
  hoverKey = '',
  lastNear = '';
const pressed = new Set(),
  art = {},
  scenes = {},
  tasks = {};
const saveBook = () => storeSlot('book', book);
function save(slot = 'auto') {
  if (screenMode === 'play' && !ending && !overlay && titleBeat <= 0) {
    storeSlot(slot, g);
    saveBook();
  }
}
function flag(key) {
  if (f[key]) return false;
  f[key] = true;
  return true;
}
function notify(msg, duration = 2.5) {
  toast = msg;
  toastTime = duration;
}
function memo(key, title, body, kind = '证据') {
  if (g.notes.some((n) => n.key === key)) return;
  const n = { key, title, body, kind, ch: g.ch, loop: g.loop };
  g.notes.unshift(n);
  if (!book.archive.some((a) => a.key === key)) book.archive.unshift(n);
  if (kind === '证据') g.EVIDENCE++;
  notify('＋ 记录   ' + title);
  saveBook();
}
function item(name) {
  if (!g.items.includes(name)) {
    g.items.push(name);
    g.pin = g.items.length - 1;
    notify('已收好   ' + name);
    sound('paper');
  }
}
function decision(name, auto) {
  if (f['dec' + name]) return;
  f['dec' + name] = auto ? 'auto' : 'self';
  g[auto ? 'SYSTEM_TRUST' : 'AUTONOMY']++;
}
function restore(state) {
  g = copy(state);
  f = g.flags;
  v = g.progress;
  screenMode = 'play';
  overlay = null;
  ending = null;
  autoWalk = null;
  titleBeat = 0;
  banner = 0;
  pressed.clear();
  fade = 0.5;
  lock = 0.12;
  toastTime = 0;
  walking = 0;
  sit = 0;
  focusIndex = 0;
  lastNear = '';
  save();
}
function enter(room, x = 320, y = 286, dir = 3) {
  g.room = room;
  g.x = x;
  g.y = y;
  g.dir = dir;
  fade = settings.low ? 0.12 : 0.45;
  autoWalk = null;
  walking = 0;
  pressed.clear();
  focusIndex = 0;
  lastNear = '';
  sound('door');
  save();
}
function chapter(ch, room, x, y) {
  g.ch = ch;
  enter(room, x, y);
  banner = 3;
  book.chapters[ch] = copy(g);
  save();
  sound('chapter');
}
function startGame() {
  restore(fresh());
  chapter(0, 'dorm', 349, 311);
  g.dir = 1;
  save();
}
function titleMenu() {
  overlay = null;
  screenMode = 'title';
  ending = null;
  pressed.clear();
  fade = 0.2;
  menuIndex = loadSlot('auto') ? 1 : 0;
  toastTime = 0;
  titleBeat = 0;
  sit = 0;
  walking = 0;
  autoWalk = null;
}
function currentTask() {
  return f.transit ? ['从宿舍门回到调查点。', '离开房间。', '走到左侧门按 E。'] : tasks[g.ch]();
}
const actionKeys = ['e', 'enter', ' '],
  isOK = (k) => actionKeys.includes(k),
  horiz = (k) => (k === 'arrowleft' || k === 'a' ? -1 : k === 'arrowright' || k === 'd' ? 1 : 0),
  vert = (k) => (k === 'arrowup' || k === 'w' ? -1 : k === 'arrowdown' || k === 's' ? 1 : 0);
function hit(x, y, w, h, fn, key = '') {
  hotspots.push({ x, y, w, h, fn, key });
}
function findHit(x, y) {
  return hotspots
    .slice()
    .reverse()
    .find((a) => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h);
}

;
const W = document.getElementById('world'),
  U = document.getElementById('ui');
const c = W.getContext('2d', { alpha: false }),
  u = U.getContext('2d');
u.scale(2, 2);
c.imageSmoothingEnabled = false;
const white = '#fff3d8',
  muted = '#b6c5c6',
  dark = '#0a151f',
  amber = '#ffc078',
  mint = '#88e4d8',
  red = '#ff8b77';
function box(x, y, w, h, color, ctx = c) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
const rect = (x, y, w, h, color) => box(x, y, w, h, color, u);
function line(x1, y1, x2, y2, col, w = 1, ctx = u) {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
function oval(x, y, w, h, col, ctx = c) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}
function glow(x, y, r, color, ctx = c) {
  const q = ctx.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, color);
  q.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = q;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function gradient(x, y, x2, y2, stops, ctx = u) {
  const q = ctx.createLinearGradient(x, y, x2, y2);
  stops.forEach(([p, s]) => q.addColorStop(p, s));
  return q;
}
function shade(alpha = 0.68) {
  if (touchMode) {
    u.save();
    u.resetTransform();
    rect(0,0,U.width,U.height,'rgba(3,9,16,'+alpha+')');
    u.restore();
    return;
  }
  rect(0, 0, 640, 360, 'rgba(3,9,16,' + alpha + ')');
}
function font(size, bold, mono = false) {
  return (
    (bold ? 'bold ' : '') +
    size +
    'px ' +
    (mono ? '"Consolas",monospace,' : '') +
    '"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'
  );
}
function txt(s, x, y, size = 11, col = white, align = 'left', bold = false, max = 630, mono = false) {
  u.font = font(size, bold, mono);
  u.textAlign = align;
  u.textBaseline = 'middle';
  u.fillStyle = col;
  u.fillText(String(mobileWords(s)), Math.round(x), Math.round(y), max);
}
function mono(s, x, y, size = 10, col = muted, align = 'left', max = 625) {
  txt(s, x, y, size, col, align, true, max, true);
}
function wrap(s, w, size) {
  u.font = font(size, false);
  let lines = [],
    row = '';
  for (const l of s) {
    if (l === '\n' || u.measureText(row + l).width > w) {
      lines.push(row);
      row = '';
    }
    if (l !== '\n') row += l;
  }
  lines.push(row);
  return lines;
}
function para(s, x, y, w, size = 11, col = white, leading = 18) {
  wrap(s, w, size).forEach((l, i) => txt(l, x, y + i * leading, size, col));
}
function frame(x, y, w, h, edge = '#759195', fill = '#0b1922f7') {
  rect(x + 3, y + 4, w, h, '#02070b88');
  rect(x, y + 2, w, h - 4, edge);
  rect(x + 2, y, w - 4, h, edge);
  rect(x + 1, y + 3, w - 2, h - 6, fill);
  rect(x + 3, y + 1, w - 6, h - 2, fill);
  rect(x + 4, y, 10, 1, white);
  rect(x + w - 14, y + h - 1, 10, 1, edge);
}
function pointer(x, y, col = amber) {
  for (let i = 0; i < 4; i++) rect(x + i * 2, y - 4 + i, 2, 9 - i * 2, col);
}
function keycap(key, x, y, w = 15, col = white) {
  rect(x, y - 7, w, 14, '#09151dea');
  rect(x, y + 6, w, 1, col);
  mono(key, x + w / 2, y, 9, col, 'center');
}
function footer(msg, y = 314) {
  txt(msg, 320, y, 10, muted, 'center', false, 542);
}
function scan() {
  if (settings.low) return;
  for (let i = 0; i < 360; i += 2) rect(0, i, 640, 1, '#08101b0a');
}
function drawArt(key, dx = 0, dy = 0, dw = 640, dh = 360) {
  const img = art[key] || art.dorm;
  if (img) c.drawImage(img, dx, dy, dw, dh);
}
function slice(img, x, y, w, h) {
  const dst = document.createElement('canvas');
  dst.width = 640;
  dst.height = 360;
  const dc = dst.getContext('2d');
  dc.imageSmoothingQuality = 'high';
  dc.drawImage(img, x, y, w, h, 0, 0, 640, 360);
  return dst;
}

;
let audio,
  bus = {},
  noise,
  beat = 0,
  beatGap = 0,
  tickGap = 0,
  windGap = 0;
const soundChannels = ['music', 'sfx', 'amb'];
function audioStart() {
  // Call synchronously inside the trusted input event, before fullscreen.
  if (document.hidden) return;
  if (!audio || audio.state === 'closed') {
    audio = undefined;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    let next;
    try {
      next = new Context();
      const channels = {};
      for (const k of soundChannels) {
        const gain = (channels[k] = next.createGain());
        gain.gain.value = settings[k] / 10;
        gain.connect(next.destination);
      }
      noise = next.createBuffer(1, next.sampleRate * 2, next.sampleRate);
      const n = noise.getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
      bus = channels;
      audio = next;
      beatGap = tickGap = windGap = 0;
    } catch {
      next?.close?.()?.catch(() => {});
      audio = undefined;
      return;
    }
  }
  // Embedded browsers can reject a resume, or leave it pending until the
  // next gesture. Always allow a new tap to retry an interrupted context.
  if (audio.state !== 'running') {
    try {
      audio.resume?.()?.catch(() => {});
    } catch {}
  }
}
function audioVisibility() {
  if (!audio || audio.state === 'closed') return;
  if (document.hidden) {
    try {
      audio.suspend?.()?.catch(() => {});
    } catch {}
  } else audioStart();
}
function installAudioGestures() {
  const wake = (e) => {
    if (e.isTrusted && (e.type !== 'pointerup' || e.pointerType !== 'mouse')) audioStart();
  };
  // A touch pointerdown may not count as user activation. Capture the
  // release even when a joystick or action key consumes the later click.
  for (const name of ['pointerup', 'touchend'])
    document.addEventListener(name, wake, { capture: true, passive: true });
  window.addEventListener('pageshow', audioVisibility);
  window.addEventListener('focus', audioVisibility);
}
function note(hz, seconds, volume = 0.05, type = 'sine', channel = 'sfx', delay = 0, fall = 1) {
  if (audio?.state !== 'running') return;
  const a = audio,
    b = a.createGain(),
    start = a.currentTime + delay;
  let src;
  if (type === 'noise') {
    src = a.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    let filter = a.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = hz;
    src.connect(filter);
    filter.connect(b);
  } else {
    src = a.createOscillator();
    src.type = type;
    src.frequency.setValueAtTime(hz, start);
    src.frequency.exponentialRampToValueAtTime(hz * fall, start + seconds);
    src.connect(b);
  }
  b.gain.setValueAtTime(0.0001, start);
  b.gain.exponentialRampToValueAtTime(
    volume,
    start + Math.min(0.28 * seconds, channel === 'amb' ? 0.6 : 0.033),
  );
  b.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  b.connect(bus[channel]);
  src.start(start);
  src.stop(start + seconds + 0.04);
}
function sound(id) {
  if (!audio) return;
  switch (id) {
    case 'step':
      note(290, 0.12, 0.11, 'noise');
      note(97, 0.09, 0.038, 'sine', 'sfx', 0, 0.65);
      break;
    case 'door':
      note(380, 0.36, 0.09, 'noise');
      note(151, 0.2, 0.053, 'triangle', 'sfx', 0.1, 0.5);
      break;
    case 'knock':
      for (const d of [0, 0.24, 0.62]) {
        note(176, 0.21, 0.17, 'sine', 'sfx', d, 0.71);
        note(660, 0.11, 0.16, 'noise', 'sfx', d);
      }
      break;
    case 'paper':
      note(2100, 0.32, 0.06, 'noise');
      note(1200, 0.21, 0.04, 'noise', 'sfx', 0.08);
      break;
    case 'type':
      for (let j = 0; j < 5; j++) note(1600, 0.07, 0.06, 'noise', 'sfx', j * 0.105);
      break;
    case 'bell':
      for (let j = 0; j < 3; j++) note(784, 1.9, 0.039, 'triangle', 'sfx', 0.19 * j);
      break;
    case 'buzz':
      for (let i = 0; i < 2; i++) note(87, 0.36, 0.084, 'triangle', 'sfx', i * 0.39);
      break;
    case 'chapter':
    case 'ok':
      [293.66, 440, 554.37].forEach((n, i) => note(n, 1.1, 0.051, 'sine', 'sfx', i * 0.135));
      break;
    case 'no':
      note(196, 0.34, 0.05, 'triangle', 'sfx', 0, 0.6);
      break;
    case 'ping':
      note(530, 0.27, 0.029);
      note(790, 0.39, 0.024, 'sine', 'sfx', 0.078);
      break;
    case 'chalk':
      note(1900, 0.61, 0.09, 'noise');
      break;
    default:
      note(480, 0.08, 0.029, 'triangle');
  }
}
const themes = [
  [62, 69, 73, 0, 76, 0, 71, 69, 57, 0, 64, 66, 0, 61, 0, 0],
  [50, 0, 57, 58, 0, 0, 64, 0],
  [45, 52, 0, 60, 59, 0, 56, 0],
  [60, 67, 72, 76, 74, 0, 64, 0, 65, 69, 0, 71, 67, 0, 0, 0],
  [45, 52, 57, 60, 52, 0, 59, 62],
  [38, 0, 45, 50, 0, 56, 0, 0],
  [38, 0, 45, 0, 50, 0, 52, 0, 54, 0, 52, 0],
  [62, 69, 73, 76, 78, 76, 71, 69, 57, 64, 66, 69, 73, 0, 69, 0],
];
function tickSound(dt) {
  if (audio?.state !== 'running') return;
  for (const k in bus) bus[k].gain.setTargetAtTime(settings[k] / 10, audio.currentTime, 0.06);
  const natural = ending?.id === 4 || ending?.id === 5,
    ch = screenMode === 'title' ? (book.night ? 7 : 0) : natural ? (ending.id === 5 ? 7 : 0) : g.ch;
  if ((beatGap -= dt) <= 0) {
    beatGap = [0.72, 0.91, 0.66, 0.63, 0.45, 0.78, 1.13, 0.52][ch];
    const pattern = themes[ch],
      n = pattern[beat % pattern.length];
    beat++;
    if (n && !(natural && ch === 0)) {
      const hz = 440 * 2 ** ((n - 69) / 12);
      note(hz, 2.5, 0.047, 'sine', 'music');
      note(hz * 2.002, 1.1, 0.008, 'sine', 'music');
      if (beat % 4 === 1) note(hz * 0.5, 4, 0.034, 'triangle', 'music');
    }
  }
  if ((tickGap -= dt) <= 0) {
    tickGap = ch === 1 ? [0.78, 0.95, 1.18][v.phase || 0] : ch > 3 ? 1.24 : 1;
    if (!natural && screenMode === 'play' && ch !== 3) {
      note(ch >= 4 ? 96 : 880, 0.13, 0.031, 'noise', 'amb');
      note(ch >= 4 ? 62 : 460, 0.105, 0.015, 'triangle', 'amb', 0, 0.63);
    }
  }
  if ((windGap -= dt) <= 0) {
    windGap = 2.4;
    note(natural ? 1050 : ch === 3 ? 580 : 390, 5.3, natural ? 0.068 : 0.048, 'noise', 'amb');
    if (ch >= 4 && ch < 7) {
      note(46, 4, 0.05, 'sine', 'amb', 0, 1.06);
      if (ch === 4) note(332, 1.3, 0.019, 'triangle', 'amb', 0.4, 1.48);
    }
    if (ch === 3 && g.room === 'home') {
      note(850, 0.28, 0.017, 'sine', 'amb');
      note(650, 0.21, 0.018, 'sine', 'amb', 0.2);
    }
  }
}

;
// Feet are the origin. The upper and lower halves animate separately.
const hair = [
  '      xxx  xx       ',
  '    xxhhhhxhhxx x   ',
  '  xxhhhhhhhhhbhxx   ',
  ' xhhbbhhhhhhhhhbhx  ',
  ' xhbbhhhhhhhbhhhhxx ',
  'xhhhbhhhhhhhhhhhhhx ',
  'xhhhhhhhhhhhhhahhhhx',
  'xhhahhahhhahhahhhahx',
  'xhaahahhaahahhaaaahx',
  'xaaahahhaaahahhaaaax',
  ' xaaaxahaxxahxxaaax ',
  ' xaxfxaaxffaxffxax  ',
  '  xxfxfxffffxfffx   ',
  '   xfffefffffeffx   ',
  '   xfffefffffeffx   ',
  '    xffssffffffx    ',
  '     xxssffffxx     ',
  '       xxxxxxx      ',
];
function actor(x, y, dir = 0, walk = 0, type = 'lin', size = 2, pose = '', clock = t, seat = 0) {
  x = Math.round(x);
  y = Math.round(y);
  const ghost = type === 'copy',
    buddy = type === 'zhou',
    mother = type === 'mom',
    father = type === 'dad',
    darkInk = ghost ? '#101820' : '#101123',
    skin = ghost ? '#c8d6d4' : '#f6bf91',
    cloth = buddy ? '#8a5145' : mother ? '#9b655a' : father ? '#626451' : ghost ? '#9cb8be' : '#375278',
    light = ghost ? '#e8ffff' : buddy || mother ? '#d08d64' : father ? '#aaa080' : '#6683a1',
    shadow = ghost ? '#466171' : buddy || mother ? '#533245' : '#232f50',
    trim = ghost ? '#ff7866' : buddy ? '#b4d8ce' : mother ? '#f8cc92' : '#efa65f';
  const p = {
    x: darkInk,
    h: buddy || father ? '#50373a' : '#25223a',
    b: ghost ? '#6e8995' : '#433952',
    a: '#171628',
    f: skin,
    s: '#c57f6a',
    e: '#2b1d2e',
  };
  const stride = walk ? Math.round(3 * Math.sin(walk)) : 0,
    up = walk ? Math.round(Math.abs(Math.sin(walk)) * 2) : 0,
    breath = !settings.low && Math.cos(clock * 2.3) > 0.52 ? 1 : 0;
  const side = dir === 1 || dir === 2,
    back = dir === 3,
    phone = pose === 'phone';
  oval(x, y - 1, 12 * size + up, 2.6 * size, '#050a17a6');
  c.save();
  c.translate(x, y);
  c.scale(dir === 2 ? -size : size, size);
  const cx = (a, b, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(a, b, w, h);
  };
  if (ghost) {
    glow(0, -24, 27, '#b6efff50');
  }
  for (let i = 0; i < 2; i++) {
    let dx = side ? (i ? 1 : -1) * (1 + stride) : i ? 1 : -6,
      dy = side ? (i ? Math.min(0, stride) : Math.min(0, -stride)) : i ? stride : -stride;
    if (seat) {
      dy = 0;
      dx += Math.round(seat * (side ? 4 : 0));
    }
    cx(dx - 1, -15, 7, 14 + dy, darkInk);
    cx(dx, -15, 5, 12 + dy, i ? '#27304a' : '#1b243e');
    cx(dx + 3, -10, 1, 6 + dy, '#394465');
    cx(dx - (side ? 0 : 1), -4 + dy, 7, 4, darkInk);
    cx(dx, -3 + dy, 5, 2, '#68748a');
    cx(dx, -2 + dy, 6, 1, back ? '#9f9a92' : '#eedbc1');
  }
  c.translate(0, -up + Math.round(seat * 6));
  cx(-8, -27, 16, 15, darkInk);
  cx(-7, -27, 14, 13, shadow);
  cx(-6, -26, 12, 10, cloth);
  cx(-6, -14, 12, 1, cloth);
  if (!back) {
    cx(side ? 5 : 0, -24, 1, 10, '#1c2339');
    cx(side ? 4 : -1, -23, 1, 5, '#f0ce9d');
    cx(-5, -17, 4, 1, shadow);
  } else {
    cx(-5, -23, 10, 2, shadow);
    cx(-3, -21, 6, 1, light);
    cx(-6, -18, 12, 1, shadow);
    cx(3, -20, 2, 2, trim);
  }
  c.translate(0, -breath);
  for (const i of side ? [-1] : [-1, 1]) {
    const a = side ? -3 - stride : i < 0 ? -9 : 5,
      b = Math.round(i * stride * 0.5);
    cx(a, -25 + b, 5, 12, darkInk);
    cx(a + 1, -24 + b, 3, 8, cloth);
    cx(a + 1, -24 + b, 3, 2, light);
    cx(a + 1, -16 + b, 3, 2, skin);
  }
  if (phone || pose === 'hand' || seat > 0.4) {
    const ax = side ? 5 : 1;
    cx(ax - 2, -22, 7, 5, darkInk);
    cx(ax - 1, -21, 6, 3, cloth);
    cx(ax + 4, -22, 3, 3, skin);
    if (phone) {
      cx(ax + 4, -27, 5, 6, darkInk);
      cx(ax + 5, -26, 3, 4, '#a4fff1');
      cx(ax + 4, -22, 1, 1, white);
    }
  }
  cx(-8, -29, 16, 5, darkInk);
  cx(-7, -28, 14, 3, trim);
  cx(-5, -26, 10, 2, ghost ? '#dbefff' : '#b56045');
  cx(-6, -28, 11, 1, '#ffdc96');
  if (back) {
    cx(-6, -25, 12, 2, light);
    cx(-4, -23, 8, 1, light);
  }
  c.translate(side ? 1 : 0, phone || pose === 'bow' ? 2 : 0);
  for (let j = 0; j < hair.length; j++)
    for (let i = 0; i < 20; i++) {
      let code = hair[j][i];
      if (code === ' ') continue;
      if (back && j > 8 && code !== 'x') code = j > 13 ? 'a' : 'h';
      if (side && j >= 9 && i < 12 && code !== 'x') code = j > 12 ? 'a' : 'h';
      if (side && j === 13 && i === 10) code = 'f';
      if (code === 'e' && j === 13 && mod(clock, 4.2) < 0.14) code = 'f';
      cx(i - 10, j - 45, 1, 1, p[code]);
    }
  if (back) {
    cx(-7, -34, 14, 4, '#19182a');
    cx(-5, -30, 10, 2, '#19182a');
  }
  if (side && !back) {
    cx(-5, -34, 6, 3, '#19182a');
    cx(0, -32, 2, 2, skin);
    cx(2, -33, 5, 4, skin);
    cx(5, -33, 1, 3, darkInk);
    cx(7, -31, 1, 1, skin);
  }
  if (ghost && !back) cx(3, -31, 1, 1, '#ff704d');
  if (!ghost) {
    cx(-8, -41, 1, 3, '#bb785e');
    cx(-7, -42, 2, 1, '#f9bb77');
    cx(-5, -43, 3, 1, '#cf8a66');
    cx(-9, -24, 1, 5, trim);
  }
  if (buddy) {
    cx(-10, -41, 19, 4, '#45716f');
    cx(-8, -44, 15, 4, '#527f73');
    cx(-10, -38, 20, 2, '#284052');
  }
  if (father) {
    cx(-7, -32, 5, 2, '#958c79');
    cx(2, -32, 5, 2, '#958c79');
  }
  if (mother) {
    cx(-11, -39, 4, 12, '#2d2030');
    cx(-13, -37, 3, 7, '#382e3b');
    cx(-11, -33, 3, 1, trim);
  }
  c.restore();
}

;
// Interaction coordinates refer to the floor, not the sprite's head.
function spot(id, name, x, y, run, main = false, r = 39, tip = 79) {
  return { id, name, x, y, run, main, r, tip };
}
function door(id, name, x, y, room, toX, toY = 284, main = false) {
  return spot(id, name, x, y, () => enter(room, toX, toY), main, 45);
}
function points() {
  return scenes[g.room]?.() || [];
}
function near() {
  const list = points()
    .map((p) => ({ ...p, d: Math.hypot(p.x - g.x, (p.y - g.y) * 1.22) }))
    .filter((p) => p.d < p.r)
    .sort((a, b) => a.d - b.d);
  if (lastNear !== list.map((p) => p.id).join()) {
    lastNear = list.map((p) => p.id).join();
    focusIndex = 0;
  }
  return list.length ? list[focusIndex % list.length] : null;
}
const walkAreas = {
  dorm: [
    90,
    587,
    264,
    339,
    [
      [446, 516, 240, 277],
      [80, 130, 321, 360],
      [522, 610, 319, 360],
    ],
  ],
};
function allowed(x, y) {
  const [l, r, top, bot, blocks = []] = walkAreas[g.room] || [26, 614, 245, 335];
  if (g.room === 'square' && f.decroute === 'auto' && x > 280 && x < 307 && y < 296) return false;
  return (
    x >= l &&
    x <= r &&
    y >= top &&
    y <= bot &&
    !blocks.some(([a, b, d, e]) => x > a && x < b && y > d && y < e)
  );
}
function interact(p = near()) {
  if (!p) {
    notify('走近物品再按 E   ·   Tab 查看调查目标', 1.7);
    return;
  }
  autoWalk = null;
  handTime = 0.3;
  g.dir = p.y < g.y + 6 ? 3 : p.x > g.x ? 1 : 2;
  pressed.clear();
  walking = 0;
  p.run();
  save();
}
function clickFloor(x, y) {
  if (overlay || f.escaping || screenMode !== 'play' || ending || lock > 0 || titleBeat > 0) return;
  const p = points()
    .filter((p) => Math.abs(p.x - x) < 26 && y >= p.y - p.tip - 16 && y < p.y + 16)
    .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
  if (p && Math.hypot(p.x - g.x, (p.y - g.y) * 1.22) < p.r) return interact(p);
  const [l, r, top, bot] = walkAreas[g.room] || [26, 614, 245, 335];
  const goal = { x: clamp(p?.x ?? x, l, r), y: clamp(p?.y ?? y, top, bot), p };
  const via = { home: 330, dorm: 301, library: 301, square: 301 }[g.room];
  autoWalk =
    via && Math.abs(goal.x - g.x) > 40 ? { x: g.x, y: via, next: { x: goal.x, y: via, next: goal } } : goal;
}
function move(dt) {
  const down = (a, b) => Number(pressed.has(a) || pressed.has(b));
  let dx = down('d', 'arrowright') - down('a', 'arrowleft'),
    dy = down('s', 'arrowdown') - down('w', 'arrowup');
  const usingStick = !dx && !dy && (stick.x || stick.y);
  if (usingStick) {
    dx = stick.x;
    dy = stick.y;
  }
  if (dx || dy) autoWalk = null;
  if (autoWalk) {
    dx = autoWalk.x - g.x;
    dy = autoWalk.y - g.y;
    if (Math.hypot(dx, dy) < 4) {
      const p = autoWalk.p;
      autoWalk = autoWalk.next ?? null;
      if (p) interact(p);
      walking = 0;
      return;
    }
  }
  const mag = Math.hypot(dx, dy);
  if (!mag) {
    walking = 0;
    return;
  }
  const speed = usingStick ? 177 * mag : pressed.has('shift') ? 177 : 106;
  const n = Math.min(autoWalk ? 1 : Infinity, dt * speed / mag);
  dx *= n;
  dy *= n;
  g.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 2) : dy > 0 ? 0 : 3;
  const xx = g.x,
    yy = g.y;
  if (allowed(g.x + dx, g.y)) g.x += dx;
  if (allowed(g.x, g.y + dy)) g.y += dy;
  if (g.x === xx && g.y === yy) {
    walking = 0;
    if (autoWalk) {
      const p = autoWalk.p;
      autoWalk = null;
      if (p && Math.hypot(p.x - g.x, p.y - g.y) < p.r) interact(p);
    }
    return;
  }
  walking += dt * 10.4;
  stepTime -= dt;
  if (stepTime <= 0) {
    sound('step');
    stepTime = 0.31;
  }
}
function worldKey(k) {
  if (k === 'escape') pauseMenu();
  else if (k === 'tab') phone();
  else if (k === 'q') bag();
  else if (k === 'h') hint();
  else if (k === 'r') focusIndex++;
  else if (isOK(k)) interact();
}
function update(dt) {
  t += dt;
  lock = Math.max(0, lock - dt);
  fade = Math.max(0, fade - dt);
  handTime = Math.max(0, handTime - dt);
  knockPulse = Math.max(0, knockPulse - dt);
  toastTime = Math.max(0, toastTime - dt);
  tickSound(dt);
  if (overlay) {
    if (overlay.type === 'talk') typeText(dt);
    if (overlay?.type === 'puzzle') overlay.tick?.(dt);
    walking = 0;
  }
  const sitting = overlay?.seat ? 1 : 0;
  sit += clamp(sitting - sit, -dt * 4, dt * 4);
  if (screenMode !== 'play' || overlay) return;
  if (ending) {
    tickEnd(dt);
    return;
  }
  banner = Math.max(0, banner - dt);
  if (titleBeat > 0) {
    titleBeat -= dt;
    if (titleBeat <= 0) beginLoop();
    return;
  }
  if (Math.floor(g.time + dt) > Math.floor(g.time)) save();
  g.time += dt;
  if (lock <= 0 && !f.escaping) move(dt);
  if (!overlay && !f.transit) timeEvents(dt);
}
function dispatch(k) {
  
  if (overlay) {
    overlay.key(k);
    return;
  }
  if (screenMode === 'title') {
    titleKey(k);
    return;
  }
  if (ending) {
    endKey(k);
    return;
  }
  if (lock > 0 || titleBeat > 0 || f.escaping) return;
  worldKey(k);
}

;
function closeUI() {
  overlay = null;
  pressed.clear();
  autoWalk = null;
  lock = 0.07;
}
function talk(lines, done, seat = false) {
  if (typeof lines === 'string') lines = [lines];
  const o = (overlay = {
    type: 'talk',
    lines,
    i: 0,
    len: 0,
    seat,
    done,
    key(k) {
      if (isOK(k) || k === 'control' || k === 'escape') {
        const s = lines[o.i];
        if (k === 'control' && !book.seen[s]) return;
        if (o.len < s.length && !book.seen[s]) {
          o.len = s.length;
          return;
        }
        book.seen[s] = 1;
        if (++o.i === lines.length) {
          closeUI();
          done?.();
          save();
          return;
        }
        o.len = 0;
      }
    },
  });
  pressed.clear();
  sound('ping');
}
function typeText(dt) {
  const o = overlay,
    s = o.lines[o.i];
  o.len += dt * (settings.fast ? 500 : 28);
  if (pressed.has('control') && book.seen[s] && o.len > 3) o.key('control');
}
function drawTalk(o) {
  if (touchMode) {
    hit(-1500,-1500,3600,3600,() => o.key(' '));
    return;
  }
  const s = o.lines[o.i],
    i = s.indexOf('|'),
    who = i < 0 ? '林序' : s.slice(0, i),
    body = s.slice(i + 1);
  const system = /进度|终端|系统|日志|执行|路线|权限/.test(who);
  const ink = system ? mint : amber;
  const y = g.y < 222 ? 245 : 238;
  rect(
    0,
    182,
    640,
    178,
    gradient(0, 182, 0, 360, [
      [0, 'transparent'],
      [1, '#030914cc'],
    ]),
  );
  frame(50, y, 540, 96, '#708189', '#0a1620fa');
  rect(50, y + 6, 2, 23, ink);
  txt(who, 69, y + 17, 12, ink, 'left', true);
  mono(pad(o.i + 1) + '   /   ' + pad(o.lines.length), 570, y + 17, 9, muted, 'right');
  para(body.slice(0, Math.floor(o.len)), 69, y + 42, 496, 12.5, white, 18);
  txt(book.seen[s] ? 'Ctrl  跳过已读     SPACE  继续' : 'SPACE  继续', 558, y + 81, 8.5, muted, 'right');
  pointer(565, y + 81 + Math.round(Math.sin(t * 4)), ink);
  hit(0, 0, 640, 360, () => o.key(' '));
}
function choose(title, rows, back = null, sub = '', at = 0) {
  pressed.clear();
  autoWalk = null;
  const o = (overlay = {
    type: 'choice',
    title,
    rows,
    sub,
    at,
    back,
    key(k) {
      const d = vert(k) || horiz(k);
      if (d) {
        o.at = mod(o.at + d, rows.length);
        sound('tick');
      }
      if (k === 'escape' && back) {
        closeUI();
        back();
        return;
      }
      if (isOK(k)) {
        const row = rows[o.at];
        if (!row[1]) {
          sound('no');
          return;
        }
        closeUI();
        sound('tick');
        row[1]();
        save();
      }
    },
  });
  return o;
}
function drawChoice(o) {
  shade(0.55);
  const h = 75 + o.rows.length * 25 + (o.sub ? 22 : 0),
    y = (360 - h) / 2;
  frame(123, y, 394, h);
  rect(123, y + 10, 2, 15, amber);
  txt(o.title, 144, y + 20, 14, white, 'left', true, 350);
  if (o.sub) txt(o.sub, 144, y + 42, 10, muted, 'left', false, 350);
  o.rows.forEach(([name, run], i) => {
    const b = y + 47 + i * 25 + (o.sub ? 22 : 0),
      on = o.at === i;
    if (on) {
      rect(135, b - 11, 370, 22, '#273942');
      pointer(143, b, amber);
    }
    txt(name, 158, b, 11, !run ? '#889799' : on ? amber : white, 'left', on, 336);
    hit(
      135,
      b - 11,
      370,
      22,
      () => {
        o.at = i;
        o.key('enter');
      },
      'row' + i,
    );
  });
  footer('↑ ↓  选择       E  确认' + (o.back ? '       Esc  返回' : ''), y + h - 14);
}
function confirmBox(title, run, back = closeUI, sub = '') {
  choose(
    title,
    [
      ['返回', back],
      ['确认', run],
    ],
    back,
    sub,
  );
}
function renderOverlay() {
  const o = overlay;
  if (o.type === 'choice') drawChoice(o);
  else if (o.type === 'talk') drawTalk(o);
  else o.draw();
}

;
// Render the logotype to a small offscreen grid, then enlarge without filtering.
let logo;
function drawLogo(x, y, scale = 1) {
  if (!logo) {
    logo = document.createElement('canvas');
    logo.width = 145;
    logo.height = 30;
    const a = logo.getContext('2d');
    a.textBaseline = 'top';
    a.font = '600 26px "Microsoft YaHei","SimHei",sans-serif';
    for (let i = 0; i < 5; i++) {
      a.fillStyle = '#fff2d6';
      a.fillText('永远差一步'[i], i * 29, 1);
    }
    const px = a.getImageData(0, 0, 145, 30);
    for (let i = 3; i < px.data.length; i += 4) px.data[i] = px.data[i] > 112 ? 255 : 0;
    a.putImageData(px, 0, 0);
  }
  u.save();
  u.imageSmoothingEnabled = false;
  u.shadowColor = '#061120';
  u.shadowOffsetX = 4;
  u.shadowOffsetY = 6;
  u.drawImage(logo, x, y, 290 * scale, 60 * scale);
  u.restore();
}
let autoLabel = 0;
function titleRows() {
  return [
    [
      t < autoLabel ? '继续执行' : '开始游戏',
      () =>
        loadSlot('auto')
          ? confirmBox(
              '从这个下午重新开始？',
              startGame,
              titleMenu,
              '当前自动存档会被替换。手动存档和收藏将保留。',
            )
          : startGame(),
    ],
    ['继续游戏', () => resumeMenu()],
    ['章节选择', chapterMenu],
    ['结局收藏', collection],
    ['设　置', () => options(titleMenu)],
  ];
}
function titleKey(k) {
  const d = vert(k) || horiz(k);
  if (d) {
    menuIndex = mod(menuIndex + d, 5);
    sound('tick');
  }
  if (isOK(k)) {
    sound('ping');
    titleRows()[menuIndex][1]();
  }
}
function drawTitle() {
  const night = book.night;
  drawDorm(night ? 'night' : 'title');
  actor(438, 275, 3, 0, 'lin', 2.06, '', t);
  if (touchMode && portrait.matches) {
    u.save();
    u.resetTransform();
    rect(0, 0, U.width, U.height, gradient(0,0,0,U.height,[
      [0,'#071427cf'],[.33,'#09152629'],[.55,'#0b1a2b51'],[1,'#030817e8'],
    ]));
    u.restore();
    if (!overlay) {
      mono(night ? '22:06' : '17:38', 47, 53, 23, amber);
      txt('冬日　·　宿舍 417', 143, 53, 21, white);
      drawLogo(42, 89, 1.88);
    }
    return;
  }
  rect(
    0,
    0,
    640,
    360,
    gradient(0, 0, 410, 0, [
      [0, '#07101cf2'],
      [0.36, '#07101cd6'],
      [0.72, '#08121d73'],
      [1, '#06101b00'],
    ]),
  );
  rect(
    0,
    265,
    640,
    95,
    gradient(0, 265, 0, 360, [
      [0, '#040f1c00'],
      [1, '#06101ca8'],
    ]),
  );
  scan();
  if (overlay) return;
  rect(43, 49, 15, 2, amber);
  mono(night ? '22:06' : '17:38', 65, 50, 10, amber);
  rect(103, 46, 1, 8, '#c7a47b');
  txt('冬日　·　宿舍 417', 114, 50, 9.5, white);
  drawLogo(40, 61);
  const s = 'ONE STEP BEHIND';
  for (let i = 0; i < s.length; i++) mono(s[i], 45 + i * 12.2, 132, 11, amber);
  titleRows().forEach(([name, run], i) => {
    const y = 178 + i * 26,
      on = menuIndex === i;
    if (on) {
      rect(
        42,
        y - 11,
        141,
        22,
        gradient(42, 0, 183, 0, [
          [0, '#e9874236'],
          [1, '#ffba7300'],
        ]),
      );
      pointer(44 + (settings.low ? 0 : Math.sin(4 * t) * 1.6), y);
    }
    txt(name.split('').join(' '), 62, y, 12.5, on ? amber : white, 'left', on);
    if (on) rect(138, y, 16, 1, amber);
    hit(35, y - 12, 142, 24, run, 'title' + i);
  });
  if (touchMode) {
    txt(document.documentElement.classList.contains('cached') ? '轻触选项开始游戏　·　离线可玩' : '轻触选项开始游戏',45,328,12,muted);
    return;
  }
  mono('↑ ↓', 44, 328, 10, muted);
  txt('选择', 70, 328, 9, muted);
  mono('ENTER', 105, 328, 10, muted);
  txt('确认', 140, 328, 9, muted);
  rect(174, 324, 1, 8, '#98aaac');
  txt('鼠标可点选', 186, 328, 9, muted);
}
function resumeMenu(back = titleMenu) {
  const slots = ['auto', 'manual'].map((k) => loadSlot(k));
  const rows = slots.map((s, i) => [
    (i ? '手动存档' : '自动存档') + (s ? '    ' + chapters[s.ch] + '  /  ' + labels[s.room] : '    —'),
    s ? () => restore(s) : null,
  ]);
  choose(
    '回到上次停下的地方',
    rows.concat([['返回', back]]),
    back,
    '记录保存在当前浏览器中。',
    slots[0] ? 0 : slots[1] ? 1 : 2,
  );
}
function pauseMenu() {
  choose(
    '暂停   /   ' + labels[g.room],
    [
      ['回到现场', closeUI],
      [
        '保存到手动栏',
        () => {
          save('manual');
          notify(storageOK ? '已保存至手动栏' : '浏览器限制存储，只在本次打开时有效', 3);
        },
      ],
      ['读取记录', () => resumeMenu(pauseMenu)],
      [
        '操作说明',
        () =>
          talk(
            [
              touchMode?'操作|左下摇杆轻推慢走，推到底快走。也可以点标记自动走近。靠近多个物品时，点「切换」更换目标。':'操作|WASD 或方向键移动，Shift 快走。E 检查，R 切换近处物品。也可以点击标记自动走近。',
              touchMode?'操作|轻触对话继续。通过「手机」调查，「道具」组合物品。需要帮助时点「提示」。':'操作|空格展开或推进，按住 Ctrl 快进已读。Tab 打开手机，Q 查看或组合道具，H 分级提示。',
            ],
            pauseMenu,
          ),
      ],
      ['设置', () => options(pauseMenu)],
      [
        '返回标题',
        () => {
          save();
          titleMenu();
        },
      ],
    ],
    closeUI,
    '游戏时间已停下。',
  );
}
function options(back) {
  const keys = ['music', 'sfx', 'amb', 'low', 'fast'];
  const o = (overlay = {
    type: 'options',
    i: 0,
    key(k) {
      let d = vert(k);
      if (d) o.i = mod(o.i + d, 7);
      if (k === 'escape' || (o.i === 6 && isOK(k))) return back();
      d = horiz(k) || (isOK(k) ? 1 : 0);
      if (!d) return;
      if (o.i === 5) {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.().catch(() => {});
        return;
      }
      if (o.i > 4) return;
      const a = keys[o.i];
      settings[a] = o.i < 3 ? clamp(settings[a] + d, 0, 10) : !settings[a];
      storeSlot('settings', settings);
      sound('tick');
    },
    draw() {
      shade();
      frame(148, 42, 344, 276);
      txt('设  置', 176, 66, 15, white, 'left', true);
      ['音乐', '音效', '环境音', '降低动态特效', '快速显示文字', '全屏切换', '返回'].forEach((name, i) => {
        const y = 100 + 27 * i,
          col = o.i === i ? amber : white;
        if (o.i === i) pointer(163, y);
        txt(name, 181, y, 12, col);
        if (i < 3)
          for (let j = 0; j < 10; j++)
            rect(336 + j * 12, y - 4, 9, 9, settings[keys[i]] > j ? col : '#283e4a');
        else if (i < 5) txt(settings[keys[i]] ? '打开' : '关闭', 455, y, 11, col, 'right');
        hit(
          160,
          y - 12,
          305,
          24,
          () => {
            o.i = i;
            if (i < 3 && settings[keys[i]] === 10) settings[keys[i]] = -1;
            o.key('e');
          },
          'opt' + i,
        );
      });
      footer('↑ ↓  选择      ← →  调整      Esc  返回', 295);
    },
  });
}
function chapterMenu() {
  if (!book.endings.length && !dev)
    return choose('章节选择', [['返回', titleMenu]], titleMenu, '完成任意结局后可以重访已到达的章节。');
  choose(
    '章节选择',
    chapters.map((n, i) => [
      pad(i) + '    ' + n,
      book.chapters[i]
        ? () =>
            confirmBox(
              '回到「' + n + '」？',
              () => restore(book.chapters[i]),
              chapterMenu,
              '从该章首次进入时的状态开始，替换自动存档。',
            )
        : null,
    ]),
    titleMenu,
  );
}
function collection() {
  const rows = endData.map((e, i) => [
    pad(i + 1) + '     ' + (book.endings.includes(i) ? e[0] : '未解锁    ·    ' + e[1]),
    () => (book.endings.includes(i) ? replay(i) : choose('未解锁', [['返回', collection]], collection, e[1])),
  ]);
  rows.push(['线索回顾    /    ' + book.archive.length, () => notes(true)], ['返回', titleMenu]);
  choose('结局收藏    ' + book.endings.length + ' / 6', rows, titleMenu);
}

;
function phoneShell() {
  frame(212, 14, 216, 332, '#92a1a2', '#050b13');
  rect(218, 20, 204, 320, '#10222c');
  rect(302, 23, 36, 3, '#05121a');
  mono('17:38', 234, 40, 11, white);
  for (let i = 0; i < 4; i++) rect(367 + i * 3, 43 - i * 2, 2, 2 + i * 2, white);
  rect(386, 37, 14, 7, white);
  rect(388, 38, 9, 5, '#447a70');
  rect(218, 54, 204, 1, '#39505a');
  rect(296, 331, 48, 2, muted);
}
function hint() {
  const a = currentTask();
  const lv = g.hints[a[0]] || 0;
  g.hints[a[0]] = Math.min(1, lv + 1);
  choose(
    '提示   /   ' + (lv ? '第二层' : '第一层'),
    [...(!lv ? [['再看一步', hint]] : []), ['回到现场', closeUI]],
    closeUI,
    a[lv + 1],
    lv ? 0 : 1,
  );
}
function phone() {
  if (!g.ch && f.optics && !f.app) return feed();
  const rows = [
    ['调查记录   /   ' + g.notes.length, () => notes(false)],
    ['当前任务提示', hint],
    ['随身物品', bag],
  ];
  if (f.app) {
    rows.push(
      ['人生进度  ·  预测', forecast],
      ['尝试卸载', () => talk('人生进度|权限不足。请在核心终端解除进程绑定。')],
    );
    if (g.ch) rows.push(['重新规划本轮', resetAsk]);
  }
  const o = (overlay = {
    type: 'phone',
    phone: true,
    i: 0,
    key(k) {
      if (k === 'tab' || k === 'escape') return closeUI();
      if (vert(k)) o.i = mod(o.i + vert(k), rows.length);
      if (isOK(k)) {
        closeUI();
        rows[o.i][1]();
        save();
      }
    },
    draw() {
      shade(0.52);
      phoneShell();
      txt('林序　/　物理系 · 大二', 234, 74, 11, mint, 'left', true);
      para(currentTask()[0], 234, 99, 171, 10.5, white, 16);
      rows.forEach(([l], i) => {
        let y = 149 + i * 26;
        if (o.i === i) {
          rect(226, y - 11, 188, 22, '#223a43');
          pointer(231, y);
        }
        txt(l, 246, y, 11, i === o.i ? amber : white);
        hit(225, y - 12, 190, 24, () => {
          o.i = i;
          o.key('e');
        });
      });
      footer('↑ ↓  选择    E  打开    Tab  合上', 315);
    },
  });
}
function notes(archive = false) {
  const ns = archive ? book.archive : g.notes,
    back = archive ? collection : phone;
  const o = (overlay = {
    type: 'notes',
    entries: ns,
    phone: true,
    i: 0,
    key(k) {
      if (k === 'escape' || k === 'tab') return back();
      if (ns.length) o.i = mod(o.i + vert(k) + horiz(k) * 8, ns.length);
    },
    draw() {
      shade();
      frame(64, 36, 512, 288);
      txt(archive ? '线索回顾' : '调查记录', 84, 61, 15, white, 'left', true);
      mono(ns.length ? pad(o.i + 1) + ' / ' + pad(ns.length) : '00', 553, 61, 11, muted, 'right');
      rect(80, 80, 478, 1, '#3e5860');
      rect(272, 91, 1, 185, '#3e5860');
      const a = ns[o.i],
        start = Math.floor(o.i / 8) * 8;
      ns.slice(start, start + 8).forEach((s, i) => {
        const y = 100 + i * 23;
        txt(pad(s.ch) + '   ' + s.title, 86, y, 10.8, s === a ? amber : white, 'left', s === a, 175);
        hit(78, y - 11, 186, 22, () => (o.i = start + i));
      });
      if (a) {
        txt(a.kind + '　/　第 ' + a.loop + ' 轮', 294, 107, 10, mint);
        txt(a.title, 294, 136, 14, white, 'left', true);
        para(a.body, 294, 166, 256, 11.5, white, 19);
      } else txt('还没有记录。', 107, 121);
      footer('↑ ↓  浏览      ← →  翻页      Esc  返回', 301);
    },
  });
}
function bag() {
  if (!g.items.length) return choose('随身物品', [['返回', closeUI]], closeUI, '书包还是空的。');
  const o = (overlay = {
    type: 'bag',
    i: clamp(g.pin, 0, g.items.length - 1),
    other: null,
    msg: '选择两件物品组合。',
    key(k) {
      if (k === 'escape' || k === 'q') {
        closeUI();
        return;
      }
      const d = vert(k) || horiz(k);
      if (d) {
        o.i = mod(o.i + d, g.items.length);
        g.pin = o.i;
        sound('paper');
      }
      if (!isOK(k)) return;
      const current = g.items[o.i];
      if (!o.other) {
        o.other = current;
        o.msg = '与「' + current + '」组合 …';
        return;
      }
      const pair = [o.other, current];
      o.other = null;
      if (pair.includes('座位残页') && pair.includes('打印残页')) {
        closeUI();
        registerPaper();
        return;
      }
      if (pair.includes('创作笔记') && pair.includes('纸星星')) {
        closeUI();
        ideaPuzzle();
        return;
      }
      o.msg = '边缘对不上。换一组试试。';
      sound('no');
    },
    draw() {
      shade();
      frame(131, 36, 378, 288);
      txt('随身物品', 154, 62, 15, white, 'left', true);
      mono(pad(o.i + 1) + ' / ' + pad(g.items.length), 487, 62, 11, amber, 'right');
      const start = Math.floor(o.i / 8) * 8;
      g.items.slice(start, start + 8).forEach((it, i) => {
        const y = 93 + i * 21,
          on = o.i === start + i;
        if (on) {
          rect(147, y - 9, 346, 19, '#283946');
          pointer(155, y);
        }
        txt(it, 170, y, 11, on ? amber : white);
        if (it === o.other) txt('已选', 478, y, 10, mint, 'right');
        hit(151, y - 10, 333, 20, () => {
          o.i = i + start;
          o.key('e');
        });
      });
      txt(o.msg, 320, 271, 11, mint, 'center');
      footer('↑ ↓  切换      E  选取 / 组合      Q  收起', 301);
    },
  });
}

;
// Shared terminal input. Each puzzle owns its validation and live preview.
function bench(id, title, rows, explain, check, done, preview, initial) {
  const values = v[id] ?? (v[id] = initial || rows.map(() => 0));
  const o = (overlay = {
    type: 'puzzle',
    mobileTitle: title,
    mobileText: explain,
    id,
    i: 0,
    a: values,
    msg: '',
    key(k) {
      if (k === 'escape') {
        closeUI();
        return;
      }
      if (vert(k)) {
        o.i = mod(o.i + vert(k), rows.length);
        sound('tick');
      }
      const d = horiz(k);
      if (d) {
        o.a[o.i] = mod(o.a[o.i] + d, rows[o.i][1].length);
        sound('tick');
        o.msg = '';
      }
      if (!isOK(k)) return;
      const error = check(o.a);
      if (error) {
        o.msg = error;
        sound('no');
        return;
      }
      closeUI();
      sound('ok');
      done(o.a);
      save();
    },
    draw() {
      shade(0.68);
      frame(57, 27, 526, 306, '#74969a');
      txt(title, 81, 51, 14, white, 'left', true, 398);
      mono('◆  ' + pad(o.i + 1) + ' / ' + pad(rows.length), 561, 51, 10, mint, 'right');
      rect(78, 69, 484, 1, '#42616b');
      para(explain, 81, 88, 473, 11, muted, 16);
      if (preview) preview(values, o.i);
      const start = 252 - 29 * (rows.length - 1);
      rows.forEach(([l, options], i) => {
        const y = start + 29 * i,
          col = i === o.i ? amber : white;
        if (i === o.i) {
          rect(82, y - 12, 474, 24, '#253842');
          pointer(91, y);
        }
        txt(l, 108, y, 11, col, 'left', false, 170);
        txt('‹', 294, y, 15, col);
        txt(options[values[i]], 414, y, 11.5, col, 'center', true, 195);
        txt('›', 534, y, 15, col);
        hit(90, y - 13, 324, 26, () => {
          o.i = i;
          o.key('a');
        });
        hit(414, y - 13, 141, 26, () => {
          o.i = i;
          o.key('d');
        });
      });
      if (o.msg) txt(o.msg, 320, 281, 10.5, red, 'center', false, 482);
      footer('↑ ↓  选择      ← →  调整      E  验证      Esc  暂离', 309);
      hit(290, 296, 145, 28, () => o.key('e'));
    },
  });
  return o;
}
function matchRanks() {
  const roster = ['117 · 沈意', '031 · 陈禾', '204 · 齐海'];
  bench(
    'rankPick',
    '参照对象 000   /   还原快照',
    metrics.map((k, i) => [k + '  ' + stamp[i] + '  ' + ['A', 'B', 'A'][i] + ' 座', roster]),
    'A 座 17:20 交接，陈禾先、沈意后。齐海一直在 B 座。按快照时间匹配。',
    (a) =>
      a[0] !== 1
        ? '17:10，A 座还没有换人。'
        : a[1] !== 2
          ? '财富榜提取自 B 座。'
          : a[2] !== 0
            ? '最后一张是 A 座的新读者。'
            : '',
    () => {
      f.matched = true;
      memo(
        'rank',
        '不存在的第一名',
        '031 的学业、204 的收入、117 的时间被并入 000。只要有一项领先，就换个维度。',
      );
      item('比较样本');
      talk(
        [
          '三块屏幕上，000 同时熄了。陈禾的卷子、齐海的账本、沈意的自习时间，各自有了名字。',
          '代签日志|417 林序仍在宿舍。为同时完成两项任务，按参照样本 000 自动签到。',
          '我一直在追的人，原来是从三个人身上各挑了最好的一截。现在，它还替我去上自习了。',
          '我什么时候答应过，让它替我做决定？',
        ],
        routeRank,
      );
    },
    (a) => {
      a.forEach((n, i) => {
        let x = 189 + 131 * i;
        mono(roster[n].slice(0, 3), x, 128, 14, mint, 'center');
        line(x, 141, 320, 161, '#47616e');
      });
      mono('000', 320, 164, 12, red, 'center');
    },
  );
}
function ideaPuzzle() {
  const options = ['循环的走廊', '更高的名次', '能分开的星光', '由玩家改写规则'];
  bench(
    'idea',
    '创作笔记   /   做成能玩的故事',
    [
      ['画面　·　纸上的两个孔', options],
      ['困境　·　走不出去的下午', options],
      ['动作　·　把决定权交还给谁', options],
    ],
    '页边写着三行小字。把小时候的把戏、今天的怪事和一个能亲手做的动作拼在一起。',
    (a) =>
      a[0] !== 2
        ? '把纸举到灯下。'
        : a[1] !== 0
          ? '门后面仍是宿舍。'
          : a[2] !== 3
            ? '这一次，谁能动笔？'
            : '',
    () => {
      g.CREATIVITY = 1;
      item('游戏原型');
      memo('prototype', '未命名的游戏', '光点、走廊、可以改写的规则。回到电脑前试试。', '构思');
      talk('我想把这一分钟做成一个游戏。先记下来，免得醒了就忘。');
    },
    () => {
      for (let i = 0; i < 2; i++) {
        glow(292 + i * 56, 145, 22, '#ffca8099', u);
        rect(290 + i * 56, 143, 4, 4, white);
      }
    },
  );
}

function beamPuzzle() {
  const mirrors = [
    [239, 174],
    [239, 117],
    [408, 117],
  ];
  const targets = [1, 1, 0];
  bench(
    'ray',
    '光学室   /   折转光路',
    mirrors.map((_, i) => ['反射镜 ' + (i + 1), ['＼', '／']]),
    '把左侧的光束送入右下方接收器。每面镜子让光转过一个直角。',
    (a) => {
      const i = targets.findIndex((n, j) => a[j] !== n);
      return i < 0 ? '' : '第 ' + (i + 1) + ' 面镜子把光送出了光路。';
    },
    () => {
      f.light = true;
      memo('light', '光路完成', '刚对准接收器，整章习题就被加入了任务。', '异常');
      talk(['仪器|信号稳定。实验记录已保存。', '人生进度|正在追加目标：今晚之前完成全部习题。']);
    },
    (a, k) => {
      const right = a[0] && a[1] && !a[2];
      rect(131, 105, 375, 81, '#05131e');
      rect(153, 169, 15, 10, '#c38051');
      rect(400, 178, 16, 6, right ? mint : muted);
      let x = 167,
        y = 174,
        dx = 1,
        dy = 0;
      for (let j = 0; j < 3; j++) {
        let [nx, ny] = mirrors[j];
        line(x, y, nx, ny, amber, 1.5);
        x = nx;
        y = ny;
        const sign = a[j] ? -1 : 1;
        [dx, dy] = [sign * dy, sign * dx];
        if (a[j] !== targets[j] || j === 2) {
          const n = dx < 0 ? 92 : dy < 0 ? 10 : 61;
          line(x, y, x + dx * n, y + dy * (y === 174 ? 10 : n), right ? mint : red, 1.5);
          break;
        }
      }
      mirrors.forEach(([x, y], i) => {
        let h = a[i] ? -7 : 7;
        line(x - 7, y - h, x + 7, y + h, i === k ? amber : white, 3);
        mono(i + 1, x + 16, y, 9, muted);
        hit(x - 12, y - 12, 24, 24, () => {
          overlay.i = i;
          overlay.key('d');
        });
      });
    },
    [0, 1, 1],
  );
}
function productPuzzle() {
  const rows = [
    ['输入', ['在线直播', '本地录音', '网页链接']],
    ['处理', ['整段保存', '十分钟切片', '按句切分']],
    ['输出', ['逐句循环', '加速播放', '生成文字摘要']],
  ];
  bench(
    'product',
    '数字产品   /   车上的听力课',
    rows,
    '沈意所在的校车没有网络。她希望按一下，就能重听没听懂的那句英语。',
    (a) =>
      a[0] !== 1
        ? '测试失败：进入隧道后无法连接网络。'
        : a[1] !== 2
          ? '她只想听一句。分段还是太长。'
          : a[2] !== 0
            ? '她按了按钮，但是没有再次听见这句话。'
            : '',
    () => {
      playbackPuzzle();
    },
    (a) => {
      const start = a[0] === 1,
        part = a[1] === 2,
        loop = !a[2];
      for (let i = 0; i < 108; i++) {
        const y = 146,
          h = Math.round(4 + Math.abs(Math.sin(i * 0.135) * Math.sin(i * 1.13)) * 19);
        const col = !start ? '#774841' : part && i > 45 && i < 68 ? amber : mint;
        rect(105 + i * 4, y - h, part && i % 23 === 0 ? 0 : 2, 2 * h, col);
      }
      if (start) rect(105 + (loop && part ? 184 + ((t * 57) % 86) : (t * 77) % 426), 119, 1, 55, white);
    },
  );
}
function syncPuzzle() {
  bench(
    'sync',
    '玻璃展厅   /   路线回放',
    routes.map((_, i) => ['第 ' + (i + 1) + ' 拍', routes]),
    '四条路线申请了同一个时段。按检查玻璃舱时记录的启动节拍排列它们。',
    (a) => {
      let i = a.findIndex((n, j) => rhythm[n] !== j + 1);
      return i < 0 ? '' : '第 ' + (i + 1) + ' 拍与舱内日志不符。可退出后按 Tab 翻查记录。';
    },
    () => {
      f.calibrated = true;
      memo(
        'split',
        '四个十五分钟',
        '四个模拟体各自使用了同一个十五分钟。系统将四条路线的最高表现同时写进了我的计划。',
      );
      talk(
        [
          '控制台|模拟体各用十五分钟。原始执行者：十五分钟内完成全部四项。',
          '执行日志|开始补写学习计划。玻璃反射由预测进程提前一帧渲染。',
          '第三个舱没有关灯。它在看我。',
        ],
        () => {
          f.escaping = true;
          v.escapeTime = 0;
          save();
        },
      );
    },
    (a, k) => {
      a.forEach((n, i) => {
        let x = 165 + i * 104;
        mono('0' + (n + 1), x, 124, 12, i === k ? amber : mint, 'center');
        if (i < 3) line(x + 18, 124, x + 84, 124, '#55727c');
      });
    },
  );
}

;
// Registration pins on the two sheets share the same spacing, so one match
// is ambiguous. All three holes need to coincide.
function registerPaper() {
  if (f.joined) return talk('缺口已经拼好了。三行时间的下方印着「校务档案大厅」。');
  const orig = [
    [0, 2],
    [4, 0],
    [6, 3],
  ];
  const o = (overlay = {
    type: 'puzzle',
    id: 'paper',
    x: -3,
    y: 2,
    msg: '移动薄纸。让三个青色孔圈分别套住底页的墨点。',
    key(k) {
      if (k === 'escape') {
        closeUI();
        return;
      }
      if (horiz(k) || vert(k)) {
        o.x = clamp(o.x + horiz(k), -4, 4);
        o.y = clamp(o.y + vert(k), -3, 3);
        sound('paper');
      }
      if (isOK(k)) {
        if (o.x || o.y) {
          o.msg = '透光处还有重影。看最上方那个孔，逐格修正。';
          sound('no');
          return;
        }
        closeUI();
        f.joined = true;
        item('拼接清单');
        memo(
          'join',
          '被拼接的清单',
          '回执留底　A 座 17:10、B 座 17:25、A 座 17:35。编号 000。出处是校务档案大厅。',
        );
        talk([
          '签到回执 · 背面|A 17:10　B 17:25　A 17:35\n校务档案大厅 · 榜单留底 000',
          !f.people
            ? '上头只有人名。去借阅记录那儿查一下他们的编号。'
            : allBoards()
              ? '这三个时间，我在大厅那三块屏幕上见过。'
              : '回执上怎么会有榜单的印章？去广场右边的档案大厅看看。',
        ]);
      }
    },
    draw() {
      shade(0.73);
      frame(73, 23, 494, 312);
      txt('透光检查   /   拼接残页', 94, 46, 14, white, 'left', true);
      txt(o.msg, 320, 74, 11, muted, 'center');
      const d = 16,
        dx = o.x * d,
        dy = o.y * d;
      rect(187, 126, 265, 109, '#e7ce9e');
      rect(195, 133, 248, 93, '#eedbb8');
      for (let j = 0; j < 6; j++) rect(213, 141 + j * 14, 183 + (j % 2) * 28, 1, '#cbb58c');
      mono('A   17:10', 214, 158, 10, '#583b34');
      mono('B   17:25', 214, 186, 10, '#583b34');
      mono('A   17:35', 214, 213, 10, '#583b34');
      rect(187 + dx, 126 + dy, 265, 109, '#1d7d8052');
      rect(187 + dx, 126 + dy, 265, 1, mint);
      rect(187 + dx, 235 + dy, 265, 1, mint);
      for (const [a, b] of orig) {
        const x = 301 + a * d,
          y = 151 + b * d;
        oval(x, y, 3, 3, '#3b2539', u);
        u.beginPath();
        u.arc(x + dx, y + dy, 6, 0, Math.PI * 2);
        u.strokeStyle = o.x || o.y ? '#087073' : '#318139';
        u.lineWidth = 1.7;
        u.stroke();
      }
      txt(
        o.x || o.y ? '套印偏移' : '编号归并   /   000',
        320,
        277,
        11,
        o.x || o.y ? muted : mint,
        'center',
        true,
      );
      footer('方向键  移动薄纸      E  合并      Esc  暂离', 311);
    },
  });
}
function tapePuzzle() {
  // These are strips of the same tape with different leading silences.
  const marks = [6, 12, 9],
    parts = ['算盘 / 房租', '碗碟 / 汤', '窗前 / 星星'];
  const offsets = v.tapeOffset ?? (v.tapeOffset = [11, 6, 13]);
  const o = (overlay = {
    type: 'puzzle',
    id: 'tape',
    i: 0,
    a: offsets,
    msg: '白线是剪口。把三条录音的起音点对齐各自的白线。',
    key(k) {
      if (k === 'escape') return closeUI();
      if (vert(k)) o.i = mod(o.i + vert(k), 3);
      if (horiz(k)) {
        o.a[o.i] = clamp(o.a[o.i] + horiz(k), 1, 16);
        sound('tick');
      }
      if (k === ' ') {
        playMemory(o.i);
        o.msg = [
          '算盘响了两下。父亲还在核对房租。',
          '母亲把碗放下，轻轻吹了一口气。',
          '灯绳响了一声。父亲说，往远一点挪。',
        ][o.i];
        return;
      }
      if (k === 'e' || k === 'enter') {
        const bad = o.a.findIndex((n, i) => n !== marks[i]);
        if (bad >= 0) {
          o.i = bad;
          o.msg =
            '第 ' +
            (bad + 1) +
            ' 轨还有' +
            (o.a[bad] > marks[bad] ? '空白，请把声音往左移。' : '重叠，请把声音往右移。');
          return;
        }
        closeUI();
        sound('ok');
        restoreTape();
      }
    },
    draw() {
      shade(0.68);
      frame(55, 24, 530, 312);
      txt('家庭录音   /   剪掉的声音', 79, 48, 14, white, 'left', true);
      mono('A  ◀◀  00:38', 559, 48, 10, amber, 'right');
      txt(o.msg, 79, 78, 11, muted, 'left', false, 483);
      parts.forEach((name, i) => {
        const y = 122 + i * 56,
          x = 192 + o.a[i] * 16,
          selected = i === o.i,
          match = o.a[i] === marks[i];
        if (selected) pointer(78, y);
        txt(name, 92, y, 11, selected ? amber : white);
        rect(186, y - 22, 370, 44, '#050f18');
        for (let j = 0; j < 23; j++) rect(192 + j * 16, y - 21, 1, 42, '#202e38');
        for (let j = 0; j < marks[i] * 4; j++) {
          let h = Math.abs(Math.sin(j * 0.71 + i) * 11) + 2;
          rect(192 + j * 4, y - h, 2, h * 2, '#54596c');
        }
        rect(x, y - 20, 96, 40, match ? '#23625366' : '#1b323f99');
        for (let j = 0; j < 24; j++) {
          let h = (Math.abs(Math.cos(j * 0.62 + i) * 16) * (25 - j)) / 25 + 2;
          rect(x + j * 4, y - h, 2, 2 * h, match ? mint : selected ? amber : muted);
        }
        rect(192 + marks[i] * 16, y - 22, 1, 44, white);
        rect(190 + marks[i] * 16, y - 22, 5, 3, white);
        hit(185, y - 24, 372, 48, () => {
          o.i = i;
          playMemory(i);
        });
      });
      txt('Ⅰ  考几分　　　 Ⅱ  吃快些　　　 Ⅲ  别输给别人', 320, 278, 10, mint, 'center');
      footer('↑ ↓  选轨     ← →  平移     空格  试听     E  修复     Esc  暂离', 312);
    },
  });
  playMemory(0);
}
function playMemory(i) {
  if (!i) {
    for (let j = 0; j < 4; j++) {
      note(480, 0.07, 0.05, 'triangle', 'sfx', j * 0.11, 0.6);
      note(1300, 0.1, 0.049, 'noise', 'sfx', j * 0.11);
    }
  } else if (i === 1) {
    note(834, 0.66, 0.038);
    note(1100, 0.48, 0.027, 'sine', 'sfx', 0.12);
    note(780, 0.6, 0.05, 'noise', 'sfx', 0.25);
  } else {
    sound('tick');
    note(391, 0.96, 0.04, 'sine', 'sfx', 0.2);
    note(587, 1, 0.03, 'sine', 'sfx', 0.5);
  }
}
function restoreTape() {
  f.restored = true;
  memo('source', '被切掉的半句话', '每句提醒后面都被剪掉了一段。系统只摘录了关于名次和风险的部分。');
  talk(
    [
      '父亲|别输在起跑线上……唉，房租又涨了。我就是怕你以后也这么算来算去。',
      '母亲|吃快点儿，作业还没写完呢。等等，汤烫，给你吹一吹。',
      '小时候的我|把灯关一下！我在纸上扎了两个洞。你们看，墙上有两颗星。',
      '父亲|再挪远一点……这回看清了。',
    ],
    () => notify('回到记忆走廊，最右边的门开了。', 4),
  );
}
// A two-pass pursuit. The predictive message directly schedules the other
// actor. The player must visit the complementary place before the route loops.
const echoStops = [105, 301, 548];
const echoNames = ['图书馆', '路灯', '宿舍'];
function echoForecast() {
  if (f.echoOpen) return talk('人生进度|校准完成。下次在宿舍会合。');
  const pass = f.echoOnce ? 1 : 0;
  g.timers.echo = 12;
  f.tracking = true;
  memo(
    'echo' + pass,
    '会合预报 ' + (pass + 1),
    pass
      ? '它从图书馆返回宿舍。我留在路灯下，用我的手机替它确认。'
      : '它会停在路灯下。我必须先在图书馆替它归还书。',
    '预测',
  );
  talk(
    pass
      ? '路线助手|执行者将进入宿舍。请在中间的路灯下确认它的身份。十二秒后撤销。'
      : '路线助手|执行者将停在路灯下。请前往左边的图书馆替它归还书。十二秒后撤销。',
  );
}
function echoAction(i) {
  if (i === 2 && f.echoOpen) {
    enter('mirror', 143, 283, 1);
    talk([
      '最优执行者|我会执行你的动作。你在左边，我在右边。',
      '最优执行者|你能接通电源。只有我能解锁同步方向。',
    ]);
    return;
  }
  if (!f.tracking) return talk('校园门禁|身份重复。请先用手机预测执行者下一步要去哪。');
  if (i !== (f.echoOnce ? 1 : 0))
    return talk('校园门禁|需要你去另一个位置协助。可从调查记录查看刚才的预报。');
  f.tracking = false;
  if (!f.echoOnce) {
    f.echoOnce = true;
    sound('paper');
    talk('借书机|光学教材已归还。它转身了。再用手机查一次接下来的行程。');
  } else {
    f.echoOpen = true;
    memo('twin', '互为证明', '它进门时需要我确认身份。原来它也不能独自执行这条路线。');
    sound('ok');
    talk('校园门禁|原始签名已验证。右边，宿舍通道已开放。');
  }
}

// The filter has retained the portrait but removed domestic details. The
// negatives are revealed only inside the moving viewfinder.
const negatives = [
  [153, 221, '餐桌上的汤', '碗里的热气'],
  [348, 101, '墙上的合影', '相框下的纸星星'],
  [584, 229, '柜里的账本', '夜班工资条'],
];
function negativePuzzle() {
  const recovered = v.recovered ?? (v.recovered = [false, false, false]);
  const o = (overlay = {
    type: 'puzzle',
    id: 'negative',
    x: 320,
    y: 180,
    msg: '在老照片里找回三处痕迹。移动取景框，在重影合拢时曝光。',
    key(k) {
      if (k === 'escape') {
        closeUI();
        return;
      }
      const dx = horiz(k),
        dy = vert(k);
      if (dx || dy) {
        o.x = clamp(o.x + dx * 6, 24, 616);
        o.y = clamp(o.y + dy * 6, 41, 310);
        return;
      }
      if (!isOK(k)) return;
      const i = negatives.findIndex(([x, y]) => Math.hypot(x - o.x, y - o.y) < 30);
      if (i < 0) {
        sound('no');
        o.msg = '这部分没有变化。看看照片下方还没点亮的物件。';
        return;
      }
      recovered[i] = true;
      o.msg = '显影完成　/　' + negatives[i][3];
      sound('paper');
      if (recovered.every(Boolean)) {
        closeUI();
        f.negative = true;
        memo('negative', '照片里的三样东西', '汤、纸星星和工资条。记录把家里的声音都当成了噪音。', '记忆');
        tapePuzzle();
      }
    },
    tick(dt) {
      const step = dt * 147;
      o.x = clamp(
        o.x +
          step *
            (stick.x +
              Number(pressed.has('arrowright') || pressed.has('d')) -
              Number(pressed.has('arrowleft') || pressed.has('a'))),
        24,
        616,
      );
      o.y = clamp(
        o.y +
          step *
            (stick.y +
              Number(pressed.has('arrowdown') || pressed.has('s')) -
              Number(pressed.has('arrowup') || pressed.has('w'))),
        41,
        310,
      );
    },
    draw() {
      drawArt('home');
      box(0, 0, 640, 360, '#001e30b0');
      for (let j = 0; j < 360; j += 3) box(0, j, 640, 1, '#0b1e3080');
      const x = Math.round(o.x),
        y = Math.round(o.y);
      for (const [i, [a, b]] of negatives.entries())
        if (recovered[i]) {
          c.drawImage(art.home, a - 33, b - 28, 66, 56, a - 33, b - 28, 66, 56);
          rect(a - 33, b + 28, 66, 1, mint);
        }
      c.drawImage(art.home, x - 48, y - 38, 96, 76, x - 48, y - 38, 96, 76);
      const nearby = negatives.findIndex(([a, b]) => Math.hypot(a - x, b - y) < 30),
        col = nearby >= 0 ? mint : white;
      for (let dx of [-1, 1])
        for (let dy of [-1, 1]) {
          rect(x + dx * 48, y + dy * 38, dx * -13, 2, col);
          rect(x + dx * 48, y + dy * 38, 2, dy * -13, col);
        }
      rect(x - 6, y, 13, 1, col);
      rect(x, y - 6, 1, 13, col);
      rect(0, 0, 640, 46, '#06131cf7');
      txt('底片  /  失焦的家', 21, 14, 11, amber, 'left', true);
      txt(o.msg, 21, 32, 10.5, white);
      mono('REC   0' + recovered.filter(Boolean).length + ' / 03', 617, 19, 11, mint, 'right');
      if (nearby >= 0) panelText(x, y + 52, 93, 'E  曝光', mint);
      rect(0, 304, 640, 56, '#06141cfa');
      negatives.forEach((n, i) =>
        txt(
          (recovered[i] ? '✓  ' : '') + n[2],
          162 + i * 157,
          320,
          11,
          recovered[i] ? mint : muted,
          'center',
        ),
      );
      footer('方向键  移动取景框      E  曝光      Esc  暂离', 343);
      hit(0, 48, 640, 255, (a, b) => {
        o.x = a;
        o.y = b;
        o.key('e');
      });
    },
  });
}
// Simulated client test. The button has to replay a complete sentence.
function playbackPuzzle() {
  const o = (overlay = {
    type: 'puzzle',
    id: 'playback',
    left: 0,
    right: 16,
    i: 0,
    playing: 0,
    msg: '把两枚剪辑标记移到第二句前后的静音区。保留完整的第二句。',
    key(k) {
      if (k === 'escape') return closeUI();
      if (vert(k)) o.i = 1 - o.i;
      if (horiz(k)) {
        if (o.i === 0) o.left = clamp(o.left + horiz(k), 0, o.right - 1);
        else o.right = clamp(o.right + horiz(k), o.left + 1, 16);
        sound('tick');
      }
      if (k === ' ') {
        o.playing = 0;
        for (let i = o.left; i < o.right; i++)
          if (i !== 4 && i !== 11)
            note([330, 370, 415, 330, 440][i % 5], 0.21, 0.034, 'sine', 'sfx', 0.15 * (i - o.left));
        o.playing = 0.15 * (o.right - o.left);
        return;
      }
      if (k !== 'enter' && k !== 'e') return;
      if (o.left !== 4 || o.right !== 11) {
        sound('no');
        o.i = o.left !== 4 ? 0 : 1;
        o.msg = (o.i === 0 ? '起点' : '终点') + '不在句间的灰色静音线。请把第二段波形完整框起来。';
        return;
      }
      closeUI();
      f.product = true;
      memo('product', '第一位用户', '沈意能听清那一句了。系统立刻要求获得更多用户。', '异常');
      sound('type');
      talk(['沈意 · 117|原来是连读！这次我听清了。', '人生进度|用户数 1 / 10000。请在本周内完成增长目标。']);
    },
    tick(dt) {
      o.playing = Math.max(0, o.playing - dt);
    },
    draw() {
      shade();
      frame(55, 35, 530, 290);
      txt('试听原型   /   第二句', 82, 63, 15, white, 'left', true);
      txt(o.msg, 82, 91, 11, muted, 'left', false, 474);
      rect(92, 116, 456, 110, '#06131c');
      for (let i = 0; i <= 16; i++)
        rect(104 + i * 27, 124, 1, 95, i === 4 || i === 11 ? '#b8c2c7' : '#1c2c38');
      for (let j = 0; j < 144; j++) {
        const x = 104 + j * 3,
          y = 171,
          dist = Math.min(Math.abs(j - 36), Math.abs(j - 99));
        const h = dist < 5 ? 1 : Math.abs(Math.sin(j * 0.12) * Math.sin(j * 3.4)) * 37 + 3;
        rect(x, y - h, 2, 2 * h, j >= 9 * o.left && j <= 9 * o.right ? mint : '#536374');
      }
      if (o.playing) rect(104 + (o.right - o.playing / 0.15) * 27, 130, 1, 80, white);
      [o.left, o.right].forEach((a, i) => {
        const x = 104 + 27 * a;
        rect(x, 118, 2, 108, o.i === i ? amber : white);
        rect(x - 4, 117, 10, 5, o.i === i ? amber : white);
        txt(i ? 'B' : 'A', x, 237, 11, o.i === i ? amber : white, 'center', true);
      });
      txt(o.i ? '调整 B  ·  终点' : '调整 A  ·  起点', 320, 262, 12, amber, 'center');
      footer('↑ ↓  切换标记     ← →  移动     空格  试听     E  发布     Esc  暂离', 299);
    },
  });
}

;
walkAreas.hall = [26, 613, 267, 337];
walkAreas.guard = [26, 614, 279, 336];
tasks[0] = () =>
  !f.optics
    ? ['完成今天的第一项学习任务。', '走到台灯下摊开的书前。', '按 E 操作光学实验。用方向键让两个亮斑分开。']
    : !f.app
      ? ['查看震动的手机。', '手机就在书本左边。', '走近手机按 E，或按 Tab。']
      : !f.knock
        ? ['等一等，听听门外的声音。', '合上手机。', '回到场景，等倒计时结束。']
        : g.room === 'hall'
          ? ['走到走廊尽头，找楼梯。', '周驰指向右侧。', '调查最右边的那扇门。']
          : ['离开宿舍，看看门外是谁。', '走向左边的宿舍门。', '最左侧贴着纸的门通向走廊。'];
scenes.dorm = () => [
  spot(
    'door',
    g.ch ? '走廊' : '宿舍门',
    155,
    275,
    () => {
      if (!g.ch && !f.knock) return talk(f.app ? '再等几秒。门外有人上楼。' : '先把桌上那一小节看完吧。');
      enter('hall', 64, 292, 1);
    },
    !!f.knock,
    45,
    107,
  ),
  spot(
    'clock',
    '墙钟',
    217,
    273,
    () => {
      memo('clock', '秒针的盲点', '秒针走完一圈，分针仍卡在 38 分。手机也是。', '异常');
      talk(g.ch ? '秒针明明走完了一圈。分针却往回弹了一格。' : '五点三十八。天暗得真快。');
    },
    false,
    31,
    136,
  ),
  spot(
    'plan',
    '学习计划',
    317,
    275,
    () => {
      sound('paper');
      memo('ink', '陌生的笔迹', '蓝笔的计划是我的。灰字「空白时间自动补齐」是谁写的？', '疑问');
      talk([
        '冬季计划|' + (f.optics ? '☑' : '□') + ' 光学 · 分辨本领　　□ 复习高数　　□ 整理考研资料',
        '便利贴|毕业前：100000 元。　考研方向：微电子与半导体。',
        '最下边多了一行灰字。「空白时间自动补齐。」这不是我的字。',
      ]);
    },
    false,
    42,
    129,
  ),
  spot(
    'book',
    f.optics ? '光学教材' : '光学 · 第一节',
    437,
    281,
    () => {
      if (f.optics) return talk('两颗星。靠得太近，看起来就只有一颗。');
      sound('paper');
      optics();
    },
    !f.optics,
    40,
    100,
  ),
  spot(
    'phone',
    '手机',
    393,
    277,
    () => (!f.optics ? talk('消息亮了一下。我把屏幕扣了回去。') : !f.app ? feed() : phone()),
    f.optics && !f.app,
    32,
    85,
  ),
  spot(
    'pc',
    '电脑',
    490,
    283,
    () => {
      sound('type');
      talk([
        '桌面|微电子课件、Python 练习、剪到一半的家教短片。',
        '上次给学生讲干涉时，画了个小动画。他问我，能不能做成游戏。',
      ]);
    },
    false,
    37,
    112,
  ),
  spot(
    'reflection',
    '窗玻璃',
    546,
    280,
    () => {
      memo('reflection', '慢了半拍', '玻璃里的我提前把手伸向了手机。', '异常');
      talk('我还没抬手，玻璃里的我已经在看手机了。');
    },
    false,
    39,
    119,
  ),
];
function optics() {
  const o = (overlay = {
    type: 'puzzle',
    seat: true,
    d: 2,
    msg: '缓慢拉开光点，找到刚好能分辨的最小间距。',
    key(k) {
      if (k === 'escape') return closeUI();
      if (horiz(k)) {
        o.d = clamp(o.d + horiz(k), 1, 12);
        sound('tick');
        return;
      }
      if (!isOK(k)) return;
      if (o.d !== 7) {
        sound('no');
        o.msg =
          o.d < 7
            ? '两个峰之间还没有清晰的暗谷，再拉开一点。'
            : '已经可以分辨。试着往回收，找到第一次分开的那一格。';
        return;
      }
      closeUI();
      f.optics = true;
      memo('optics', '分辨本领', '两个点光源刚能分开时，峰心相距 7 格。透镜能改变光的方向。');
      sound('ok');
      talk(
        [
          '学习计划|✓  光学　1.1　分辨本领',
          '物理系大二，离考研还有一年多。想读微电子、做半导体，光学这关得过去。下一项，高数……',
        ],
        () => {
          sound('buzz');
          feed();
        },
        true,
      );
    },
    draw() {
      shade(0.64);
      frame(80, 34, 480, 292);
      txt('光学实验   /   两颗星', 105, 58, 14, white, 'left', true);
      mono('01   RESOLUTION', 537, 58, 10, amber, 'right');
      rect(102, 79, 436, 140, '#061019');
      for (let i = 0; i < 19; i++) rect(104 + i * 24, 80, 1, 137, '#15232d');
      for (let x = 104; x < 537; x++) {
        let a = 0;
        for (const i of [-1, 1]) a += Math.exp(-(((x - 320 + i * o.d * 6) / 49) ** 2));
        rect(x, 207 - Math.round(a * 42), 1, Math.round(a * 42), '#285569');
        rect(x, 207 - Math.round(a * 42), 1, 1, mint);
      }
      for (const i of [-1, 1]) {
        const x = 320 + i * o.d * 6;
        glow(x, 121, 49, '#99e7ff', u);
        oval(x, 121, 4, 4, white, u);
      }
      txt(o.d >= 7 ? '可分辨' : '未分辨', 117, 94, 10, o.d >= 7 ? mint : muted);
      for (let j = 0; j < 12; j++) rect(232 + j * 15, 235, 10, 4, j < o.d ? amber : '#40515c');
      mono('−', 208, 236, 16);
      mono('+', 424, 236, 16);
      txt(o.msg, 320, 266, 11, white, 'center', false, 436);
      footer('← →  调节间距       E  写下最小值       Esc  合上书', 302);
      hit(184, 218, 129, 35, () => o.key('a'));
      hit(314, 218, 135, 35, () => o.key('d'));
      hit(220, 280, 200, 40, () => o.key('e'));
    },
  });
}
const feedLines = [
  ['订阅动态', '新一代 AI 模型发布', '演示里，只用一句话，网页上的星星就动了起来。', '下一条  ↓'],
  ['关注的人', '大二学生的第一个月', '“我用 AI 做了一个背词工具，今天收到了第一笔订阅费。”', '他和我同岁。'],
  ['我的账户', '¥ 15,000.00', '上次入账　英语家教课时费\n毕业前目标　¥ 100,000', '还差 85,000。'],
  ['家庭群  /  妈', '今天学习得怎么样？', '别太松懈。\n\n对了，降温了。围巾在背包侧袋。', '已读　17:38'],
];
function feed() {
  const o = (overlay = {
    type: 'feed',
    i: 0,
    phone: true,
    key(k) {
      if (!isOK(k) && vert(k) !== 1) return;
      if (++o.i < 4) {
        sound('tick');
        return;
      }
      memo('family', '围巾在侧袋', '妈妈发来学习提醒，下面还跟着一句降温提醒。', '人物');
      talk(
        ['继续学习，还是研究一下 AI？', '可我去研究 AI 的时候，图书馆那边……', '为什么感觉做什么都来不及？'],
        () =>
          choose(
            '人生进度   /   检测到目标冲突。',
            [
              ['接受路线建议', () => predictKnock(true)],
              ['自己安排今天', () => predictKnock(false)],
            ],
            null,
            '17:38   新应用已安装。是否需要最优路线？',
          ),
      );
    },
    draw() {
      shade(0.53);
      phoneShell();
      const [a, b, d, e] = feedLines[o.i];
      txt(a, 237, 77, 11, mint);
      txt(b, 237, 116, 13, white, 'left', true, 168);
      para(d, 237, 155, 166, 11, white, 20);
      txt(e, 237, 246, 10, amber);
      footer('空格  查看下一条', 281);
      hit(214, 19, 212, 322, () => o.key(' '));
    },
  });
}
function predictKnock(auto) {
  decision('route', auto);
  sound('buzz');
  f.app = true;
  talk(['人生进度|十秒后，室友将敲门。', '这软件什么时候装的？长按……卸载是灰的。'], () => {
    g.timers.knock = 10;
    memo('ten', '十秒预告', '应用第一次启动就知道周驰要来。他是怎么收到通知的？', '疑问');
    save();
  });
}
function timeEvents(dt) {
  if (!g.ch && f.app && !f.knock) {
    g.timers.knock = (g.timers.knock ?? 10) - dt;
    if (g.timers.knock <= 0) {
      f.knock = true;
      sound('knock');
      knockPulse = 1.2;
      memo('zhou', '周驰 · 室友', '习惯敲两下、等一拍、再敲一下。说有人发消息让他来。', '人物');
      talk(['周驰 · 门外|林序，走不走？你不是叫我十秒后过来吗？', '我没发过消息。']);
      save();
    }
  }
  if (g.ch > 0) laterEvents(dt);
}
function firstReset() {
  enter('dorm', 190, 294, 1);
  sound('knock');
  knockPulse = 1.2;
  talk(
    [
      '周驰 · 门外|林序，走不走？你不是叫我十秒后过来吗？',
      '刚才……不是已经发生过了吗？',
      '手机时间还是 17:38。',
    ],
    () => {
      titleBeat = 3;
      sound('chapter');
    },
  );
}
function beginLoop() {
  g.loop = 1;
  memo('loop', '走廊闭环', '走廊尽头通向自己的宿舍。时间回到 17:38，记忆还在。', '异常');
  chapter(1, 'dorm', 190, 291);
  talk('先看看走廊里有没有人知道出口在哪。');
}
scenes.hall = () =>
  g.ch
    ? hallPoints()
    : [
        spot('zhou', '周驰', 389, 287, () => talk('周驰|还愣着干吗？右手边最后一扇门，出去就是楼梯。')),
        spot('end', '尽头的门', 500, 278, firstReset, true, 48, 143),
        door('back', '回宿舍', 128, 278, 'dorm', 184),
      ];

;
// Decisions are counted once. Re-entering a room cannot farm an outcome.
function task(goal, first, second) {
  return [goal, first, second];
}
function examine(id, name, x, y, body, main = false, r = 40, tip = 88) {
  return spot(id, name, x, y, () => talk(body), main, r, tip);
}
function askPlan(id, label, a, b, after) {
  if (f['dec' + id]) return after(f['dec' + id] === 'auto');
  choose(
    label,
    [
      [
        a,
        () => {
          decision(id, true);
          after(true);
        },
      ],
      [
        b,
        () => {
          decision(id, false);
          after(false);
        },
      ],
    ],
    null,
    '本次选择会记入路线记录。',
  );
}
function resetAsk() {
  confirmBox(
    '再次优化这个下午？',
    () => {
      if (f.transit) {
        notify('已在重置起点');
        return;
      }
      g.RESET_COUNT++;
      g.loop++;
      f.tracking = false;
      if (g.ch === 1) {
        v.phase = 0;
        f.passed = false;
        v.readPhase = -1;
      }
      if (g.ch === 6) {
        v.level = 0;
        f.exit = false;
      }
      v.resume = [g.room, g.x, g.y];
      if (g.ch === 1) v.resume = ['hall', 64, 290];
      if (g.ch === 6) v.resume = ['stairs', 320, 329];
      f.transit = true;
      f.windowOpen = false;
      enter('dorm', 207, 300);
      sound('knock');
      memo('reset', '主动重置', '我回到了宿舍。带着原来的笔记，门外却还是原来的路。', '异常');
      notify('已回到 17:38  ·  从宿舍门返回调查点');
    },
    phone,
    '回到宿舍。证据和关键物品保留，走廊或阶梯的行程会归零。',
  );
}
const dormBase = scenes.dorm;
scenes.dorm = () =>
  f.transit
    ? [
        spot(
          'resume',
          '返回调查点',
          155,
          276,
          () => {
            f.transit = false;
            enter(...v.resume);
          },
          true,
          52,
          105,
        ),
      ]
    : dormBase();

const hallCodes = [
  ['416', '419', '417'],
  ['419', '417', '416'],
  ['417', '416', '419'],
];
const phases = ['长针指向左下，周驰向右', '长针指向右下，周驰向左', '长针指向左上，周驰向右'];
function forecast() {
  sound('ping');
  if (g.room === 'echo') return echoForecast();
  if (g.room === 'hall' && g.ch === 1) {
    const i = v.phase || 0;
    v.readPhase = i;
    memo('pre' + i, '走廊预报 ' + (i + 1), phases[i] + '。本轮许可已写入。', '预测');
    talk([
      '人生进度 · 预测|' + phases[i] + '。下一次开门后门牌将轮换。',
      '人生进度 · 预测|许可已写入。按登记簿对照长针和门牌。',
    ]);
    return;
  }
  if (g.room === 'landing') {
    f.windowOpen = true;
    g.timers.window = 9;
    notify('预测已发出  ·  右侧门禁将在 9 秒后关闭');
    return;
  }
  const s = [
    '周驰会在门外敲门。',
    '下一次通行后，走廊时钟将更换指向。',
    '三个榜首，预计重合人数：1。',
    '只保留影响名次的对话。',
    '完成任务后，将出现下一项目标。',
    '执行者将提前移动一步。',
    '再往上一层，就能超过当前目标。',
  ][g.ch];
  talk('人生进度 · 预测|' + s);
}
tasks[1] = () =>
  !f.ledger
    ? task(
        '调查时间循环，找到离开宿舍楼的方法。',
        '走廊最左侧有一扇小门。',
        '从宿舍出门，走到最左侧进入宿管室，查看登记簿。',
      )
    : !f.passed
      ? task(
          '按登记簿穿过走廊　' + (v.phase || 0) + ' / 3',
          '到走廊按 Tab，打开「人生进度 · 预测」。每次换钟重新预测。',
          '看新门牌。依次通过 417、419、416，分别为右、左、中。',
        )
      : !f.contradiction
        ? task('在楼梯间比对两条门禁指令。', '查看栏杆上的门禁终端。', '将去图书馆与禁止离楼的指令对照。')
        : task(
            '在预测的开门时间内下楼。',
            '站在楼梯间，打开手机里的预测。',
            '预测后 9 秒内走到右侧绿色出口按 E，可重复预测。',
          );
function hallPoints() {
  const a = v.phase || 0;
  return [
    door('guard', '宿管室', 37, 289, 'guard', 535, 295, !f.ledger),
    ...hallCodes[a].map((n, i) =>
      spot('route' + i, n + ' 室', [128, 322, 500][i], 276, () => tryDoor(i), false, 39, 134),
    ),
    spot(
      'clock',
      '走廊时钟',
      225,
      278,
      () => talk('墙钟 · ' + [38, 18, 48][a] + ' 分|' + phases[a] + '。手机仍显示 17:38。'),
      false,
      34,
      143,
    ),
    spot(
      'zhou',
      '周驰',
      [395, 206, 563][a],
      299,
      () => {
        memo('message', '周驰的通知', '代发消息的落款是「路线助手」，不是林序。', '人物');
        talk([
          '周驰|走不走？你不是叫我……咦，这条消息署名是「路线助手」。',
          '周驰|宿管阿姨把能走的门抄在登记簿上了。你去左边找找。',
        ]);
      },
      false,
      32,
      94,
    ),
    spot(
      'stairs',
      '楼梯间',
      607,
      293,
      () => (f.passed ? enter('landing', 122) : talk('每往前走一步，楼梯就退一步。')),
      !!f.passed,
      30,
    ),
  ];
}
scenes.guard = () => [
  spot('keys', '钥匙牌', 102, 291, () => {
    memo('keys', '三把空钩', '417、419、416。三把钥匙都借给了同一个人。', '异常');
    talk('三张借条，签名都是我。字迹和计划上的灰字一模一样。');
  }),
  spot(
    'ledger',
    '楼层登记簿',
    300,
    285,
    () => {
      f.ledger = true;
      sound('paper');
      memo('ledger', '门禁轮换表', '左下 → 417；右下 → 419；左上 → 416。每次都须先用手机预测写入放行许可。');
      talk([
        '值班记录|分钟长针左下，走 417。右下，走 419。左上，走 416。',
        '值班记录|门牌会换位。通行前，在走廊打开手机的「预测」写入临时许可。',
      ]);
    },
    !f.ledger,
  ),
  examine('crt', '值班电脑', 441, 286, '门禁|17:38　禁止离楼。\n17:38　图书馆预约已生效。'),
  door('hall', '走廊', 566, 286, 'hall', 74, 295, !!f.ledger),
];
function tryDoor(i) {
  const a = v.phase || 0;
  if (f.passed) return enter('landing', 120);
  if (!f.ledger) return talk('门上的数字在变。走廊左边的宿管室里或许有记录。');
  if (v.readPhase !== a) return talk('门禁|等待本轮放行许可。请在走廊按 Tab，选择「人生进度 · 预测」。');
  if (i !== [2, 0, 1][a]) {
    sound('no');
    g.loop++;
    v.phase = 0;
    v.readPhase = -1;
    enter('dorm', 199);
    talk('又是宿舍。记录没丢，先看长针，再对门牌。');
    return;
  }
  sound('ok');
  v.readPhase = -1;
  if (a === 2) {
    f.passed = true;
    enter('landing', 117);
    return;
  }
  v.phase = a + 1;
  g.loop++;
  enter('hall', [439, 146][a], 302);
  notify('门牌重新排列了  ·  回看记录，重新预测');
}
scenes.landing = () => [
  door('hall', '上楼', 121, 291, 'hall', 549),
  spot(
    'gate',
    '门禁终端',
    326,
    286,
    () => {
      if (f.contradiction) return forecast();
      choose(
        '门禁   /   请选择可以同时成立的指令',
        [
          ['留在宿舍  ＋  到图书馆报到', () => talk('门禁|地点冲突。同时执行失败，路径已重置。')],
          [
            '允许离楼  ＋  到图书馆报到',
            () => {
              f.contradiction = true;
              memo('gate', '门没有消失', '系统为执行「留在宿舍」重置了出口。图书馆预约提供了例外权限。');
              talk([
                '门禁|已添加局部例外。预测通行时，放行九秒。',
                '原来出口一直都在。它把我送回去，就是为了让我留在宿舍。',
              ]);
            },
          ],
        ],
        closeUI,
        '17:38 预约不可撤销。',
      );
    },
    !f.contradiction,
  ),
  spot(
    'out',
    '下楼',
    548,
    291,
    () => {
      if (!f.contradiction) return talk('门禁冲突。请检查中间的终端。');
      if (!f.windowOpen) return talk('门已关上。用手机预测，看看它什么时候再开。');
      f.windowOpen = false;
      chapter(2, 'square', 320, 304);
      talk([
        '刚走下最后一级台阶，手机震了一下。',
        '图书馆预约|17:38　林序，签到成功。代签编号 000。',
        '刚才我还在楼上刷门禁。是谁替我签了到？去图书馆问问。',
      ]);
    },
    !!f.contradiction,
  ),
];
function laterEvents(dt) {
  if (f.windowOpen && (g.timers.window -= dt) <= 0) {
    f.windowOpen = false;
    notify('门禁已关闭  ·  可用手机再次预测');
  }
  if (f.tracking && (g.timers.echo -= dt) <= 0) {
    f.tracking = false;
    notify('签名已过期。可再次预测。');
  }
  if (g.room === 'mirror') mirrorUpdate();
  if (g.room === 'glass' && f.escaping) {
    v.escapeTime = (v.escapeTime || 0) + dt;
    if (v.escapeTime >= 4) {
      f.escaping = false;
      chapter(5, 'echo', 78, 301);
      talk(['人生进度|最优执行者已生成。正在准备替换低效率执行者。', '玻璃里的那个我……走到前面去了。']);
    }
  }
}
walkAreas.landing = [28, 610, 276, 335];
walkAreas.square = [26, 614, 248, 333];
walkAreas.library = [
  25,
  613,
  249,
  332,
  [
    [25, 152, 210, 276],
    [480, 612, 210, 279],
  ],
];
walkAreas.service = [25, 614, 276, 334];
const metrics = ['学业成绩', '财富积累', '时间利用率'],
  nums = ['031', '204', '117'],
  stamp = ['17:10', '17:25', '17:35'];
const allBoards = () => [0, 1, 2].every((i) => f['list' + i]);
const hasLibraryNotes = () => f.people && f.seats && f.print;
const canCompare = () => f.joined && f.people && allBoards();
tasks[2] = () => {
  if (f.matched) {
    if (!f.decrank)
      return task('查出谁替我签了到。', '回到大厅中央那块屏幕。', '在中央终端查看 417 的记录。');
    if (g.room !== 'service')
      return task('去档案大厅右侧，找 417 号档案。', '三块屏幕后面有间档案室。', '从大厅最右边的小门进去。');
    return f.birth
      ? task('在电脑上听听那段录音。', '纸袋里的成绩单有一角折了起来。', '走到中间的电脑旁，按 E 播放。')
      : task('找出我第一次被拿来比较的记录。', '电脑只认纸袋上的索引。', '检查档案室左边的 417 号纸袋。');
  }
  if (!hasLibraryNotes()) {
    if (g.room !== 'library')
      return task(
        '去图书馆查查，谁替我签了到？',
        '我的预约单上多了个编号 000。',
        '从广场左边进图书馆。路被拦住就往下绕。',
      );
    return task(
      !f.print
        ? '检查打印机里的签到回执。'
        : !f.seats
          ? '在座位表上找回执缺的那一半。'
          : '查借阅记录，认出座位上的人。',
      '签到回执有一层薄薄的复写纸。两张纸上都有三个孔。',
      '查最右边的打印机、左边的座位表和借阅记录。',
    );
  }
  if (!f.joined)
    return task(
      '用 Q 把两张残页叠起来。',
      '把回执上的三个孔对准墨点。',
      '用 Q 选取两张残页。右移三格，上移两格，按 E。',
    );
  if (!allBoards())
    return task(
      g.room === 'rank' ? '对照回执，查三块屏幕的时间。' : '拿回执去广场右侧的档案大厅。',
      '回执最下面印着「校务档案大厅 · 榜单数据」。',
      '调查大厅的三块屏幕，记下各自的时间和座位。',
    );
  return task(
    '在大厅中央终端还原三条记录。',
    '把座位表上的换座时间和屏幕上的时间对起来。',
    '依次是 031、204、117。上下选行，左右切换编号。',
  );
};
function visitBuilding(room, x, y, lines) {
  const first = flag('visited' + room);
  enter(room, x, y);
  if (first && !f.matched) talk(lines);
}
scenes.square = () => [
  spot(
    'lib',
    '图书馆',
    101,
    260,
    () =>
      visitBuilding('library', 437, 310, [
        '自助机吐出半截取号条。上面印着「417」，和我的寝室号一样。',
        '自助借阅机|林序，今日已签到。如有疑问，请到右侧打印机领取回执。',
      ]),
    !hasLibraryNotes() && !f.matched,
    45,
  ),
  spot('student', '陈禾 · 031', 247, 281, () => {
    memo('031', '031 · 陈禾', '陈禾把自己的光学笔记借给了我。上周她请假回家照顾弟弟。', '人物');
    talk(
      f.matched
        ? ['林序|陈禾，榜上那份卷子写回你的名字了。', '陈禾|那就好。对了，最后一道题我也没弄懂，明天一起看？']
        : [
            '陈禾|林序？你才下来啊。我刚还书，机器还问我要不要替你续座。',
            '林序|你在馆里见过一个编号叫 000 的人吗？',
            '陈禾|没。我坐的 A 座，五点二十让给沈意了。你看，借书条上有我的号，031。',
          ],
    );
  }),
  spot('map', '校园地图', 354, 281, () =>
    talk([
      '校园地图|左边是图书馆，右边是校务档案大厅。借阅、签到和评优记录都在大厅留底。',
      f.decroute === 'auto'
        ? '去图书馆的近路封了。花坛下面还能绕过去。'
        : '上次来办学生证，大厅那三块屏幕放的还是失物招领。',
    ]),
  ),
  spot(
    'rank',
    '档案大厅',
    554,
    259,
    () =>
      visitBuilding('rank', 58, 305, [
        '门口还贴着上个月的失物招领。往里走了两步，墙上的三块屏幕一起亮了。',
        f.joined
          ? '回执上的三个时间，正好排在这三块屏幕下边。'
          : '又是 000。连这里的三张榜单，排第一的也都是这个号。',
      ]),
    !!((f.joined && f.people) || f.matched),
    45,
  ),
];
scenes.library = () => [
  spot(
    'people',
    '借阅记录',
    98,
    286,
    () => {
      const first = flag('people');
      memo(
        'people',
        '借书条上的编号',
        '陈禾 031 借了《光学》，齐海 204 借了《小店记账》，沈意 117 借了英语听力光盘。',
      );
      const entries = ['今日借阅|031 陈禾《光学》　204 齐海《小店记账》\n117 沈意《英语听力》'];
      if (first) entries.push('从头翻到尾，连我上周没还的那本书都在。偏偏找不到 000。');
      talk(entries);
    },
    !f.people,
  ),
  spot(
    'seats',
    '座位表',
    231,
    265,
    () => {
      const first = flag('seats');
      item('座位残页');
      memo('seats', '手写的座位表', 'A 座 17:20 前是陈禾，之后是沈意。B 座一直坐着齐海。');
      const entries = ['座位表|A 座　陈禾 17:00—17:20　沈意 17:20—17:40\nB 座　齐海 17:00—闭馆'];
      if (first)
        entries.push(
          f.print
            ? '夹子底下压着一张复写纸。撕口和手里的回执对得上。'
            : '座位表背后粘着半张复写纸。上头有三个小孔，边缘撕得毛毛的。',
        );
      talk(entries);
    },
    !f.seats,
  ),
  examine(
    'read',
    '靠窗借阅机',
    369,
    264,
    '借阅机旁的便签|小意，耳机放在 A 座了。听不清的那句我也倒了三遍。\n——陈禾，17:20',
  ),
  spot(
    'print',
    '签到回执',
    555,
    286,
    () => {
      const first = flag('print');
      sound('type');
      item('打印残页');
      const entries = ['签到回执|17:38　预约人：林序 417　代签：000\n凭据：A 座、B 座……'];
      if (first)
        entries.push(
          f.seats
            ? '下面撕掉了半截。这三个孔，和座位表上那张薄纸一样。'
            : '代签还要占两张椅子？下面撕掉了半截。去座位表那边看看。',
        );
      talk(entries);
    },
    !f.print,
  ),
  door('out', '回广场', 320, 329, 'square', 135, 291, !!(f.joined && f.people)),
];
function board(i) {
  if (i === 1 && f.matched) return routeRank();
  if (i === 1 && canCompare()) return matchRanks();
  const first = flag('list' + i);
  const s = metrics[i] + '　' + stamp[i] + '　' + ['A', 'B', 'A'][i] + ' 座';
  memo('list' + i, '快照 · ' + metrics[i], s + '。榜首显示为 000。');
  const entries = [
    '榜单留档|' +
      s +
      '　编号 ' +
      (f.matched ? nums[i] : '000') +
      '\n' +
      [
        '光学小测　满分。最后一题，卷角画着两颗星。',
        '校园小店　今日收款最高。备注：还没扣进货的钱。',
        '自习时间　零空闲。听力第七句，循环播放了十一次。',
      ][i],
  ];
  if (first && !f.matched) {
    if (allBoards())
      entries.push(
        canCompare()
          ? '三个时间都对上了。中间那台能查原来的署名。'
          : '五点二十前后，A 座坐的是同一个人吗？得去图书馆找座位表。',
      );
    else
      entries.push(
        [
          '这两颗星……陈禾总在拿不准的题旁边这么画。',
          '把一整天的流水都算成赚的钱了？',
          '它把反复听不懂的那几分钟也标成了「高效」。',
        ][i],
      );
  }
  talk(entries);
}
scenes.rank = () => [
  door('out', '广场', 41, 300, 'square', 517, 290, !f.matched && !canCompare() && !hasLibraryNotes()),
  ...[137, 320, 507].map((x, i) =>
    spot(
      'panel' + i,
      i === 1 && canCompare() ? (f.matched ? '代签记录' : '核对署名') : metrics[i],
      x,
      261,
      () => board(i),
      !f['list' + i] || (i === 1 && canCompare() && !f.decrank),
      48,
      87,
    ),
  ),
  ...(f.matched ? [spot('maint', '个人档案室', 601, 282, () => openArchive(false), true, 45)] : []),
];
function openArchive(auto) {
  const first = flag('archiveDoor');
  enter('service', auto ? 351 : 532, auto ? 297 : 291);
  if (first)
    talk([
      auto
        ? '手机上的蓝线一直铺到电脑跟前。光标在「同意代签」上闪。'
        : '推开屏幕边的小门。这里的纸袋按学号排着，一直排到墙角。',
      '档案终端|417　代签依据：沿用首次比较记录。请取左侧同号纸袋，核对原件。',
    ]);
}
function routeRank() {
  askPlan('rank', '417   /   查看代签依据', '跟随推荐路线去档案室', '自己从屏幕旁的小门进去', (auto) => {
    if (auto) openArchive(true);
    else talk('手机上的蓝线熄了。屏幕右边露出一块小门牌，写着「个人档案」。');
  });
}
scenes.service = () => [
  spot(
    'record',
    '417 号纸袋',
    81,
    290,
    () => {
      const first = flag('birth');
      memo('birth', '417 号纸袋', '档案从生日那天起算。第一条比较记录来自一段家庭录音，夹在小学成绩单里。');
      talk(
        first
          ? [
              '纸袋标签|林序　2006 年 3 月 6 日起\n首次比较记录：小学二年级，家庭录音。',
              '三月六号，我的生日。袋子里连小时候的东西都有。',
              '一张成绩单掉了出来。右下角折了两次，正好遮住分数。',
              '我记得这个折法。那天放学，我一路都在想，回家该怎么开口。',
            ]
          : '纸袋标签|417　小学二年级，期末。录音索引就写在成绩单背面。',
      );
    },
    !f.birth,
  ),
  spot(
    'terminal',
    f.birth ? '播放家庭录音' : '代签依据',
    351,
    285,
    () => {
      if (!f.birth) return talk('档案终端|请先取左侧的 417 号纸袋。录音索引在原件背面。');
      sound('paper');
      talk(
        [
          '我把成绩单翻过来，照着背面的号码按下播放。',
          '录音里的孩子|妈，我今天考了九十……',
          '一阵刺耳的下课铃盖住了后半句。我伸手去拧音量，摸到了一道刻在木头上的划痕。',
        ],
        () => {
          chapter(3, 'school', 111, 310);
          sound('bell');
          talk([
            '手下是我二年级的课桌。那道划痕是我拿尺子刻的。',
            '口袋里有张纸，右下角折了两次。这次，我想把它摊开看完。',
          ]);
        },
      );
    },
    !!f.birth,
  ),
  door('back', '回大厅', 566, 290, 'rank', 560),
];

walkAreas.school = [24, 611, 278, 338];
walkAreas.memory = [26, 614, 281, 335];
walkAreas.home = [27, 610, 285, 341, [[48, 234, 221, 322]]];
const memoryItems = [
  ['改过的成绩单', '92 分被擦掉，改成「距第一名 4 分」。再擦一次，纸要破了。'],
  ['童年计划', '我在四点半画了两颗星。灰字把那半小时改成了「补练习题」。翻到背面，有一张走廊儿童画。'],
  ['家庭照片', '照片里我举着一张扎了两个小孔的纸。玻璃上映出妈妈捧着的汤碗。'],
  ['夜班记录', '爸妈轮班。父亲在空白处一遍遍算下个月房租，最后列了一笔：「孩子的望远镜」。'],
  ['未来愿望', '我想做一个大家都能玩的东西。把灯关上，让墙上有星星。'],
];
const memoryCount = () => memoryItems.filter((_, i) => f['memory' + i]).length;
function fragment(i, x, y, tip = 89) {
  const [name, desc] = memoryItems[i];
  return spot(
    'm' + i,
    name,
    x,
    y,
    () => {
      if (flag('memory' + i)) {
        sound(i < 2 ? 'chalk' : 'paper');
        item(name);
        memo('memory' + i, name, desc, '记忆');
        if (i === 4) item('纸星星');
      }
      talk(name + '|' + desc);
    },
    !f['memory' + i],
    38,
    tip,
  );
}
tasks[3] = () =>
  !f.memory0 || !f.memory1
    ? task('在教室找出成绩单和童年计划。', '留意课桌与讲台。', '靠近左侧书堆和最右讲台调查。')
    : !f.memory2 || !f.memory3
      ? task(
          '从走廊进入旧客厅，寻找缺失的画面。',
          '教室右侧通向走廊，中门通客厅。',
          '查看客厅相框和右侧木柜的夜班记录。',
        )
      : !f.negative
        ? task(
            '用旧电视找回老照片里被藏起的东西。',
            '在客厅的电视机前调查。',
            '用取景框对准左边桌上的餐具、墙上相框和右边木柜，分别按 E。',
          )
        : !f.restored
          ? task(
              '在旧电视上修复被剪断的家庭录音。',
              '白线是剪口。调整三段波形，让彩色部分刚好接上白线。',
              '从初始位置，第一轨向左五格、第二轨向右六格、第三轨向左四格。',
            )
          : task(
              '检查记忆走廊尽头的初始文件。',
              '离开前，可以与父母交谈、查找愿望和儿童画。',
              '到走廊最右侧取文件。额外调查课桌抽屉、走廊画作。',
            );
scenes.school = () => [
  fragment(0, 158, 286),
  fragment(1, 548, 289),
  spot('wish', '课桌抽屉', 287, 292, () => fragment(4).run(), false, 34),
  examine(
    'blackboard',
    '黑板',
    404,
    290,
    '黑板|不要输在起跑线上。\n旁边是一道没擦干净的弧线。',
    false,
    44,
    133,
  ),
  door('out', '记忆走廊', 607, 307, 'memory', 111, 301, f.memory0 && f.memory1),
];
scenes.memory = () => [
  door('school', '回教室', 78, 285, 'school', 505, 311, !f.memory0 || !f.memory1),
  examine('photos', '班级合影', 189, 291, '玻璃背面贴着座位号。031、204、117……这些数字是刚写上去的。'),
  door('home', '老屋客厅', 320, 287, 'home', 292, 320, !f.restored && f.memory0 && f.memory1),
  spot(
    'drawing',
    '儿童画',
    448,
    290,
    () => {
      if (!f.memory1) return talk('一张画着星星的纸，底下像是还夹着什么。');
      item('创作笔记');
      memo('idea', '画纸背后的折页', '把创作笔记和愿望里的纸星星合在一起。按 Q 可以组合。', '构思');
      talk('纸的夹层里，藏着一本用线缝起来的小册子。「以后要做的游戏」。');
    },
    false,
    37,
    111,
  ),
  spot(
    'file',
    '初始文件',
    574,
    290,
    () => {
      if (!f.restored) return talk('档案缺损。先在老屋客厅还原家庭录音。');
      choose(
        '离开这段记忆？',
        [
          ['再看一会儿', closeUI],
          [
            '读取文件，回到校园',
            () => {
              f.source = true;
              item('半张指令');
              memo(
                'instruction',
                '最早的指令',
                '「确保我永远不会……」来源：林序。系统从很早以前就在学习我评价自己的方式。',
              );
              chapter(4, 'street', 321, 295);
              talk([
                '档案|输入源：林序。幼年记录逐次学习。\n最早指令：确保我永远不会……',
                '日期是从我出生那天倒推的。这些年，是我把每一张成绩单都换算成了差距。',
                '人生进度|正在补齐空白时间。光学课题与产品开发同时开始。',
              ]);
            },
          ],
        ],
        closeUI,
        '已找到 ' + memoryCount() + ' / 5 件记忆。离开后可在通关章节选择中重访。',
      );
    },
    !!f.restored,
  ),
];
scenes.home = () => [
  spot(
    'mom',
    '母亲',
    89,
    327,
    () => {
      if (flag('mom')) {
        g.EMPATHY++;
        memo('mom', '妈妈的围巾', '她也会在别人下班后偷偷补工作。围巾是午休时织的。', '人物');
      }
      talk([
        '母亲|我也怕落下。人家都走了，我还在厂里把明天的活儿赶一点。',
        '母亲|围巾？中午织的。试试扎不扎。',
      ]);
    },
    false,
    38,
    92,
  ),
  spot(
    'dad',
    '父亲',
    198,
    328,
    () => {
      if (flag('dad')) {
        g.EMPATHY++;
        memo('dad', '父亲的算盘', '他说只要有一份稳定工作，就不用天天算房租。他也记得那两颗星。', '人物');
      }
      talk([
        '父亲|那年我要是能多读几年书，或许能挑挑活儿。所以总想着，你再往前一点就好了。',
        '父亲|那两个小孔是拿我的圆规扎的吧？',
      ]);
    },
    false,
    35,
    87,
  ),
  fragment(2, 354, 291, 142),
  fragment(3, 588, 294),
  spot(
    'tv',
    '旧电视',
    495,
    288,
    () => {
      if (!f.memory0 || !f.memory1 || !f.memory2 || !f.memory3)
        return talk('磁带盒|需要教室的两张纸、客厅的相片和夜班簿。');
      if (f.restored) return talk('一家人都在看墙上的两颗星。');
      askPlan('tape', '家庭录音   /   选择降噪方式', '按相关性自动标注', '自己听一遍环境音', (auto) => {
        if (auto) memo('filter', '自动标注', '系统将生活声归入无关噪音，三处剪口仍然可见。', '异常');
        if (f.negative) tapePuzzle();
        else negativePuzzle();
      });
    },
    !f.restored,
  ),
  door('out', '回走廊', 278, 323, 'memory', 332, 301, !!f.restored),
];
walkAreas.street = [25, 615, 251, 338];
walkAreas.lab = [26, 610, 280, 337];
walkAreas.tower = [26, 610, 251, 334];
walkAreas.glass = [25, 614, 245, 334];
const routes = ['学习', '创业', '工作', '休息'],
  routeX = [110, 246, 388, 531],
  rhythm = [2, 4, 1, 3];
tasks[4] = () =>
  !f.light || !f.product
    ? task(
        '完成两项任务　' + (f.light || f.product ? '1' : '0') + ' / 2　左侧光学，右侧开发。',
        '光学室要把光引到目标。创业楼先看左边的用户留言。',
        '反射镜从光源起依次选斜杠、斜杠、反斜杠。产品选本地录音、句子切分、逐句循环。',
      )
    : !f.inGlass
      ? task('无视新指标，回到街道中央的展厅。', '两项最初的任务都完成了。', '在街道中央调查展厅入口。')
      : !f.calibrated
        ? task(
            '调查四个玻璃舱，按节拍同步控制台。',
            '每个模拟角色都有单独的开始时刻，留意舱号。',
            '按启动先后排列：工作、学习、休息、创业。在展厅下方控制台输入。',
          )
        : task('跟上走出展厅的执行者。', '它回头了。', '等它走到门外。');
scenes.street = () => [
  door('lab', f.light ? '光学 · 新目标' : '图书馆', 52, 265, 'lab', 315, 316, !f.light),
  door('tower', f.product ? '产品 · 新目标' : '创业大楼', 585, 265, 'tower', 313, 315, !f.product),
  spot('boards', '新闻屏幕', 218, 271, () =>
    talk([
      '推送|新模型发布。大学生制作出自己的第一款产品。',
      '评论|能不能加个逐句重听？每次回拖进度条都找不到上句。',
    ]),
  ),
  spot(
    'glass',
    '玻璃展厅',
    321,
    290,
    () => {
      if (!f.light || !f.product) return talk('入口|请完成两项初始任务。');
      f.inGlass = true;
      enter('glass', 317, 310);
      talk('四个舱里，都是我。每个人的时钟都只走了四分之一个下午。');
    },
    f.light && f.product,
  ),
];
scenes.lab = () => [
  examine(
    'note',
    '实验讲义',
    147,
    283,
    '实验讲义|光遇到斜面会拐直角。横向光打在 / 上，右转向上，左转向下。另一种镜面反过来。',
  ),
  spot(
    'ray',
    '反射光路',
    334,
    284,
    () => {
      if (f.light) return talk('人生进度|已完成光路校正。新增目标：在今晚之前完成全部习题。');
      beamPuzzle();
    },
    !f.light,
  ),
  door('out', '回街道', 550, 285, 'street', 112, 287, !!f.light),
];
scenes.tower = () => [
  spot(
    'request',
    '用户留言',
    111,
    257,
    () => {
      f.request = true;
      memo('request', '学生 · 117', '听力练习存在本地，校车上没有网。想反复听刚才没听懂的那一句。', '人物');
      talk([
        '沈意 · 117|林老师，我在校车上听你录的英语。隧道里没网，文件我已经下好了。',
        '沈意 · 117|有些句子想多听两次，每次一拖就过头。能不能按一句话的长度重放？',
      ]);
    },
    !f.request,
  ),
  spot(
    'build',
    '原型测试台',
    283,
    257,
    () => {
      if (!f.request) return talk('先去左边看看学生发来的消息。');
      if (f.product) return talk('人生进度|新增目标：获得一万名付费用户。');
      askPlan('build', '选择开发流程', '委托系统选择测试用户', '使用自己的家教记录', () => productPuzzle());
    },
    f.request && !f.product,
  ),
  examine(
    'spec',
    '模块手册',
    453,
    260,
    '说明书|输入决定网络要求，切分决定粒度，输出决定学生按一下按钮能做什么。',
  ),
  door('out', '回街道', 593, 280, 'street', 531, 287, !!f.product),
];
scenes.glass = () => [
  ...routes.map((name, i) =>
    spot(
      'pod' + i,
      name + '路线',
      routeX[i],
      254,
      () => {
        f['pod' + i] = true;
        const desc = [
          '只翻过一页书，答对了最后一道题。',
          '只回了一条用户留言。',
          '只修好一个计时器。',
          '戴着耳机，睡了十五分钟。',
        ][i];
        memo('pod' + i, name + '路线', '第 ' + rhythm[i] + ' 拍启动。' + desc, '模拟');
        talk('模拟路线 ' + (i + 1) + '|第 ' + rhythm[i] + ' 拍启动。' + desc + '\n占用时段：17:38 — 17:53。');
      },
      !f['pod' + i],
      47,
      114,
    ),
  ),
  spot(
    'sync',
    '控制台',
    319,
    320,
    () => {
      if (!routes.every((_, i) => f['pod' + i])) return talk('扫描未完成。检查四个玻璃舱。');
      if (!f.calibrated) syncPuzzle();
    },
    true,
    37,
    48,
  ),
];

walkAreas.mirror = [28, 289, 223, 303];
walkAreas.relay = [30, 613, 278, 337];
walkAreas.echo = [28, 615, 252, 332];
tasks[5] = () =>
  !f.relayPass
    ? g.room !== 'mirror'
      ? task(
          f.echoOpen
            ? '进入右边的镜像宿舍。'
            : f.tracking
              ? f.echoOnce
                ? '在路灯下确认身份。'
                : '去左边的图书馆还书。'
              : '使用手机预测，追踪替代者。',
          'Tab 打开手机，选择「人生进度 · 预测」。',
          '第一次预测后去左侧，第二次预测后去中间。随后进右侧宿舍。',
        )
      : !f.power
        ? task('踩下左侧房间的金色踏板。', '右边的我会反向移动。', '走到本侧偏右的金色踏板。')
        : !f.reverse
          ? task(
              '让另一侧的执行者走到青色踏板。',
              '相同的高度，左右相反。',
              '走到本侧左下方，对应它的右下方。',
            )
          : !f.hold
            ? task(
                '在同步模式下，把替代者停在白色踏板。',
                '在中央控制器切换同向，再在你这边的对应位置按 E。',
                '中央切到同向。到本侧右下方按 E 让它停留。',
              )
            : task('回到本侧白板，打开维护通道。', '另一侧的执行者会原地等待。', '走到左上方白色踏板按 E。')
    : g.room === 'mirror'
      ? task('走进已打开的维护门。', '门在自己房间右侧。', '靠近右侧书柜按 E。')
      : !f.log
        ? task('在维护区取出预测日志。', '检查左侧堆积的文件。', '查看左侧纸质执行记录。')
        : !f.full
          ? task('在维护终端拼回最早指令。', '指令的前半句来自童年。', '靠近中央终端按 E。')
          : task('和另一个自己交谈，进入系统核心。', '去右侧。', '在右侧门前按 E。');
scenes.echo = () =>
  echoStops.map((x, i) =>
    spot(
      'echo' + i,
      echoNames[i],
      x,
      273,
      () => echoAction(i),
      f.echoOpen ? i === 2 : f.tracking && i === (f.echoOnce ? 1 : 0),
      44,
      108,
    ),
  );
const pairPos = () => (f.hold ? [553, 287] : [f.same ? g.x + 320 : 640 - g.x, g.y]);
function atPad(x, y) {
  return Math.hypot(g.x - x, g.y - y) < 18;
}
function mirrorUpdate() {
  if (atPad(228, 239) && flag('power')) {
    sound('ok');
    notify('右侧电源已接通');
  }
  if (f.power && atPad(67, 285) && flag('reverse')) {
    sound('ok');
    notify('替代者打开了中央控制器');
  }
}
scenes.mirror = () => [
  spot(
    'power',
    '电源',
    228,
    239,
    () => {
      if (!f.power) notify('走到金色踏板正中');
      else talk('右边的青色踏板通电了。');
    },
    !f.power,
    20,
    24,
  ),
  spot(
    'link',
    '中央控制器',
    153,
    251,
    () => {
      if (!f.reverse) return talk('同步方向锁定。需要对面的人踩住青色踏板。');
      if (f.hold) return talk('同步已中止。去左上方白色踏板。');
      f.same = !f.same;
      notify(f.same ? '同向同步  ·  在对应白板的位置按 E' : '反向同步');
      sound('ping');
    },
    f.reverse && !f.same,
    30,
    60,
  ),
  spot(
    'hold',
    f.hold ? '解除保持' : '保持位置',
    233,
    287,
    () => {
      if (!f.same) return talk('先用中央控制器切到同向。');
      f.hold = !f.hold;
      notify(f.hold ? '已停止跟随  ·  对侧白板接通' : '恢复跟随');
    },
    f.same && !f.hold,
    21,
    33,
  ),
  spot(
    'pair',
    '双人门锁',
    76,
    233,
    () => {
      if (!f.hold) return talk('两侧白色踏板必须同时有人。');
      f.relayPass = true;
      sound('ok');
      memo('permissions', '两个人的权限', '我可以中断同步，它有执行权限。只有配合才能进核心。');
      notify('维护门开启');
    },
    f.hold && !f.relayPass,
    24,
    39,
  ),
  ...(f.relayPass ? [door('relay', '维护通道', 277, 248, 'relay', 183, 298, true)] : []),
];
scenes.relay = () => [
  spot(
    'log',
    '执行日志',
    76,
    289,
    () => {
      f.log = true;
      item('调度日志');
      memo(
        'log',
        '预测的真相',
        '系统先代发消息，再预告周驰敲门。预测门禁也会直接驱动门锁。镜像提前运行，灰字由执行器补写。',
      );
      talk([
        '调度日志|17:38:00　以林序名义发送「十秒后来敲门」。\n17:38:00　显示敲门预测。',
        '调度日志|楼梯放行由预测命令直接触发。镜像进程预演动作，灰色笔迹为自动规划补写。',
        '它在预告自己刚刚安排好的事。',
      ]);
    },
    !f.log,
  ),
  spot(
    'merge',
    '维护终端',
    341,
    288,
    () => {
      if (!f.log) return talk('缺少执行日志。');
      if (f.full) return talk('终止条件|不存在任何比当前执行者更优秀的比较对象。');
      f.full = true;
      item('完整指令');
      memo(
        'full',
        '无解的终止条件',
        '确保我永远不会落后于别人。比较集合无限扩展，终止条件永远不成立，每次失败便回到 17:38。',
      );
      talk([
        '原始指令 · 林序|确保我永远不会落后于别人。',
        '终止条件|不存在任何比当前执行者更优秀的比较对象。',
        '可它总能再加一个人，再找一件我没做好的事。',
        '重试日志|无法终止。回退至目标冲突首次出现的 17:38，生成新的执行者。',
      ]);
    },
    f.log && !f.full,
  ),
  spot(
    'copy',
    '另一个我',
    538,
    295,
    () => {
      if (!f.full) return talk('最优执行者|等待指令恢复。');
      askPlan('proxy', '核心入口   /   分配临时执行权', '交给替代者带路', '保留手动操作', () => {
        chapter(6, 'stairs', 322, 328);
        talk(['最优执行者|如果我能够完成你所有的目标，为什么还需要你？']);
      });
    },
    !!f.full,
  ),
];
walkAreas.stairs = [27, 613, 268, 336];
walkAreas.core = [26, 613, 272, 337];
const goals = [
  '15,000  /  100,000',
  '100,000  /  1,000,000',
  '学业  /  全系第一',
  '职业  /  进入最好的实验室',
  '年龄  /  比昨天更早完成',
];
tasks[6] = () =>
  g.room === 'core'
    ? task(
        '调查核心终端，决定这一分钟的去向。',
        '左侧可核验证据，右侧可审阅执行授权。',
        '中心终端可以卸载、委托或改写。改写前先在左侧核验。',
      )
    : !f.exit
      ? task(
          '沿着阶梯向上。',
          '到台阶前按 E。目标变动时观察侧面。',
          '连续登上三个平台，然后去左侧检修口，使用完整指令。',
        )
      : task('离开阶梯，进入左侧检修口。', '左边亮起一盏灯。', '走到最左侧按 E。');
scenes.stairs = () => [
  spot(
    'climb',
    '登上一级',
    319,
    274,
    () => {
      v.level = (v.level || 0) + 1;
      g.y = 330;
      fade = 0.39;
      sound('step');
      if (v.level >= 3) {
        f.exit = true;
        memo('steps', '永远差一步', '每次到达，目标都会变。完整指令能打开阶梯侧面的检修口。');
        notify('左侧亮起一盏灯。');
      } else notify('已到达  ·  正在扩大比较范围');
    },
    !f.exit,
    37,
    66,
  ),
  ...(f.exit
    ? [
        spot(
          'escape',
          '插入完整指令',
          76,
          287,
          () => {
            if (f.full) enter('core', 317, 324);
            else talk('缺少指令。');
          },
          true,
        ),
      ]
    : []),
];
scenes.core = () => [
  spot('proof', '证据校验', 119, 284, verifyProof, !f.proof),
  spot('final', '核心终端', 320, 277, finalMenu, true, 41, 79),
  spot('rights', '执行授权', 531, 280, reviewRights, false),
];

;
const tileSets = {
  campus: ['hall', 'guard', 'square', 'library'],
  past: ['school', 'home', 'memory', 'landing'],
  city: ['rank', 'street', 'glass', 'tower'],
  machine: ['service', 'stairs', 'core', 'office'],
};
function loadArt() {
  return Promise.all(
    Object.entries(atlas).map(
      ([name, src]) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            const w = img.width,
              h = img.height;
            if (tileSets[name])
              tileSets[name].forEach((key, i) => {
                art[key] = slice(img, ((i % 2) * w) / 2 + 2, ((i >> 1) * h) / 2 + 2, w / 2 - 4, h / 2 - 4);
              });
            else art[name] = slice(img, 0, 0, w, h);
            resolve();
          };
          let retries = 0;
          img.onerror = () => {
            if (src.startsWith('data:') || retries >= 2) return reject(new Error('Failed to load ' + name));
            setTimeout(() => {
              img.src = src;
            }, 450 * ++retries);
          };
          img.src = src;
        }),
    ),
  );
}
function clockFace(x, y, r, m = 38, h = 17) {
  oval(x, y, r + 1, r + 1, '#171828');
  oval(x, y, r - 1, r - 1, '#d5a889');
  for (let i = 0; i < 12; i++) {
    let a = (i * Math.PI) / 6;
    box(x + (r - 4) * Math.cos(a) - 0.5, y + (r - 4) * Math.sin(a) - 0.5, 1.5, 1.5, '#372931');
  }
  for (const [n, len] of [
    [m, r - 5],
    [(h + m / 60) * 5, r - 9],
  ])
    line(
      x,
      y,
      x + Math.sin((n * Math.PI) / 30) * len,
      y - Math.cos((n * Math.PI) / 30) * len,
      '#261f2c',
      1.7,
      c,
    );
  oval(x, y, 1.5, 1.5, '#8b3f3d');
}
function motes(x, y, w, h, N = 50, snow = false) {
  if (settings.low) return;
  for (let i = 0; i < N; i++) {
    const j = mod(i * 49 + (snow ? 12 : 3) * t + (i % 7) * Math.sin(i + t * 0.4), w),
      k = mod(i * 29 + (snow ? 1 : -1) * t * (1 + (i % 4)) * (snow ? 6 : 1), h);
    box(x + j, y + k, i % 4 ? 1 : 2, 1, 'rgba(255,239,196,' + (0.29 + 0.18 * Math.sin(i + t)) + ')');
  }
}
function drawDorm(mode = '') {
  drawArt('dorm');
  clockFace(216.5, 44, 17, mode === 'open' ? 39 : 38);
  if (mode === 'night') {
    clockFace(216.5, 44, 17, 6, 22);
    box(0, 0, 640, 360, '#03163fc0');
    box(386, 22, 154, 101, '#0a1c42b0');
    for (let i = 0; i < 46; i++) box(391 + ((i * 71) % 146), 86 + ((i * 3) % 33), 2, 1, '#ffcd8cd9');
    glow(418, 155, 128, '#fb8c3cbb');
  }
  if (mode === 'loop') box(0, 0, 640, 360, '#003a3942');
  glow(426, 150, 86, 'rgba(255,135,44,' + (0.18 + Math.sin(t * 2) * 0.01) + ')');
  glow(489, 173, 40, '#42d9e32a');
  if (!settings.low) {
    box(466, 149 + mod(t * 8, 23), 36, 1, '#65fff43d');
    motes(236, 64, 300, 233, 75);
  }
  if (!mode || mode === 'loop') {
    box(302, 108, 36, 9, '#ecd0a1');
    mono('100000', 320, 113, 7, '#5b392e', 'center');
    if (f.optics) {
      box(307, 121, 23, 1, '#a24630');
      box(397, 184, 12, 2, mint);
      glow(403, 186, 14, '#3bffe461');
    }
    if (g.ch > 0 && Math.sin(t * 0.8) > 0.08) {
      c.save();
      c.globalAlpha = 0.24;
      actor(509, 148, 2, 0, 'copy', 1.06, Math.sin(t * 0.8) > 0.5 ? 'phone' : '');
      c.restore();
    }
  }
  if (knockPulse > 0) for (let i = 0; i < 3; i++) box(181 + i * 5, 139 - i * 4, 2, 5 + i * 3, '#fdd68a');
}
function background() {
  if (g.room === 'dorm') drawDorm(g.ch ? 'loop' : '');
  else if (g.room === 'hall') {
    drawArt('hall');
    const a = v.phase || 0;
    clockFace(224, 99, 18, [38, 18, 48][a]);
    box(0, 0, 640, 360, '#00382b36');
    [128, 322, 500].forEach((x, i) => {
      rect(x - 20, 113, 40, 17, '#132027');
      mono(g.ch ? hallCodes[a][i] : ['415', '416', '417'][i], x, 122, 11, white, 'center');
    });
    actor([395, 207, 563][a] + Math.sin(g.time) * 15, 287, a === 1 ? 2 : 1, g.time * 8, 'zhou', 1.85);
  } else renderRoom();
}
function drawWorld() {
  background();
  if (g.room !== 'mirror')
    actor(
      g.x,
      g.y,
      g.dir,
      walking,
      g.ch === 3 ? 'child' : 'lin',
      g.ch === 3 ? 1.46 : 2,
      overlay?.phone ? 'phone' : handTime ? 'hand' : '',
      t,
      sit,
    );
  drawForeground();
  rect(
    0,
    0,
    640,
    67,
    gradient(0, 0, 0, 67, [
      [0, '#03101bd9'],
      [1, '#03101b00'],
    ]),
  );
  rect(
    0,
    315,
    640,
    45,
    gradient(0, 315, 0, 360, [
      [0, '#03101b00'],
      [1, '#03101bc4'],
    ]),
  );
  scan();
  if (!overlay && !f.escaping) hud();
  else if (f.escaping) caption('最优执行者   /   正在移交权限');
}
function drawForeground() {
  if (g.room === 'dorm') {
    c.drawImage(art.dorm, 0, 316, 69, 44, 0, 316, 69, 44);
    c.drawImage(art.dorm, 548, 321, 92, 39, 548, 321, 92, 39);
  }
}
function hud() {
  const what = currentTask(),
    p = near();
  if (!touchMode) {
    rect(13, 13, 2, 28, amber);
    txt(labels[g.room], 22, 19, 10, amber, 'left', true);
    txt(what[0], 22, 35, 11.5, white, 'left', true, 455);
    const countdown = g.timers.knock;
    if (countdown > 0) txt('敲门倒计时  ' + Math.ceil(countdown) + ' 秒', 522, 35, 10, mint, 'right', true);
    mono('17:38', 620, 22, 17, white, 'right');
    mono(g.loop ? 'LOOP  ' + pad(g.loop) : 'DEC  /  13', 620, 39, 9, amber, 'right');
  }
  for (const a of points()) {
    const on = p?.id === a.id;
    const y = a.y - a.tip + (settings.low ? 0 : Math.sin(t * 3) * 1.6);
    if (on) continue;
    if (!a.main && Math.abs(a.x - g.x) > 125) continue;
    if (g.room === 'mirror' && a.id === 'power' && f.power) continue;
    const col = a.main ? amber : '#eee3cd';
    rect(a.x - 3, y - 3, 7, 7, '#101528ce');
    rect(a.x - 1, y - 1, 3, 3, col);
    if (a.main) {
      rect(a.x - 4, y + 6, 9, 1, col);
      rect(a.x - 2, y + 7, 5, 1, col);
      rect(a.x, y + 8, 1, 1, col);
    }
  }
  if (p) {
    const w = p.name.length * 11 + 39,
      x = clamp(p.x - w / 2, 5, 635 - w),
      y = Math.min(g.y - 112, p.y - p.tip - 2);
    frame(x, y - 11, w, 23, amber);
    keycap(touchMode ? '触' : 'E', x + 5, y, 15, amber);
    txt(p.name, x + 25, y, 11, white);
    hit(x, y - 12, w, 24, () => interact(p));
  }
  if (!touchMode) {
    const ix = g.x > 290 ? 17 : 408;
    if (toastTime > 0) {
      rect(14, 307, Math.min(610, toast.length * 11 + 19), 23, '#09151dea');
      txt(toast, 23, 318, 10.5, mint, 'left', true, 589);
    }
    if (banner > 0) {
      rect(231, 56, 178, 23, '#07121cde');
      txt(pad(g.ch) + '    /    ' + chapters[g.ch], 320, 67, 11, white, 'center', true);
    }
    if (g.ch === 0 && g.time < 30)
      txt('WASD 移动    E 交互    空格 继续    Tab 手机    H 提示', 320, 346, 10, white, 'center');
    else txt('Tab 手机    Q 道具    H 提示    Esc 暂停', ix, 346, 10, white);
  }
  if (titleBeat > 0) {
    shade(0.88);
    drawLogo(176, 139);
    mono('O N E   S T E P   B E H I N D', 320, 216, 10, amber, 'center');
  }
}
function panelText(x, y, w, label, color = mint) {
  rect(x - w / 2, y - 9, w, 19, '#07141cea');
  rect(x - w / 2, y + 9, w, 1, color);
  txt(label, x, y, 10, color, 'center', true, w - 6);
}
function padLight(x, y, on, color) {
  oval(x, y + 1, 20, 7, '#051018');
  box(x - 15, y - 3, 30, 6, on ? color : '#394855');
  box(x - 13, y - 1, 26, 1, color);
  if (on) glow(x, y, 24, color + '55');
}
function renderMirror() {
  box(0, 0, 640, 360, '#081522');
  for (let j = 0; j < 2; j++) {
    const x = 320 * j;
    drawArt('dorm', x, 76, 320, 212);
    box(x, 288, 320, 54, '#202434');
    for (let k = 0; k < 5; k++) box(x, 288 + k * 11, 320, 1, '#141a28');
    if (j) box(x, 76, 320, 253, '#06456380');
    rect(x, 76, 320, 1, j ? mint : amber);
    txt(j ? '02    执行端' : '01    林序', x + 160, 93, 10, white, 'center', true);
  }
  rect(319, 58, 2, 267, '#7ac7c7');
  rect(321, 58, 2, 267, '#d0fff359');
  padLight(228, 239, !!f.power, amber);
  if (f.reverse) padLight(553, 287, !!f.hold, white);
  padLight(76, 233, !!f.relayPass, white);
  if (!f.reverse) padLight(573, 285, !!f.power, mint);
  if (f.reverse) {
    box(145, 234, 16, 18, '#0b1720');
    box(146, 234, 14, 5, mint);
  }
  if (f.same) padLight(233, 287, false, white);
  const [x, y] = pairPos();
  actor(g.x, g.y, g.dir, walking, 'lin', 1.47);
  actor(x, y, f.same ? g.dir : ({ 1: 2, 2: 1 }[g.dir] ?? g.dir), f.hold ? 0 : walking, 'copy', 1.47);
  panelText(320, 320, 139, f.hold ? '保持位置' : f.same ? '→   同向同步   →' : '→   镜面同步   ←');
}
function renderRoom() {
  const room = g.room;
  drawArt({ echo: 'square', relay: 'service', lab: 'tower' }[room] || room);
  switch (room) {
    case 'guard':
      glow(365, 193, 74, '#ffbc5626');
      box(427, 162 + ((t * 8) % 24), 16, 1, mint);
      break;
    case 'landing':
      if (f.windowOpen) {
        glow(511, 169, 50, '#8efcc880');
        panelText(513, 145, 98, '放行  ' + Math.ceil(g.timers.window) + ' 秒');
      }
      break;
    case 'square':
    case 'echo': {
      motes(2, 52, 629, 222, 102, true);
      if (room === 'square') {
        const people = [
          [247, 281, '031'],
          [412, 260, '204'],
          [461, 269, '117'],
        ];
        for (const [x, y, num] of people) {
          actor(x, y, 0, 0, num === '031' ? 'zhou' : 'dad', 1.51, 'phone');
          panelText(x, y - 83, 34, num);
        }
        if (f.decroute === 'auto') {
          for (let j = 0; j < 3; j++) {
            const y = 247 + 21 * j;
            box(289, y - 25, 6, 27, '#20212c');
            box(289, y - 25, 6, 5, red);
            box(285, y, 14, 3, '#171927');
          }
          panelText(305, 199, 101, '施工  /  请从下方绕行', red);
        }
      } else {
        box(0, 0, 640, 360, '#0428398e');
        const target = f.echoOnce ? 548 : 301,
          active = f.tracking,
          progress = active ? clamp((12 - g.timers.echo) / 3, 0, 1) : 0;
        const xx = f.echoOpen
          ? 548
          : active
            ? target - (1 - progress) * 183
            : 124 + Math.abs(mod(g.time * 47, 780) - 390);
        actor(
          xx,
          283,
          1,
          (active && progress === 1) || f.echoOpen ? 0 : t * 8,
          'copy',
          1.78,
          progress === 1 ? 'phone' : '',
        );
        echoNames.forEach((name, i) =>
          panelText(echoStops[i], 156, 68, name, i === 2 && f.echoOpen ? amber : mint),
        );
        if (active) panelText(316, 90, 90, '剩余 ' + Math.ceil(g.timers.echo) + ' 秒', amber);
      }
      break;
    }
    case 'library':
      glow(219, 173, 71, '#c1ea6521');
      box(565, 183, 3, 2, mint);
      if (!f.print) {
        box(539, 195, 24, 12, '#fbe4b8');
        box(541, 198, 16, 1, '#ab8c72');
        box(541, 201, 19, 1, '#ab8c72');
      }
      if (f.joined) panelText(227, 156, 108, 'A 座  /  17:20 换座', amber);
      break;
    case 'rank':
      metrics.forEach((l, i) => {
        const x = [137, 322, 505][i];
        rect(x - 69, 94, 138, 73, '#361317ae');
        txt(l, x, 108, 11, '#ffb295', 'center', true);
        mono(f.matched ? nums[i] : '000', x, 133, 22, '#ffe0ae', 'center');
        mono('01   /   ' + stamp[i], x, 155, 9, red, 'center');
        glow(x, 146, 61, '#ff412915');
      });
      if (f.matched) {
        box(581, 134, 44, 111, '#0b161d');
        box(581, 134, 3, 111, mint);
        panelText(600, 120, 57, '档案室');
      }
      break;
    case 'service':
    case 'relay':
      for (let j = 0; j < 26; j++)
        box(
          164 + (j % 4) * 15,
          114 + Math.floor(j / 4) * 13,
          2,
          2,
          Math.sin(t * 2 + j) > 0.3 ? amber : '#603827',
        );
      glow(350, 197, 47, '#68fdea36');
      if (room === 'service')
        panelText(f.birth ? 351 : 88, 156, 92, f.birth ? '417  /  家庭录音' : '417  /  林序', amber);
      if (room === 'relay') {
        actor(540, 291, 2, 0, 'copy', 2, f.full ? '' : 'phone');
        box(0, 0, 640, 360, '#032b392f');
      }
      break;
    case 'school':
      txt('不要输在起跑线上。', 406, 126, 17, '#ebecce', 'center', true);
      line(328, 144, 478, 144, '#f3dc97', 1);
      motes(0, 78, 352, 200);
      break;
    case 'home':
      if (!f.restored) {
        box(0, 0, 640, 360, '#0d13246e');
        for (let i = 0; i < 3; i++) box(30 + 240 * i, 91 + 37 * i, 110, 3, '#ffe6c657');
      }
      actor(72, 318, 1, 0, 'mom', 2.02, 'hand');
      actor(203, 310, 2, 0, 'dad', 2.08, 'bow', t, 1);
      if (f.restored) {
        motes(0, 40, 332, 187);
        glow(159, 183, 133, '#ffae4e2a');
      }
      break;
    case 'memory':
      motes(19, 58, 570, 195);
      if (f.restored) glow(572, 169, 66, '#ffc9625c');
      if (f.memory1) box(446, 142, 8, 3, white);
      break;
    case 'street': {
      const d = (g.x - 320) / 320;
      const offset = settings.low ? 0 : Math.abs(d) * 83;
      const x = 94 - (d > 0 ? offset : 0),
        xx = 539 + (d < 0 ? offset : 0);
      for (const [xx2, side] of [
        [x, -1],
        [xx, 1],
      ]) {
        const xx3 = xx2 + side * 37;
        box(xx3 - 18, 173, 36, 68, '#192833');
        box(xx3 - 16, 176, 32, 64, '#101d2a');
        box(xx3 - 12, 182, 24, 46, '#50a69a40');
        box(xx3 - 17, 174, 34, 2, white);
        box(xx3 - 13, 189, 26, 1, mint);
        box(xx3, 177, 2, 62, '#263745');
        glow(xx3, 223, 29, '#55eaff30');
      }
      panelText(x, 129, 101, f.light ? '目标 ∞  ·  习题' : '←  图书馆', white);
      panelText(xx, 126, 111, f.product ? '目标 ∞  ·  用户' : '创业大楼  →', white);
      const headlines = [
        '新一代 AI 模型发布',
        '又一个同龄人找到了机会',
        '本周新增  1,024  个目标',
        '最优路线  /  同步执行',
      ];
      panelText(321, 97, 203, headlines[Math.floor(t / 4) % 4], red);
      if (f.light && f.product) {
        box(295, 162, 52, 83, '#081f29cb');
        box(295, 162, 2, 83, mint);
        box(346, 162, 2, 83, mint);
        glow(319, 233, 47, '#4cfaf54c');
        panelText(321, 140, 97, '模拟展厅');
      }
      motes(8, 37, 609, 210, 55, true);
      break;
    }
    case 'lab':
      box(0, 0, 640, 360, '#19394759');
      line(102, 171, 234, 171, amber, 2);
      line(234, 171, 234, 129, amber, 2);
      line(234, 129, 350, 129, amber, 2);
      glow(351, 129, 35, '#98ffff42');
      panelText(318, 83, 120, '光学实验室');
      break;
    case 'tower':
      for (let i = 0; i < 3; i++) box(86 + i * 146, 167 + ((t * 10) % 14), 24, 1, mint);
      break;
    case 'glass':
      routeX.forEach((x, i) => {
        const moving = i === 2 && f.escaping,
          s = moving ? v.escapeTime : 0;
        const px = moving && s > 1 ? x + (s - 1) * 84 : x,
          py = moving ? 196 + Math.min(1, s) * 88 : 196;
        actor(
          px,
          py,
          moving ? (s < 1 ? 0 : 1) : i % 2 ? 2 : 1,
          moving && s > 1 ? t * 9 : 0,
          'copy',
          1.82,
          i === 0 ? 'bow' : i === 1 ? 'phone' : i === 2 ? 'hand' : '',
          t,
          i === 3 ? 1 : 0,
        );
        if (!moving) {
          box(x - 41, 63, 86, 132, '#57dfef19');
          box(x - 35, 77, 3, 135, '#9aeaff3a');
        }
        panelText(
          x,
          86,
          83,
          routes[i] + (f['pod' + i] ? '   /   ' + rhythm[i] : '   /   —'),
          i === 2 && f.calibrated ? red : mint,
        );
      });
      box(290, 284, 58, 20, '#08141f');
      box(292, 281, 54, 11, '#34525b');
      for (let i = 0; i < 4; i++) box(297 + i * 12, 284, 7, 3, f['pod' + i] ? mint : muted);
      break;
    case 'mirror':
      renderMirror();
      break;
    case 'stairs': {
      const lv = v.level || 0;
      panelText(319, 113, 218, goals[lv < 5 ? lv : 1 + ((lv - 1) % 4)], white);
      mono('+' + pad(lv), 321, 141, 12, muted, 'center');
      if (f.exit) {
        box(49, 167, 50, 103, '#06101a');
        box(48, 167, 3, 103, white);
        glow(73, 220, 54, '#d3ffff68');
      }
      break;
    }
    case 'core':
      for (let i = 0; i < 36; i++) {
        const a = (i * Math.PI) / 18 + (settings.low ? 0 : t * 0.075);
        const cx = 320 + Math.sin(a) * 110,
          cy = 102 + Math.cos(a) * 110;
        box(cx, cy, 3, 3, i % 3 ? '#6c7988' : white);
      }
      glow(320, 106, 103, 'rgba(235,243,255,' + (0.2 + Math.sin(t) * 0.06) + ')');
      panelText(121, 169, 83, '证据校验', white);
      panelText(532, 169, 83, '执行授权', white);
      break;
  }
}

;
const endData = [
  ['完美人生', '多次采用推荐路线，最后把规划也交出去。'],
  ['永远的17:38', '一次又一次，主动追求更好的开头。'],
  ['替代者', '让另一个自己带路，再把终端留给它。'],
  ['卸载', '带着手里已有的东西离开。'],
  ['自己的时间', '亲自调查，核验规则，保留改写的权利。'],
  ['开发者', '留意童年的抽屉、画纸背面与餐桌旁的人。'],
];
function endingRules(s = g) {
  const b = s.flags,
    manual = s.AUTONOMY >= 2 && s.EVIDENCE >= 8 && b.proof && b.full && b.matched && b.restored && b.log;
  return [
    s.SYSTEM_TRUST >= 3,
    s.RESET_COUNT >= 2,
    s.SYSTEM_TRUST >= 2 && b.decproxy === 'auto',
    true,
    !!manual,
    !!manual && s.EMPATHY >= 2 && s.CREATIVITY === 1 && memoryItems.every((_, i) => b['memory' + i]),
  ];
}
function resolveEnd(action, s = g) {
  const allow = endingRules(s),
    index = ['auto', 'reset', 'copy', 'delete', 'write', 'create'].indexOf(action);
  return allow[index] ? index : -1;
}
function verifyProof() {
  if (f.proof) return talk('核心|已核实比较对象、预测与初始指令。你可以在终端检查改写权限。');
  bench(
    'proofPick',
    '证据校验   /   选择对应的原件',
    [
      ['比较对象如何生成', ['调度日志', '家庭照片', '拼接清单']],
      ['预测是否改变现实', ['调度日志', '光学教材', '成绩单']],
      ['为什么始终无法终止', ['夜班记录', '完整指令', '门禁表']],
    ],
    '把现场收集到的证据交给三条审计进程。',
    (a) =>
      a[0] !== 2
        ? '哪些纸页记录了三个人的快照？'
        : a[1] !== 0
          ? '哪份记录保留了代发的消息？'
          : a[2] !== 1
            ? '终止条件写在指令末尾。'
            : '',
    () => {
      f.proof = true;
      memo(
        'proof',
        '写入权限',
        '已校验拼接清单、调度日志和原始指令。新规则需要有范围、有终点，并由本人确认。',
      );
      talk(['校验完成|已恢复局部写入接口。', '最优执行者|我能替你跑很远。可是，哪一站下车？']);
    },
    () => {
      ['拼接清单', '调度日志', '完整指令'].forEach((l, i) => {
        const x = 179 + 139 * i;
        rect(x - 54, 128, 108, 32, '#dbc8a6');
        rect(x - 49, 133, 96, 1, '#947654');
        txt(l, x, 145, 11, '#242a39', 'center', true);
      });
    },
  );
}
function reviewRights() {
  const names = ['下午安排', '学习路线', '家庭降噪', '原型测试', '核心带路'],
    ids = ['route', 'rank', 'tape', 'build', 'proxy'];
  choose(
    '执行授权   /   历史签名',
    ids
      .map((id, i) => [
        names[i] + '                       ' + (f['dec' + id] === 'auto' ? '已委托' : '本人保留'),
        null,
      ])
      .concat([['返回', closeUI]]),
    closeUI,
    '至少保留两处本人签名，才能承担新指令。',
    5,
  );
}
function finalMenu() {
  const a = endingRules();
  const ask = (action, label) => () =>
    confirmBox(
      label,
      () => startEnd(resolveEnd(action)),
      finalMenu,
      '可以从通关后的章节选择或存档重访这里。',
    );
  const rows = [
    [
      a[0] ? '授权系统全程规划' : '全程规划   ·   尚未建立持续的委托',
      a[0] ? ask('auto', '交出今后的选择权？') : null,
    ],
    [
      a[1] ? '重新开始这一分钟' : '再优化一次   ·   将返回宿舍',
      a[1] ? ask('reset', '再次重置，继续寻找完美开头？') : resetAsk,
    ],
    [
      a[2] ? '将完整执行权交给替代者' : '替代执行   ·   带路或委托权限不足',
      a[2] ? ask('copy', '将原始执行权限关闭？') : null,
    ],
    ['删除「人生进度」', ask('delete', '卸载应用，保留当前的生活？')],
    [
      a[4]
        ? '进入规则编辑器'
        : !f.proof
          ? '改写规则   ·   请先校验证据'
          : '改写规则   ·   本人签名或证据不足',
      a[4] ? rewrite : null,
    ],
    ['暂时离开', closeUI],
  ];
  choose('最后一项任务', rows, closeUI, '当前指令   /   确保我永远不会落后于别人。', 5);
}
function rewrite() {
  bench(
    'rulePick',
    '重构核心规则   /   逐项修改',
    [
      ['评价目标', ['最大化相对优势', '由本人决定，允许变化', '永远执行第一个目标']],
      ['比较对象', ['持续扩展', '所有同龄人', '仅自己选定的参照']],
      ['终止条件', ['超过所有人', '完成本次约定或主动停止', '没有新消息']],
      ['执行权限', ['自动规划', '由替代者决定', '仅建议，需本人确认']],
    ],
    '要求：允许目标变化，限制参照范围，确保任务可以停止，并让执行者有权拒绝。',
    (a) =>
      a[0] !== 1
        ? '目标仍被固定。'
        : a[1] !== 2
          ? '对象集合仍会自动增长。'
          : a[2] !== 1
            ? '出现新的人或消息时，任务会再次启动。'
            : a[3] !== 2
              ? '谁拥有最后的决定权？'
              : '',
    () => {
      choose(
        '由本人决定目标，并允许目标发生变化。',
        [
          ['写入规则，回到宿舍', () => startEnd(resolveEnd('write'))],
          ...(endingRules()[5] ? [['写入规则，带上未命名的游戏', () => startEnd(resolveEnd('create'))]] : []),
          ['重新编辑', rewrite],
        ],
        rewrite,
        '自动规划将被取消。',
      );
    },
    (a) => {
      for (let i = 0; i < 4; i++) {
        rect(143 + i * 93, 123, 75, 5, a[i] === 0 ? '#a55248' : mint);
      }
    },
  );
}
function replay(id) {
  screenMode = 'play';
  startEnd(id, true);
}
function startEnd(id, replaying = false) {
  if (id < 0) return;
  overlay = null;
  pressed.clear();
  autoWalk = null;
  screenMode = 'play';
  fade = 0.44;
  ending = { id, s: 0, phase: 0, replaying, tryMove: false, x: 316, y: 303, dir: 1, walk: 0, wait: 0 };
  if (id === 1) sound('buzz');
  else if (id < 4) sound('door');
  else sound('chapter');
}
function finishEnd() {
  const id = ending.id;
  if (!book.endings.includes(id)) book.endings.push(id);
  if (id === 5) book.night = true;
  saveBook();
  titleMenu();
  if (id === 0) {
    menuIndex = 0;
    autoLabel = t + 5;
  }
}
function endKey(k) {
  const e = ending;
  if (e.phase === 9) {
    if (isOK(k) || k === 'escape') finishEnd();
    return;
  }
  if (e.id === 0 && e.s > 5 && (horiz(k) || vert(k) || isOK(k))) {
    e.tryMove = true;
    e.s = Math.max(e.s, 9);
  }
  if (e.id === 4 && e.s > 2 && isOK(k)) {
    if (e.phase === 0 && Math.abs(e.x - 435) < 37 && e.y < 317) {
      e.phase = 1;
      e.s = 0;
      e.walk = 0;
      sound('paper');
    } else if (e.phase === 1 && Math.abs(e.x - 546) < 40 && e.y < 316) {
      e.phase = 2;
      e.s = 0;
      e.walk = 0;
      sound('door');
    }
  }
  if (book.endings.includes(e.id) && k === 'escape') finishEnd();
}
function tickEnd(dt) {
  const e = ending;
  e.s += dt;
  if (e.phase === 9) {
    if (e.s > 7) finishEnd();
    return;
  }
  if (e.id === 4 && e.phase < 2) {
    const b = (k) => +pressed.has(k),
      dx = stick.x + b('d') + b('arrowright') - b('a') - b('arrowleft'),
      dy = stick.y + b('s') + b('arrowdown') - b('w') - b('arrowup');
    e.walk = dx || dy ? e.walk + dt * 9 : 0;
    e.x = clamp(e.x + dx * dt * 120, 106, 580);
    e.y = clamp(e.y + dy * dt * 100, 279, 333);
    if (dx || dy) e.dir = dx ? (dx > 0 ? 1 : 2) : dy > 0 ? 0 : 3;
    return;
  }
  if (e.id === 1 && e.s > 5 && !e.knock) {
    e.knock = true;
    sound('knock');
    knockPulse = 1;
  }
  if (e.id === 5 && e.s > 3 && !e.type) {
    e.type = true;
    sound('type');
  }
  if (e.id === 2 && e.s > 7 && !e.book) {
    e.book = true;
    sound('paper');
  }
  if (e.s > [14, 8, 12, 11, 9, 15][e.id]) {
    e.phase = 9;
    e.s = 0;
    fade = 0.42;
  }
}
function caption(s, y = 305) {
  const w = Math.min(s.length * 12 + 44, 580);
  rect((640 - w) / 2, y - 15, w, 31, '#06111ce6');
  txt(s, 320, y, 12, white, 'center', false, w - 16);
}
function drawEnd() {
  const e = ending,
    s = e.s,
    id = e.id;
  if (e.phase === 9) {
    box(0, 0, 640, 360, '#060f19');
    mono('E N D   /   ' + pad(id + 1), 320, 136, 11, amber, 'center');
    txt(endData[id][0], 320, 181, 26, white, 'center', true);
    txt('空格　返回标题', 320, 259, 10, muted, 'center');
    hit(0, 0, 640, 360, finishEnd);
    return;
  }
  if (id === 0) {
    const n = Math.floor(s / 1.65);
    if (n < 3) {
      drawArt(['school', 'tower', 'office'][n]);
      actor(200 + (s % 1.65) * 119, 294, 1, t * 10, 'lin');
      caption(['按期毕业', '录用通知  ·  微电子研发部', '已达到储蓄目标'][n]);
    } else {
      drawArt('office');
      actor(322, 262, 0, 0, 'lin', 1.86, '', t, 1);
      c.drawImage(art.office, 202, 206, 251, 61, 202, 206, 251, 61);
      caption(s >= 9 || e.tryMove ? '无需手动操作。' : '人生自动规划已完成。');
      if (s < 9) footer('W A S D   尝试移动', 331);
    }
  } else if (id === 1) {
    drawDorm('loop');
    for (let i = 0; i < 30; i++) {
      let x = 91 + ((i * 37) % 251),
        y = 63 + ((i * 53) % 124);
      box(x, y, 39, 47, '#2d2028');
      box(x - 1, y - 1, 39, 47, i % 2 ? '#d2b99a' : '#d6d1be');
      box(x + 13, y - 3, 11, 4, '#997868');
      for (let j = 0; j < 5; j++) box(x + 4, y + 15 + 5 * j, ((i + j) % 3) * 4 + 20, 1, '#917466');
      txt('最优计划', x + 18, y + 8, 6.5, '#493938', 'center', true);
    }
    actor(397, 283, 2, 0, 'lin', 2, 'phone');
    caption('17:38     /     第 10247 次优化。');
    if (s > 6) shade(clamp(s - 6, 0, 1));
  } else if (id === 2) {
    drawDorm('loop');
    if (s >= 7) {
      box(419, 174, 42, 11, '#482433');
      box(420, 176, 40, 6, '#cba887');
    }
    actor(438, 274, 3, 0, 'copy', 2, s < 7 ? 'bow' : 'phone', t, 1);
    box(0, 0, 640, 360, '#04243266');
    for (let i = 0; i < 3; i++) box(124 + i * 173, 0, 3, 360, '#9ec8e653');
    actor(219, 329, 3, 0, 'lin', 2.47);
    caption(s < 5 ? '执行效率已提升。' : s < 8 ? '原始执行者权限已关闭。' : '17:38　下一项任务。');
  } else if (id === 3) {
    drawDorm(s > 3 ? 'open' : '');
    let d = clamp((s - 5) / 4, 0, 1);
    actor(
      408 - d * 254,
      282,
      s < 2 ? 0 : s < 5 ? 3 : 2,
      d > 0 && d < 1 ? s * 10 : 0,
      'lin',
      2,
      s < 2 ? 'phone' : '',
      t,
      s < 2 ? 1 : 0,
    );
    if (s < 3) caption('已卸载。');
    if (s > 8) shade(clamp((s - 8) / 2, 0, 1));
  } else if (id === 4) {
    const opened = e.phase === 2;
    drawDorm(opened && s > 3 ? 'open' : '');
    actor(e.x, e.y, opened ? 3 : e.dir, e.walk, 'lin', 2, e.phase === 1 && s < 1 ? 'hand' : '');
    if (!opened) {
      const x = e.phase ? 546 : 435;
      panelText(x, 181, 103, e.phase ? 'E   推开窗户' : 'E   写下最后一行', amber);
      if (!touchMode || !portrait.matches)
        caption(e.phase ? '今天学到这里。' : '用方向键走到书桌前。', touchMode ? 113 : 58);
      hit(0, 0, 640, 360, () => {
        e.x = x;
        e.y = 285;
        endKey('e');
      });
    } else {
      box(438, 21, 4, 130, '#483d48');
      glow(488, 90, 107, '#ffa45127');
      motes(306, 39, 287, 194, 105, true);
      rect(254, 277, 132, 50, '#0a1721de');
      mono(s < 3 ? '17:38' : '17:39', 320, 302, 25, white, 'center');
    }
  } else {
    drawDorm('night');
    actor(486, 279, 3, 0, 'lin', 2, 'hand', t, 1);
    if (s < 3) caption('新建游戏工程　_');
    else {
      const zoom = settings.low ? 1 : clamp((s - 3) / 2.4, 0, 1) * (1 - 0.88 * clamp((s - 8) / 4, 0, 1));
      const w = 36 + 464 * zoom,
        h = w * 0.5625,
        x = 486 - 166 * zoom - w / 2,
        y = 161 + 10 * zoom - h / 2;
      box(x - 5, y - 5, w + 10, h + 10, '#071623');
      drawArt('dorm', x, y, w, h);
      if (s > 5) {
        rect(x, y, w, h, '#07142361');
        txt('永远差一步', x + w / 2, y + h / 2, w * 0.078, white, 'center', true);
      }
      if (s > 11) caption('这一次，他不是为了追赶谁。');
    }
  }
  scan();
}

;
// Keep the 16:9 room, markers and tap coordinates on the same projection.
const portrait = matchMedia('(orientation: portrait)');
let touchMode =
  matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 1100);
let refreshControls = () => {};
const stick = { x: 0, y: 0 };
const viewport = document.getElementById('view');
const camera = viewport.getContext('2d', { alpha: false });
let panelView, worldView;
const walkingEnding = () => ending?.id === 4 && ending.phase < 2;
const inputView = () => (overlay || screenMode === 'title' ? panelView : worldView);
const mobileMenu = document.getElementById('portrait-menu');
const ambient = document.createElement('canvas');
ambient.width = 14;
ambient.height = 8;
const ambientPaint = ambient.getContext('2d', { alpha: false });
let insets;
function syncScreenSize() {
  const visual = window.visualViewport;
  // Some embedded browsers update their usable height before the CSS viewport.
  const usable = visual && Math.abs(visual.scale - 1) < 0.01;
  const width = usable ? visual.width : innerWidth;
  const height = usable ? visual.height : innerHeight;
  if (width > 0 && height > 0) {
    document.body.style.setProperty('--view-width', Math.round(width) + 'px');
    document.body.style.setProperty('--view-height', Math.round(height) + 'px');
  }
  insets = null;
}
function projectView({ x, y, scale }) {
  const sx = U.width / viewport.width,
    sy = U.height / viewport.height;
  u.setTransform(sx * scale, 0, 0, sy * scale, sx * x, sy * y);
}
function prepareView() {
  const main = viewport.parentElement;
  const w = main.clientWidth,
    h = main.clientHeight;
  if (viewport.width !== w || viewport.height !== h || !insets) {
    viewport.width = w;
    viewport.height = h;
    const d = clamp(devicePixelRatio || 1, 1, 2);
    U.width = Math.round(w * d);
    U.height = Math.round(h * d);
    const css = getComputedStyle(main);
    insets = [css.paddingLeft, css.paddingTop, css.paddingRight, css.paddingBottom].map(
      (v) => parseFloat(v) || 0,
    );
  }
  u.resetTransform();
  u.clearRect(0, 0, U.width, U.height);
  const [left, top, right, bottom] = insets;
  const width = w - left - right,
    height = h - top - bottom;
  const cx = left + width / 2,
    tall = portrait.matches;
  const front = screenMode === 'title' && !overlay;
  // Fit the complete source frame into the safe viewport. Never move the
  // scene when the player walks or a differently sized dialog opens.
  const scale = Math.min(width / W.width, height / W.height);
  const roomH = W.height * scale;
  const slot = height - roomH;
  const above = tall ? Math.max(0, slot * 0.41) : slot / 2;
  worldView = { x: cx - (W.width * scale) / 2, y: top + above, scale };
  panelView = worldView;
  if (front && tall) {
    const menuY = mobileMenu.getBoundingClientRect().top || h * 0.62;
    const gap = Math.max(0, menuY - top - roomH);
    worldView.y = top + Math.min(gap * 0.84, (height - roomH) * 0.4);
    const logoScale = Math.min(width / 640, Math.max(0, worldView.y - top - 48) / 215);
    panelView = { x: cx - 320 * logoScale, y: top + 48, scale: logoScale };
  } else if (tall && overlay && overlay.type !== 'talk' && overlay.id !== 'negative') {
    // Menus occupy a smaller rectangle within their 640px logical canvas.
    // Only the menu is enlarged; the scene and its markers stay together.
    const frameWidth =
      { phone: 230, feed: 230, choice: 420, options: 376, bag: 410, notes: 540, puzzle: 554 }[overlay.type] ||
      640;
    const k = Math.min(width / frameWidth, (height * 0.56) / 360);
    panelView = { x: cx - 320 * k, y: top + height * 0.46 - 180 * k, scale: k };
  }
  projectView(front ? panelView : worldView);
}
function showView() {
  const { x, y, scale } = worldView,
    w = viewport.width,
    h = viewport.height;
  const rw = scale * W.width,
    rh = scale * W.height;
  if (rw < w || rh < h) {
    // Extend the room's colours into unused space without repeating actors
    // or interactive objects. Only the inner rectangle shows the game.
    ambientPaint.drawImage(W, 0, 0, ambient.width, ambient.height);
    camera.imageSmoothingEnabled = true;
    camera.drawImage(ambient, 0, 0, w, h);
    const tint = camera.createLinearGradient(0, 0, 0, h);
    tint.addColorStop(0, '#071423dc');
    tint.addColorStop(0.45, '#081525ac');
    tint.addColorStop(1, '#040c18ef');
    camera.fillStyle = tint;
    camera.fillRect(0, 0, w, h);
    camera.fillStyle = '#e8b57355';
    camera.fillRect(x - 1, y - 1, rw + 2, rh + 2);
  }
  camera.imageSmoothingEnabled = false;
  camera.drawImage(W, x, y, rw, rh);
}
const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
function tryFullscreen() {
  if (!touchMode || isFull()) return;
  const el = document.documentElement;
  try {
    (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch(() => {});
  } catch {}
}
function mobileWords(value) {
  if (!touchMode || typeof value !== 'string') return value;
  return value
    .replace(/按 Tab|用 Tab|Tab 打开手机/g, '点「手机」')
    .replace(/按 Q|用 Q/g, '点「道具」')
    .replace(/按 E/g, '点「交互」')
    .replace(/\bE\s+/g, '确认 ')
    .replace(/Ctrl  跳过已读     SPACE  继续|SPACE  继续/g, '轻触继续')
    .replace(/\bEsc\s+/g, '返回 ')
    .replace(/Tab  合上|Q  收起/g, '返回')
    .replace(/空格  试听/g, '试听')
    .replace(/空格[ 　]+/g, '轻触 ')
    .replace(/方向键|W A S D/g, '摇杆')
    .replace('Tab 查看调查目标', '点「手机」查看目标');
}
function touchReadout() {
  const o = overlay;
  if (o?.type === 'talk') {
    const s = o.lines[o.i],
      split = s.indexOf('|');
    return [
      (split < 0 ? '林序' : s.slice(0, split)) + '　·　' + (o.i + 1) + ' / ' + o.lines.length,
      s.slice(split + 1, split + 1 + Math.floor(o.len)),
    ];
  }
  if (o?.type === 'choice') return [o.title, [o.sub, o.rows[o.at]?.[0]].filter(Boolean).join('\n')];
  if (o?.type === 'feed') {
    const [sender, headline, body, last] = feedLines[o.i];
    return [sender + ' · ' + headline, body + '\n' + last];
  }
  if (o?.type === 'puzzle')
    return [o.mobileTitle || '调查现场', o.msg || o.mobileText || '轻推摇杆调整，完成后点「确认」。'];
  if (o?.type === 'bag') return [g.items[o.i] || '道具', o.msg];
  if (o?.type === 'notes') {
    const entry = (o.entries || g.notes)[o.i];
    return [entry?.title || '调查记录', entry?.body || '还没有记录。'];
  }
  if (o?.type === 'phone') return ['林序的手机', currentTask()[0] + '\n轻推摇杆选择，点「确认」打开。'];
  if (o?.type === 'options') return ['设置', '上下选择项目，左右调整。'];
  if (ending)
    return [
      '永远差一步',
      walkingEnding() ? (ending.phase ? '走到窗边，推开窗户。' : '走到桌边，写下最后一行。') : '',
    ];
  const timer =
    g.timers.knock > 0
      ? '敲门倒计时 ' + Math.ceil(g.timers.knock) + ' 秒'
      : banner > 0
        ? pad(g.ch) + ' / ' + chapters[g.ch]
        : '17:38';
  let detail = currentTask()[0];
  if (toastTime > 0) detail += '\n' + toast;
  else if (portrait.matches && near()) detail += '\n可交互　' + near().name;
  else if (g.ch === 0 && g.time < 12) detail += '\n轻推摇杆慢走，推到底快走';
  return [labels[g.room] + '　·　' + timer, detail];
}
function installTouch() {
  const body = document.body;
  syncScreenSize();
  window.addEventListener('resize', syncScreenSize);
  window.visualViewport?.addEventListener('resize', syncScreenSize);
  document.addEventListener('fullscreenchange', syncScreenSize);
  const keys = new Map([...document.querySelectorAll('[data-key]')].map((b) => [b.dataset.key, b]));
  const menu = document.querySelector('#portrait-menu nav');
  const screen = document.getElementById('expand');
  const testSound = document.getElementById('check-sound');
  const message = document.getElementById('sound-message');
  let retryTest, hideMessage;
  const showMessage = (str) => {
    clearTimeout(hideMessage);
    message.textContent = str;
    message.hidden = false;
    hideMessage = setTimeout(() => {
      message.hidden = true;
    }, 3500);
  };
  testSound.addEventListener('click', () => {
    audioStart();
    clearTimeout(retryTest);
    const channel = soundChannels.find((k) => settings[k] > 0);
    if (!channel) return showMessage('游戏音量为零，请在「设置」调高音量。');
    if (!audio) return showMessage('无法启动声音，请用系统浏览器打开。');
    let tries = 0;
    const preview = () => {
      if (audio?.state === 'running') {
        [523.25, 659.25, 783.99].forEach((hz, i) => note(hz, 0.46, 0.14, 'sine', channel, i * 0.18));
        showMessage('试听三声轻响。听不到时请检查媒体音量和静音模式。');
      } else if (++tries < 12) retryTest = setTimeout(preview, 80);
      else showMessage('浏览器暂停了声音，请用系统浏览器打开。');
    };
    preview();
  });
  const header = document.querySelector('#context strong');
  const detail = document.querySelector('#context div');
  const padEl = document.querySelector('#pad'),
    nub = padEl.firstElementChild;
  const setText = (el, s) => {
    if (el.textContent !== s) el.textContent = s || '';
  };
  let lastLayout = '',
    drag = null,
    repeatTimer,
    stepKey = '';
  const holds = new Map();
  function release(pointer) {
    const info = holds.get(pointer);
    if (!info) return;
    holds.delete(pointer);
    pressed.delete(info.key);
    info.button.classList.remove('pushed');
  }
  function rest() {
    clearTimeout(repeatTimer);
    drag = null;
    stick.x = stick.y = 0;
    stepKey = '';
    nub.style.transform = '';
    padEl.classList.remove('active');
  }
  function cancelInput() {
    rest();
    for (const id of holds.keys()) release(id);
  }
  function tilt(e) {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    const distance = Math.hypot(dx, dy),
      amount = Math.min(1, distance / drag.radius);
    const strength = clamp((amount - 0.16) / 0.84, 0, 1);
    stick.x = (strength * dx) / (distance || 1);
    stick.y = (strength * dy) / (distance || 1);
    const m = Math.min(1, drag.radius / (distance || 1));
    nub.style.transform = 'translate(' + dx * m + 'px,' + dy * m + 'px)';
    if (!overlay && ending?.id !== 0) return;
    const focus = overlay;
    const key =
      amount < (stepKey ? 0.32 : 0.5)
        ? ''
        : Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'd'
            : 'a'
          : dy > 0
            ? 's'
            : 'w';
    if (stepKey === key) return;
    stepKey = key;
    clearTimeout(repeatTimer);
    if (!key) return;
    dispatch(key);
    if (focus && focus.id !== 'negative') {
      const repeat = () => {
        if (!drag || overlay !== focus || key !== stepKey) return;
        dispatch(key);
        repeatTimer = setTimeout(repeat, 145);
      };
      repeatTimer = setTimeout(repeat, 405);
    }
    paint();
  }
  padEl.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return;
    e.preventDefault();
    if (e.isTrusted) padEl.setPointerCapture(e.pointerId);
    const b = padEl.getBoundingClientRect();
    drag = { id: e.pointerId, x: b.left + b.width / 2, y: b.top + b.height / 2, radius: b.width * 0.32 };
    padEl.classList.add('active');
    audioStart();
    tilt(e);
  });
  padEl.addEventListener('pointermove', tilt);
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    padEl.addEventListener(event, (e) => {
      if (e.pointerId === drag?.id) rest();
    });
  }
  for (const [k, button] of keys) {
    button.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || button.hidden || button.classList.contains('pushed')) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      audioStart();
      holds.set(e.pointerId, { key: k, button });
      button.classList.add('pushed');
      pressed.add(k);
      dispatch(k);
      paint();
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      button.addEventListener(event, (e) => release(e.pointerId));
    button.addEventListener('click', (e) => {
      if (e.detail === 0) {
        audioStart();
        dispatch(k);
        paint();
      }
    });
  }
  for (const event of ['blur', 'pagehide', 'orientationchange', 'resize'])
    window.addEventListener(event, cancelInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelInput();
  });
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!touchMode && e.pointerType === 'touch') {
        touchMode = true;
        refreshControls();
        paint();
      }
    },
    true,
  );
  document.addEventListener('contextmenu', (e) => {
    if (touchMode) e.preventDefault();
  });
  screen.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  screen.addEventListener('click', () => {
    if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch(() => {});
    else tryFullscreen();
  });
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(ev, () => setText(screen, isFull() ? '退出全屏' : '全屏'));
  titleRows().forEach(([name], i) => {
    const b = document.createElement('button');
    b.textContent = name.replace(/　/g, '');
    b.addEventListener('click', () => {
      audioStart();
      if (i < 2) tryFullscreen();
      menuIndex = i;
      dispatch('enter');
      paint();
    });
    menu.append(b);
  });
  refreshControls = () => {
    if (!touchMode) return;
    const o = overlay,
      front = screenMode === 'title' && !o;
    const type =
      o?.type || (ending ? 'ending' : front ? 'title' : titleBeat > 0 || f.escaping ? 'cutscene' : 'world');
    const layout = [type, o?.id, !!o?.back, ending?.phase, ending?.id, g.room, portrait.matches].join('/');
    if (layout !== lastLayout) {
      cancelInput();
      lastLayout = layout;
      body.classList.add('touch');
      body.dataset.mode = type;
      body.classList.toggle('front', front);
      body.classList.toggle(
        'no-pad',
        ['feed', 'talk'].includes(type) ||
          !!(ending && (ending.phase === 9 || !(ending.id === 0 || walkingEnding()))),
      );
      body.classList.toggle('pause', type === 'choice' && o.title.startsWith('暂停'));
      testSound.hidden = !front && !body.classList.contains('pause');
      clearTimeout(retryTest);
      message.hidden = true;
      const visible = new Set(['e']);
      if (type === 'world') ['q', 'tab', 'escape', 'h', 'r'].forEach((k) => visible.add(k));
      else if (type === 'talk') visible.add('control');
      else if (type !== 'feed' && type !== 'ending' && (type !== 'choice' || o.back)) visible.add('escape');
      if (o?.id === 'tape' || o?.id === 'playback') visible.add(' ');
      for (const [k, b] of keys) b.hidden = !visible.has(k);
      setText(keys.get('escape'), type === 'world' ? '暂停' : '返回');
      setText(
        keys.get('e'),
        {
          world: '交互',
          feed: '下一条',
          talk: '继续',
          bag: '选取',
          ending: walkingEnding() ? '交互' : '继续',
        }[type] || '确认',
      );
    }
    if (front) setText(menu.children[0], t < autoLabel ? '继续执行' : '开始游戏');
    else if (type !== 'cutscene') {
      if (type === 'world') keys.get('r').hidden = !lastNear.includes(',');
      if (type === 'talk') keys.get('control').hidden = !book.seen[o.lines[o.i]];
      if (portrait.matches || type === 'world' || type === 'talk') {
        const [label, text] = touchReadout();
        setText(header, mobileWords(label));
        setText(detail, mobileWords(text));
      }
    }
  };
  refreshControls();
}

;
function paint() {
  hotspots = [];
  if (touchMode) prepareView();
  else u.clearRect(0, 0, 640, 360);
  if (screenMode === 'title') drawTitle();
  else if (ending) drawEnd();
  else drawWorld();
  if (touchMode) projectView(panelView);
  if (overlay) renderOverlay();
  if (touchMode) showView();
  if (fade > 0 && !settings.low) shade(Math.min(1, fade * 2));
  if (!storageOK) txt('浏览器未开放本地存储，关闭前请留意进度。', 320, 8, 9, red, 'center');
  refreshControls();
  if (dev) mono('DEV  F2', 630, 351, 8, red, 'right');
}
let previous = 0;
function frameLoop(now) {
  const dt = Math.min(0.08, (now - (previous || now)) / 1000);
  previous = now;
  if (!document.hidden) {
    update(dt);
    paint();
  }
  requestAnimationFrame(frameLoop);
}
function xy(e) {
  if (touchMode) {
    const { x, y, scale } = inputView();
    return [(e.clientX - x) / scale, (e.clientY - y) / scale];
  }
  let r = U.getBoundingClientRect();
  return [((e.clientX - r.left) * 640) / r.width, ((e.clientY - r.top) * 360) / r.height];
}
function boot() {
  document.getElementById('loading').remove();
  titleMenu();
  installAudioGestures();
  installTouch();
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (e.metaKey || e.altKey || (e.ctrlKey && k !== 'control')) return;
    if (['tab', ' ', 'arrowup', 'arrowleft', 'arrowright', 'arrowdown', 'enter', 'f2'].includes(k))
      e.preventDefault();
    if (e.repeat) return;
    audioStart();
    pressed.add(k);
    dispatch(k);
    paint();
  });
  window.addEventListener('keyup', (e) => pressed.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => {
    pressed.clear();
    save();
  });
  window.addEventListener('pagehide', () => save());
  document.addEventListener('visibilitychange', () => {
    previous = 0;
    audioVisibility();
  });
  U.addEventListener('pointermove', (e) => {
    const a = findHit(...xy(e));
    U.style.cursor = a ? 'pointer' : 'default';
    const key = a?.key || '';
    if (key === hoverKey) return;
    hoverKey = key;
    if (key.startsWith('title') && !overlay) menuIndex = Number(key.slice(5));
    if (key.startsWith('row') && overlay?.type === 'choice') overlay.at = Number(key.slice(3));
  });
  U.addEventListener('click', (e) => {
    audioStart();
    const p = xy(e),
      a = findHit(...p);
    if (touchMode && ['title0', 'title1'].includes(a?.key)) tryFullscreen();
    if (a) a.fn(...p);
    else if (!touchMode || (p[0] >= 0 && p[0] < W.width && p[1] >= 0 && p[1] < W.height)) clickFloor(...p);
    paint();
  });
  
  requestAnimationFrame(frameLoop);
}
loadArt()
  .then(boot)
  .catch((e) => {
    console.error(e);
    loadingFailed();
  });
