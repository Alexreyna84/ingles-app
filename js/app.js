/* Inglés paso a paso: app instalable, funciona sin internet y sincroniza con Firebase cuando hay conexión. */
(() => {
'use strict';
const APP_VERSION = '1.2.0';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const wait = ms => new Promise(r => setTimeout(r, ms));
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const view = $('#view');
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

/* =============== ESTADO =============== */
const DEF = () => ({ adulto: { xp: 0, days: [], u: {}, learned: {}, last: null }, nino: { xp: 0, days: [], k: {}, stickers: [], last: null } });
let ST = ls.get('ingles-app', null) || {};
{ const d = DEF(); ST.adulto = Object.assign(d.adulto, ST.adulto || {}); ST.nino = Object.assign(d.nino, ST.nino || {}); }
let CFG = Object.assign({ rate: 1, kidName: 'Alexito', trad: true, voz: '', soloWifi: true, sinDatos: false, rep: { sel: [], modo: 'mix', n: 10 }, repK: [] }, ls.get('ingles-cfg', {}));
let MODO = ls.get('ingles-modo', 'adulto') === 'nino' ? 'nino' : 'adulto';
const P = () => ST[MODO];
function save() { ls.set('ingles-app', ST); Sync.queue(); }
function saveCfg() { ls.set('ingles-cfg', CFG); }
function streak(p = P()) { const set = new Set(p.days); const d = new Date(); if (!set.has(fmt(d))) d.setDate(d.getDate() - 1); let n = 0; while (set.has(fmt(d))) { n++; d.setDate(d.getDate() - 1); } return n; }
function bar() {
  $('#xp').textContent = P().xp;
  $('#modoBtn').innerHTML = MODO === 'nino' ? '<span class="lg">Modo adultos</span><span class="sm">Adultos</span>' : '<span class="lg">Modo niños</span><span class="sm">Niños</span>';
  document.documentElement.dataset.modo = MODO;
  document.querySelector('meta[name=theme-color]').content = MODO === 'nino' ? '#3a5bff' : '#0e3b43';
}
let tt; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2000); }
function addXP(n, msg) { if (n <= 0) return; const p = P(); p.xp += n; const t = fmt(new Date()); if (!p.days.includes(t)) p.days.push(t); p.days = p.days.slice(-400); save(); bar(); toast((msg ? msg + ' · ' : '') + '+' + n + (MODO === 'nino' ? ' puntos' : ' XP')); }
function mergeState(remote) {
  if (!remote) return;
  const a = ST.adulto, r = remote.adulto || {};
  a.xp = Math.max(a.xp || 0, r.xp || 0); a.days = [...new Set([...(a.days || []), ...(r.days || [])])].sort().slice(-400);
  for (const k in (r.u || {})) { const x = a.u[k] || {}, y = r.u[k] || {}; a.u[k] = { stars: Math.max(x.stars || 0, y.stars || 0), best: Math.max(x.best || 0, y.best || 0), lesson: !!(x.lesson || y.lesson), video: !!(x.video || y.video), rush: Math.max(x.rush || 0, y.rush || 0), mem: Math.min(x.mem || 99, y.mem || 99) }; }
  for (const k in (r.learned || {})) a.learned[k] = 1;
  if (!a.last && r.last) a.last = r.last;
  const n = ST.nino, q = remote.nino || {};
  n.xp = Math.max(n.xp || 0, q.xp || 0); n.days = [...new Set([...(n.days || []), ...(q.days || [])])].sort().slice(-400);
  for (const k in (q.k || {})) { const x = n.k[k] || {}, y = q.k[k] || {}; n.k[k] = { stars: Math.max(x.stars || 0, y.stars || 0), steps: Object.assign({}, y.steps || {}, x.steps || {}) }; }
  n.stickers = [...new Set([...(n.stickers || []), ...(q.stickers || [])])];
  if (!n.last && q.last) n.last = q.last;
}

/* =============== VOZ (del dispositivo, funciona sin internet) =============== */
const VO = { en: [], es: null };
function pickVoices() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  const sc = (v, good, pref) => (v.localService ? 8 : 0) + (v.localService && /natural|neural|enhanced|premium/i.test(v.name) ? 5 : 0) + (good.test(v.name) ? 4 : 0) + (pref.test(v.lang) ? 3 : 0);
  const usable = v => v.localService || (typeof Net === 'undefined' || Net.ok());
  VO.en = vs.filter(v => /^en/i.test(v.lang) && usable(v)).sort((a, b) => sc(b, /google us english|samantha|aria|jenny|ava|allison|guy|davis|alex/i, /US/i) - sc(a, /google us english|samantha|aria|jenny|ava|allison|guy|davis|alex/i, /US/i));
  if (CFG.voz) { const i = VO.en.findIndex(v => v.name === CFG.voz); if (i > 0) VO.en.unshift(VO.en.splice(i, 1)[0]); }
  const es = vs.filter(v => /^es/i.test(v.lang) && usable(v)).sort((a, b) => sc(b, /paulina|google español de estados|sabina|dalia|jorge|monica|google/i, /MX|US|419/i) - sc(a, /paulina|google español de estados|sabina|dalia|jorge|monica|google/i, /MX|US|419/i));
  VO.es = es[0] || null;
}
if ('speechSynthesis' in window) { pickVoices(); speechSynthesis.onvoiceschanged = pickVoices; }
const wordsOf = t => { const out = []; const re = /\S+/g; let m; while ((m = re.exec(t))) out.push({ w: m[0], i: m.index }); return out; };
function say(text, lang = 'en', o = {}) {
  return new Promise(res => {
    const W = wordsOf(text); let done = false, tm, fake, gotB = false;
    const fin = () => { if (done) return; done = true; clearTimeout(tm); clearInterval(fake); o.onWord && o.onWord(W.length); res(); };
    const rate = (o.rate || 1) * (CFG.rate || 1);
    const fakeRun = () => { let k = 0; const step = () => { if (done || gotB) return; o.onWord && o.onWord(k); k++; if (k < W.length) fake = setTimeout(step, (W[k - 1].w.length + 2) * 62 / rate); }; step(); };
    if (!('speechSynthesis' in window)) { fakeRun(); tm = setTimeout(fin, 800 + text.length * 70 / rate); return; }
    const u = new SpeechSynthesisUtterance(text);
    const v = lang === 'en' ? (VO.en[o.voice || 0] || VO.en[0]) : VO.es;
    u.lang = v ? v.lang : (lang === 'en' ? 'en-US' : 'es-MX'); if (v) u.voice = v;
    u.rate = rate; u.pitch = o.pitch || (lang === 'en' && VO.en.length < 2 && o.voice ? 0.82 : 1);
    u.onboundary = e => { if (e.name && e.name !== 'word') return; gotB = true; let k = 0; for (let j = 0; j < W.length; j++) if (W[j].i <= e.charIndex) k = j; o.onWord && o.onWord(k); };
    u.onstart = () => { o.onWord && o.onWord(0); setTimeout(() => { if (!gotB && !done) fakeRun(); }, 450); };
    u.onend = fin; u.onerror = fin;
    tm = setTimeout(fin, 3000 + text.length * 130 / rate);
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); if (speechSynthesis.paused) speechSynthesis.resume(); } catch (e) { fin(); }
  });
}
function hush() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }
let curBtn = null;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-say]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  if (curBtn === b) { hush(); b.classList.remove('on'); curBtn = null; return; }
  hush(); if (curBtn) curBtn.classList.remove('on'); curBtn = b; b.classList.add('on');
  const lang = b.dataset.lang || 'en';
  say(b.dataset.say, lang, { rate: lang === 'en' ? 0.9 : 1 }).then(() => { b.classList.remove('on'); if (curBtn === b) curBtn = null; });
}, true);
const sb = (t, lang, label) => label ? `<button class="spk" data-say="${esc(t)}" data-lang="${lang}">${SPK}${esc(label)}</button>` : `<button class="ib" data-say="${esc(t)}" data-lang="${lang}" aria-label="Escuchar">${SPK}</button>`;


/* =============== RED: solo wifi / sin datos =============== */
const Net = {
  conn: navigator.connection || navigator.mozConnection || navigator.webkitConnection || null,
  canDetect() { return !!(this.conn && typeof this.conn.type === 'string' && this.conn.type !== 'unknown'); },
  kind() {
    if (!navigator.onLine) return 'off';
    if (CFG.sinDatos) return 'pausa';
    if (CFG.soloWifi && this.conn && this.conn.type === 'cellular') return 'pausa';
    return 'on';
  },
  ok() { return this.kind() === 'on'; },
  apply() {
    const k = this.kind();
    try { navigator.serviceWorker && navigator.serviceWorker.controller && navigator.serviceWorker.controller.postMessage({ red: k }); } catch (e) {}
    if (typeof Sync !== 'undefined') Sync.net(k === 'on');
    pickVoices();
    if (k === 'on' && window.__swReg) { try { window.__swReg.update(); } catch (e) {} }
  }
};
if (Net.conn && Net.conn.addEventListener) Net.conn.addEventListener('change', () => Net.apply());
addEventListener('online', () => Net.apply()); addEventListener('offline', () => Net.apply());

/* =============== MICRÓFONO =============== */
const SRcls = window.SpeechRecognition || window.webkitSpeechRecognition;
const canListen = () => !!SRcls && Net.ok();
const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
function listen() {
  return new Promise((res, rej) => {
    let r; try { r = new SRcls(); } catch (e) { rej('no'); return; }
    r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 4; let done = false;
    r.onresult = e => { done = true; res([...e.results[0]].map(a => a.transcript)); };
    r.onerror = e => { if (!done) { done = true; rej(e.error || 'error'); } };
    r.onend = () => { if (!done) { done = true; res([]); } };
    hush(); setTimeout(() => { try { r.start(); } catch (e) { if (!done) { done = true; rej('start'); } } }, 150);
    setTimeout(() => { try { r.stop(); } catch (e) {} }, 9000);
  });
}
const normW = t => t.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
function scoreSpeech(target, alts) {
  const T = normW(target); let best = { pct: 0, ok: T.map(() => false), heard: '' };
  for (const a of alts) {
    const H = normW(a), pool = H.slice(), ok = T.map(w => { const i = pool.indexOf(w); if (i >= 0) { pool.splice(i, 1); return true; } return false; });
    const pct = T.length ? ok.filter(Boolean).length / T.length : 0;
    if (pct > best.pct || !best.heard) best = { pct, ok, heard: a };
  }
  return best;
}
function colorWords(target, ok) { const T = target.split(/\s+/); let j = 0; return T.map(w => { const n = normW(w).length; const good = n ? ok.slice(j, j += n).every(Boolean) : true; return `<span style="color:${good ? 'var(--ok)' : 'var(--bad)'};font-weight:700">${esc(w)}</span>`; }).join(' '); }
async function recorder() {
  const st = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mr = new MediaRecorder(st), ch = [];
  mr.ondataavailable = e => ch.push(e.data);
  mr.start();
  return { stop: () => new Promise(r => { mr.onstop = () => { st.getTracks().forEach(t => t.stop()); r(URL.createObjectURL(new Blob(ch, { type: mr.mimeType || 'audio/webm' }))); }; try { mr.stop(); } catch (e) { r(null); } }) };
}
// Botón de grabar reutilizable: graba hasta 7 s y deja escuchar tu voz.
function recWidget(box, label = 'Grabar mi voz') {
  if (!canRecord()) { box.innerHTML = '<span class="note">Este dispositivo no permite grabar.</span>'; return; }
  box.innerHTML = `<button class="rec">🎙 ${esc(label)}</button><button class="mine" disabled>▶ Escucharme</button>`;
  const b = box.querySelector('.rec'), m = box.querySelector('.mine'); let rec = null, url = null, tm;
  b.onclick = async () => {
    if (rec) { clearTimeout(tm); url = await rec.stop(); rec = null; b.textContent = '🎙 Grabar otra vez'; b.classList.remove('on'); m.disabled = !url; return; }
    try { hush(); rec = await recorder(); b.textContent = '⏹ Detener'; b.classList.add('on'); tm = setTimeout(() => rec && b.click(), 7000); }
    catch (e) { toast('Permite el micrófono para grabar'); }
  };
  m.onclick = () => { if (url) { hush(); new Audio(url).play().catch(() => {}); } };
}

/* =============== NUBE (Firebase) =============== */
const Sync = {
  ready: false, user: null, db: null, timer: null, err: '',
  ok() { const c = window.FIREBASE_CONFIG; return !!(window.firebase && c && c.apiKey && !/PEGA/.test(c.apiKey)); },
  init() {
    if (!this.ok()) { this.dot(); return; }
    try {
      firebase.initializeApp(window.FIREBASE_CONFIG);
      this.db = firebase.firestore();
      this.db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
      if (!Net.ok()) this.db.disableNetwork().catch(() => {});
      firebase.auth().getRedirectResult().catch(e => { this.err = e.code || ''; });
      firebase.auth().onAuthStateChanged(async u => { this.user = u; this.dot(); if (u && Net.ok()) { await this.pull(); this.push(); } if ($('.sh')) settings(); });
      this.ready = true;
    } catch (e) { this.err = 'init'; }
    this.dot();
  },
  netOn: true,
  net(on) {
    if (this.db && on !== this.netOn) { (on ? this.db.enableNetwork() : this.db.disableNetwork()).catch(() => {}); if (on && this.user) { this.pull().then(() => this.push()); } }
    this.netOn = on; this.dot(); if ($('.sh')) settings();
  },
  ref(p) { return this.db.collection('users').doc(this.user.uid).collection(p); },
  async pull() {
    try {
      const snap = await this.ref('progreso').doc('estado').get();
      if (snap.exists) { const d = snap.data(); if (d && d.json) mergeState(JSON.parse(d.json)); }
      const lv = await this.ref('niveles').get();
      let added = false; const imp = ls.get('ingles-importados', []);
      lv.forEach(doc => { try { const j = JSON.parse(doc.data().json); if (!imp.some(x => x.id === j.id)) { imp.push(j); added = true; } } catch (e) {} });
      if (added) { ls.set('ingles-importados', imp); await loadData(); }
      ls.set('ingles-app', ST); bar(); route();
    } catch (e) { this.err = e.code || 'pull'; }
  },
  queue() { if (!this.user) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 1500); },
  async push() { if (!this.user) return; try { await this.ref('progreso').doc('estado').set({ json: JSON.stringify(ST), t: firebase.firestore.FieldValue.serverTimestamp() }); } catch (e) { this.err = e.code || 'push'; } this.dot(); },
  async pushLevel(j) { if (!this.user) return; try { await this.ref('niveles').doc(j.id).set({ json: JSON.stringify(j) }); } catch (e) {} },
  async dropLevel(id) { if (!this.user) return; try { await this.ref('niveles').doc(id).delete(); } catch (e) {} },
  async login() {
    if (!Net.ok()) { toast('Conéctate a wifi para iniciar sesión'); return; }
    const pr = new firebase.auth.GoogleAuthProvider();
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    try { if (standalone) await firebase.auth().signInWithRedirect(pr); else await firebase.auth().signInWithPopup(pr); }
    catch (e) { if (/popup|environment|cancelled/.test(e.code || '')) { try { await firebase.auth().signInWithRedirect(pr); } catch (x) { toast('No se pudo iniciar sesión'); } } else toast('No se pudo iniciar sesión: ' + (e.code || '')); }
  },
  logout() { firebase.auth().signOut(); },
  state() {
    if (!this.ok()) return ['', 'Sin nube configurada: el avance se guarda en este dispositivo.'];
    const k = Net.kind();
    if (k === 'off') return ['off', 'Sin internet: tu avance se guarda aquí y se sube solo cuando te conectes a wifi.'];
    if (k === 'pausa') return ['off', CFG.sinDatos ? 'Modo sin datos: la app no usa internet. Tu avance se guarda aquí y se sube cuando lo apagues con wifi.' : 'Estás con datos del celular: la nube está en pausa para no gastar datos. Tu avance se sube solo cuando te conectes a wifi.'];
    if (!this.user) return ['', 'Sin iniciar sesión: el avance se guarda solo en este dispositivo.'];
    return ['on', 'Conectado: tu avance se guarda en la nube y lo ves en todos tus dispositivos.'];
  },
  dot() { const [c] = this.state(); $('#syncDot').className = 'sync ' + c; }
};

/* =============== DATOS =============== */
let LV = [], KD = [], PROX = [];
async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); }
async function loadData() {
  let man = { adulto: [], nino: [], proximos: [] };
  try { man = await getJSON('data/niveles.json'); } catch (e) {}
  const base = await Promise.all([...(man.adulto || []), ...(man.nino || [])].map(f => getJSON(f).catch(() => null)));
  const all = new Map();
  for (const j of base.filter(Boolean)) all.set(j.id, j);
  for (const j of ls.get('ingles-importados', [])) if (j && j.id) all.set(j.id, Object.assign({ importado: true }, j));
  LV = [...all.values()].filter(j => j.modo !== 'nino' && Array.isArray(j.unidades)).sort((a, b) => a.nivel - b.nivel);
  KD = [...all.values()].filter(j => j.modo === 'nino' && Array.isArray(j.lecciones)).sort((a, b) => a.nivel - b.nivel);
  PROX = (man.proximos || []).filter(p => !LV.some(l => l.nivel === p.nivel));
}
function validLevel(j) {
  if (!j || typeof j !== 'object' || !j.id || typeof j.nivel !== 'number') return 'Falta id o nivel.';
  if (j.modo === 'nino') { if (!Array.isArray(j.lecciones) || !j.lecciones.length) return 'No trae lecciones.'; for (const l of j.lecciones) if (!l.n || !l.t || !Array.isArray(l.w) || !l.cuento) return 'Lección incompleta: ' + (l.t || l.n); }
  else { if (!Array.isArray(j.unidades) || !j.unidades.length) return 'No trae unidades.'; for (const u of j.unidades) if (!u.n || !u.t || !u.g || !Array.isArray(u.v) || !u.d || !Array.isArray(u.q)) return 'Unidad incompleta: ' + (u.t || u.n); }
  return '';
}
const key = (L, u) => 'n' + L.nivel + '-u' + u.n;
const kkey = (K, l) => 'k' + K.nivel + '-' + l.n;
const allUnits = () => LV.flatMap(L => L.unidades.map(u => ({ L, u, k: key(L, u) })));
const allLessons = () => KD.flatMap(K => K.lecciones.map(l => ({ K, l, k: kkey(K, l) })));
const stars = n => '★'.repeat(n) + '<em>' + '★'.repeat(3 - n) + '</em>';

/* =============== ESCENARIOS DE CINE =============== */
const SETMAP = { 'n1-u1': 'salon', 'n1-u2': 'salon', 'n1-u3': 'casa', 'n1-u4': 'casa', 'n1-u5': 'parque', 'n1-u6': 'calle', 'n1-u7': 'parque', 'n1-u8': 'tienda', 'n1-u9': 'cafe', 'n1-u10': 'oficina', 'n1-u11': 'casa', 'n1-u12': 'cafe', 'n2-u1': 'fiesta', 'n2-u2': 'parque', 'n2-u3': 'consultorio', 'n2-u4': 'fiesta', 'n2-u5': 'casa', 'n2-u6': 'calle', 'n2-u7': 'casa', 'n2-u8': 'casa', 'n2-u9': 'oficina', 'n2-u10': 'noche', 'n2-u11': 'oficina', 'n2-u12': 'cafe' };
const SETS = ['salon', 'casa', 'calle', 'cafe', 'oficina', 'parque', 'tienda', 'consultorio', 'fiesta', 'noche'];
function scene(name) {
  const W = 2100, H = 900, g = (id, a, b, v) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const glow = (x, y, r, c, o = .5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}" filter="url(#bl)"/>`;
  const defs = `<defs><filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter><filter id="bl2"><feGaussianBlur stdDeviation="6"/></filter>`;
  let s = '';
  switch (name) {
    case 'salon': s = `${defs}${g('w', '#efe2c8', '#cdb994', 1)}${g('f', '#b98d5f', '#8a6440', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>
      <rect x="1250" y="120" width="560" height="380" rx="10" fill="#f8fbff"/><rect x="1270" y="140" width="520" height="340" fill="#bde3ff"/><path d="M1530 140v340M1270 310h520" stroke="#f8fbff" stroke-width="14"/>${glow(1530, 300, 300, '#fff6d8', .55)}
      <rect x="280" y="150" width="760" height="360" rx="12" fill="#2f5d4a"/><rect x="280" y="150" width="760" height="360" rx="12" fill="none" stroke="#8a6440" stroke-width="18"/><path d="M360 260c60-30 120 30 180 0M360 340h220M640 250l60 120 50-80" stroke="#e8efe9" stroke-width="7" fill="none" opacity=".55"/>
      <rect y="640" width="${W}" height="260" fill="url(#f)"/><rect x="180" y="610" width="420" height="40" rx="8" fill="#6e4a2c"/><rect x="1450" y="610" width="420" height="40" rx="8" fill="#6e4a2c"/><rect x="215" y="650" width="22" height="200" fill="#5a3b22"/><rect x="545" y="650" width="22" height="200" fill="#5a3b22"/><rect x="1485" y="650" width="22" height="200" fill="#5a3b22"/><rect x="1815" y="650" width="22" height="200" fill="#5a3b22"/>`; break;
    case 'casa': s = `${defs}${g('w', '#e7b98d', '#c98f63', 1)}${g('f', '#6b4630', '#4a3020', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>
      ${glow(1650, 330, 260, '#ffd9a0', .7)}<rect x="1610" y="360" width="80" height="260" fill="#3c2a1f"/><path d="M1560 360h180l-40-110h-100z" fill="#fff1d6"/>
      <rect x="760" y="140" width="580" height="330" rx="8" fill="#29404a"/><rect x="780" y="160" width="540" height="290" fill="#86b8c9"/>${glow(1050, 300, 220, '#dff4ff', .35)}<path d="M1050 160v290" stroke="#29404a" stroke-width="14"/>
      <rect x="260" y="230" width="180" height="140" rx="6" fill="#f3e6d4"/><rect x="278" y="248" width="144" height="104" fill="#a7c4a0"/><rect x="480" y="270" width="140" height="180" rx="6" fill="#f3e6d4"/><rect x="496" y="286" width="108" height="148" fill="#d9967a"/>
      <rect y="640" width="${W}" height="260" fill="url(#f)"/><rect x="620" y="520" width="860" height="200" rx="40" fill="#405b66"/><rect x="580" y="480" width="120" height="240" rx="40" fill="#34505b"/><rect x="1400" y="480" width="120" height="240" rx="40" fill="#34505b"/><rect x="560" y="740" width="980" height="40" rx="12" fill="#2a1c14" opacity=".5"/>`; break;
    case 'calle': s = `${defs}${g('w', '#ff9e6b', '#5a3f7a', 1)}${g('f', '#2b2d3a', '#16171f', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>${glow(1050, 520, 360, '#ffd08a', .6)}
      ${[[80, 260, 260], [360, 180, 220], [600, 300, 240], [880, 220, 200], [1100, 280, 260], [1380, 160, 240], [1640, 260, 220], [1880, 200, 240]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${700 - y}" fill="#2a2440"/>` + Array.from({ length: 10 }, (_, i) => `<rect x="${x + 30 + (i % 3) * 65}" y="${y + 40 + Math.floor(i / 3) * 90}" width="34" height="46" fill="#ffd98a" opacity="${(i * 7 + x) % 3 ? .85 : .2}"/>`).join('')).join('')}
      <rect y="700" width="${W}" height="200" fill="url(#f)"/><path d="M0 800h2100" stroke="#e8e0c8" stroke-width="10" stroke-dasharray="80 60" opacity=".5"/>
      <rect x="300" y="420" width="12" height="280" fill="#111"/>${glow(306, 420, 90, '#ffe7a8', .8)}<rect x="1780" y="420" width="12" height="280" fill="#111"/>${glow(1786, 420, 90, '#ffe7a8', .8)}`; break;
    case 'cafe': s = `${defs}${g('w', '#5a3a2a', '#2c1c14', 1)}${g('f', '#3a261a', '#1d120c', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>
      ${[400, 1050, 1700].map(x => `<path d="M${x} 0v170" stroke="#111" stroke-width="4"/><path d="M${x - 70} 230h140l-40-60h-60z" fill="#e0b25a"/>${glow(x, 260, 170, '#ffcf73', .7)}`).join('')}
      <rect x="160" y="300" width="560" height="16" fill="#7a5236"/><rect x="160" y="400" width="560" height="16" fill="#7a5236"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${180 + i * 58}" y="${250 + (i % 2) * 6}" width="38" height="${50 - (i % 2) * 6}" rx="6" fill="${['#d9c3a0', '#a86a4a', '#e8e1d4'][i % 3]}"/><rect x="${180 + i * 58}" y="${350 + (i % 3) * 4}" width="38" height="${50 - (i % 3) * 4}" rx="6" fill="${['#c4a57a', '#e8e1d4', '#7d4b33'][i % 3]}"/>`).join('')}
      <rect y="640" width="${W}" height="260" fill="url(#f)"/><rect x="0" y="560" width="${W}" height="90" fill="#6b4630"/><rect x="0" y="560" width="${W}" height="14" fill="#8d5f40"/>`; break;
    case 'oficina': s = `${defs}${g('w', '#c9d6dd', '#97aab5', 1)}${g('f', '#5e6b73', '#3b454b', 1)}${g('sky', '#9fd0f5', '#e4f2fb', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>
      <rect x="140" y="90" width="1820" height="480" fill="url(#sky)"/>${[[180, 300, 160], [370, 220, 140], [540, 340, 190], [760, 260, 150], [940, 180, 170], [1140, 320, 150], [1320, 240, 180], [1530, 300, 150], [1710, 200, 200]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${570 - y}" fill="#7f9db3" opacity=".7"/>`).join('')}
      ${[140, 600, 1060, 1520, 1960].map(x => `<rect x="${x - 10}" y="90" width="20" height="480" fill="#3b454b"/>`).join('')}${glow(1050, 300, 400, '#ffffff', .35)}
      <rect y="640" width="${W}" height="260" fill="url(#f)"/><rect x="700" y="600" width="700" height="34" rx="6" fill="#d8d2c4"/><rect x="900" y="470" width="300" height="130" rx="10" fill="#1d262b"/>${glow(1050, 535, 120, '#7fd0ff', .45)}`; break;
    case 'parque': s = `${defs}${g('w', '#8fd3ff', '#e9f7ff', 1)}${g('f', '#7cc45a', '#4e9a3c', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>${glow(1700, 160, 160, '#fff3b0', .9)}<circle cx="1700" cy="160" r="70" fill="#fff6c8"/>
      <path d="M0 560c300-120 600-120 900-40s700 60 1200-60V900H0z" fill="#9bd67a"/><path d="M0 640c400-80 800-40 1200 20s600 0 900-40V900H0z" fill="url(#f)"/>
      ${[[200, 470, 120], [460, 430, 150], [1500, 450, 140], [1820, 480, 120], [980, 420, 90]].map(([x, y, r]) => `<rect x="${x - 14}" y="${y}" width="28" height="${200}" fill="#6b4a2c"/><circle cx="${x}" cy="${y - 20}" r="${r}" fill="#3f8f3a"/><circle cx="${x - r * .4}" cy="${y}" r="${r * .7}" fill="#4ea544"/>`).join('')}
      <path d="M760 900c80-140 160-220 290-260 130 40 210 120 290 260z" fill="#e8d6a8"/>`; break;
    case 'tienda': s = `${defs}${g('w', '#fbe9ee', '#e8c8d2', 1)}${g('f', '#e6e1dc', '#bfb8b2', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>
      ${[300, 1050, 1800].map(x => `${glow(x, 60, 140, '#fff', .9)}<rect x="${x - 90}" y="40" width="180" height="16" rx="8" fill="#fff"/>`).join('')}
      ${[160, 1300].map(x0 => `<rect x="${x0}" y="250" width="640" height="10" fill="#555"/>` + Array.from({ length: 9 }, (_, i) => `<path d="M${x0 + 30 + i * 68} 260l-30 40v190h60V300z" fill="${['#ff6b4a', '#2f7ea0', '#ffc23c', '#3a3a3a', '#9b5de5', '#f4f1ea', '#2a9d8f', '#e76f51', '#4361ee'][i]}"/>`).join('')).join('')}
      <rect y="640" width="${W}" height="260" fill="url(#f)"/><rect x="860" y="520" width="380" height="160" rx="10" fill="#fff"/><rect x="860" y="520" width="380" height="20" fill="#ff6b4a"/>`; break;
    case 'consultorio': s = `${defs}${g('w', '#e8f4f3', '#c5dedc', 1)}${g('f', '#d9e2e1', '#aab9b8', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>${glow(1050, 120, 300, '#ffffff', .8)}
      <rect x="260" y="160" width="300" height="400" rx="10" fill="#fff"/><path d="M410 240v120M350 300h120" stroke="#e5484d" stroke-width="30"/><rect x="1450" y="230" width="420" height="330" rx="10" fill="#f8fbfb"/>${Array.from({ length: 6 }, (_, i) => `<rect x="${1480 + (i % 3) * 130}" y="${260 + Math.floor(i / 3) * 150}" width="110" height="120" rx="8" fill="#d2e6e4"/>`).join('')}
      <rect y="640" width="${W}" height="260" fill="url(#f)"/><rect x="760" y="520" width="580" height="70" rx="20" fill="#5fb3ad"/><rect x="780" y="590" width="20" height="130" fill="#888"/><rect x="1300" y="590" width="20" height="130" fill="#888"/>`; break;
    case 'fiesta': s = `${defs}${g('w', '#2a1b3d', '#120b1c', 1)}${g('f', '#1d1429', '#0c0812', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>
      ${Array.from({ length: 22 }, (_, i) => glow(80 + i * 95, 220 + Math.sin(i) * 200 + 200, 50 + (i % 4) * 20, ['#ff6b9a', '#ffc23c', '#6be4ff', '#9b5de5'][i % 4], .45)).join('')}
      <path d="M0 120q260 120 525 0t525 0 525 0 525 0" fill="none" stroke="#333" stroke-width="4"/>${Array.from({ length: 21 }, (_, i) => { const x = i * 105; const y = 120 + Math.abs(Math.sin(i * Math.PI / 5)) * 60; return `<circle cx="${x}" cy="${y + 12}" r="9" fill="#ffe7a0"/>${glow(x, y + 12, 26, '#ffe7a0', .8)}`; }).join('')}
      ${[[300, 340, '#ff6b4a'], [380, 300, '#ffc23c'], [1720, 320, '#6be4ff'], [1800, 360, '#ff6b9a']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="48" ry="60" fill="${c}"/><path d="M${x} ${y + 60}q20 80-10 200" stroke="#ddd" stroke-width="3" fill="none"/>`).join('')}
      <rect y="660" width="${W}" height="240" fill="url(#f)"/>`; break;
    case 'noche': s = `${defs}${g('w', '#1c2a44', '#0d1424', 1)}${g('f', '#1a1f2e', '#0b0e16', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>
      <rect x="1240" y="130" width="560" height="380" rx="8" fill="#0b1222"/><rect x="1260" y="150" width="520" height="340" fill="#22365c"/><circle cx="1650" cy="240" r="46" fill="#f4f1d0"/>${glow(1650, 240, 90, '#f4f1d0', .4)}${Array.from({ length: 14 }, (_, i) => `<circle cx="${1290 + (i * 137) % 480}" cy="${170 + (i * 71) % 300}" r="3" fill="#fff"/>`).join('')}
      ${glow(420, 420, 260, '#ffb35c', .55)}<rect x="380" y="430" width="80" height="230" fill="#2b2014"/><path d="M330 430h180l-40-100h-100z" fill="#ffcf8a"/>
      <rect y="640" width="${W}" height="260" fill="url(#f)"/><rect x="700" y="560" width="700" height="130" rx="24" fill="#2c3a5c"/><rect x="980" y="520" width="140" height="80" rx="12" fill="#0c0c10"/>${glow(1050, 560, 110, '#7fd0ff', .55)}`; break;
    case 'cocina': s = `${defs}${g('w', '#fff4d6', '#ffe1a8', 1)}${g('f', '#f1a86b', '#d98448', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/>
      ${Array.from({ length: 40 }, (_, i) => `<rect x="${(i % 10) * 210 + 5}" y="${330 + Math.floor(i / 10) * 70}" width="200" height="60" fill="#fff" opacity=".55"/>`).join('')}
      <rect x="1650" y="120" width="300" height="560" rx="24" fill="#e9f3f7"/><rect x="1670" y="320" width="260" height="8" fill="#c8d8de"/><rect x="1900" y="200" width="12" height="80" rx="6" fill="#aab"/>
      <rect x="180" y="140" width="420" height="170" rx="14" fill="#ff8a5c"/><rect x="200" y="160" width="180" height="130" rx="8" fill="#ffb08f"/><rect x="400" y="160" width="180" height="130" rx="8" fill="#ffb08f"/>
      <rect y="640" width="${W}" height="260" fill="url(#f)"/><rect x="740" y="560" width="620" height="40" rx="12" fill="#fff"/><rect x="760" y="600" width="24" height="160" fill="#c46a35"/><rect x="1316" y="600" width="24" height="160" fill="#c46a35"/>
      <circle cx="900" cy="545" r="32" fill="#ff4d4d"/><circle cx="980" cy="548" r="28" fill="#ffd23f"/><rect x="1150" y="490" width="60" height="70" rx="10" fill="#fff" stroke="#9fd0f5" stroke-width="6"/>`; break;
    case 'zoo': s = `${defs}${g('w', '#9fe0ff', '#e9f8ff', 1)}${g('f', '#93cf5b', '#5ea83a', 1)}</defs><rect width="${W}" height="${H}" fill="url(#w)"/><circle cx="300" cy="150" r="80" fill="#fff3a6"/>${glow(300, 150, 160, '#fff3a6', .8)}
      <path d="M0 560c260-90 560-80 900-20s800 40 1200-30V900H0z" fill="#b7e08a"/><rect y="640" width="${W}" height="260" fill="url(#f)"/>
      ${Array.from({ length: 22 }, (_, i) => `<rect x="${i * 100}" y="560" width="14" height="140" fill="#a0703f"/>`).join('')}<rect y="590" width="${W}" height="12" fill="#a0703f"/><rect y="650" width="${W}" height="12" fill="#a0703f"/>
      ${[[1500, 420, 140], [1820, 460, 110], [140, 470, 100]].map(([x, y, r]) => `<rect x="${x - 14}" y="${y}" width="28" height="200" fill="#6b4a2c"/><circle cx="${x}" cy="${y - 20}" r="${r}" fill="#3f8f3a"/>`).join('')}
      <ellipse cx="1050" cy="760" rx="260" ry="50" fill="#9fd6ff" opacity=".8"/>`; break;
    default: return scene('parque');
  }
  return `<svg class="set" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
}
const FEM = /^(ana|lily|mom|teacher|grandma|sister|laura|maria|sofia|rosa|lucia|mia)$/i;
function figure(name, side) {
  const long = FEM.test(name), rim = side ? 'M210 210c30 40 40 120 30 200' : 'M90 210c-30 40-40 120-30 200';
  return `<svg viewBox="0 0 300 640" aria-hidden="true"><defs><linearGradient id="fg${side}" x1="${side ? 1 : 0}" y1="0" x2="${side ? 0 : 1}" y2="0"><stop offset="0" stop-color="#3a4a52"/><stop offset=".35" stop-color="#151d22"/><stop offset="1" stop-color="#0b1013"/></linearGradient></defs>
  ${long ? '<path d="M78 120c0-70 34-104 72-104s72 34 72 104l10 150H68z" fill="#0d1215"/>' : ''}
  <path d="M20 640c0-170 40-300 130-310 90 10 130 140 130 310z" fill="url(#fg${side})"/>
  <rect x="128" y="250" width="44" height="80" rx="18" fill="url(#fg${side})"/>
  <ellipse cx="150" cy="170" rx="70" ry="88" fill="url(#fg${side})"/>
  ${long ? '' : '<path d="M80 150c0-70 32-92 70-92s72 22 70 92c-18-30-40-42-70-42s-52 12-70 42z" fill="#0d1215"/>'}
  <path d="${rim}" stroke="#ffd59a" stroke-width="5" fill="none" opacity=".55" stroke-linecap="round"/>
  <path d="${side ? 'M214 130c10 30 8 70-6 96' : 'M86 130c-10 30-8 70 6 96'}" stroke="#ffd59a" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/></svg>`;
}

/* =============== REPRODUCTOR TIPO PELÍCULA =============== */
let cineTok = 0;
function stopCine() { cineTok++; }
function cinema(box, o) {
  // o: {kicker,title,sub,set,people:[{name,emoji}],lines:[[i,en,es]],kid,onStart,onEnd}
  const kid = !!o.kid;
  box.innerHTML = `
  <div class="cine">
    <div class="screen bars">
      <div class="cam ${kid ? 'kidcam' : ''}" id="cCam"><div class="kb">${scene(o.set)}</div>
        ${o.people.map((p, i) => `<div class="who ${i ? 'b' : 'a'}" id="cW${i}">${kid ? `<span>${esc(p.emoji || '🙂')}</span><span class="nm">${esc(p.name)}</span>` : figure(p.name, i)}</div>`).join('')}
      </div>
      <div class="grain"></div>
      <div class="l3" id="cL3"><b id="cNm"></b></div>
      <div class="titlec" id="cTitle"><div><small>${esc(o.kicker || '')}</small><h3>${esc(o.title)}</h3><p>${esc(o.sub || '')}</p><button id="cGo">▶ ${kid ? '¡Ver el cuento!' : 'Ver escena'}</button></div></div>
    </div>
    <div class="subt"><div class="en" id="cEn">&nbsp;</div><div class="es" id="cEs"></div></div>
    <div class="ctrl">
      <button id="cPrev" aria-label="Anterior">⏮</button><button class="play" id="cPlay" aria-label="Reproducir">▶</button><button id="cNext" aria-label="Siguiente">⏭</button>
      <div class="prog" id="cProg">${o.lines.map(() => '<i></i>').join('')}</div>
      <select id="cRate" aria-label="Velocidad"><option value="0.75">Lento</option><option value="0.9" selected>Normal</option><option value="1.1">Rápido</option></select>
      <label><input type="checkbox" id="cEsOn" checked>Español</label>
      ${kid ? `<label><input type="checkbox" id="cTr" ${CFG.trad ? 'checked' : ''}>Traducir con voz</label>` : ''}
    </div>
  </div>`;
  let idx = 0, playing = false, started = false;
  const q = s => box.querySelector(s);
  const cam = q('#cCam');
  const shot = sp => { if (sp == null) { cam.style.transform = 'none'; return; } cam.style.transformOrigin = sp ? '85% 70%' : '15% 70%'; cam.style.transform = `scale(${kid ? 1.08 : 1.16})`; };
  const setPlay = () => { q('#cPlay').textContent = playing ? '⏸' : (idx >= o.lines.length ? '↺' : '▶'); };
  async function line(i, single) {
    const t = ++cineTok, l = o.lines[i]; if (!l) return;
    idx = i; setPlay();
    const sp = l[0]; shot(sp);
    o.people.forEach((p, k) => { const w = q('#cW' + k); w.classList.toggle('lit', k === sp); w.classList.toggle('dim', k !== sp); });
    const l3 = q('#cL3'); l3.classList.remove('show'); l3.classList.toggle('r', !!sp); q('#cNm').textContent = o.people[sp].name; setTimeout(() => l3.classList.add('show'), 60);
    const W = wordsOf(l[1]);
    q('#cEn').innerHTML = W.map(w => `<span>${esc(w.w)}</span> `).join('');
    q('#cEs').textContent = q('#cEsOn').checked ? l[2] : '';
    box.querySelectorAll('#cProg i').forEach((x, j) => x.classList.toggle('on', j <= i));
    o.onLine && o.onLine(i);
    const spans = [...q('#cEn').children];
    await wait(kid ? 350 : 700); if (t !== cineTok) return;
    await say(l[1], 'en', { voice: sp, rate: +q('#cRate').value, onWord: k => { if (t !== cineTok) return; spans.forEach((s, j) => { s.className = j < k ? 'said' : j === k ? 'now' : ''; }); } });
    if (t !== cineTok) return;
    spans.forEach(s => s.className = 'said');
    if (kid && q('#cTr') && q('#cTr').checked) { await wait(250); if (t !== cineTok) return; q('#cEs').textContent = l[2]; await say(l[2], 'es', { rate: 1 }); if (t !== cineTok) return; }
    if (single || !playing) { playing = false; setPlay(); return; }
    await wait(500); if (t !== cineTok) return;
    if (i + 1 < o.lines.length) line(i + 1);
    else { playing = false; idx = o.lines.length; setPlay(); shot(null); o.people.forEach((p, k) => q('#cW' + k).classList.remove('dim', 'lit')); q('#cL3').classList.remove('show'); o.onEnd && o.onEnd(); }
  }
  const start = () => { q('#cTitle').hidden = true; if (!started) { started = true; o.onStart && o.onStart(); } };
  q('#cGo').onclick = () => { start(); playing = true; line(0); };
  q('#cPlay').onclick = () => { start(); if (playing) { playing = false; stopCine(); hush(); setPlay(); } else { playing = true; line(idx >= o.lines.length ? 0 : idx); } };
  q('#cPrev').onclick = () => { start(); playing = true; hush(); line(Math.max(0, idx - 1)); };
  q('#cNext').onclick = () => { start(); playing = true; hush(); line(Math.min(o.lines.length - 1, idx + 1)); };
  q('#cEsOn').onchange = e => { if (!e.target.checked) q('#cEs').textContent = ''; else if (o.lines[idx]) q('#cEs').textContent = o.lines[idx][2]; };
  if (q('#cTr')) q('#cTr').onchange = e => { CFG.trad = e.target.checked; saveCfg(); };
  return { play: i => { start(); playing = false; hush(); line(i, true); } };
}

/* =============== ADULTOS: INICIO =============== */
function homeAdult() {
  document.title = 'Inglés paso a paso';
  const p = ST.adulto, all = allUnits(); if (!all.length) { view.innerHTML = '<div class="wrap"><p>No hay unidades.</p></div>'; return; }
  const done = all.filter(x => (p.u[x.k] || {}).stars > 0).length;
  const nx = all.find(x => x.k === p.last) || all.find(x => !(p.u[x.k] || {}).stars) || all[0];
  const st = p.u[nx.k] || {};
  view.innerHTML = `
  <section class="hero"><div class="wrap"><div class="hgrid">
    <div><h1>Aprende inglés a tu ritmo, en español</h1>
      <p>Cada unidad trae una escena tipo película con voz y subtítulos, la lección explicada, vocabulario, juegos y un examen para ganar estrellas. Funciona aunque no tengas internet.</p>
      <div class="steps"><span>1. Mira la escena</span><span>2. Platica</span><span>3. Estudia la lección</span><span>4. Juega y presenta el examen</span></div>
      <div class="next"><a class="go" href="#repaso" style="background:var(--sun);color:#10222a">Repaso a mi medida</a></div></div>
    <div class="cont"><small>${p.last ? 'Continúa donde te quedaste' : 'Empieza aquí'} · ${esc(nx.L.titulo)}, unidad ${nx.u.n}</small>
      <h2>${esc(nx.u.t)}</h2><div style="color:#56676e">${esc(nx.u.es)} · ${esc(nx.u.g.t)}</div>
      <div class="stars">${stars(st.stars || 0)}</div><a class="go" href="#${nx.k}">${p.last ? 'Continuar' : 'Empezar'} →</a></div>
  </div>
  <div class="stats"><div class="stat"><b>${p.xp}</b><span>puntos XP</span></div><div class="stat"><b>${streak(p)}</b><span>${streak(p) === 1 ? 'día seguido' : 'días seguidos'}</span></div><div class="stat"><b>${done}/${all.length}</b><span>unidades aprobadas</span></div><div class="stat"><b>${Object.keys(p.learned).length}</b><span>palabras que ya sabes</span></div></div>
  </div></section>
  <section class="lvl" style="padding-bottom:0"><div class="wrap"><label class="srch"><span>Buscar un tema</span><input type="search" id="srch" placeholder="Ej.: pasado, can, comida, ropa, there is" autocomplete="off"></label><div class="tiles" id="srchR" style="margin-top:12px"></div></div></section>
  ${LV.map(L => { const d = L.unidades.filter(u => (p.u[key(L, u)] || {}).stars > 0).length; return `
  <section class="lvl" style="--lv:${esc(L.color || '#ff6b4a')}"><div class="wrap">
    <div class="lhead"><div><h2>${esc(L.titulo)}${L.importado ? '<span class="tag">importado</span>' : ''}</h2><p>${esc(L.libro || '')} · ${d} de ${L.unidades.length} unidades aprobadas</p></div><a class="go mix" href="#repaso-n${L.nivel}">Práctica mixta</a></div>
    <div class="lbar"><i style="width:${d / L.unidades.length * 100}%"></i></div>
    <div class="tiles">${L.unidades.map(u => { const k = key(L, u), s = (p.u[k] || {}).stars || 0; return `<a class="tile ${s ? 'done' : ''} ${k === nx.k ? 'cur' : ''}" href="#${k}"><span class="num">${u.n}</span><span><b>${esc(u.t)}</b><span>${esc(u.es)}</span><span class="stars">${stars(s)}</span></span></a>`; }).join('')}</div>
  </div></section>`; }).join('')}
  <section class="lvl"><div class="wrap">${PROX.map(x => `<div class="lock"><b>${esc(x.titulo)} · ${esc(x.libro)}</b><span>Cuando tengas el archivo de este nivel, impórtalo en Ajustes → Importar nivel.</span></div>`).join('')}</div></section>`;
  const fold = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hay = all.map(x => ({ x, h: fold([x.u.t, x.u.es, x.u.g.t, x.u.g.x, (x.u.g.r || []).join(' '), (x.u.meta || []).join(' '), x.u.c ? x.u.c.t : '', x.u.v.map(v => v.join(' ')).join(' ')].join(' ')) }));
  $('#srch').oninput = e => { const q = fold(e.target.value.trim()); const r = q.length < 2 ? [] : hay.filter(o => q.split(/\s+/).every(w => o.h.includes(w))).slice(0, 8);
    $('#srchR').innerHTML = q.length < 2 ? '' : r.length ? r.map(({ x }) => `<a class="tile" href="#${x.k}" style="--lv:${esc(x.L.color)}"><span class="num">${x.u.n}</span><span><b>${esc(x.u.t)}</b><span>${esc(x.L.titulo)} · ${esc(x.u.g.t)}</span></span></a>`).join('') : '<p class="note">No encontré ese tema. Prueba con otra palabra.</p>'; };
  scrollTo(0, 0);
}

/* =============== ADULTOS: UNIDAD =============== */
let curL = null, curU = null, tab = 'cine';
const TABS = [['clase', 'Clase'], ['cine', 'Película'], ['conv', 'Conversación'], ['leccion', 'Lección'], ['vocab', 'Vocabulario'], ['juegos', 'Juegos'], ['examen', 'Examen']];
const U = k => ST.adulto.u[k] || (ST.adulto.u[k] = { stars: 0, best: 0 });
function unit(L, u) {
  hush(); stopCine(); if (curU !== u) tab = u.clase ? 'clase' : 'cine'; curL = L; curU = u; ST.adulto.last = key(L, u); save();
  document.title = u.t + ' · Inglés';
  view.style.setProperty('--lv', L.color || '#ff6b4a');
  view.innerHTML = `
  <section class="uhead"><div class="wrap"><a class="back" href="#inicio">← Todas las unidades</a>
    <div style="margin-top:6px;color:var(--top2);font-weight:600">${esc(L.titulo)} · Unidad ${u.n} <span class="stars">${stars(U(key(L, u)).stars || 0)}</span></div>
    <h1>${esc(u.t)}</h1><p class="sub">${esc(u.es)}</p><div class="chips">${(u.meta || []).map(m => `<span>${esc(m)}</span>`).join('')}</div>
    <div class="tabs" role="tablist">${TABS.filter(([id]) => id !== 'clase' || u.clase).map(([id, n]) => `<button role="tab" data-tab="${id}" aria-selected="${id === tab}">${n}</button>`).join('')}</div></div></section>
  <section class="pane"><div class="wrap" id="pane"></div></section>`;
  view.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); };
  setTab(tab); scrollTo(0, 0);
}
function setTab(t) {
  hush(); stopCine(); tab = t;
  view.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  ({ clase: paneClase, cine: paneCine, conv: paneConv, leccion: paneLesson, vocab: paneVocab, juegos: paneGames, examen: paneExam })[t]();
}
function nextLink() { const all = allUnits(), i = all.findIndex(x => x.u === curU), n = all[i + 1]; return n ? `<a class="go" href="#${n.k}">Siguiente: ${esc(n.u.t)} →</a>` : ''; }
function paneCine() {
  const u = curU, d = u.d, k = key(curL, u);
  $('#pane').innerHTML = `<div class="g2 w"><div id="cbox"></div><div class="card"><h3>Guion</h3><p class="note">Toca una línea para escucharla y repítela en voz alta.</p><ol class="script" id="scr">${d.l.map((l, i) => `<li data-i="${i}"><b>${esc(d.p[l[0]])}</b><div>${esc(l[1])}<span>${esc(l[2])}</span></div></li>`).join('')}</ol></div></div>`;
  const pl = cinema($('#cbox'), { kicker: esc(curL.titulo).toUpperCase() + ' · UNIDAD ' + u.n, title: d.t, sub: 'Escucha la conversación. Las palabras se iluminan mientras se dicen.', set: u.set || SETMAP[k] || SETS[(u.n + curL.nivel) % SETS.length], people: d.p.map(n => ({ name: n })), lines: d.l,
    onStart: () => { if (!U(k).video) { U(k).video = true; addXP(10, 'Escena vista'); } },
    onLine: i => document.querySelectorAll('#scr li').forEach((x, j) => x.classList.toggle('on', j === i)),
    onEnd: () => toast('¡Fin de la escena! Sigue con la lección.') });
  $('#scr').onclick = e => { const li = e.target.closest('li'); if (li) pl.play(+li.dataset.i); };
}
function paneLesson() {
  const u = curU, g = u.g, c = u.c, k = key(curL, u);
  $('#pane').innerHTML = `<div class="g2">
    <div class="card"><small class="note">Gramática</small><h2>${esc(g.t)}</h2><p>${esc(g.x)}</p>${sb(g.x, 'es', 'Escuchar la explicación')}
      <ul class="rules">${(g.r || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul><h3>Ejemplos</h3>
      <div class="exs">${(g.e || []).map(e => `<div class="ex"><div><b>${esc(e[0])}</b><span>${esc(e[1])}</span></div>${sb(e[0], 'en')}</div>`).join('')}</div></div>
    ${c ? `<div class="card"><small class="note">Para platicar</small><h2>${esc(c.t)}</h2><p>${esc(c.x)}</p>${sb(c.x, 'es', 'Escuchar la explicación')}
      <h3 style="margin-top:18px">Frases útiles</h3><div class="exs">${(c.e || []).map(e => `<div class="ex"><div><b>${esc(e[0])}</b><span>${esc(e[1])}</span></div>${sb(e[0], 'en')}</div>`).join('')}</div></div>` : ''}
  </div><div class="next"><button class="pri" id="lDone">${U(k).lesson ? 'Lección estudiada ✓' : 'Ya la estudié · +15 XP'}</button><button id="lGame">Ir a practicar →</button></div>`;
  $('#lDone').onclick = () => { if (!U(k).lesson) { U(k).lesson = true; addXP(15, 'Lección estudiada'); $('#lDone').textContent = 'Lección estudiada ✓'; } };
  $('#lGame').onclick = () => setTab('juegos');
}
function paneVocab() {
  const u = curU, k = key(curL, u), lk = w => k + '|' + w, L = ST.adulto.learned;
  $('#pane').innerHTML = `<div class="lhead"><div><h2 style="font-size:28px">Vocabulario</h2><p>Toca una tarjeta para ver qué significa. Marca las que ya te sabes.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b id="vCount"></b><button class="spk" id="vAll">${SPK}Escuchar todas</button></div></div>
    <div class="vgrid" id="vg">${u.v.map((v, i) => `<div class="fc ${L[lk(v[0])] ? 'k' : ''}" data-i="${i}" tabindex="0" role="button"><div class="w">${esc(v[0])}</div><div class="row"><span class="t">Toca para ver</span>${sb(v[0], 'en')}</div><button class="know">Ya la sé</button></div>`).join('')}</div>
    <div class="next"><button class="pri" id="vGame">Practicar con juegos →</button></div>`;
  const upd = () => $('#vCount').textContent = u.v.filter(v => L[lk(v[0])]).length + ' de ' + u.v.length + ' aprendidas'; upd();
  const flip = c => { const v = u.v[c.dataset.i], f = c.classList.toggle('flip'); c.querySelector('.w').textContent = f ? v[1] : v[0]; c.querySelector('.t').textContent = f ? v[0] : 'Toca para ver'; };
  $('#vg').onclick = e => { const c = e.target.closest('.fc'); if (!c) return; if (e.target.closest('.know')) { const w = u.v[c.dataset.i][0]; if (L[lk(w)]) { delete L[lk(w)]; c.classList.remove('k'); save(); } else { L[lk(w)] = 1; c.classList.add('k'); addXP(2); } upd(); return; } flip(c); };
  $('#vg').onkeydown = e => { const c = e.target.closest('.fc'); if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(c); } };
  let on = false;
  $('#vAll').onclick = async () => { if (on) { on = false; hush(); $('#vAll').classList.remove('on'); return; } on = true; $('#vAll').classList.add('on'); for (const v of u.v) { if (!on || !$('#vAll')) break; await say(v[0], 'en', { rate: .9 }); await wait(350); } on = false; $('#vAll') && $('#vAll').classList.remove('on'); };
  $('#vGame').onclick = () => setTab('juegos');
}
const GAMES = [['mem', 'Memorama', 'Encuentra las parejas inglés – español.'], ['oye', 'Escucha y elige', 'Oye la palabra y elige qué significa.'], ['ord', 'Ordena la oración', 'Arma oraciones palabra por palabra.'], ['rush', 'Contrarreloj', '60 segundos: ¿cuántas palabras sabes?']];
function paneGames() {
  const st = ST.adulto.u[key(curL, curU)] || {};
  $('#pane').innerHTML = `<div class="games">${GAMES.map(g => `<button class="gm" data-g="${g[0]}"><b>${g[1]}</b><span>${g[2]}</span>${g[0] === 'rush' && st.rush ? `<em>Récord: ${st.rush}</em>` : ''}${g[0] === 'mem' && st.mem && st.mem < 99 ? `<em>Mejor: ${st.mem} intentos</em>` : ''}</button>`).join('')}</div><div id="arena"></div>`;
  $('#pane .games').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; hush(); ({ mem: gMem, oye: gOye, ord: gOrd, rush: gRush })[b.dataset.g](); $('#arena').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
function arena(h) { $('#arena').innerHTML = `<div class="arena">${h}</div>`; return $('#arena .arena'); }
function finish(title, score, extra) { return `<div class="res"><h3>${esc(title)}</h3><div class="score">${score}</div>${extra || ''}<div class="next" style="justify-content:center"><button class="pri" data-again>Jugar otra vez</button><button data-other>Otro juego</button></div></div>`; }
function wireEnd(a, fn) { a.querySelector('[data-again]').onclick = fn; a.querySelector('[data-other]').onclick = () => { $('#arena').innerHTML = ''; scrollTo({ top: 0, behavior: 'smooth' }); }; }
function gMem() {
  const pick = shuffle(curU.v).slice(0, 6), cards = shuffle(pick.flatMap((v, i) => [{ i, t: v[0], en: 1 }, { i, t: v[1], en: 0 }]));
  let open = [], tries = 0, got = 0, lock = false;
  const a = arena(`<div class="ahead"><span>Memorama</span><span id="mInfo">Intentos: 0 · Parejas: 0/6</span></div><div class="mem" id="mem">${cards.map((c, j) => `<button class="mc ${c.en ? '' : 'es'}" data-j="${j}" aria-label="Carta">${esc(c.t)}</button>`).join('')}</div>`);
  a.querySelector('#mem').onclick = e => {
    const b = e.target.closest('.mc'); if (!b || lock || b.classList.contains('open')) return;
    const c = cards[b.dataset.j]; b.classList.add('open'); if (c.en) say(c.t, 'en', { rate: .9 }); open.push(b); if (open.length < 2) return; tries++;
    const [x, y] = open.map(o => cards[o.dataset.j]);
    if (x.i === y.i) { open.forEach(o => o.classList.add('ok')); open = []; got++; } else { lock = true; setTimeout(() => { open.forEach(o => o.classList.remove('open')); open = []; lock = false; }, 900); }
    a.querySelector('#mInfo').textContent = `Intentos: ${tries} · Parejas: ${got}/6`;
    if (got === 6) { const k = key(curL, curU), best = Math.min(U(k).mem || 99, tries); U(k).mem = best; addXP(15, 'Memorama'); setTimeout(() => wireEnd(arena(finish('¡Completaste el memorama!', tries + ' intentos', `<p class="note">Tu mejor marca: ${best} intentos</p>`)), gMem), 600); }
  };
}
function gOye() {
  const pool = curU.v, rounds = shuffle(pool).slice(0, 8); let r = 0, ok = 0;
  const a = arena(`<div class="ahead"><span>Escucha y elige</span><span id="oInfo"></span></div><div style="text-align:center"><button class="spk" id="oPlay" style="font-size:18px;padding:14px 26px">${SPK}Escuchar otra vez</button></div><div class="big" id="oWord">?</div><div class="opts" id="oOpts"></div><p class="fb" id="oFb"></p>`);
  const show = () => { const w = rounds[r], opts = shuffle([w, ...shuffle(pool.filter(v => v !== w)).slice(0, 3)]); a.querySelector('#oInfo').textContent = `Ronda ${r + 1} de ${rounds.length} · Aciertos: ${ok}`; a.querySelector('#oWord').textContent = '?'; const fb = a.querySelector('#oFb'); fb.textContent = ''; fb.className = 'fb'; a.querySelector('#oOpts').innerHTML = opts.map(o => `<button data-w="${esc(o[0])}">${esc(o[1])}</button>`).join(''); say(w[0], 'en', { rate: .85 }); };
  a.querySelector('#oPlay').onclick = () => say(rounds[r][0], 'en', { rate: .75 });
  a.querySelector('#oOpts').onclick = e => {
    const b = e.target.closest('button'); if (!b || a.querySelector('#oOpts .ok')) return; const w = rounds[r], right = b.dataset.w === w[0];
    a.querySelectorAll('#oOpts button').forEach(x => { if (x.dataset.w === w[0]) x.classList.add('ok'); }); if (right) ok++; else b.classList.add('no');
    a.querySelector('#oWord').textContent = w[0]; const fb = a.querySelector('#oFb'); fb.className = 'fb ' + (right ? 'ok' : 'no'); fb.textContent = (right ? '¡Bien! ' : 'Era: ') + w[0] + ' = ' + w[1];
    setTimeout(() => { r++; if (r < rounds.length) show(); else { addXP(ok * 2, 'Escucha y elige'); wireEnd(arena(finish('Escucha y elige', ok + ' / ' + rounds.length, '<p class="note">Escuchar todos los días entrena tu oído.</p>')), gOye); } }, 1300);
  };
  show();
}
function gOrd() {
  const list = shuffle((curU.s || []).concat((curU.g.e || []).filter(e => e[0].split(' ').length <= 8).map(e => [e[0].replace(/[.?!]$/, ''), e[1]]))).slice(0, 5); let r = 0, ok = 0;
  const norm = s => s.toLowerCase().replace(/[.,?!–]/g, '').replace(/\s+/g, ' ').trim();
  const a = arena(`<div class="ahead"><span>Ordena la oración</span><span id="rInfo"></span></div><p class="note" style="margin:0">En español:</p><p style="font-size:20px;font-weight:700;margin:2px 0 8px" id="rEs"></p><div class="line" id="rLine"></div><div class="bank" id="rBank"></div><p class="fb" id="rFb"></p><div class="next"><button class="pri" id="rCheck">Comprobar</button><button id="rClear">Borrar</button></div>`);
  const show = () => { const s = list[r], w = shuffle(s[0].replace(/[.?!]$/, '').split(' ')); a.querySelector('#rInfo').textContent = `Oración ${r + 1} de ${list.length} · Correctas: ${ok}`; a.querySelector('#rEs').textContent = s[1]; a.querySelector('#rLine').innerHTML = ''; const fb = a.querySelector('#rFb'); fb.textContent = ''; fb.className = 'fb'; a.querySelector('#rBank').innerHTML = w.map(x => `<button class="chip">${esc(x)}</button>`).join(''); a.querySelector('#rCheck').disabled = false; };
  a.querySelector('#rBank').onclick = e => { const b = e.target.closest('.chip'); if (b) a.querySelector('#rLine').appendChild(b); };
  a.querySelector('#rLine').onclick = e => { const b = e.target.closest('.chip'); if (b) a.querySelector('#rBank').appendChild(b); };
  a.querySelector('#rClear').onclick = () => a.querySelectorAll('#rLine .chip').forEach(c => a.querySelector('#rBank').appendChild(c));
  a.querySelector('#rCheck').onclick = () => {
    const fb = a.querySelector('#rFb'); if (a.querySelector('#rBank').children.length) { fb.className = 'fb no'; fb.textContent = 'Usa todas las palabras.'; return; }
    const got = [...a.querySelectorAll('#rLine .chip')].map(c => c.textContent).join(' '), s = list[r], right = norm(got) === norm(s[0]);
    fb.className = 'fb ' + (right ? 'ok' : 'no'); fb.textContent = right ? '¡Correcto!' : 'Casi. Así va: ' + s[0]; if (right) ok++; a.querySelector('#rCheck').disabled = true; say(s[0], 'en', { rate: .9 });
    setTimeout(() => { r++; if (r < list.length) show(); else { addXP(ok * 5, 'Ordena la oración'); wireEnd(arena(finish('Ordena la oración', ok + ' / ' + list.length, '<p class="note">Lee las oraciones en voz alta para que se te queden.</p>')), gOrd); } }, right ? 1500 : 2800);
  };
  show();
}
function gRush() {
  const pool = curL.unidades.filter(u => u.n <= curU.n).flatMap(u => u.v); let left = 60, score = 0, w = null;
  const a = arena(`<div class="ahead"><span>Contrarreloj</span><span id="kInfo">Puntos: 0</span></div><div class="timer"><i id="kT" style="width:100%"></i></div><div class="big" id="kW"></div><div class="opts" id="kO"></div><p class="note">Incluye palabras de las unidades anteriores. Un error quita 3 segundos.</p>`);
  const next = () => { w = pool[Math.random() * pool.length | 0]; const opts = shuffle([w, ...shuffle(pool.filter(v => v[1] !== w[1])).slice(0, 3)]); a.querySelector('#kW').textContent = w[0]; a.querySelector('#kO').innerHTML = opts.map(o => `<button data-e="${esc(o[1])}">${esc(o[1])}</button>`).join(''); };
  a.querySelector('#kO').onclick = e => { const b = e.target.closest('button'); if (!b || left <= 0) return; if (b.dataset.e === w[1]) { score++; b.classList.add('ok'); } else { b.classList.add('no'); left = Math.max(1, left - 3); } a.querySelector('#kInfo').textContent = 'Puntos: ' + score; setTimeout(next, 250); };
  next();
  const iv = setInterval(() => {
    if (!document.body.contains(a)) { clearInterval(iv); return; }
    left--; a.querySelector('#kT').style.width = (left / 60 * 100) + '%';
    if (left <= 0) { clearInterval(iv); const k = key(curL, curU), rec = score > (U(k).rush || 0); if (rec) U(k).rush = score; addXP(score, 'Contrarreloj'); wireEnd(arena(finish(rec ? '¡Nuevo récord!' : '¡Se acabó el tiempo!', score + ' palabras', `<p class="note">Récord en esta unidad: ${U(k).rush}</p>`)), gRush); }
  }, 1000);
}
function quiz(target, qs, onEnd) {
  const list = shuffle(qs).map(q => ({ q: q[0], o: shuffle(q[1].map((t, i) => ({ t, ok: i === q[2] }))), why: q[3] || '', src: q[4] })); let i = 0, ok = 0;
  const draw = () => {
    const q = list[i];
    target.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>Pregunta ${i + 1} de ${list.length}</span><span>Aciertos: ${ok}</span></div><div class="qbar"><i style="width:${i / list.length * 100}%"></i></div>${q.src ? `<p class="note" style="margin:0 0 4px">${esc(q.src)}</p>` : ''}<p class="qq">${esc(q.q)}</p><div class="opts">${q.o.map((o, j) => `<button data-j="${j}">${esc(o.t)}</button>`).join('')}</div><p class="fb" id="qFb"></p><div class="next"><button class="pri" id="qN" hidden>${i + 1 < list.length ? 'Siguiente →' : 'Ver resultado'}</button></div></div>`;
    target.querySelector('.opts').onclick = e => {
      const b = e.target.closest('button'); if (!b || target.querySelector('.opts .ok')) return; const o = q.o[b.dataset.j];
      target.querySelectorAll('.opts button').forEach((x, j) => { if (q.o[j].ok) x.classList.add('ok'); }); if (o.ok) ok++; else b.classList.add('no');
      const fb = target.querySelector('#qFb'); fb.className = 'fb ' + (o.ok ? 'ok' : 'no'); fb.textContent = (o.ok ? '¡Correcto! ' : 'Casi. ') + q.why;
      const n = target.querySelector('#qN'); n.hidden = false; n.focus();
    };
    target.querySelector('#qN').onclick = () => { i++; if (i < list.length) draw(); else onEnd(ok, list.length); };
  };
  draw();
}
function paneExam() {
  const k = key(curL, curU), u = curU;
  $('#pane').innerHTML = `<div class="g2 w"><div id="ex"></div><div class="card"><h3>Cómo ganar estrellas</h3><p>★ 50% o más · ★★ 70% · ★★★ 90%</p><p class="note">Con una estrella la unidad queda aprobada. Se guarda tu mejor resultado.</p><p>Tu mejor resultado: <span class="stars">${stars(U(k).stars || 0)}</span></p></div></div>`;
  const ss = u.s || [];
  const qs = u.q.concat(ss.slice(0, 2).map(s => [`¿Qué significa: "${s[0]}"?`, [s[1], ...shuffle(ss.filter(x => x !== s)).slice(0, 2).map(x => x[1])], 0, 'Significa: ' + s[1]]));
  quiz($('#ex'), qs, (ok, n) => {
    const pc = ok / n, st = pc >= .9 ? 3 : pc >= .7 ? 2 : pc >= .5 ? 1 : 0;
    U(k).stars = Math.max(U(k).stars || 0, st); U(k).best = Math.max(U(k).best || 0, Math.round(pc * 100)); addXP(ok * 5 + (st === 3 ? 10 : 0), 'Examen');
    $('#ex').innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>${st ? '¡Unidad aprobada!' : 'Te falta poquito'}</h3><div class="bigstars">${stars(st)}</div><div class="score">${ok} / ${n}</div><p class="note">${st ? 'Mañana repasa el vocabulario para no olvidarlo.' : 'Repasa la lección y el vocabulario, y vuelve a intentarlo.'}</p><div class="next" style="justify-content:center"><button class="pri" id="eA">Repetir examen</button>${st ? nextLink() : '<button id="eL">Repasar la lección</button>'}</div></div></div>`;
    $('#eA').onclick = paneExam; const el = $('#eL'); if (el) el.onclick = () => setTab('leccion');
  });
}
function mixed(L) {
  hush(); stopCine(); curU = null; curL = L; view.style.setProperty('--lv', L.color || '#ff6b4a'); document.title = 'Práctica mixta · Inglés';
  const qs = shuffle(L.unidades.flatMap(u => u.q.map(q => q.slice(0, 4).concat('Unidad ' + u.n + ' · ' + u.t)))).slice(0, 12);
  view.innerHTML = `<section class="uhead"><div class="wrap" style="padding-bottom:20px"><a class="back" href="#inicio">← Todas las unidades</a><h1>Práctica mixta</h1><p class="sub">${esc(L.titulo)} · 12 preguntas al azar</p></div></section><section class="pane"><div class="wrap" id="mx"></div></section>`;
  quiz($('#mx'), qs, (ok, n) => { addXP(ok * 3, 'Práctica mixta'); $('#mx').innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>Práctica mixta</h3><div class="score">${ok} / ${n}</div><p class="note">Cada vez salen preguntas distintas.</p><div class="next" style="justify-content:center"><button class="pri" id="mA">Otra ronda</button><a class="go" href="#inicio">Volver al inicio</a></div></div></div>`; $('#mA').onclick = () => mixed(L); });
  scrollTo(0, 0);
}



/* =============== CLASE GUIADA =============== */
const CONTR = [[/\bi'm\b/g, 'i am'], [/\byou're\b/g, 'you are'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'], [/\bhe's\b/g, 'he is'], [/\bshe's\b/g, 'she is'], [/\bit's\b/g, 'it is'], [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bisn't\b/g, 'is not'], [/\baren't\b/g, 'are not'], [/\bcan't\b/g, 'cannot'], [/\bwon't\b/g, 'will not'], [/\bdidn't\b/g, 'did not'], [/\bi'll\b/g, 'i will'], [/\bi've\b/g, 'i have'], [/^'m\b/, 'am'], [/^'s\b/, 'is'], [/^'re\b/, 'are']];
function normA(t) { let x = String(t).toLowerCase().replace(/[’‘`´]/g, "'").replace(/[.,!?¿¡;:"]/g, ' ').replace(/\s+/g, ' ').trim(); for (const [r, v] of CONTR) x = x.replace(r, v); return x.replace(/\s+/g, ' ').trim(); }
const sameA = (a, b) => normA(a) === normA(b);
const GAP = /\[\[(.+?)\|(.+?)\]\]/g;
function pistaAnswers(it) { const sit = it.sit, cue = it.cue; return ['When', 'If'].flatMap(w => [`${w} ${sit}, I ${cue}.`, `I ${cue} ${w.toLowerCase()} ${sit}.`]); }
// Ejercicio: completa con la forma correcta del verbo
function exVerbo(box, it, done, opts = {}) {
  let n = 0; const ans = [];
  const html = it.conv.map(([who, line]) => `<div class="cvl"><b>${esc(who)}</b><span>${esc(line).replace(/\[\[(.+?)\|(.+?)\]\]/g, (m, a, h) => { const i = n++; ans.push(a.split('/')); const sz = Math.max(...a.split('/').map(x => x.length)) + 2; return `<span class="gapw"><input class="gap" data-g="${i}" size="${sz}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Espacio ${i + 1}" ${opts.ejemplo ? `value="${esc(a.split('/')[0])}" disabled` : ''}><small>(${esc(h)})</small></span>`; })}</span></div>`).join('');
  box.innerHTML = `<div class="cv">${html}</div>${it.hint ? `<p class="hintb" hidden>💡 ${esc(it.hint)}</p>` : ''}<p class="fb"></p>
    <div class="next">${opts.ejemplo ? '' : `<button class="pri" data-v="ck">Revisar</button>${it.hint ? '<button data-v="h">Pista</button>' : ''}<button data-v="sh">Ver respuesta</button>`}<button class="spk" data-v="say">${SPK}Escuchar</button></div>`;
  const q = s => box.querySelector(s), full = () => it.conv.map(([, l]) => l.replace(GAP, (m, a) => a.split('/')[0].replace(/^'/, ''))).map((l, i, arr) => l).join(' ');
  const say2 = () => { (async () => { for (const [, l] of it.conv) { await say(l.replace(GAP, (m, a) => { const x = a.split('/')[0]; return x; }).replace(/ '/g, "'"), 'en', { rate: .9 }); } })(); };
  q('[data-v=say]').onclick = say2;
  if (opts.ejemplo) { q('.fb').className = 'fb ok'; q('.fb').textContent = 'Ejemplo resuelto: ' + (it.why || ''); return; }
  const inputs = [...box.querySelectorAll('.gap')]; let tries = 0;
  inputs[0] && setTimeout(() => inputs[0].focus({ preventScroll: true }), 50);
  inputs.forEach((x, i) => x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); (inputs[i + 1] || q('[data-v=ck]')).focus(); if (!inputs[i + 1]) q('[data-v=ck]').click(); } }));
  const finish = (good, show) => { inputs.forEach((x, i) => { x.disabled = true; if (show && !x.classList.contains('ok')) { x.value = ans[i][0]; x.classList.add('shown'); } }); box.querySelectorAll('[data-v=ck],[data-v=h],[data-v=sh]').forEach(b => b.remove()); say2(); done(good); };
  q('[data-v=ck]').onclick = () => {
    tries++; let all = true;
    inputs.forEach((x, i) => { const v = x.value.trim(); const ok = ans[i].some(a => sameA(v, a)); x.classList.toggle('ok', ok); x.classList.toggle('no', !ok && !!v); if (!ok) all = false; });
    const fb = q('.fb');
    if (all) { fb.className = 'fb ok'; fb.textContent = '¡Correcto! ' + (it.why || ''); finish(tries === 1, false); return; }
    if (tries >= 2) { fb.className = 'fb no'; fb.textContent = 'Así va. ' + (it.why || ''); finish(false, true); return; }
    fb.className = 'fb no'; fb.textContent = 'Revisa lo que está en rojo y vuelve a intentar.' + (it.hint ? ' Toca “Pista” si te atoras.' : '');
  };
  if (q('[data-v=h]')) q('[data-v=h]').onclick = () => { q('.hintb').hidden = false; };
  q('[data-v=sh]').onclick = () => { const fb = q('.fb'); fb.className = 'fb no'; fb.textContent = 'Así va. ' + (it.why || ''); finish(false, true); };
}
// Ejercicio: contesta con la pista (fichas o escribir)
function exPista(box, it, done, opts = {}) {
  const good = pistaAnswers(it), model = good[0];
  let mode = CFG.typing ? 'w' : 'f';
  const draw = () => {
    box.innerHTML = `<div class="pq"><b>A:</b> ${esc(it.q)} ${sb(it.q, 'en')}</div><p class="cue">Pista: <b>(${esc(it.cue)})</b></p>
      ${it.hint ? `<p class="hintb" hidden>💡 ${esc(it.hint)}</p>` : ''}
      <div class="seg3"><button data-m="f" aria-pressed="${mode === 'f'}">Fichas</button><button data-m="w" aria-pressed="${mode === 'w'}">Escribir</button></div>
      <div id="pw"></div>`;
    box.querySelector('.seg3').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; CFG.typing = mode === 'w'; saveCfg(); draw(); } };
    const w = box.querySelector('#pw');
    if (mode === 'f') {
      const toks = model.replace(/[.]$/, '').split(' ');
      const extra = ['if', 'when', 'will', 'am', 'my'].filter(x => !toks.map(t => t.toLowerCase()).includes(x)).slice(0, 2);
      const chips = shuffle(toks.concat(extra));
      w.innerHTML = `<p class="note" style="margin:6px 0 0">B: Toca las fichas en orden (puede empezar con When o If).</p><div class="line"></div><div class="bank">${chips.map(c => `<button class="chip">${esc(c)}</button>`).join('')}</div><p class="fb"></p><div class="next"><button class="pri" data-p="ck">Revisar</button><button data-p="cl">Borrar</button>${it.hint ? '<button data-p="h">Pista</button>' : ''}</div>`;
      const line = w.querySelector('.line'), bank = w.querySelector('.bank');
      bank.onclick = e => { const b = e.target.closest('.chip'); if (b) line.appendChild(b); };
      line.onclick = e => { const b = e.target.closest('.chip'); if (b) bank.appendChild(b); };
      w.querySelector('[data-p=cl]').onclick = () => [...line.children].forEach(c => bank.appendChild(c));
      w.querySelector('[data-p=ck]').onclick = () => check([...line.children].map(c => c.textContent).join(' '));
    } else {
      w.innerHTML = `<label class="note" for="pt" style="display:block;margin-top:6px">B: Escribe tu respuesta</label><input id="pt" class="gap wide" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="When I…"><p class="fb"></p><div class="next"><button class="pri" data-p="ck">Revisar</button>${it.hint ? '<button data-p="h">Pista</button>' : ''}<button data-p="sh">Ver respuesta</button></div>`;
      const t = w.querySelector('#pt'); t.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(t.value); } });
      w.querySelector('[data-p=ck]').onclick = () => check(t.value);
      w.querySelector('[data-p=sh]').onclick = () => { reveal(false, 'Así va: ' + model); };
    }
    const h = w.querySelector('[data-p=h]'); if (h) h.onclick = () => { box.querySelector('.hintb').hidden = false; };
  };
  let tries = 0, ended = false;
  const reveal = (ok, msg) => { if (ended) return; ended = true; const fb = box.querySelector('#pw .fb'); fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.innerHTML = esc(msg) + `<br><span class="note">También se vale: ${esc(good[1])}</span>`; box.querySelectorAll('#pw .next button').forEach(b => b.disabled = true); box.querySelector('.seg3').remove(); say(model, 'en', { rate: .9 }); done(ok); };
  const check = txt => {
    if (ended) return; const fb = box.querySelector('#pw .fb');
    if (!txt.trim()) { fb.className = 'fb no'; fb.textContent = 'Primero arma tu respuesta.'; return; }
    tries++;
    if (good.some(g => sameA(txt, g) || sameA(txt.replace(/,/g, ''), g.replace(/,/g, '')))) { reveal(tries === 1, '¡Correcto! ' + model); return; }
    const t = normA(txt);
    const tip = /\bwill\b/.test(t) ? 'Después de when / if no uses will.' : !/^(when|if)\b|\b(when|if)\b/.test(t) ? 'Falta when o if.' : !t.includes(normA(it.cue)) ? 'Usa la pista tal cual: ' + it.cue + '.' : 'Revisa el orden: When I …, I ….';
    if (tries >= 2) { reveal(false, tip + ' Así va: ' + model); return; }
    fb.className = 'fb no'; fb.textContent = 'Casi. ' + tip;
  };
  draw();
}
// Ejercicio: encuentra el error
function exError(box, it, done) {
  const toks = it.s.split(' '); let phase = 1, first = true;
  box.innerHTML = `<p class="note" style="margin:0">Toca la parte que está mal:</p><div class="toks">${toks.map((t, i) => `<button class="tok" data-i="${i}">${esc(t)}</button>`).join('')}</div><div id="fx"></div><p class="fb"></p>`;
  box.querySelector('.toks').onclick = e => {
    const b = e.target.closest('.tok'); if (!b || phase !== 1) return; const i = +b.dataset.i;
    if (it.bad.includes(i)) {
      phase = 2; it.bad.forEach(j => box.querySelector(`.tok[data-i="${j}"]`).classList.add('bad'));
      box.querySelector('#fx').innerHTML = `<p class="note" style="margin:10px 0 6px">¡Ahí está! ¿Cómo se corrige “${esc(it.bad.map(j => toks[j]).join(' '))}”?</p><div class="opts">${it.opts.map((o, j) => `<button data-j="${j}">${esc(o)}</button>`).join('')}</div>`;
      box.querySelector('#fx .opts').onclick = ev => {
        const o = ev.target.closest('button'); if (!o || phase !== 2) return;
        const ok = +o.dataset.j === it.a; box.querySelectorAll('#fx .opts button').forEach((x, j) => { if (j === it.a) x.classList.add('ok'); }); if (!ok) { o.classList.add('no'); first = false; }
        phase = 3; const fixed = toks.slice(0, it.bad[0]).concat([it.opts[it.a]], toks.slice(it.bad[it.bad.length - 1] + 1)).join(' ');
        const fb = box.querySelector('.fb'); fb.className = 'fb ' + (ok ? 'ok' : 'no'); fb.innerHTML = `${ok ? '¡Correcto! ' : 'Casi. '}${esc(it.why)}<br>✅ ${esc(fixed)}`; say(fixed, 'en', { rate: .9 }); done(first && ok);
      };
    } else { first = false; b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); const fb = box.querySelector('.fb'); fb.className = 'fb no'; fb.textContent = 'Esa parte está bien. Busca otra.'; }
  };
}
// Ejercicio: completa el diálogo
function exDialogo(box, it, done) {
  let i = 0, ok = 0, gaps = 0;
  box.innerHTML = `<div class="chat" id="dc"></div><div id="dt"></div>`;
  const chat = box.querySelector('#dc'), turn = box.querySelector('#dt');
  const bub = (who, en) => { const b = document.createElement('div'); b.className = 'cb ' + (who ? 'me' : 'them'); b.innerHTML = `<small>${esc(it.p[who])}</small>${esc(en)}`; chat.appendChild(b); chat.scrollTop = 1e9; };
  const step = async () => {
    if (i >= it.l.length) { turn.innerHTML = `<p class="fb ok">¡Diálogo completo! ${ok} de ${gaps} a la primera.</p>`; done(ok, gaps); return; }
    const l = it.l[i];
    if (l[1]) { bub(l[0], l[1]); await say(l[1], 'en', { voice: l[0], rate: .9 }); i++; step(); return; }
    gaps++; let first = true; const opts = shuffle(l[2]);
    turn.innerHTML = `<p class="note" style="margin:6px 0">¿Qué contesta ${esc(it.p[l[0]])}?</p><div class="opts">${opts.map((o, j) => `<button data-j="${j}">${esc(o[0])}</button>`).join('')}</div>`;
    turn.querySelector('.opts').onclick = async e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const o = opts[+b.dataset.j];
      if (o[1]) { if (first) ok++; turn.querySelectorAll('button').forEach(x => x.disabled = true); bub(l[0], o[0]); await say(o[0], 'en', { voice: l[0], rate: .9 }); i++; step(); }
      else { first = false; b.classList.add('no'); b.disabled = true; } };
  };
  step();
}
// Ejercicio: sobre ti (verdadero / falso y corrección)
function exSobre(box, it, done) {
  box.innerHTML = `<p class="qq" style="margin-bottom:8px">${esc(it.s)} ${sb(it.s, 'en')}</p><p class="note" style="margin-top:0">¿Es cierto para ti?</p><div class="seg2"><button class="pri" data-t="1">Verdadero (T)</button><button data-t="0">Falso (F)</button></div><div id="sx"></div>`;
  box.querySelector('.seg2').onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return; box.querySelector('.seg2').remove();
    if (b.dataset.t === '1') { box.querySelector('#sx').innerHTML = `<p class="fb ok">¡Bien! Dilo en voz alta: “${esc(it.s)}”</p>`; say(it.s, 'en', { rate: .9 }); done(true); return; }
    const x = box.querySelector('#sx'); x.innerHTML = `<p class="note" style="margin:6px 0 0">Corrígela: arma la oración al revés.</p><div id="sb"></div>`;
    buildLine(x.querySelector('#sb'), it.neg, { es: '', extra: ["don't", "doesn't", 'not', 'is'], nExtra: 2, onDone: ok => { x.insertAdjacentHTML('beforeend', `<p class="note">Ahora di la verdad. Ejemplo: “${esc(it.neg)} …” y agrega lo que sí haces.</p>`); done(ok); } });
    x.querySelector('[data-bl=hint]') && (x.querySelector('[data-bl=hint]').hidden = true);
  };
}
const EX = { verbo: exVerbo, pista: exPista, error: exError, dialogo: exDialogo, sobreti: exSobre };
function runSet(box, set, onEnd, opts = {}) {
  const items = opts.noShuffle ? set.items : set.items.slice(); let i = 0, ok = 0, tot = 0;
  const draw = () => {
    const it = items[i];
    box.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>${esc(set.t)} · ${i + 1} de ${items.length}</span><span>Aciertos: ${ok}</span></div><div class="qbar"><i style="width:${i / items.length * 100}%"></i></div>${i === 0 && set.x ? `<p class="note" style="margin-top:0">${esc(set.x)}</p>` : ''}<div id="ex1"></div><div class="next"><button class="pri" id="exN" hidden>${i + 1 < items.length ? 'Siguiente →' : 'Ver resultado'}</button></div></div>`;
    EX[set.tipo](box.querySelector('#ex1'), it, (g, n) => { if (n === undefined) { tot++; if (g) ok++; } else { tot += n; ok += g; } const b = box.querySelector('#exN'); b.hidden = false; b.focus({ preventScroll: true }); }, { ejemplo: it.ejemplo });
    box.querySelector('#exN').onclick = () => { hush(); i++; if (i < items.length) draw(); else onEnd(ok, tot); };
  };
  draw();
}
const CPASOS = [['intro', 'Introducción'], ['explica', 'Explicación'], ['guiada', 'Práctica guiada'], ['ejer', 'Ejercicios'], ['resumen', 'Resumen']];
function paneClase() {
  const u = curU, c = u.clase, k = key(curL, u), C = U(k).clase || (U(k).clase = { st: 'intro', best: {}, p: 0 });
  const st = C.st;
  $('#pane').innerHTML = `<div class="stepper">${CPASOS.map(([id, n], i) => `<button data-cs="${id}" aria-current="${id === st}" class="${CPASOS.findIndex(x => x[0] === st) > i || C.fin ? 'done' : ''}"><b>${i + 1}</b>${n}</button>`).join('')}</div><div id="cls"></div>`;
  $('#pane .stepper').onclick = e => { const b = e.target.closest('[data-cs]'); if (b) go(b.dataset.cs); };
  const go = s => { hush(); C.st = s; save(); paneClase(); scrollTo({ top: 0, behavior: 'smooth' }); };
  const box = $('#cls'), nextBtn = (s, label) => `<div class="next" style="justify-content:flex-end"><button class="pri" data-go="${s}">${label} →</button></div>`;
  const wireGo = () => box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  if (st === 'intro') {
    box.innerHTML = `<div class="g2 w"><div class="card"><small class="note">Clase · ${esc(curL.titulo)} · Unidad ${u.n}</small><h2 style="font-size:clamp(26px,4vw,36px)">${esc(c.intro.t)}</h2><p style="font-size:17px">${esc(c.intro.x)}</p>${sb(c.intro.x, 'es', 'Escuchar la introducción')}
      <h3 style="margin-top:20px">Al terminar vas a poder:</h3><ul class="rules">${c.intro.metas.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>
      <div class="card"><h3>Así suena lo que vas a aprender</h3><div class="exs">${c.intro.situ.map(e => `<div class="ex"><div><b>${esc(e[0])}</b><span>${esc(e[1])}</span></div>${sb(e[0], 'en')}</div>`).join('')}</div></div></div>${nextBtn('explica', 'Empezar la explicación')}`;
  } else if (st === 'explica') {
    const P = c.pasos, i = Math.min(C.p || 0, P.length - 1), p = P[i];
    box.innerHTML = `<div class="card"><div class="qhead"><span>Explicación ${i + 1} de ${P.length}</span></div><div class="qbar"><i style="width:${(i + 1) / P.length * 100}%"></i></div>
      <h2 style="font-size:clamp(24px,3.6vw,32px)">${esc(p.t)}</h2><p style="font-size:17px">${esc(p.x)}</p>${sb(p.x, 'es', 'Escuchar al maestro')}
      <ul class="rules">${(p.reglas || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      <h3>Ejemplos</h3><div class="exs">${p.ej.map(e => `<div class="ex"><div><b>${esc(e[0])}</b><span>${esc(e[1])}</span></div>${sb(e[0], 'en')}</div>`).join('')}</div>
      ${(p.ojo || []).length ? `<div class="ojo"><b>Ojo, error común</b>${p.ojo.map(o => `<div><span class="x">❌ ${esc(o[0])}</span><span class="v">✅ ${esc(o[1])}</span></div>`).join('')}</div>` : ''}
      <div class="next" style="justify-content:space-between"><button id="pP" ${i === 0 ? 'disabled' : ''}>← Anterior</button><button class="pri" id="pN">${i + 1 < P.length ? 'Siguiente explicación →' : 'Ir a la práctica guiada →'}</button></div></div>`;
    $('#pP').onclick = () => { C.p = i - 1; save(); paneClase(); };
    $('#pN').onclick = () => { if (i + 1 < P.length) { C.p = i + 1; save(); hush(); paneClase(); box.scrollIntoView({ behavior: 'smooth' }); } else go('guiada'); };
  } else if (st === 'guiada') {
    box.innerHTML = `<div class="card"><h2 style="font-size:26px">Práctica guiada</h2><p>Primero ve un ejemplo resuelto. Después te toca a ti, con <b>pista</b> si la necesitas. Aquí no importa equivocarse: es para practicar.</p></div><div id="gx" style="margin-top:14px"></div>`;
    const set = { tipo: 'mix', t: 'Práctica guiada', items: c.guiada };
    let i = 0;
    const draw = () => {
      const it = set.items[i];
      $('#gx').innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>${it.ejemplo ? 'Ejemplo resuelto' : 'Te toca'} · ${i + 1} de ${set.items.length}</span></div><div id="g1"></div><div class="next"><button class="pri" id="gN" ${it.ejemplo ? '' : 'hidden'}>${i + 1 < set.items.length ? 'Siguiente →' : 'Ir a los ejercicios →'}</button></div></div>`;
      EX[it.tipo]($('#g1'), it, () => { $('#gN').hidden = false; }, { ejemplo: it.ejemplo });
      if (!it.ejemplo && it.hint && $('#g1 .hintb')) { /* la pista se muestra con el botón */ }
      $('#gN').onclick = () => { hush(); i++; if (i < set.items.length) draw(); else go('ejer'); };
    };
    draw();
  } else if (st === 'ejer') {
    const E = c.ejercicios;
    box.innerHTML = `<div class="card"><h2 style="font-size:26px">Ejercicios</h2><p>Como los de tu libro, pero aquí la app te revisa y te explica. Haz todos y luego pasa al resumen.</p></div>
      <div class="games" style="margin-top:14px">${E.map((e, j) => `<button class="gm" data-e="${j}"><b>${j + 1}. ${esc(e.t)}</b><span>${esc(e.x)}</span>${C.best[j] != null ? `<em>Mejor: ${C.best[j]}%</em>` : ''}</button>`).join('')}</div><div id="ex" style="margin-top:14px"></div>${nextBtn('resumen', 'Ver el resumen')}`;
    box.querySelector('.games').onclick = e => {
      const b = e.target.closest('[data-e]'); if (!b) return; const j = +b.dataset.e, set = E[j];
      runSet($('#ex'), set, (ok, tot) => {
        const pc = tot ? Math.round(ok / tot * 100) : 0; C.best[j] = Math.max(C.best[j] || 0, pc); addXP(ok * 3, set.t);
        $('#ex').innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>${esc(set.t)}</h3><div class="score">${ok} / ${tot}</div><p class="note">${pc >= 80 ? '¡Muy bien! Ya lo dominas.' : 'Repasa la explicación y vuelve a intentarlo.'}</p><div class="next" style="justify-content:center"><button class="pri" data-ag>Repetir</button>${j + 1 < E.length ? `<button data-nx>Siguiente ejercicio →</button>` : `<button data-go="resumen">Ver el resumen →</button>`}</div></div></div>`;
        $('#ex [data-ag]').onclick = () => b.click(); const nx = $('#ex [data-nx]'); if (nx) nx.onclick = () => box.querySelector(`[data-e="${j + 1}"]`).click(); wireGo();
        box.querySelectorAll('.gm')[j].querySelector('em') ? box.querySelectorAll('.gm')[j].querySelector('em').textContent = 'Mejor: ' + C.best[j] + '%' : box.querySelectorAll('.gm')[j].insertAdjacentHTML('beforeend', `<em>Mejor: ${C.best[j]}%</em>`);
      });
      $('#ex').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  } else {
    const done = Object.keys(C.best).length;
    box.innerHTML = `<div class="card"><h2 style="font-size:26px">Resumen de la clase</h2><ul class="rules">${c.resumen.map(r => `<li>${esc(r)}</li>`).join('')}</ul>${sb(c.resumen.join(' '), 'es', 'Escuchar el resumen')}
      <p class="note" style="margin-top:14px">Hiciste ${done} de ${c.ejercicios.length} ejercicios.</p>
      <div class="next"><button class="pri" id="cF">${C.fin ? 'Clase terminada ✓' : 'Terminar la clase · +20 XP'}</button><button data-tab2="cine">Ver la película</button><button data-tab2="conv">Practicar conversación</button><button data-tab2="juegos">Jugar</button><button data-tab2="examen">Presentar el examen</button></div></div>`;
    $('#cF').onclick = () => { if (!C.fin) { C.fin = true; addXP(20, 'Clase terminada'); $('#cF').textContent = 'Clase terminada ✓'; paneClaseStepDone(); } };
    box.querySelectorAll('[data-tab2]').forEach(b => b.onclick = () => setTab(b.dataset.tab2));
  }
  wireGo();
  function paneClaseStepDone() { view.querySelectorAll('.stepper button').forEach(b => b.classList.add('done')); }
}

/* ---- conversación ---- */
const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'on', 'at', 'is', 'are', 'am', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'do', 'does', 'did', 'for', 'with', 'so', 'but', 'oh', 'yes', 'no', 'not', "i'm", "it's", 'me', 'be', 'was', 'were']);
const cleanTok = w => w.replace(/^[¿¡"“(]+|[.,!?;:"”)…]+$/g, '');
function wordPool(dlgs) { const s = new Set(); dlgs.forEach(d => d.l.forEach(l => l[1].split(/\s+/).map(cleanTok).forEach(w => { if (w.length > 2 && !STOP.has(w.toLowerCase())) s.add(w); }))); return [...s]; }
let convD = 0;
function paneConv() {
  const u = curU, D = [u.d, ...(u.dx || [])], k = key(curL, u);
  if (convD >= D.length) convD = 0;
  const st = U(k).conv || {};
  const ACTS = [['arma', 'Escucha y arma', 'Oye una frase y ármala con las fichas.'], ['comp', 'Completa lo que dicen', 'Escucha y elige la palabra que falta.'], ['rol', 'Tu turno', 'Platica con el personaje: habla o elige qué contestar.'], ['rep', 'Repite como nativo', 'Escucha despacio, grábate y compara.']];
  $('#pane').innerHTML = `
    <div class="lhead"><div><h2 style="font-size:28px">Conversación</h2><p>Elige un diálogo y una actividad. ${canListen() ? 'El micrófono está listo para revisar lo que dices.' : Net.kind() === 'pausa' ? 'Con datos del celular el micrófono no revisa tu voz; puedes grabarte o elegir tu respuesta.' : !SRcls ? 'Este navegador no revisa la voz; puedes grabarte o elegir tu respuesta.' : 'Sin internet el micrófono no revisa tu voz; puedes grabarte o elegir tu respuesta.'}</p></div></div>
    <div class="dsel">${D.map((d, i) => `<button data-d="${i}" aria-pressed="${i === convD}">${i + 1}. ${esc(d.t)}</button>`).join('')}</div>
    <div class="games" style="margin-top:14px">${ACTS.map(a => `<button class="gm" data-a="${a[0]}"><b>${a[1]}</b><span>${a[2]}</span>${st[a[0]] ? `<em>Mejor: ${st[a[0]]}%</em>` : ''}</button>`).join('')}</div><div id="arena"></div>`;
  $('#pane .dsel').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { convD = +b.dataset.d; paneConv(); } };
  $('#pane .games').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; hush(); ({ arma: cArma, comp: cComp, rol: cRol, rep: cRep })[b.dataset.a](D[convD], D); $('#arena').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
function convScore(act, ok, n, msg) {
  const k = key(curL, curU), pc = n ? Math.round(ok / n * 100) : 0; U(k).conv = U(k).conv || {}; U(k).conv[act] = Math.max(U(k).conv[act] || 0, pc);
  addXP(ok * 3, msg); return pc;
}
// Arma una frase con fichas (sirve para conversación y para el repaso).
function buildLine(box, target, opts) {
  // opts: {extra:[], es, play:bool, onDone(ok)}
  const toks = target.split(/\s+/).map(cleanTok).filter(Boolean), norm = a => a.map(w => w.toLowerCase()).join(' ');
  const chips = shuffle(toks.concat(shuffle((opts.extra || []).filter(w => !toks.some(t => t.toLowerCase() === w.toLowerCase()))).slice(0, opts.nExtra ?? 2)));
  box.innerHTML = `${opts.play ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="spk" data-bl="p">${SPK}Escuchar</button><button class="spk" data-bl="s">${SPK}Despacio</button><button data-bl="es">Ver en español</button></div>` : ''}
    <p class="note" data-bl="hint" style="margin:8px 0 0;font-size:16px" ${opts.play ? 'hidden' : ''}>${opts.play ? '' : 'En español: '}<b>${esc(opts.es || '')}</b></p>
    <div class="line"></div><div class="bank">${chips.map(w => `<button class="chip">${esc(w)}</button>`).join('')}</div>
    <p class="fb"></p><div class="next"><button class="pri" data-bl="ck">Comprobar</button><button data-bl="cl">Borrar</button></div>`;
  const q = s => box.querySelector(s), line = q('.line'), bank = q('.bank');
  if (opts.play) { q('[data-bl=p]').onclick = () => say(target, 'en', { rate: .9 }); q('[data-bl=s]').onclick = () => say(target, 'en', { rate: .65 }); q('[data-bl=es]').onclick = () => { q('[data-bl=hint]').hidden = false; }; setTimeout(() => say(target, 'en', { rate: .9 }), 250); }
  bank.onclick = e => { const b = e.target.closest('.chip'); if (b) line.appendChild(b); };
  line.onclick = e => { const b = e.target.closest('.chip'); if (b) bank.appendChild(b); };
  q('[data-bl=cl]').onclick = () => [...line.children].forEach(c => bank.appendChild(c));
  q('[data-bl=ck]').onclick = () => {
    const got = [...line.children].map(c => c.textContent), fb = q('.fb');
    if (!got.length) { fb.className = 'fb no'; fb.textContent = 'Toca las palabras en orden.'; return; }
    const right = norm(got) === norm(toks);
    fb.className = 'fb ' + (right ? 'ok' : 'no'); fb.textContent = right ? '¡Correcto! ' + target : 'Así va: ' + target;
    q('[data-bl=ck]').disabled = true; q('[data-bl=cl]').disabled = true; say(target, 'en', { rate: .9 });
    opts.onDone(right);
  };
}
function cArma(d, D) {
  const lines = d.l.filter(l => l[1].split(/\s+/).length <= 11), pool = wordPool(D); let i = 0, ok = 0;
  const a = arena(`<div class="ahead"><span>Escucha y arma · ${esc(d.t)}</span><span id="aI"></span></div><div id="aB"></div><div class="next"><button class="pri" id="aN" hidden>Siguiente →</button></div>`);
  const show = () => {
    const l = lines[i]; a.querySelector('#aI').textContent = `Frase ${i + 1} de ${lines.length} · ${d.p[l[0]]} dice…`; a.querySelector('#aN').hidden = true;
    buildLine(a.querySelector('#aB'), l[1], { play: true, es: l[2], extra: shuffle(pool), onDone: r => { if (r) ok++; const n = a.querySelector('#aN'); n.hidden = false; n.textContent = i + 1 < lines.length ? 'Siguiente →' : 'Ver resultado'; n.focus(); } });
  };
  a.querySelector('#aN').onclick = () => { i++; if (i < lines.length) show(); else { const pc = convScore('arma', ok, lines.length, 'Escucha y arma'); wireEnd(arena(finish('Escucha y arma', ok + ' / ' + lines.length, `<p class="note">${pc}% correcto. Repite cada frase en voz alta para que se te quede.</p>`)), () => cArma(d, D)); } };
  show();
}
function cComp(d, D) {
  const pool = wordPool(D), items = [];
  d.l.forEach(l => { const toks = l[1].split(/\s+/), cand = toks.map((w, j) => [cleanTok(w), j]).filter(([w]) => w.length > 2 && !STOP.has(w.toLowerCase()) && !/\d/.test(w)); if (cand.length) { const [w, j] = cand[Math.random() * cand.length | 0]; items.push({ l, w, j, toks }); } });
  let i = 0, ok = 0;
  const a = arena(`<div class="ahead"><span>Completa · ${esc(d.t)}</span><span id="cI"></span></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="spk" id="cP">${SPK}Escuchar</button><button class="spk" id="cS">${SPK}Despacio</button></div><p class="qq" id="cQ" style="margin-top:14px"></p><p class="note" id="cE"></p><div class="opts" id="cO"></div><p class="fb" id="cF"></p><div class="next"><button class="pri" id="cN" hidden>Siguiente →</button></div>`);
  const show = () => {
    const it = items[i]; a.querySelector('#cI').textContent = `${i + 1} de ${items.length} · ${d.p[it.l[0]]}`;
    a.querySelector('#cQ').textContent = it.toks.map((w, j) => j === it.j ? w.replace(cleanTok(w), '_____') : w).join(' ');
    a.querySelector('#cE').textContent = it.l[2]; a.querySelector('#cF').textContent = ''; a.querySelector('#cF').className = 'fb'; a.querySelector('#cN').hidden = true;
    const opts = shuffle([it.w, ...shuffle(pool.filter(w => w.toLowerCase() !== it.w.toLowerCase())).slice(0, 3)]);
    a.querySelector('#cO').innerHTML = opts.map(o => `<button data-w="${esc(o)}">${esc(o)}</button>`).join('');
    say(it.l[1], 'en', { rate: .9 });
  };
  a.querySelector('#cP').onclick = () => say(items[i].l[1], 'en', { rate: .9 });
  a.querySelector('#cS').onclick = () => say(items[i].l[1], 'en', { rate: .65 });
  a.querySelector('#cO').onclick = e => {
    const b = e.target.closest('button'); if (!b || a.querySelector('#cO .ok')) return; const it = items[i], right = b.dataset.w === it.w;
    a.querySelectorAll('#cO button').forEach(x => { if (x.dataset.w === it.w) x.classList.add('ok'); }); if (right) ok++; else b.classList.add('no');
    a.querySelector('#cQ').textContent = it.l[1]; const f = a.querySelector('#cF'); f.className = 'fb ' + (right ? 'ok' : 'no'); f.textContent = right ? '¡Bien!' : 'La palabra era: ' + it.w;
    const n = a.querySelector('#cN'); n.hidden = false; n.textContent = i + 1 < items.length ? 'Siguiente →' : 'Ver resultado'; n.focus();
  };
  a.querySelector('#cN').onclick = () => { i++; if (i < items.length) show(); else { const pc = convScore('comp', ok, items.length, 'Completa'); wireEnd(arena(finish('Completa lo que dicen', ok + ' / ' + items.length, `<p class="note">${pc}% correcto.</p>`)), () => cComp(d, D)); } };
  show();
}
function cRol(d, D) {
  const a = arena(`<div class="ahead"><span>Tu turno · ${esc(d.t)}</span></div><p>¿Quién quieres ser?</p><div class="seg2">${d.p.map((n, i) => `<button class="pri" data-r="${i}">${esc(n)}</button>`).join('')}</div>`);
  a.querySelector('.seg2').onclick = e => { const b = e.target.closest('[data-r]'); if (b) play(+b.dataset.r); };
  const others = shuffle(LV.flatMap(L => L.unidades.flatMap(u => [u.d, ...(u.dx || [])]).flatMap(x => x.l.map(l => l[1]))));
  function play(me) {
    let i = 0, mine = 0, good = 0;
    a.innerHTML = `<div class="ahead"><span>Tu turno · eres ${esc(d.p[me])}</span><span id="rI"></span></div><div class="chat" id="rC"></div><div id="rT"></div>`;
    const chat = a.querySelector('#rC'), turn = a.querySelector('#rT');
    const bub = (who, en, es) => { const b = document.createElement('div'); b.className = 'cb ' + (who === me ? 'me' : 'them'); b.innerHTML = `<small>${esc(d.p[who])}</small>${esc(en)}<span>${esc(es)}</span>`; chat.appendChild(b); chat.scrollTop = 1e9; b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return b; };
    const step = async () => {
      if (!document.body.contains(a)) return;
      if (i >= d.l.length) { const pc = convScore('rol', good, mine, 'Tu turno'); turn.innerHTML = `<div class="res"><h3>¡Terminaste la conversación!</h3><div class="score">${good} / ${mine}</div><p class="note">Respuestas bien a la primera: ${pc}%.</p><div class="next" style="justify-content:center"><button class="pri" id="rA">Otra vez</button><button id="rO">Ser ${esc(d.p[1 - me])}</button></div></div>`; turn.querySelector('#rA').onclick = () => play(me); turn.querySelector('#rO').onclick = () => play(1 - me); return; }
      const l = d.l[i];
      if (l[0] !== me) { turn.innerHTML = ''; bub(l[0], l[1], l[2]); await say(l[1], 'en', { voice: l[0], rate: .9 }); i++; await wait(300); step(); return; }
      mine++; let first = true;
      const done = async (okFirst) => { if (okFirst) good++; bub(me, l[1], l[2]); turn.innerHTML = ''; i++; await wait(400); step(); };
      const draw = (msg) => {
        const opts = shuffle([l[1], ...others.filter(x => x !== l[1]).slice(Math.random() * 50 | 0).slice(0, 2)]);
        turn.innerHTML = `<div class="turn"><p class="note" style="margin:0">Te toca. Di en inglés:</p><p class="say">${esc(l[2])}</p>
          ${msg ? `<p class="fb">${msg}</p>` : ''}
          <div class="next" style="margin-top:8px">${canListen() ? '<button class="pri" id="tMic">🎤 Hablar</button>' : ''}<button id="tHelp">Ver en inglés</button><button class="spk" id="tHear">${SPK}Escuchar cómo se dice</button></div>
          <p id="tEn" hidden style="font-size:20px;font-weight:700;margin:10px 0 0">${esc(l[1])}</p>
          <p class="note" style="margin:14px 0 6px">${canListen() ? 'O elige tu respuesta:' : 'Elige tu respuesta:'}</p><div class="opts">${opts.map(o => `<button data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>
          ${canListen() ? '' : '<div class="recw" style="margin-top:12px"></div>'}</div>`;
        const q = s => turn.querySelector(s);
        q('#tHelp').onclick = () => { q('#tEn').hidden = false; first = false; };
        q('#tHear').onclick = () => { first = false; say(l[1], 'en', { rate: .8 }); };
        if (q('.recw')) recWidget(q('.recw'), 'Grábate diciéndolo');
        if (q('#tMic')) q('#tMic').onclick = async () => {
          const b = q('#tMic'); b.textContent = '🎤 Te escucho…'; b.disabled = true;
          try { const alts = await listen(); const r = scoreSpeech(l[1], alts);
            if (!alts.length) { draw('No te escuché. Toca Hablar y di la frase completa.'); return; }
            if (r.pct >= .6) { turn.innerHTML = `<p class="fb ok">¡Bien dicho! ${Math.round(r.pct * 100)}%</p><p>${colorWords(l[1], r.ok)}</p>`; await wait(1400); done(first); }
            else { first = false; draw(`Casi (${Math.round(r.pct * 100)}%). Entendí: “${esc(r.heard)}”. Inténtalo otra vez.`); q('#tEn').hidden = false; }
          } catch (e) { draw(e === 'not-allowed' ? 'Permite el micrófono para hablar.' : 'No pude usar el micrófono. Elige tu respuesta.'); }
        };
        q('.opts').onclick = async e => {
          const b = e.target.closest('[data-o]'); if (!b) return;
          if (b.dataset.o === l[1]) { b.classList.add('ok'); await say(l[1], 'en', { voice: me, rate: .9 }); done(first); }
          else { first = false; b.classList.add('no'); await say('Sorry? Can you say that again?', 'en', { voice: 1 - me }); }
        };
      };
      draw('');
    };
    step();
  }
}
function cRep(d) {
  const a = arena(`<div class="ahead"><span>Repite como nativo · ${esc(d.t)}</span></div><p class="note" style="margin-top:0">Escucha despacio, grábate diciendo la frase y compara tu voz con la del personaje.${canListen() ? ' Con “Revisar” la app te dice qué palabras entendió.' : ''}</p>
    <div class="rlist">${d.l.map((l, i) => `<div class="rl" data-i="${i}"><div><b>${esc(l[1])}</b><span>${esc(l[2])}</span><p class="sc"></p></div><div class="next" style="margin:0"><button class="spk" data-x="n">${SPK}Normal</button><button class="spk" data-x="s">${SPK}Despacio</button>${canListen() ? '<button class="pri" data-x="m">🎤 Revisar</button>' : ''}<span class="recw"></span></div></div>`).join('')}</div>`);
  a.querySelectorAll('.rl').forEach(row => { const w = row.querySelector('.recw'); recWidget(w, 'Grabar'); });
  let done = new Set();
  a.querySelector('.rlist').onclick = async e => {
    const b = e.target.closest('[data-x]'); if (!b) return; const row = b.closest('.rl'), l = d.l[+row.dataset.i];
    if (b.dataset.x === 'n') say(l[1], 'en', { voice: l[0], rate: .95 });
    if (b.dataset.x === 's') say(l[1], 'en', { voice: l[0], rate: .65 });
    if (b.dataset.x === 'm') { b.textContent = '🎤 Te escucho…'; b.disabled = true; try { const alts = await listen(), r = scoreSpeech(l[1], alts); row.querySelector('.sc').innerHTML = alts.length ? `${colorWords(l[1], r.ok)} · <b>${Math.round(r.pct * 100)}%</b>` : 'No te escuché, inténtalo otra vez.'; if (r.pct >= .8 && !done.has(row.dataset.i)) { done.add(row.dataset.i); addXP(3, '¡Buena pronunciación!'); convScore('rep', done.size, d.l.length, ''); } } catch (x) { row.querySelector('.sc').textContent = 'No pude usar el micrófono.'; } b.textContent = '🎤 Revisar'; b.disabled = false; }
  };
}

/* =============== NIÑOS =============== */
const N = () => ST.nino;
const KK = k => N().k[k] || (N().k[k] = { stars: 0, steps: {} });
function homeKid() {
  document.title = 'Inglés para ' + CFG.kidName;
  const all = allLessons(); if (!all.length) { view.innerHTML = '<div class="wrap"><p>No hay lecciones.</p></div>'; return; }
  const nx = all.find(x => x.k === N().last) || all.find(x => !(N().k[x.k] || {}).stars) || all[0];
  const totalStars = Object.values(N().k).reduce((a, x) => a + (x.stars || 0), 0);
  const hi = `¡Hola, ${CFG.kidName}! Vamos a aprender inglés jugando. Toca una lección para empezar.`;
  view.innerHTML = `
  <section class="khero"><div class="sun"></div><div class="wrap" style="position:relative">
    <h1>¡Hola, ${esc(CFG.kidName)}!</h1><p>Vamos a aprender inglés jugando. Toca una lección para empezar.</p>
    <div class="kstats"><span>⭐ ${totalStars} estrellas</span><span>🏅 ${N().stickers.length} premios</span><span>🔥 ${streak(N())} ${streak(N()) === 1 ? 'día' : 'días'}</span>${sb(hi, 'es', 'Escuchar')}<a class="go" href="#repaso-k" style="background:#fff;color:var(--ink)">🔁 Repasar</a></div>
  </div></section>
  <section><div class="wrap">
    ${KD.map(K => `<div class="path">${K.lecciones.map(l => { const k = kkey(K, l), s = (N().k[k] || {}).stars || 0; return `<a class="kl ${s ? 'done' : ''} ${k === nx.k ? 'cur' : ''}" style="--c:${esc(l.color || K.color)}" href="#${k}"><span class="bub">${esc(l.ico)}</span><b>${esc(l.t)}</b><span>${esc(l.es)}</span><span class="stars">${stars(s)}</span></a>`; }).join('')}</div>`).join('')}
    <div class="album"><h2>Mis premios</h2><p class="note" style="font-size:17px">Gana un premio en cada lección cuando pases el reto final.</p>
      <div class="st">${all.map(x => `<i class="${N().stickers.includes(x.k) ? '' : 'no'}" title="${esc(x.l.t)}">${esc(x.l.ico)}</i>`).join('')}</div></div>
  </div></section>`;
  scrollTo(0, 0);
}
let curK = null, curKL = null, kstep = 'aprende';
const KSTEPS = [['aprende', 'Aprende', 'palabras'], ['cuento', 'Cuento', 'escucha'], ['habla', 'Habla', 'repite conmigo'], ['juega', 'Juega', '3 juegos'], ['reto', 'Reto', 'gana premio']];
function lessonKid(K, l) {
  hush(); stopCine(); if (curKL !== l) kstep = 'aprende'; curK = K; curKL = l; N().last = kkey(K, l); save();
  const c = l.color || K.color;
  view.style.setProperty('--c', c);
  view.innerHTML = `<section class="khead" style="--c:${esc(c)}"><div class="wrap"><a class="back" href="#inicio">← Todas las lecciones</a><h1><i>${esc(l.ico)}</i>${esc(l.t)}</h1><p>${esc(l.es)}</p></div></section>
    <section><div class="wrap" style="--c:${esc(c)}"><div class="ksteps" role="tablist">${KSTEPS.map(s => `<button role="tab" data-ks="${s[0]}" aria-selected="${s[0] === kstep}" class="${(KK(kkey(K, l)).steps || {})[s[0]] ? 'ok' : ''}">${s[1]}<small>${s[2]}</small></button>`).join('')}</div><div id="kp" style="padding-bottom:50px"></div></div></section>`;
  view.querySelector('.ksteps').onclick = e => { const b = e.target.closest('[data-ks]'); if (b) kStep(b.dataset.ks); };
  kStep(kstep); scrollTo(0, 0);
}
function markStep(s) { const k = kkey(curK, curKL); if (!KK(k).steps[s]) { KK(k).steps[s] = 1; addXP(5, '¡Muy bien!'); const b = view.querySelector(`[data-ks=${s}]`); if (b) b.classList.add('ok'); } }
function kStep(s) {
  hush(); stopCine(); kstep = s;
  view.querySelectorAll('[data-ks]').forEach(b => b.setAttribute('aria-selected', b.dataset.ks === s));
  ({ aprende: kAprende, cuento: kCuento, habla: kHabla, juega: kJuega, reto: kReto })[s]();
}
function kAprende() {
  const l = curKL, W = l.w; let i = 0, tok = 0;
  const box = $('#kp');
  const draw = async (auto = true) => {
    const t = ++tok, w = W[i];
    box.innerHTML = `<div class="kbig"><p class="note" style="font-size:18px;margin:0">${i === 0 ? esc(l.intro || '') : 'Escucha y repite en voz alta'}</p><div class="pic">${esc(w[2])}</div><div class="wd">${esc(w[0])}</div><div class="tr">${esc(w[1])}</div>
      <div class="kbtns"><button id="aP" aria-label="Anterior">◀</button><button class="k1" id="aS">🔊 Otra vez</button><button id="aN">${i + 1 < W.length ? 'Siguiente ▶' : '¡Listo! ▶'}</button></div>
      <div class="kdots">${W.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('')}</div></div>`;
    $('#aP').onclick = () => { if (i > 0) { i--; hush(); draw(); } };
    $('#aS').onclick = () => { hush(); speakW(w, ++tok); };
    $('#aN').onclick = () => { hush(); if (i + 1 < W.length) { i++; draw(); } else phrases(); };
    if (auto) { if (i === 0 && l.intro) { await say(l.intro, 'es'); if (t !== tok) return; } speakW(w, t); }
  };
  const speakW = async (w, t) => { await say(w[0], 'en', { rate: .8 }); if (t !== tok) return; await wait(300); await say(w[1], 'es'); if (t !== tok) return; await wait(300); await say(w[0], 'en', { rate: .7 }); };
  const phrases = () => {
    tok++;
    box.innerHTML = `<div class="kbig"><h2 style="font-size:32px">Frases de hoy</h2><p class="note" style="font-size:18px">Toca cada frase para escucharla y repítela.</p><div class="kwords">${(l.f || []).map(f => `<button data-say="${esc(f[0])}" data-lang="en">${SPK}<span>${esc(f[0])}<br><small style="font-size:18px;color:var(--mut);font-weight:600">${esc(f[1])}</small></span></button>`).join('')}</div>
      <div class="kbtns"><button class="k1" id="toC">Ver el cuento ▶</button></div></div>`;
    markStep('aprende');
    $('#toC').onclick = () => kStep('cuento');
  };
  draw();
}
function kCuento() {
  const l = curKL, c = l.cuento;
  $('#kp').innerHTML = `<div id="kc"></div><div class="kbtns"><button class="k1" id="toJ" style="background:var(--c);color:#fff">¡A jugar! ▶</button></div>`;
  cinema($('#kc'), { kid: true, kicker: 'CUENTO', title: c.t, sub: 'Escucha en inglés y luego en español.', set: c.fondo || 'parque', people: c.p.map(p => ({ name: p[0], emoji: p[1] })), lines: c.l, onEnd: () => { markStep('cuento'); say('¡Muy bien! Ahora repite conmigo.', 'es'); } });
  $('#toJ').textContent = '¡Ahora repite conmigo! ▶'; $('#toJ').onclick = () => kStep('habla');
}

function kHabla() {
  const l = curKL, items = shuffle(l.w).slice(0, 5).map(w => ({ en: w[0], es: w[1], pic: w[2] })).concat((l.f || []).slice(0, 1).map(f => ({ en: f[0], es: f[1], pic: l.ico })));
  let i = 0, stars = 0, tries = 0; const box = $('#kp');
  const draw = async (msg) => {
    const it = items[i], mic = canListen();
    box.innerHTML = `<div class="kbig"><p class="note" style="font-size:18px;margin:0">${i + 1} de ${items.length} · ⭐ ${stars}</p><div class="pic">${esc(it.pic)}</div><div class="wd">${esc(it.en)}</div><div class="tr">${esc(it.es)}</div>
      <div class="cheer" id="hC">${msg || ''}</div>
      <div class="kbtns"><button id="hL">🔊 Escuchar</button>${mic ? '<button class="k1" id="hM">🎤 ¡Dilo tú!</button>' : ''}</div>
      ${mic ? '' : '<div class="kbtns recw"></div><div class="kbtns"><button class="k1" id="hY">¡Lo dije! ▶</button></div>'}
      <div class="kbtns"><button id="hS" style="font-size:16px;min-height:48px">Saltar</button></div></div>`;
    const next = async ok => { if (ok) { stars++; } tries = 0; i++; if (i < items.length) draw(); else end(); };
    $('#hL').onclick = () => say(it.en, 'en', { rate: .75 });
    $('#hS').onclick = () => { hush(); next(false); };
    if (box.querySelector('.recw')) recWidget(box.querySelector('.recw'), 'Grábate');
    if ($('#hY')) $('#hY').onclick = () => { cheer($('#hC')); setTimeout(() => next(true), 1200); };
    if ($('#hM')) $('#hM').onclick = async () => {
      const b = $('#hM'); b.textContent = '👂 Te escucho…'; b.disabled = true;
      try {
        const alts = await listen(), r = scoreSpeech(it.en, alts);
        if (r.pct >= .6) { cheer($('#hC')); await wait(1300); next(true); }
        else { tries++; if (tries >= 3) { $('#hC').textContent = '¡Buen intento! Sigamos.'; say('¡Buen intento! Sigamos.', 'es'); await wait(1500); next(false); } else { draw(alts.length ? '¡Casi! Escucha y dilo otra vez.' : 'No te escuché. Habla más fuerte.'); say('¡Casi! Escucha y dilo otra vez.', 'es').then(() => say(it.en, 'en', { rate: .75 })); } }
      } catch (e) { draw('No pude usar el micrófono.'); }
    };
    if (i === 0 && !msg) { await say(mic ? 'Escucha la palabra y luego dila tú. Toca el micrófono.' : 'Escucha la palabra y dila en voz alta. Puedes grabarte.', 'es'); }
    if (!msg) say(it.en, 'en', { rate: .8 });
  };
  const end = () => {
    markStep('habla');
    box.innerHTML = `<div class="kbig"><div class="sticker">🗣️</div><h2 style="font-size:34px">¡Hablaste en inglés!</h2><p style="font-size:22px">⭐ ${stars} de ${items.length}</p><div class="kbtns"><button id="hA">Otra vez</button><button class="k1" id="hJ">¡A jugar! ▶</button></div></div>`;
    say('¡Muy bien! Hablaste en inglés.', 'es');
    $('#hA').onclick = kHabla; $('#hJ').onclick = () => kStep('juega');
  };
  draw();
}

function kJuega() {
  $('#kp').innerHTML = `<div class="kbig"><h2 style="font-size:32px">Elige un juego</h2><div class="kwords"><button data-kg="toca">👂 Escucha y toca</button><button data-kg="memo">🃏 Memorama</button><button data-kg="burb">🫧 Revienta la burbuja</button></div></div><div id="kg"></div>`;
  say('Elige un juego', 'es');
  $('#kp .kwords').onclick = e => { const b = e.target.closest('[data-kg]'); if (!b) return; hush(); ({ toca: kToca, memo: kMemo, burb: kBurb })[b.dataset.kg](); $('#kg').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
const CHEERS = ['Great job!', 'Excellent!', 'Super!', 'Well done!', 'Awesome!'];
function cheer(el) { const c = CHEERS[Math.random() * CHEERS.length | 0]; el.textContent = c + ' 🎉'; say(c, 'en'); }
function kDone(msg, again) {
  markStep('juega');
  $('#kg').innerHTML = `<div class="kbig" style="margin-top:16px"><div class="sticker">🏆</div><h2 style="font-size:34px">${esc(msg)}</h2><div class="kbtns"><button class="k1" id="kA">Jugar otra vez</button><button id="kR">Ir al reto ▶</button></div></div>`;
  say('¡Lo lograste! ' + msg, 'es');
  $('#kA').onclick = again; $('#kR').onclick = () => kStep('reto');
}
function kToca() {
  const W = curKL.w, rounds = shuffle(W).slice(0, 6); let r = 0, ok = 0, lock = false;
  const box = $('#kg');
  const show = async () => {
    const w = rounds[r], opts = shuffle([w, ...shuffle(W.filter(x => x !== w)).slice(0, 3)]); lock = false;
    box.innerHTML = `<div class="kbig" style="margin-top:16px"><p class="note" style="font-size:18px;margin:0">Ronda ${r + 1} de ${rounds.length}</p><h2 style="font-size:30px">Escucha y toca el dibujo</h2><div class="kbtns" style="margin-top:6px"><button class="k1" id="tS">🔊 Escuchar</button></div><div class="kgrid">${opts.map(o => `<button data-w="${esc(o[0])}" aria-label="${esc(o[1])}">${esc(o[2])}</button>`).join('')}</div><div class="cheer" id="tC"></div></div>`;
    $('#tS').onclick = () => say(w[0], 'en', { rate: .75 });
    box.querySelector('.kgrid').onclick = async e => {
      const b = e.target.closest('button'); if (!b || lock) return;
      if (b.dataset.w === w[0]) { lock = true; b.classList.add('ok'); ok++; cheer($('#tC')); await wait(1300); r++; if (r < rounds.length) show(); else kDone(`Acertaste ${ok} de ${rounds.length}`, kToca); }
      else { b.classList.add('no'); $('#tC').textContent = 'Intenta otra vez'; say('Intenta otra vez', 'es').then(() => say(w[0], 'en', { rate: .75 })); setTimeout(() => b.classList.remove('no'), 400); }
    };
    if (r === 0) { await say('Escucha la palabra y toca el dibujo correcto.', 'es'); }
    say(w[0], 'en', { rate: .8 });
  };
  show();
}
function kMemo() {
  const pick = shuffle(curKL.w).slice(0, 4), cards = shuffle(pick.flatMap((w, i) => [{ i, t: w[2], pic: 1, w }, { i, t: w[0], pic: 0, w }]));
  let open = [], got = 0, lock = false;
  $('#kg').innerHTML = `<div class="kbig" style="margin-top:16px"><h2 style="font-size:30px">Memorama</h2><p class="note" style="font-size:18px">Junta cada dibujo con su palabra.</p><div class="kmem">${cards.map((c, j) => `<button class="${c.pic ? 'pic' : ''}" data-j="${j}" aria-label="Carta">${esc(c.t)}</button>`).join('')}</div><div class="cheer" id="mC"></div></div>`;
  say('Junta cada dibujo con su palabra.', 'es');
  $('#kg .kmem').onclick = e => {
    const b = e.target.closest('button'); if (!b || lock || b.classList.contains('open') || b.classList.contains('ok')) return;
    const c = cards[b.dataset.j]; b.classList.add('open'); say(c.w[0], 'en', { rate: .85 }); open.push(b); if (open.length < 2) return;
    const [x, y] = open.map(o => cards[o.dataset.j]);
    if (x.i === y.i && x.pic !== y.pic) { open.forEach(o => { o.classList.remove('open'); o.classList.add('ok'); }); open = []; got++; cheer($('#mC')); if (got === 4) setTimeout(() => kDone('¡Encontraste todas las parejas!', kMemo), 1200); }
    else { lock = true; setTimeout(() => { open.forEach(o => o.classList.remove('open')); open = []; lock = false; }, 1000); }
  };
}
function kBurb() {
  const W = curKL.w, rounds = shuffle(W).slice(0, 5); let r = 0, iv = null;
  const box = $('#kg');
  const show = () => {
    const w = rounds[r]; clearInterval(iv);
    box.innerHTML = `<div class="kbig" style="margin-top:16px"><p class="note" style="font-size:18px;margin:0">Ronda ${r + 1} de ${rounds.length}</p><h2 style="font-size:30px">Revienta la burbuja que dice</h2><div style="font-size:90px;line-height:1">${esc(w[2])}</div><div class="bubbles" id="bb"></div><div class="cheer" id="bC"></div></div>`;
    say('Revienta la burbuja que dice el nombre del dibujo', 'es');
    const area = $('#bb'); let n = 0;
    const spawn = () => {
      if (!document.body.contains(area)) { clearInterval(iv); return; }
      const opt = n % 3 === 0 ? w : W[Math.random() * W.length | 0]; n++;
      const b = document.createElement('button'); b.className = 'bb'; b.textContent = opt[0]; b.dataset.w = opt[0];
      b.style.left = (5 + Math.random() * 70) + '%'; b.style.animationDuration = (6 + Math.random() * 3) + 's';
      b.addEventListener('animationend', ev => { if (ev.animationName === 'rise') b.remove(); });
      area.appendChild(b);
    };
    spawn(); iv = setInterval(spawn, 1100);
    area.onclick = async e => {
      const b = e.target.closest('.bb'); if (!b) return;
      say(b.dataset.w, 'en', { rate: .85 });
      if (b.dataset.w === w[0]) { b.classList.add('pop'); clearInterval(iv); cheer($('#bC')); await wait(1300); r++; if (r < rounds.length) show(); else kDone('¡Reventaste todas!', kBurb); }
      else { $('#bC').textContent = 'Esa no. ¡Busca otra!'; b.classList.add('pop'); }
    };
  };
  show();
}
function kReto() {
  const l = curKL, W = l.w, k = kkey(curK, l), qs = shuffle(W).slice(0, 6); let i = 0, ok = 0, lock = false;
  const box = $('#kp');
  const draw = async () => {
    const w = qs[i], typeA = i % 2 === 0; lock = false;
    if (typeA) {
      const opts = shuffle([w, ...shuffle(W.filter(x => x !== w)).slice(0, 3)]);
      box.innerHTML = `<div class="kbig"><p class="note" style="font-size:18px;margin:0">Pregunta ${i + 1} de ${qs.length}</p><h2 style="font-size:30px">¿Cuál es? Escucha y toca</h2><div class="kbtns" style="margin-top:6px"><button class="k1" id="rS">🔊 Escuchar</button></div><div class="kgrid">${opts.map(o => `<button data-w="${esc(o[0])}">${esc(o[2])}</button>`).join('')}</div><div class="cheer" id="rC"></div></div>`;
      $('#rS').onclick = () => say(w[0], 'en', { rate: .75 });
      say(w[0], 'en', { rate: .8 });
      box.querySelector('.kgrid').onclick = e => answer(e.target.closest('button'), w);
    } else {
      const opts = shuffle([w, ...shuffle(W.filter(x => x !== w)).slice(0, 2)]);
      box.innerHTML = `<div class="kbig"><p class="note" style="font-size:18px;margin:0">Pregunta ${i + 1} de ${qs.length}</p><h2 style="font-size:30px">¿Cómo se dice en inglés?</h2><div class="pic">${esc(w[2])}</div><div class="kwords">${opts.map(o => `<button data-w="${esc(o[0])}">${esc(o[0])}</button>`).join('')}</div><div class="cheer" id="rC"></div></div>`;
      if (i === 1) say('¿Cómo se dice en inglés?', 'es');
      box.querySelector('.kwords').onclick = e => answer(e.target.closest('button'), w);
    }
  };
  const answer = async (b, w) => {
    if (!b || lock) return; lock = true;
    const right = b.dataset.w === w[0];
    box.querySelectorAll('[data-w]').forEach(x => { if (x.dataset.w === w[0]) x.classList.add('ok'); });
    if (right) { ok++; cheer($('#rC')); } else { b.classList.add('no'); $('#rC').textContent = 'Era: ' + w[0]; await say('Era', 'es'); await say(w[0], 'en', { rate: .8 }); }
    await wait(right ? 1300 : 900); i++; if (i < qs.length) draw(); else end();
  };
  const end = () => {
    const st = ok >= 6 ? 3 : ok >= 4 ? 2 : ok >= 3 ? 1 : 0, first = st > 0 && !N().stickers.includes(k);
    KK(k).stars = Math.max(KK(k).stars || 0, st); if (st) { KK(k).steps.reto = 1; if (first) N().stickers.push(k); }
    addXP(ok * 3 + (first ? 10 : 0), st ? '¡Reto superado!' : '');
    const all = allLessons(), j = all.findIndex(x => x.l === l), nx = all[j + 1];
    box.innerHTML = `<div class="kbig">${st ? `<div class="sticker">${esc(l.ico)}</div><h2 style="font-size:36px">${first ? '¡Ganaste un premio nuevo!' : '¡Muy bien!'}</h2>` : `<div class="sticker">💪</div><h2 style="font-size:36px">¡Casi! Inténtalo otra vez</h2>`}
      <div class="bigstars">${stars(st)}</div><p style="font-size:22px">Acertaste ${ok} de ${qs.length}</p>
      <div class="kbtns"><button id="rA">Repetir reto</button>${st && nx ? `<a class="go" style="font-size:20px;min-height:60px;border-radius:20px" href="#${nx.k}">Siguiente lección ${esc(nx.l.ico)} ▶</a>` : `<button class="k1" id="rL">Repasar palabras</button>`}</div></div>`;
    say(st ? (first ? '¡Ganaste un premio nuevo! ¡Felicidades!' : '¡Muy bien!') : '¡Casi! Inténtalo otra vez.', 'es');
    $('#rA').onclick = kReto; const rl = $('#rL'); if (rl) rl.onclick = () => kStep('aprende');
  };
  (async () => { await say('Reto final. Contesta bien para ganar tu premio.', 'es'); })();
  draw();
}


/* =============== REPASO A MI MEDIDA (adultos) =============== */
const RMODOS = [['mix', 'Todo mezclado'], ['libro', 'Ejercicios tipo libro'], ['examen', 'Examen de gramática'], ['voc', 'Vocabulario'], ['oye', 'Escucha y elige'], ['ord', 'Ordena la oración'], ['arma', 'Escucha y arma (conversación)'], ['rush', 'Contrarreloj']];
const seen = k => { const x = ST.adulto.u[k]; return !!(x && (x.video || x.lesson || x.stars || x.conv)); };
const weak = k => seen(k) && ((ST.adulto.u[k] || {}).stars || 0) <= 1;
function repaso() {
  hush(); stopCine(); curU = null; document.title = 'Repaso a mi medida · Inglés';
  const R = CFG.rep; const sel = new Set(R.sel.filter(k => allUnits().some(x => x.k === k)));
  view.style.setProperty('--lv', '#ff6b4a');
  view.innerHTML = `<section class="uhead"><div class="wrap" style="padding-bottom:20px"><a class="back" href="#inicio">← Todas las unidades</a><h1>Repaso a mi medida</h1><p class="sub">Elige las unidades que quieras, de cualquier nivel, y cómo practicarlas.</p></div></section>
  <section class="pane"><div class="wrap">
    <div class="card"><h2 style="font-size:24px">1. ¿Qué quieres repasar?</h2>
      <div class="next" style="margin-top:6px">${LV.map(L => `<button data-q="lv${L.nivel}">Todo el ${esc(L.titulo.toLowerCase())}</button>`).join('')}<button data-q="seen">Lo que ya vi</button><button data-q="weak">Mis puntos débiles</button><button data-q="none">Quitar todo</button></div>
      ${LV.map(L => `<h3 style="margin:18px 0 8px">${esc(L.titulo)}</h3><div class="pick">${L.unidades.map(u => { const k = key(L, u); return `<button data-k="${k}" aria-pressed="${sel.has(k)}"><b>${u.n}</b> ${esc(u.t)}${weak(k) ? ' <i>repasar</i>' : ''}</button>`; }).join('')}</div>`).join('')}
    </div>
    <div class="card" style="margin-top:16px"><h2 style="font-size:24px">2. ¿Cómo quieres practicar?</h2><div class="pick">${RMODOS.map(m => `<button data-m="${m[0]}" aria-pressed="${R.modo === m[0]}">${m[1]}</button>`).join('')}</div>
      <h2 style="font-size:24px;margin-top:18px">3. ¿Cuántas preguntas?</h2><div class="pick">${[10, 20, 30].map(n => `<button data-n="${n}" aria-pressed="${R.n === n}">${n}</button>`).join('')}</div>
      <div class="next" style="align-items:center"><button class="pri" id="rGo" style="font-size:18px;padding:12px 26px">Empezar repaso →</button><span id="rCnt" class="note"></span></div></div>
    <div id="rx"></div>
  </div></section>`;
  const sync = () => { R.sel = [...sel]; saveCfg(); view.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', sel.has(b.dataset.k))); $('#rCnt').textContent = sel.size ? `${sel.size} ${sel.size === 1 ? 'unidad seleccionada' : 'unidades seleccionadas'}` : 'Elige al menos una unidad'; $('#rGo').disabled = !sel.size; view.querySelectorAll('[data-n]').forEach(b => { b.disabled = R.modo === 'rush'; }); };
  view.querySelector('.pane').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) { sel.has(b.dataset.k) ? sel.delete(b.dataset.k) : sel.add(b.dataset.k); }
    else if (b.dataset.q) { const q = b.dataset.q; if (q === 'none') sel.clear(); else { const add = allUnits().filter(x => q === 'seen' ? seen(x.k) : q === 'weak' ? weak(x.k) : 'lv' + x.L.nivel === q).map(x => x.k); if (!add.length) toast(q === 'weak' ? '¡No tienes puntos débiles por ahora!' : 'Todavía no has visto unidades'); add.forEach(k => sel.add(k)); } }
    else if (b.dataset.m) { R.modo = b.dataset.m; view.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (b.dataset.n) { R.n = +b.dataset.n; view.querySelectorAll('[data-n]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else return;
    sync();
  };
  $('#rGo').onclick = () => startRepaso([...sel]);
  sync(); scrollTo(0, 0);
}
function repItems(keys, modo) {
  const by = keys.map(k => allUnits().find(x => x.k === k)).filter(Boolean).map(({ L, u, k }) => {
    const tag = `${L.titulo} · U${u.n} ${u.t}`, it = [], V = u.v;
    const want = t => modo === 'mix' || modo === t;
    if (want('examen')) u.q.forEach(q => it.push({ t: 'mc', k, tag, q: q[0], o: q[1], a: q[2], why: q[3] || '' }));
    if (want('voc')) V.forEach(v => it.push({ t: 'voc', k, tag, v, pool: V }));
    if (want('oye')) V.forEach(v => it.push({ t: 'oye', k, tag, v, pool: V }));
    if (want('ord')) (u.s || []).concat((u.g.e || []).filter(e => e[0].split(' ').length <= 9)).forEach(s => it.push({ t: 'ord', k, tag, en: s[0].replace(/[.?!]$/, ''), es: s[1] }));
    if (want('libro') && u.clase) u.clase.ejercicios.filter(e => ['verbo', 'pista', 'error'].includes(e.tipo)).forEach(e => e.items.forEach(x => it.push({ t: 'libro', k, tag, tipo: e.tipo, x })));
    if (want('arma')) { const D = [u.d, ...(u.dx || [])], pool = wordPool(D); D.forEach(d => d.l.filter(l => l[1].split(/\s+/).length <= 10).forEach(l => it.push({ t: 'arma', k, tag, en: l[1], es: l[2], pool }))); }
    return shuffle(it);
  }).filter(a => a.length);
  const out = []; let r = 0; while (by.some(a => a.length)) { const a = by[r % by.length]; if (a.length) out.push(a.pop()); r++; }
  return out;
}
function startRepaso(keys) {
  const R = CFG.rep, box = $('#rx');
  if (R.modo === 'rush') { const pool = keys.map(k => allUnits().find(x => x.k === k)).filter(Boolean).flatMap(x => x.u.v); rushOn(box, pool, sc => { addXP(sc, 'Contrarreloj'); }); box.scrollIntoView({ behavior: 'smooth' }); return; }
  const items = shuffle(repItems(keys, R.modo).slice(0, Math.max(R.n * 3, 30))).slice(0, R.n);
  if (!items.length) { toast('Esas unidades no tienen ese tipo de práctica'); return; }
  const res = {}; let i = 0, ok = 0;
  const draw = () => {
    const it = items[i];
    box.innerHTML = `<div class="arena"><div class="qhead"><span>Pregunta ${i + 1} de ${items.length} · ${esc(it.tag)}</span><span>Aciertos: ${ok}</span></div><div class="qbar"><i style="width:${i / items.length * 100}%"></i></div><div id="it"></div><div class="next"><button class="pri" id="iN" hidden>${i + 1 < items.length ? 'Siguiente →' : 'Ver resultado'}</button></div></div>`;
    const done = good => { res[it.k] = res[it.k] || { ok: 0, n: 0, tag: it.tag }; res[it.k].n++; if (good) { res[it.k].ok++; ok++; } const n = $('#iN'); n.hidden = false; n.focus(); };
    renderItem($('#it'), it, done);
    $('#iN').onclick = () => { hush(); i++; if (i < items.length) draw(); else end(); };
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const end = () => {
    addXP(ok * 3, 'Repaso');
    const rows = Object.entries(res).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
    box.innerHTML = `<div class="arena"><div class="res"><h3>Repaso terminado</h3><div class="score">${ok} / ${items.length}</div></div>
      <h3>Cómo te fue por unidad</h3><div class="lst">${rows.map(([k, r]) => `<div><span>${esc(r.tag)} · <b>${r.ok} de ${r.n}</b></span>${r.ok < r.n ? `<a class="go" style="min-height:40px;padding:6px 14px" href="#${k}">Repasar</a>` : '<span class="stars">✓</span>'}</div>`).join('')}</div>
      <div class="next" style="justify-content:center"><button class="pri" id="rA">Repetir este repaso</button><button id="rB">Cambiar selección</button></div></div>`;
    $('#rA').onclick = () => startRepaso(keys); $('#rB').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
  };
  draw();
}
function renderItem(box, it, done) {
  const opts = (right, wrong) => shuffle([right, ...shuffle(wrong.filter(x => x !== right)).slice(0, 3)]);
  if (it.t === 'mc') {
    const o = shuffle(it.o.map((t, j) => ({ t, ok: j === it.a })));
    box.innerHTML = `<p class="qq">${esc(it.q)}</p><div class="opts">${o.map((x, j) => `<button data-j="${j}">${esc(x.t)}</button>`).join('')}</div><p class="fb"></p>`;
    box.querySelector('.opts').onclick = e => { const b = e.target.closest('button'); if (!b || box.querySelector('.ok')) return; const x = o[b.dataset.j]; box.querySelectorAll('.opts button').forEach((y, j) => { if (o[j].ok) y.classList.add('ok'); }); if (!x.ok) b.classList.add('no'); const f = box.querySelector('.fb'); f.className = 'fb ' + (x.ok ? 'ok' : 'no'); f.textContent = (x.ok ? '¡Correcto! ' : 'Casi. ') + it.why; done(x.ok); };
  } else if (it.t === 'voc' || it.t === 'oye') {
    const o = opts(it.v[1], it.pool.map(v => v[1])), oye = it.t === 'oye';
    box.innerHTML = `${oye ? `<div style="text-align:center"><button class="spk" id="vP" style="font-size:18px;padding:14px 26px">${SPK}Escuchar</button></div><div class="big">?</div>` : `<p class="note" style="margin:0">¿Qué significa?</p><div class="big" style="display:flex;justify-content:center;gap:10px;align-items:center">${esc(it.v[0])} ${sb(it.v[0], 'en')}</div>`}<div class="opts">${o.map(x => `<button data-e="${esc(x)}">${esc(x)}</button>`).join('')}</div><p class="fb"></p>`;
    if (oye) { $('#vP').onclick = () => say(it.v[0], 'en', { rate: .8 }); say(it.v[0], 'en', { rate: .85 }); }
    box.querySelector('.opts').onclick = e => { const b = e.target.closest('button'); if (!b || box.querySelector('.ok')) return; const good = b.dataset.e === it.v[1]; box.querySelectorAll('.opts button').forEach(y => { if (y.dataset.e === it.v[1]) y.classList.add('ok'); }); if (!good) b.classList.add('no'); if (oye) box.querySelector('.big').textContent = it.v[0]; const f = box.querySelector('.fb'); f.className = 'fb ' + (good ? 'ok' : 'no'); f.textContent = (good ? '¡Bien! ' : 'Era: ') + it.v[0] + ' = ' + it.v[1]; done(good); };
  } else if (it.t === 'ord') {
    buildLine(box, it.en, { es: it.es, extra: [], nExtra: 0, onDone: done });
  } else if (it.t === 'libro') {
    EX[it.tipo](box, it.x, (g, n) => done(n === undefined ? g : g === n));
  } else if (it.t === 'arma') {
    buildLine(box, it.en, { play: true, es: it.es, extra: shuffle(it.pool), onDone: done });
  }
}
function rushOn(box, pool, onEnd) {
  let left = 60, score = 0, w = null;
  box.innerHTML = `<div class="arena"><div class="ahead"><span>Contrarreloj</span><span id="kInfo">Puntos: 0</span></div><div class="timer"><i id="kT" style="width:100%"></i></div><div class="big" id="kW"></div><div class="opts" id="kO"></div><p class="note">Un error quita 3 segundos.</p></div>`;
  const a = box.firstElementChild;
  const next = () => { w = pool[Math.random() * pool.length | 0]; const o = shuffle([w, ...shuffle(pool.filter(v => v[1] !== w[1])).slice(0, 3)]); a.querySelector('#kW').textContent = w[0]; a.querySelector('#kO').innerHTML = o.map(x => `<button data-e="${esc(x[1])}">${esc(x[1])}</button>`).join(''); };
  a.querySelector('#kO').onclick = e => { const b = e.target.closest('button'); if (!b || left <= 0) return; if (b.dataset.e === w[1]) { score++; b.classList.add('ok'); } else { b.classList.add('no'); left = Math.max(1, left - 3); } a.querySelector('#kInfo').textContent = 'Puntos: ' + score; setTimeout(next, 250); };
  next();
  const iv = setInterval(() => { if (!document.body.contains(a)) { clearInterval(iv); return; } left--; a.querySelector('#kT').style.width = (left / 60 * 100) + '%'; if (left <= 0) { clearInterval(iv); onEnd(score); a.innerHTML = `<div class="res"><h3>¡Se acabó el tiempo!</h3><div class="score">${score} palabras</div><div class="next" style="justify-content:center"><button class="pri" id="kA">Otra vez</button></div></div>`; a.querySelector('#kA').onclick = () => rushOn(box, pool, onEnd); } }, 1000);
}

/* =============== REPASO NIÑOS =============== */
function repasoKid() {
  hush(); stopCine(); curKL = null; document.title = 'Repasar · Inglés';
  const sel = new Set(CFG.repK.filter(k => allLessons().some(x => x.k === k)));
  view.style.setProperty('--c', '#3a5bff');
  view.innerHTML = `<section class="khead" style="--c:#3a5bff"><div class="wrap"><a class="back" href="#inicio">← Todas las lecciones</a><h1><i>🔁</i>Repasar</h1><p>Toca las lecciones que quieres repasar.</p></div></section>
  <section><div class="wrap" style="--c:#3a5bff;padding:20px 0 50px">
    <div class="kbtns" style="justify-content:flex-start;margin-top:0"><button id="kAll">Todas las que ya vi</button><button id="kNone">Quitar todo</button></div>
    <div class="path" style="margin:16px 0">${allLessons().map(x => `<button class="kl ${sel.has(x.k) ? 'done' : ''}" style="--c:${esc(x.l.color || x.K.color)}" data-k="${x.k}" aria-pressed="${sel.has(x.k)}"><span class="bub">${esc(x.l.ico)}</span><b>${esc(x.l.t)}</b><span>${esc(x.l.es)}</span></button>`).join('')}</div>
    <div class="kbtns"><button class="k1" id="kGo" style="font-size:22px">¡A repasar! ▶</button></div><div id="kx"></div></div></section>`;
  const upd = () => { CFG.repK = [...sel]; saveCfg(); view.querySelectorAll('[data-k]').forEach(b => { const on = sel.has(b.dataset.k); b.classList.toggle('done', on); b.setAttribute('aria-pressed', on); }); $('#kGo').disabled = !sel.size; };
  view.querySelector('.path').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; sel.has(b.dataset.k) ? sel.delete(b.dataset.k) : sel.add(b.dataset.k); upd(); };
  $('#kAll').onclick = () => { const s = allLessons().filter(x => Object.keys((N().k[x.k] || {}).steps || {}).length).map(x => x.k); if (!s.length) { toast('Todavía no has visto lecciones'); say('Todavía no has visto lecciones', 'es'); } s.forEach(k => sel.add(k)); upd(); };
  $('#kNone').onclick = () => { sel.clear(); upd(); };
  $('#kGo').onclick = () => { const words = allLessons().filter(x => sel.has(x.k)).flatMap(x => x.l.w); kMixQuiz($('#kx'), words, 10, ok => { addXP(ok * 2, '¡Buen repaso!'); }); $('#kx').scrollIntoView({ behavior: 'smooth' }); };
  upd(); say('Toca las lecciones que quieres repasar.', 'es'); scrollTo(0, 0);
}
function kMixQuiz(box, W, n, onEnd) {
  const qs = shuffle(W).slice(0, n); let i = 0, ok = 0, lock = false;
  const draw = () => {
    const w = qs[i], A = i % 2 === 0; lock = false;
    if (A) { const o = shuffle([w, ...shuffle(W.filter(x => x[0] !== w[0])).slice(0, 3)]); box.innerHTML = `<div class="kbig" style="margin-top:16px"><p class="note" style="font-size:18px;margin:0">${i + 1} de ${qs.length} · ⭐ ${ok}</p><h2 style="font-size:28px">Escucha y toca</h2><div class="kbtns" style="margin-top:6px"><button class="k1" id="mS">🔊 Escuchar</button></div><div class="kgrid">${o.map(x => `<button data-w="${esc(x[0])}">${esc(x[2])}</button>`).join('')}</div><div class="cheer" id="mC"></div></div>`; $('#mS').onclick = () => say(w[0], 'en', { rate: .75 }); say(w[0], 'en', { rate: .8 }); box.querySelector('.kgrid').onclick = e => ans(e.target.closest('button'), w); }
    else { const o = shuffle([w, ...shuffle(W.filter(x => x[0] !== w[0])).slice(0, 2)]); box.innerHTML = `<div class="kbig" style="margin-top:16px"><p class="note" style="font-size:18px;margin:0">${i + 1} de ${qs.length} · ⭐ ${ok}</p><h2 style="font-size:28px">¿Cómo se dice?</h2><div class="pic">${esc(w[2])}</div><div class="kwords">${o.map(x => `<button data-w="${esc(x[0])}">${esc(x[0])}</button>`).join('')}</div><div class="cheer" id="mC"></div></div>`; box.querySelector('.kwords').onclick = e => ans(e.target.closest('button'), w); }
  };
  const ans = async (b, w) => { if (!b || lock) return; lock = true; const good = b.dataset.w === w[0]; box.querySelectorAll('[data-w]').forEach(x => { if (x.dataset.w === w[0]) x.classList.add('ok'); }); if (good) { ok++; cheer($('#mC')); } else { b.classList.add('no'); $('#mC').textContent = 'Era: ' + w[0]; await say(w[0], 'en', { rate: .8 }); } await wait(good ? 1200 : 700); i++; if (i < qs.length) draw(); else { onEnd(ok); box.innerHTML = `<div class="kbig" style="margin-top:16px"><div class="sticker">🏆</div><h2 style="font-size:34px">¡${ok} de ${qs.length}!</h2><div class="kbtns"><button class="k1" id="mA">Otra vez</button></div></div>`; say('¡Muy bien! Acertaste ' + ok + ' de ' + qs.length, 'es'); $('#mA').onclick = () => kMixQuiz(box, W, n, onEnd); } };
  draw();
}

/* =============== AJUSTES =============== */
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
function settings() {
  const [, stTxt] = Sync.state(), u = Sync.user, imp = ls.get('ingles-importados', []);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#sheet').hidden = false;
  $('#sheet').innerHTML = `<div class="sh" role="dialog" aria-modal="true" aria-label="Ajustes">
    <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Ajustes</h2><button id="shX" aria-label="Cerrar">✕</button></div>
    <section><h3>¿Quién va a estudiar?</h3><div class="seg"><button data-m="adulto" aria-pressed="${MODO === 'adulto'}">Adultos (15+)</button><button data-m="nino" aria-pressed="${MODO === 'nino'}">Niños (6+)</button></div>
      <p style="margin-top:10px">Nombre en el modo niños</p><div class="row"><input type="text" id="kName" value="${esc(CFG.kidName)}" maxlength="20" aria-label="Nombre del niño"><button id="kNameS">Guardar</button></div></section>
    <section><h3>Cuenta y avance</h3><p>${esc(stTxt)}</p>
      ${!Sync.ok() ? '<p>Falta poner la configuración de Firebase en <b>js/firebase-config.js</b>.</p>' : u ? `<div class="row"><span>${esc(u.email || '')}</span><button id="out">Cerrar sesión</button><button id="syncNow">Sincronizar ahora</button></div>` : `<button class="pri" id="in">Iniciar sesión con Google</button>`}</section>
    <section><h3>Datos del celular</h3>
      <p>${Net.canDetect() ? 'Este celular sí avisa si estás en wifi o con datos.' : 'Este dispositivo no avisa si es wifi o datos (pasa en iPhone). Usa “Modo sin datos” cuando salgas de casa, o en el iPhone ve a Ajustes → Datos celulares y apaga Safari.'}</p>
      <label class="tg"><input type="checkbox" id="sw1" ${CFG.soloWifi ? 'checked' : ''}><span><b>Usar internet solo con wifi</b><br><small>Con datos del celular la app funciona igual, pero no sincroniza ni usa el micrófono que revisa tu voz.</small></span></label>
      <label class="tg"><input type="checkbox" id="sw2" ${CFG.sinDatos ? 'checked' : ''}><span><b>Modo sin datos</b><br><small>La app no usa internet para nada hasta que lo apagues. Ideal para iPhone cuando sales de casa.</small></span></label>
      <p style="margin-top:8px"><b>Ahora:</b> ${({ on: 'conectado, usando internet', pausa: 'internet en pausa', off: 'sin internet' })[Net.kind()]}${Net.conn && Net.conn.type ? ` (${({ wifi: 'wifi', cellular: 'datos del celular', ethernet: 'cable', none: 'sin conexión' })[Net.conn.type] || Net.conn.type})` : ''}</p></section>
    <section><h3>Voz</h3><p>Usa la voz de tu dispositivo y funciona sin internet. Si se oye rara, prueba otra.</p>
      <label>Velocidad <input type="range" id="vr" min="0.7" max="1.2" step="0.05" value="${CFG.rate}"></label>
      <div class="row" style="margin-top:8px"><select id="vsel" style="min-height:44px;border-radius:12px;border:2px solid var(--line);background:var(--card);max-width:100%">${VO.en.map(v => `<option ${v.name === (VO.en[0] || {}).name ? 'selected' : ''}>${esc(v.name)}</option>`).join('') || '<option>Voz del sistema</option>'}</select><button id="vt">Probar</button></div></section>
    <section><h3>Niveles</h3><p>Cuando tengas el archivo de un nivel nuevo (.json), impórtalo aquí. Se guarda en este dispositivo y en tu cuenta.</p>
      <label class="go" style="cursor:pointer">Importar nivel<input type="file" id="imp" accept=".json,application/json" hidden></label>
      <div class="lst">${imp.map(j => `<div><span>${esc(j.titulo || j.id)} · ${j.modo === 'nino' ? 'niños' : 'adultos'}</span><button data-del="${esc(j.id)}">Quitar</button></div>`).join('')}</div></section>
    <section><h3>Instalar la app</h3>${standalone ? '<p>Ya estás usando la app instalada.</p>' : installEvt ? '<button class="pri" id="inst">Instalar en este dispositivo</button>' : ios ? '<p>En iPhone: abre esta página en Safari, toca el botón Compartir y elige <b>Agregar a pantalla de inicio</b>.</p>' : '<p>En Chrome o Edge: abre el menú ⋮ y elige <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</p>'}</section>
    <p class="note">Versión ${APP_VERSION}</p></div>`;
  const q = s => $('#sheet').querySelector(s);
  q('#shX').onclick = closeSheet;
  $('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };
  $('#sheet .seg').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { setModo(b.dataset.m); settings(); } };
  q('#kNameS').onclick = () => { CFG.kidName = q('#kName').value.trim() || 'Alexito'; saveCfg(); toast('Nombre guardado'); if (MODO === 'nino') route(); };
  if (q('#in')) q('#in').onclick = () => Sync.login();
  if (q('#out')) q('#out').onclick = () => Sync.logout();
  if (q('#syncNow')) q('#syncNow').onclick = async () => { if (!Net.ok()) { toast('Conéctate a wifi para sincronizar'); return; } await Sync.pull(); await Sync.push(); toast('Avance sincronizado'); };
  q('#sw1').onchange = e => { CFG.soloWifi = e.target.checked; saveCfg(); Net.apply(); settings(); };
  q('#sw2').onchange = e => { CFG.sinDatos = e.target.checked; saveCfg(); Net.apply(); settings(); };
  q('#vr').oninput = e => { CFG.rate = +e.target.value; saveCfg(); };
  q('#vsel').onchange = e => { CFG.voz = e.target.value; saveCfg(); pickVoices(); };
  q('#vt').onclick = () => say('Hello! Welcome to your English class.', 'en');
  q('#imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); const err = validLevel(j); if (err) { toast('Archivo no válido: ' + err); return; }
      const list = ls.get('ingles-importados', []).filter(x => x.id !== j.id); list.push(j); ls.set('ingles-importados', list); Sync.pushLevel(j);
      await loadData(); toast('Nivel importado: ' + (j.titulo || j.id)); settings(); route(); }
    catch (x) { toast('No se pudo leer el archivo'); }
  };
  $('#sheet .lst').onclick = async e => { const b = e.target.closest('[data-del]'); if (!b) return; const id = b.dataset.del; ls.set('ingles-importados', ls.get('ingles-importados', []).filter(x => x.id !== id)); Sync.dropLevel(id); await loadData(); settings(); route(); };
  if (q('#inst')) q('#inst').onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; settings(); };
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }
function setModo(m) { MODO = m === 'nino' ? 'nino' : 'adulto'; ls.set('ingles-modo', MODO); bar(); location.hash = '#inicio'; route(); }

/* =============== RUTAS =============== */
function route() {
  hush(); stopCine();
  if (!LV.length && !KD.length) return;
  const h = location.hash.slice(1); let m;
  if ((m = h.match(/^n(\d+)-u(\d+)$/))) { const L = LV.find(l => l.nivel == m[1]), u = L && L.unidades.find(x => x.n == m[2]); if (u) { if (MODO !== 'adulto') { MODO = 'adulto'; ls.set('ingles-modo', MODO); bar(); } return unit(L, u); } }
  if ((m = h.match(/^repaso-n(\d+)$/))) { const L = LV.find(l => l.nivel == m[1]); if (L) return mixed(L); }
  if (h === 'repaso') { if (MODO !== 'adulto') { MODO = 'adulto'; ls.set('ingles-modo', MODO); bar(); } return repaso(); }
  if (h === 'repaso-k') { if (MODO !== 'nino') { MODO = 'nino'; ls.set('ingles-modo', MODO); bar(); } return repasoKid(); }
  if ((m = h.match(/^k(\d+)-(\d+)$/))) { const K = KD.find(k => k.nivel == m[1]), l = K && K.lecciones.find(x => x.n == m[2]); if (l) { if (MODO !== 'nino') { MODO = 'nino'; ls.set('ingles-modo', MODO); bar(); } return lessonKid(K, l); } }
  curU = null; curKL = null;
  MODO === 'nino' ? homeKid() : homeAdult();
}
addEventListener('hashchange', route);
$('#modoBtn').onclick = () => setModo(MODO === 'nino' ? 'adulto' : 'nino');
$('#gearBtn').onclick = settings;
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

/* =============== APP INSTALABLE =============== */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    window.__swReg = reg; Net.apply();
    const ask = w => { $('#upd').hidden = false; $('#updBtn').onclick = () => w.postMessage('actualizar'); };
    if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); });
  }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.ready.then(() => Net.apply()).catch(() => {});
}

/* =============== ARRANQUE =============== */
bar();
Sync.init();
Net.apply();
loadData().then(route).catch(() => { $('#loadMsg').textContent = 'No se pudieron cargar las clases. Revisa tu conexión la primera vez que abras la app.'; });
})();
