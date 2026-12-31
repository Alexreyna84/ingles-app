/* Inglés paso a paso: app instalable, funciona sin internet y sincroniza con Firebase cuando hay conexión. */
(() => {
'use strict';
const APP_VERSION = '1.6.0';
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
  for (const k in (r.u || {})) { const x = a.u[k] || {}, y = r.u[k] || {}; a.u[k] = { stars: Math.max(x.stars || 0, y.stars || 0), best: Math.max(x.best || 0, y.best || 0), lesson: !!(x.lesson || y.lesson), video: !!(x.video || y.video), rush: Math.max(x.rush || 0, y.rush || 0), mem: Math.min(x.mem || 99, y.mem || 99) };
    // Conversación y clase: se queda el mejor resultado de los dos lados.
    const mejor = (p = {}, q = {}) => { const o = Object.assign({}, p); for (const j in q) o[j] = Math.max(o[j] || 0, q[j] || 0); return o; };
    if (x.conv || y.conv) a.u[k].conv = mejor(x.conv, y.conv);
    if (x.clase || y.clase) { const c = x.clase || {}, d = y.clase || {}; a.u[k].clase = Object.assign({}, d, c, { best: mejor(c.best, d.best) }); if (c.fin || d.fin) a.u[k].clase.fin = true; }
  }
  for (const k in (r.learned || {})) a.learned[k] = 1;
  if (!a.last && r.last) a.last = r.last;
  a.words = a.words || {}; for (const k in (r.words || {})) { const x = a.words[k], y = r.words[k]; if (!x || (y.t || 0) > (x.t || 0)) a.words[k] = y; }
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
function speakable(t, lang) {
  let x = String(t).replace(/[❌✅💡🔊▶⏮⏭⏸]/g, ' ').replace(/\s*→\s*/g, lang === 'es' ? ', ' : '. ').replace(/\s*·\s*/g, ', ').replace(/…/g, '. ').replace(/[()"“”]/g, ' ');
  if (lang === 'es') x = x.replace(/\s*\/\s*/g, ' o ').replace(/-ing\b/g, ' i n g').replace(/\s\+\s/g, ' más ').replace(/\s=\s/g, ' es ').replace(/___+/g, ' espacio ');
  else x = x.replace(/\s*\/\s*/g, ' or ').replace(/___+/g, ' blank ');
  return x.replace(/\s+/g, ' ').trim();
}
async function speakScript(lines, onLine, isLive = () => true) {
  for (let i = 0; i < lines.length; i++) {
    if (!isLive()) return; const l = lines[i]; onLine && onLine(i, l);
    // En una línea en español, lo que va entre {llaves} se dice con la voz en inglés.
    for (const [lang, txt] of voiceParts(l[1], l[0])) { await say(txt, lang, { rate: lang === 'en' ? .9 : 1 }); if (!isLive()) return; }
    await wait(l[0] === 'en' ? 450 : 250);
  }
}
function voiceParts(t, lang) {
  if (lang === 'en' || !String(t).includes('{')) return [[lang, t]];
  return String(t).split(/(\{[^}]*\})/).filter(x => /[\p{L}\d]/u.test(x)).map(x => x[0] === '{' ? ['en', x.slice(1, -1)] : [lang, x.replace(/^[\s.,:;!?]+/, '')]);
}
function say(text, lang = 'en', o = {}) {
  text = speakable(text, lang);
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
function stopCine() { cineTok++; if (typeof tchTok !== 'undefined') tchTok++; }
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
      <div class="next"><a class="go" href="#repaso" style="background:var(--sun);color:#10222a">Repaso a mi medida</a><a class="go" href="#palabras" style="background:#fff;color:#10222a">Mis palabras${dueWords().length ? ` · ${dueWords().length} para hoy` : ''}</a></div></div>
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
    <div class="tiles">${(() => { const fi = L.unidades.findIndex(u => !((p.u[key(L, u)] || {}).stars)); return L.unidades.map((u, ui) => { const k = key(L, u), s = (p.u[k] || {}).stars || 0, sug = !s && fi >= 0 && ui > fi; return `<a class="tile ${s ? 'done' : ''} ${k === nx.k ? 'cur' : ''} ${sug ? 'sug' : ''}" href="#${k}" ${sug ? 'title="Sugerencia: aprueba antes las unidades anteriores"' : ''}><span class="num">${sug ? '🔒' : u.n}</span><span><b>${sug ? `${u.n}. ` : ''}${esc(u.t)}</b><span>${esc(u.es)}</span><span class="stars">${stars(s)}</span></span></a>`; }).join(''); })()}</div>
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
  <section class="pane"><div class="wrap">${(() => { const i = L.unidades.indexOf(u), pv = L.unidades.slice(0, i).find(x => !((ST.adulto.u[key(L, x)] || {}).stars)); return pv ? `<div class="sugb">🔒 Sugerencia: todavía no apruebas la <a href="#${key(L, pv)}">unidad ${pv.n} · ${esc(pv.t)}</a>. Puedes estudiar esta, pero te conviene ir en orden.</div>` : ''; })()}<div id="pane"></div></div></section>`;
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
  u.v.forEach(v => addWord(v[0], v[1]));
  const upd = () => $('#vCount').textContent = u.v.filter(v => L[lk(v[0])]).length + ' de ' + u.v.length + ' aprendidas'; upd();
  const flip = c => { const v = u.v[c.dataset.i], f = c.classList.toggle('flip'); c.querySelector('.w').textContent = f ? v[1] : v[0]; c.querySelector('.t').textContent = f ? v[0] : 'Toca para ver'; };
  $('#vg').onclick = e => { const c = e.target.closest('.fc'); if (!c) return; if (e.target.closest('.know')) { const w = u.v[c.dataset.i][0]; if (L[lk(w)]) { delete L[lk(w)]; c.classList.remove('k'); save(); } else { L[lk(w)] = 1; c.classList.add('k'); markWord(w, u.v[c.dataset.i][1], true); addXP(2); } upd(); return; } flip(c); };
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
    if (x.i === y.i) { open.forEach(o => o.classList.add('ok')); open = []; got++; markWord(pick[x.i][0], pick[x.i][1], true); } else { lock = true; setTimeout(() => { open.forEach(o => o.classList.remove('open')); open = []; lock = false; }, 900); }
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
    a.querySelector('#oWord').textContent = w[0]; const fb = a.querySelector('#oFb'); markWord(w[0], w[1], right);
    const nxt = () => { r++; if (r < rounds.length) show(); else { addXP(ok * 2, 'Escucha y elige'); wireEnd(arena(finish('Escucha y elige', ok + ' / ' + rounds.length, '<p class="note">Escuchar todos los días entrena tu oído.</p>')), gOye); } };
    if (right) { fb.className = 'fb ok'; fb.textContent = '¡Bien! ' + w[0] + ' = ' + w[1]; setTimeout(nxt, 1300); }
    else { const ch = pool.find(v => v[0] === b.dataset.w); fb.className = 'fb no'; fb.innerHTML = `<div class="errx"><div><span class="x">Elegiste: ${esc(ch ? ch[1] : '')}${ch ? ` (eso es “${esc(ch[0])}”)` : ''}</span><span class="v">Lo que escuchaste: ${esc(w[0])} = ${esc(w[1])}</span></div></div><div class="next"><button class="pri" id="oN">Entendido, siguiente →</button></div>`; a.querySelector('#oN').onclick = nxt; }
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
    if (right) ok++; a.querySelector('#rCheck').disabled = true; say(s[0], 'en', { rate: .9 });
    const nxt = () => { r++; if (r < list.length) show(); else { addXP(ok * 5, 'Ordena la oración'); wireEnd(arena(finish('Ordena la oración', ok + ' / ' + list.length, '<p class="note">Lee las oraciones en voz alta para que se te queden.</p>')), gOrd); } };
    if (right) { fb.className = 'fb ok'; fb.textContent = '¡Correcto!'; setTimeout(nxt, 1500); }
    else { const T = norm(s[0]).split(' '), G = got.split(' '); fb.className = 'fb no'; fb.innerHTML = `Revisa el orden:<div class="errx"><div><span class="x">Tu oración: ${G.map((w, i) => `<u class="${norm(w) === T[i] ? 'gw' : 'bw'}">${esc(w)}</u>`).join(' ')}</span><span class="v">Correcta: ${esc(s[0])}</span><small>Las palabras en rojo no van en ese lugar.</small></div></div><div class="next"><button class="pri" id="rN">Entendido, siguiente →</button></div>`; a.querySelector('#rN').onclick = nxt; }
  };
  show();
}
function gRush() {
  const pool = curL.unidades.filter(u => u.n <= curU.n).flatMap(u => u.v); let left = 60, score = 0, w = null;
  const a = arena(`<div class="ahead"><span>Contrarreloj</span><span id="kInfo">Puntos: 0</span></div><div class="timer"><i id="kT" style="width:100%"></i></div><div class="big" id="kW"></div><div class="opts" id="kO"></div><p class="note">Incluye palabras de las unidades anteriores. Un error quita 3 segundos.</p>`);
  const next = () => { w = pool[Math.random() * pool.length | 0]; const opts = shuffle([w, ...shuffle(pool.filter(v => v[1] !== w[1])).slice(0, 3)]); a.querySelector('#kW').textContent = w[0]; a.querySelector('#kO').innerHTML = opts.map(o => `<button data-e="${esc(o[1])}">${esc(o[1])}</button>`).join(''); };
  a.querySelector('#kO').onclick = e => { const b = e.target.closest('button'); if (!b || left <= 0) return; if (b.dataset.e === w[1]) { score++; b.classList.add('ok'); markWord(w[0], w[1], true); } else { b.classList.add('no'); left = Math.max(1, left - 3); markWord(w[0], w[1], false); } a.querySelector('#kInfo').textContent = 'Puntos: ' + score; setTimeout(next, 250); };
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
    target.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>Pregunta ${i + 1} de ${list.length}</span><span>Aciertos: ${ok}</span></div><div class="qbar"><i style="width:${i / list.length * 100}%"></i></div>${q.src ? `<p class="note" style="margin:0 0 4px">${esc(q.src)}</p>` : ''}<p class="qq">${tw(q.q)}</p><div class="opts">${q.o.map((o, j) => `<button data-j="${j}">${esc(o.t)}</button>`).join('')}</div><div class="fb" id="qFb"></div><div class="next"><button class="pri" id="qN" hidden>${i + 1 < list.length ? 'Siguiente →' : 'Ver resultado'}</button></div></div>`;
    target.querySelector('.opts').onclick = e => {
      const b = e.target.closest('button'); if (!b || target.querySelector('.opts .ok')) return; const o = q.o[b.dataset.j];
      target.querySelectorAll('.opts button').forEach((x, j) => { if (q.o[j].ok) x.classList.add('ok'); }); if (o.ok) ok++; else b.classList.add('no');
      const fb = target.querySelector('#qFb'), right = q.o.find(x => x.ok).t; fb.className = 'fb ' + (o.ok ? 'ok' : 'no');
      fb.innerHTML = o.ok ? '¡Correcto! ' + esc(q.why) : `<div class="errx"><div><span class="x">Elegiste: ${esc(o.t)}</span><span class="v">Correcto: ${esc(right)}</span><small>${esc(q.why)}</small></div></div>`;
      const n = target.querySelector('#qN'); if (!o.ok) n.textContent = 'Entendido, ' + n.textContent.toLowerCase(); n.hidden = false; n.focus();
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



/* =============== DICCIONARIO (tocar palabras) =============== */
let DIC = { d: {}, irr: {} };
async function loadDic() {
  try { DIC = await getJSON('data/diccionario.json'); } catch (e) {}
  for (const L of LV) for (const u of L.unidades) for (const v of u.v) { const k = v[0].toLowerCase(); if (!DIC.d[k]) DIC.d[k] = v[1]; }
  for (const K of KD) for (const l of K.lecciones) for (const w of l.w) { const k = w[0].toLowerCase(); if (!DIC.d[k]) DIC.d[k] = w[1]; }
}
function lookup(raw) {
  const w = String(raw).toLowerCase().replace(/[’‘´`]/g, "'").replace(/^[^a-z']+|[^a-z']+$/g, ''); if (!w) return null;
  const d = DIC.d, tryK = k => d[k] ? { base: k, es: d[k] } : null;
  let r = tryK(w); if (r) return r;
  if (DIC.irr[w]) { r = tryK(DIC.irr[w]); if (r) return Object.assign(r, { note: `“${w}” es una forma de “${DIC.irr[w]}”` }); }
  const c = [];
  if (w.endsWith("'s")) c.push(w.slice(0, -2));
  if (w.endsWith('ies')) c.push(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) c.push(w.slice(0, -2));
  if (w.endsWith('s')) c.push(w.slice(0, -1));
  if (w.endsWith('ied')) c.push(w.slice(0, -3) + 'y');
  if (w.endsWith('ed')) { c.push(w.slice(0, -2), w.slice(0, -1)); if (/(.)\1ed$/.test(w)) c.push(w.slice(0, -3)); }
  if (w.endsWith('ing')) { const b = w.slice(0, -3); c.push(b, b + 'e'); if (/(.)\1$/.test(b)) c.push(b.slice(0, -1)); }
  for (const k of c) { r = tryK(k); if (r) return Object.assign(r, { note: `“${w}” viene de “${k}”` }); }
  return null;
}
// Envuelve cada palabra en inglés para poder tocarla.
const tw = t => String(t ?? '').split(/([A-Za-z][A-Za-z'’]*(?:-[A-Za-z]+)*)/).map((p, i) => i % 2 ? `<span class="tw">${esc(p)}</span>` : esc(p)).join('');
function closePop() { document.querySelectorAll('.wpop').forEach(x => x.remove()); document.querySelectorAll('.tw.sel').forEach(x => x.classList.remove('sel')); }
function showWord(el) {
  const w = el.textContent, r = lookup(w); closePop(); el.classList.add('sel');
  const pop = document.createElement('div'); pop.className = 'wpop'; pop.setAttribute('role', 'dialog');
  pop.innerHTML = `<div class="wp1"><b>${esc(r ? r.base : w)}</b>${sb(r ? r.base : w, 'en')}<button class="wpx" aria-label="Cerrar">✕</button></div><div class="wp2">${r ? esc(r.es) : 'Todavía no tengo esta palabra en el diccionario.'}</div>${r && r.note ? `<small>${esc(r.note)}</small>` : ''}${r && MODO === 'adulto' ? '<small class="wp3">Se agregó a Mis palabras para repasarla.</small>' : ''}`;
  document.body.appendChild(pop); popY = scrollY;
  const b = el.getBoundingClientRect(), pw = Math.min(300, innerWidth - 24);
  pop.style.width = pw + 'px'; pop.style.left = Math.max(12, Math.min(innerWidth - pw - 12, b.left + b.width / 2 - pw / 2)) + 'px';
  const below = b.bottom + 8 + pop.offsetHeight < innerHeight; pop.style.top = (below ? b.bottom + 8 : Math.max(8, b.top - pop.offsetHeight - 8)) + 'px';
  pop.querySelector('.wpx').onclick = closePop;
  if (r) addWord(r.base, r.es); say(r ? r.base : w, 'en', { rate: .85 });
}
document.addEventListener('click', e => { const t = e.target.closest('.tw'); if (t) { e.preventDefault(); e.stopPropagation(); showWord(t); return; } if (!e.target.closest('.wpop')) closePop(); }, true);
let popY = 0;
addEventListener('scroll', () => { if (document.querySelector('.wpop') && Math.abs(scrollY - popY) > 80) closePop(); }, { passive: true });
const esBtn = (es) => es ? `<button class="esb" data-es>Ver en español</button>` : '';
function wireEs(box) { box.querySelectorAll('[data-es]').forEach(b => b.onclick = () => { const on = box.classList.toggle('showes'); b.textContent = on ? 'Ocultar español' : 'Ver en español'; }); }

/* =============== MIS PALABRAS (repaso espaciado) =============== */
const BOXD = [0, 1, 2, 4, 7, 15];
const W8 = () => ST.adulto.words || (ST.adulto.words = {});
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return fmt(d); };
function addWord(en, es) { if (!en || !es) return; const k = en.toLowerCase(), W = W8(); if (!W[k]) { W[k] = { en, es, b: 0, due: fmt(new Date()), ok: 0, miss: 0, t: Date.now() }; save(); } }
function markWord(en, es, good) {
  if (!en) return; const k = en.toLowerCase(), W = W8();
  const w = W[k] || (W[k] = { en, es: es || '', b: 0, due: fmt(new Date()), ok: 0, miss: 0 });
  if (good) { w.b = Math.min(5, w.b + 1); w.ok++; } else { w.b = 0; w.miss++; }
  w.due = addDays(BOXD[w.b]); w.t = Date.now(); save();
}
const dueWords = () => Object.values(W8()).filter(w => w.due <= fmt(new Date()));
const hardWords = () => Object.values(W8()).filter(w => w.miss > 0 && w.b < 3);

/* =============== CLASE GUIADA =============== */
const CONTR = [[/\bi'm\b/g, 'i am'], [/\byou're\b/g, 'you are'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'], [/\bhe's\b/g, 'he is'], [/\bshe's\b/g, 'she is'], [/\bit's\b/g, 'it is'], [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bisn't\b/g, 'is not'], [/\baren't\b/g, 'are not'], [/\bcan't\b/g, 'cannot'], [/\bwon't\b/g, 'will not'], [/\bdidn't\b/g, 'did not'], [/\bi'll\b/g, 'i will'], [/\bi've\b/g, 'i have'], [/^'m\b/, 'am'], [/^'s\b/, 'is'], [/^'re\b/, 'are'], [/^m\b/, 'am'], [/^re\b/, 'are']];
function normA(t) { let x = String(t).toLowerCase().replace(/[’‘`´ʼ′‛]/g, "'").replace(/[.,!?¿¡;:"]/g, ' ').replace(/\s+/g, ' ').trim(); for (const [r, v] of CONTR) x = x.replace(r, v); return x.replace(/\s+/g, ' ').trim(); }
const sameA = (a, b) => normA(a) === normA(b);
const sameGap = (v, a) => sameA(v, a) || sameA(String(v).replace(/^\s*(i|he|she|we|they|you|it)\b\s*/i, ''), a) || sameA(String(v).replace(/^\s*(i|he|she|we|they|you|it)['’´`]/i, "'"), a);
const GAP = /\[\[(.+?)\|(.+?)\]\]/g;
const prefAlt = alts => alts.find(a => !a.startsWith("'")) || alts[0];
const fillLine = line => line.replace(GAP, (m, a) => a.split('/')[0]).replace(/ '/g, "'");
function pistaAnswers(it) { const sit = it.sit, cue = it.cue; return ['When', 'If'].flatMap(w => [`${w} ${sit}, I ${cue}.`, `I ${cue} ${w.toLowerCase()} ${sit}.`]); }
function diagVerb(u, alts) {
  const U = normA(u), C = normA(prefAlt(alts));
  if (!U) return 'Lo dejaste vacío.';
  const cCont = /\b(am|is|are)\b.*ing\b/.test(C), uIng = /ing\b/.test(U), uBe = /\b(am|is|are)\b/.test(U);
  if (cCont && !uIng) return 'Aquí va presente continuo (am / is / are + -ing) porque habla de ahora o de estos días.';
  if (cCont && !uBe) return 'Te faltó am, is o are antes del verbo con -ing.';
  if (cCont) return 'Revisa am / is / are según la persona: I am · he / she is · you / we / they are.';
  if (uIng) return 'Aquí no va -ing: es una costumbre o un verbo de estado (want, need, love…), así que va presente simple.';
  if (C.endsWith('s') && U === C.slice(0, -1)) return 'Con he, she o it, el verbo lleva -s en presente simple.';
  if (U === C + 's') return 'Con I, you, we o they, el verbo no lleva -s.';
  if (/^(do|does)\b/.test(C) && !/^(do|does)\b/.test(U)) return 'Para preguntar en presente simple empieza con do o does.';
  if (/\b(do|does) not\b/.test(C)) return 'Para negar en presente simple usa don’t o doesn’t + el verbo normal.';
  if (/\bdoes\b/.test(C) && /\bdo\b/.test(U)) return 'Con he, she o it se usa does, no do.';
  if (/\bdo\b/.test(C) && /\bdoes\b/.test(U)) return 'Con I, you, we o they se usa do, no does.';
  return '';
}
const errBox = rows => `<div class="errx">${rows.map(r => `<div>${r.you != null ? `<span class="x">Pusiste: ${esc(r.you || '(vacío)')}</span>` : ''}<span class="v">Correcto: ${esc(r.ok)}</span>${r.why ? `<small>${esc(r.why)}</small>` : ''}</div>`).join('')}</div>`;
// Ejercicio: completa con la forma correcta del verbo
function exVerbo(box, it, done, opts = {}) {
  let n = 0; const ans = [];
  const pres = [];
  const lineHTML = line => line.split(/(\[\[.+?\|.+?\]\])/).map((part, pi, arr) => {
    const m = part.match(/^\[\[(.+?)\|(.+?)\]\]$/); if (!m) return tw(part);
    const alts = m[1].split('/'), i = n++, sz = Math.max(...alts.map(x => x.length)) + 2; ans.push(alts); pres.push(((arr[pi - 1] || '').trim().split(' ').pop() || ''));
    return `<span class="gapw"><input class="gap" data-g="${i}" size="${sz}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Espacio ${i + 1}" ${opts.ejemplo ? `value="${esc(prefAlt(alts))}" disabled` : ''}><small>(${esc(m[2])})</small></span>`;
  }).join('');
  box.innerHTML = `<div class="cv">${it.conv.map(([who, line], li) => `<div class="cvl"><b>${esc(who)}</b><span>${lineHTML(line)}${it.es && it.es[li] ? `<em class="es1">${esc(it.es[li])}</em>` : ''}</span></div>`).join('')}</div>
    <p class="tip">Toca una palabra que no conozcas para ver qué significa.</p>${it.hint ? `<p class="hintb" hidden>💡 ${esc(it.hint)}</p>` : ''}<div class="fbx"></div>
    <div class="next">${opts.ejemplo ? '' : `<button class="pri" data-v="ck">Revisar</button>${it.hint ? '<button data-v="h">Pista</button>' : ''}<button data-v="sh">Ver respuesta</button>`}<button class="spk" data-v="say">${SPK}Escuchar</button>${esBtn(it.es)}</div>`;
  wireEs(box);
  const q = s => box.querySelector(s), fbx = q('.fbx');
  const say2 = () => { (async () => { for (const [, l] of it.conv) await say(fillLine(l), 'en', { rate: .9 }); })(); };
  q('[data-v=say]').onclick = say2;
  if (opts.ejemplo) { fbx.innerHTML = `<p class="fb ok">Ejemplo resuelto. ${esc(it.why || '')}</p>`; return; }
  const inputs = [...box.querySelectorAll('.gap')]; let tries = 0;
  inputs[0] && setTimeout(() => inputs[0].focus({ preventScroll: true }), 50);
  inputs.forEach((x, i) => x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (inputs[i + 1]) inputs[i + 1].focus(); else q('[data-v=ck]') && q('[data-v=ck]').click(); } }));
  const end = (good) => {
    const rows = inputs.map((x, i) => ({ you: x.value.trim(), ok: prefAlt(ans[i]), good: ans[i].some(a => sameGap(x.value, a)), alts: ans[i] }));
    inputs.forEach((x, i) => { x.disabled = true; if (!rows[i].good) { x.classList.remove('no'); x.classList.add('shown'); x.value = rows[i].ok; } });
    box.querySelectorAll('[data-v=ck],[data-v=h],[data-v=sh]').forEach(b => b.remove());
    const bad = rows.filter(r => !r.good);
    const okTxt = r => { const pre = pres[rows.indexOf(r)]; const f = a => a.startsWith("'") ? (pre || '') + a : (/^(i|he|she|we|they|you|it)$/i.test(pre) ? pre + ' ' : '') + a; return [...new Set(r.alts.map(f))].join('  ·  también: '); };
    fbx.innerHTML = good ? `<p class="fb ok">¡Correcto! ${esc(it.why || '')}</p>` : `<p class="fb no">Revisa tu error:</p>${errBox(bad.map(r => ({ you: r.you, ok: okTxt(r), why: diagVerb(r.you, r.alts) })))}${it.why ? `<p class="why">📘 ${esc(it.why)}</p>` : ''}<p class="note">Las contracciones valen igual: I'm = I am, don't = do not.</p>`;
    say2(); done(good, undefined, good ? '' : bad.map(r => `${r.you || '(vacío)'} → ${r.ok}`).join(' · ') + (it.why ? '. ' + it.why : ''));
  };
  q('[data-v=ck]').onclick = () => {
    tries++; const res = inputs.map((x, i) => ans[i].some(a => sameGap(x.value, a)));
    inputs.forEach((x, i) => { x.classList.toggle('ok', res[i]); x.classList.toggle('no', !res[i]); });
    if (res.every(Boolean)) return end(tries === 1);
    if (tries >= 2) return end(false);
    const hints = inputs.map((x, i) => res[i] ? '' : `Espacio ${i + 1}: ${diagVerb(x.value, ans[i]) || 'revisa la forma del verbo.'}`).filter(Boolean);
    fbx.innerHTML = `<p class="fb no">Casi. Lo que está en rojo no va así. Inténtalo una vez más.</p><ul class="hl">${hints.map(h => `<li>${esc(h)}</li>`).join('')}</ul>`;
  };
  if (q('[data-v=h]')) q('[data-v=h]').onclick = () => { q('.hintb').hidden = false; };
  q('[data-v=sh]').onclick = () => end(false);
}
// Ejercicio: contesta con la pista (fichas o escribir)
function exPista(box, it, done) {
  const good = pistaAnswers(it), model = good[0];
  let mode = CFG.typing ? 'w' : 'f', tries = 0, ended = false;
  const draw = () => {
    box.innerHTML = `<div class="pq"><b>A:</b> ${tw(it.q)} ${sb(it.q, 'en')}</div>${it.es ? `<em class="es1">${esc(it.es)}</em>` : ''}<p class="cue">Pista: <b>(${tw(it.cue)})</b></p>
      ${it.hint ? `<p class="hintb" hidden>💡 ${esc(it.hint)}</p>` : ''}
      <div class="next" style="margin:0 0 8px"><div class="seg3"><button data-m="f" aria-pressed="${mode === 'f'}">Fichas</button><button data-m="w" aria-pressed="${mode === 'w'}">Escribir</button></div>${esBtn(it.es)}</div><div id="pw"></div>`;
    wireEs(box);
    box.querySelector('.seg3').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; CFG.typing = mode === 'w'; saveCfg(); draw(); } };
    const w = box.querySelector('#pw');
    if (mode === 'f') {
      const toks = model.replace(/[.]$/, '').split(' '), extra = ['if', 'when', 'will', 'am', 'my'].filter(x => !toks.map(t => t.toLowerCase()).includes(x)).slice(0, 2);
      w.innerHTML = `<p class="note" style="margin:6px 0 0">B: Toca las fichas en orden (puede empezar con When o If).</p><div class="line"></div><div class="bank">${shuffle(toks.concat(extra)).map(c => `<button class="chip">${esc(c)}</button>`).join('')}</div><div class="fbx"></div><div class="next"><button class="pri" data-p="ck">Revisar</button><button data-p="cl">Borrar</button>${it.hint ? '<button data-p="h">Pista</button>' : ''}<button data-p="sh">Ver respuesta</button></div>`;
      const line = w.querySelector('.line'), bank = w.querySelector('.bank');
      bank.onclick = e => { const b = e.target.closest('.chip'); if (b) line.appendChild(b); };
      line.onclick = e => { const b = e.target.closest('.chip'); if (b) bank.appendChild(b); };
      w.querySelector('[data-p=cl]').onclick = () => [...line.children].forEach(c => bank.appendChild(c));
      w.querySelector('[data-p=ck]').onclick = () => check([...line.children].map(c => c.textContent).join(' '));
    } else {
      w.innerHTML = `<label class="note" for="pt" style="display:block;margin-top:6px">B: Escribe tu respuesta</label><input id="pt" class="gap wide" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="When I…"><div class="fbx"></div><div class="next"><button class="pri" data-p="ck">Revisar</button>${it.hint ? '<button data-p="h">Pista</button>' : ''}<button data-p="sh">Ver respuesta</button></div>`;
      const t = w.querySelector('#pt'); t.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(t.value); } });
      w.querySelector('[data-p=ck]').onclick = () => check(t.value);
    }
    w.querySelector('[data-p=sh]').onclick = () => reveal(false, '', 'Así se contesta:');
    const h = w.querySelector('[data-p=h]'); if (h) h.onclick = () => { box.querySelector('.hintb').hidden = false; };
  };
  const reveal = (ok, you, tip) => {
    if (ended) return; ended = true; const fbx = box.querySelector('#pw .fbx');
    fbx.innerHTML = ok ? `<p class="fb ok">¡Correcto! ${esc(model)}</p><p class="note">También se vale: ${esc(good[1])}</p>` : `<p class="fb no">Revisa tu respuesta:</p>${errBox([{ you: you || null, ok: model, why: tip }])}<p class="note">También se vale: ${esc(good[1])}</p>`;
    box.querySelectorAll('#pw .next button').forEach(b => b.disabled = true); const sg = box.querySelector('.seg3'); sg && sg.remove();
    say(model, 'en', { rate: .9 }); done(ok, undefined, ok ? '' : `${it.q} → ${model}`);
  };
  const check = txt => {
    if (ended) return; const fbx = box.querySelector('#pw .fbx');
    if (!txt.trim()) { fbx.innerHTML = '<p class="fb no">Primero arma tu respuesta.</p>'; return; }
    tries++;
    if (good.some(g => sameA(txt, g) || sameA(txt.replace(/,/g, ''), g.replace(/,/g, '')))) return reveal(tries === 1, txt);
    const t = normA(txt);
    const tip = /\bwill\b/.test(t) ? 'Después de when / if no se usa will.' : !/\b(when|if)\b/.test(t) ? 'Te faltó when o if.' : !t.includes(normA(it.cue)) ? `Usa la pista tal cual: ${it.cue}.` : !t.includes(normA(it.sit)) ? `Repite la situación con I: ${it.sit}.` : 'Revisa el orden: When I …, I ….';
    if (tries >= 2) return reveal(false, txt, tip);
    fbx.innerHTML = `<p class="fb no">Casi. ${esc(tip)} Inténtalo otra vez.</p>`;
  };
  draw();
}
// Ejercicio: encuentra el error
function exError(box, it, done) {
  const toks = it.s.split(' '); let phase = 1, first = true;
  box.innerHTML = `<p class="note" style="margin:0">Toca la parte que está mal:</p><div class="toks">${toks.map((t, i) => `<button class="tok" data-i="${i}">${esc(t)}</button>`).join('')}</div>${it.es ? `<em class="es1">${esc(it.es)}</em>` : ''}<div class="next" style="margin-top:4px">${esBtn(it.es)}</div><div id="fx"></div><div class="fbx"></div>`;
  wireEs(box);
  box.querySelector('.toks').onclick = e => {
    const b = e.target.closest('.tok'); if (!b || phase !== 1) return; const i = +b.dataset.i;
    if (it.bad.includes(i)) {
      phase = 2; it.bad.forEach(j => box.querySelector(`.tok[data-i="${j}"]`).classList.add('bad'));
      box.querySelector('#fx').innerHTML = `<p class="note" style="margin:10px 0 6px">¡Ahí está! ¿Cómo se corrige “${esc(it.bad.map(j => toks[j]).join(' '))}”?</p><div class="opts">${it.opts.map((o, j) => `<button data-j="${j}">${esc(o)}</button>`).join('')}</div>`;
      box.querySelector('#fx .opts').onclick = ev => {
        const o = ev.target.closest('button'); if (!o || phase !== 2) return;
        const ok = +o.dataset.j === it.a; box.querySelectorAll('#fx .opts button').forEach((x, j) => { if (j === it.a) x.classList.add('ok'); x.disabled = true; }); if (!ok) { o.classList.add('no'); first = false; }
        phase = 3; const fixed = toks.slice(0, it.bad[0]).concat([it.opts[it.a]], toks.slice(it.bad[it.bad.length - 1] + 1)).join(' ');
        box.querySelector('.fbx').innerHTML = ok && first ? `<p class="fb ok">¡Correcto! ${esc(it.why)}</p><p class="why">✅ ${esc(fixed)}</p>` : `<p class="fb no">${ok ? 'Bien corregido, pero primero tocaste otra parte.' : 'Esa corrección no va.'}</p>${errBox([{ you: ok ? null : it.opts[+o.dataset.j], ok: it.opts[it.a], why: it.why }])}<p class="why">✅ ${esc(fixed)}</p>`;
        say(fixed, 'en', { rate: .9 }); done(first && ok, undefined, first && ok ? '' : `${it.s} → ${fixed}. ${it.why}`);
      };
    } else { first = false; b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); box.querySelector('.fbx').innerHTML = `<p class="fb no">“${esc(toks[i])}” está bien. Busca otra parte.</p>`; }
  };
}
// Ejercicio: completa el diálogo
function exDialogo(box, it, done) {
  let i = 0, ok = 0, gaps = 0; const errs = [];
  box.innerHTML = `<div class="next" style="margin:0 0 8px;justify-content:flex-end"><button class="esb" data-es>Ver en español</button></div><div class="chat" id="dc"></div><div id="dt"></div>`;
  wireEs(box);
  const chat = box.querySelector('#dc'), turn = box.querySelector('#dt');
  const bub = (who, en, es) => { const b = document.createElement('div'); b.className = 'cb ' + (who ? 'me' : 'them'); b.innerHTML = `<small>${esc(it.p[who])}</small>${tw(en)}${es ? `<em class="es1">${esc(es)}</em>` : ''}`; chat.appendChild(b); chat.scrollTop = 1e9; };
  const step = async () => {
    if (i >= it.l.length) { turn.innerHTML = `<p class="fb ok">¡Diálogo completo! ${ok} de ${gaps} a la primera.</p>`; done(ok, gaps, errs.join(' · ')); return; }
    const l = it.l[i];
    if (l[1]) { bub(l[0], l[1], l[2]); await say(l[1], 'en', { voice: l[0], rate: .9 }); i++; step(); return; }
    gaps++; let first = true; const opts = shuffle(l[2]);
    turn.innerHTML = `<p class="note" style="margin:6px 0">¿Qué contesta ${esc(it.p[l[0]])}?</p><div class="opts">${opts.map((o, j) => `<button data-j="${j}">${esc(o[0])}${o[2] ? `<em class="es1">${esc(o[2])}</em>` : ''}</button>`).join('')}</div><div class="fbx"></div>`;
    turn.querySelector('.opts').onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const o = opts[+b.dataset.j];
      if (o[1]) { if (first) ok++; turn.querySelectorAll('button').forEach(x => x.disabled = true); bub(l[0], o[0], o[2]); turn.innerHTML = ''; await say(o[0], 'en', { voice: l[0], rate: .9 }); i++; step(); }
      else { first = false; b.classList.add('no'); b.disabled = true; errs.push(`“${o[0]}” no encaja`); turn.querySelector('.fbx').innerHTML = `<div class="errx"><div><span class="x">Elegiste: ${esc(o[0])}${o[2] ? ` (= ${esc(o[2])})` : ''}</span><small>${esc(o[3] || 'Esa respuesta no tiene sentido aquí.')} Elige otra.</small></div></div>`; }
    };
  };
  step();
}
// Ejercicio: sobre ti
function exSobre(box, it, done) {
  box.innerHTML = `<p class="qq" style="margin-bottom:4px">${tw(it.s)} ${sb(it.s, 'en')}</p>${it.es ? `<em class="es1">${esc(it.es)}</em>` : ''}<div class="next" style="margin:4px 0 8px">${esBtn(it.es)}</div><p class="note" style="margin-top:0">¿Es cierto para ti?</p><div class="seg2"><button class="pri" data-t="1">Verdadero (T)</button><button data-t="0">Falso (F)</button></div><div id="sx"></div>`;
  wireEs(box);
  box.querySelector('.seg2').onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return; box.querySelector('.seg2').remove();
    if (b.dataset.t === '1') { box.querySelector('#sx').innerHTML = `<p class="fb ok">¡Bien! Dilo en voz alta: “${esc(it.s)}”</p>`; say(it.s, 'en', { rate: .9 }); done(true); return; }
    const x = box.querySelector('#sx'); x.innerHTML = `<p class="note" style="margin:6px 0 0">Corrígela: arma la oración al revés (${/\bnot\b|n't/.test(it.s) ? 'quita la negación' : 'agrega la negación'}).</p><div id="sb"></div>`;
    buildLine(x.querySelector('#sb'), it.neg, { es: '', extra: ["don't", "doesn't", 'not', 'is'], nExtra: 2, why: /\bnot\b|n't/.test(it.s) ? 'Para volverla positiva, quita not / n’t.' : /^(I'm|I am|He's|She's)/.test(it.s) ? 'Con am / is / are, la negación es am not / isn’t.' : 'En presente simple se niega con don’t o doesn’t + verbo normal.', onDone: ok => { x.insertAdjacentHTML('beforeend', `<p class="note">Ahora di la verdad en voz alta y agrega lo que sí haces.</p>`); done(ok, undefined, ok ? '' : `${it.s} → ${it.neg}`); } });
    const hb = x.querySelector('[data-bl=hint]'); if (hb) hb.hidden = true;
  };
}
const EX = { verbo: exVerbo, pista: exPista, error: exError, dialogo: exDialogo, sobreti: exSobre };
function runSet(box, set, onEnd) {
  const items = set.items; let i = 0, ok = 0, tot = 0; const errs = [];
  const draw = () => {
    const it = items[i];
    box.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>${esc(set.t)} · ${i + 1} de ${items.length}</span><span>Aciertos: ${ok}</span></div><div class="qbar"><i style="width:${i / items.length * 100}%"></i></div>${i === 0 && set.x ? `<p class="note" style="margin-top:0">${esc(set.x)}</p>` : ''}<div id="ex1"></div><div class="next"><button class="pri" id="exN" hidden></button></div></div>`;
    EX[set.tipo](box.querySelector('#ex1'), it, (g, n, info) => {
      if (n === undefined) { tot++; if (g) ok++; } else { tot += n; ok += g; }
      if (info) errs.push(info);
      const b = box.querySelector('#exN'); const good = n === undefined ? g : g === n;
      b.textContent = (good ? '' : 'Entendido, ') + (i + 1 < items.length ? 'siguiente →' : 'ver resultado →'); b.textContent = b.textContent[0].toUpperCase() + b.textContent.slice(1);
      b.hidden = false; b.focus({ preventScroll: true });
    }, { ejemplo: it.ejemplo });
    box.querySelector('#exN').onclick = () => { hush(); i++; if (i < items.length) draw(); else onEnd(ok, tot, errs); };
  };
  draw();
}
let tchTok = 0;
// Maestro: presenta diapositivas y las explica con voz (español para explicar, inglés para ejemplos).
function teacher(box, slides, opts = {}) {
  let si = 0, playing = false;
  const draw = () => {
    const s = slides[si];
    box.innerHTML = `<div class="tch"><div class="tch-top"><span class="tch-av" aria-hidden="true">👨‍🏫</span><div><small>${esc(opts.kicker || 'Clase con el maestro')}</small><b>${esc(s.t)}</b></div><span class="tch-n">${si + 1} / ${slides.length}</span></div>
      ${s.puntos ? `<ul class="rules">${s.puntos.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${s.ej && s.ej.length ? `<div class="exs">${s.ej.map((e, i) => `<div class="ex" data-ei="${i}"><div><b>${tw(e[0])}</b><span>${esc(e[1])}</span></div>${sb(e[0], 'en')}</div>`).join('')}</div>` : ''}
      <div class="tch-sub" id="tSub" aria-live="polite">${playing ? '' : 'Toca ▶ para que el maestro te explique.'}</div>
      <div class="ctrl tch-ctrl"><button id="tPrev" aria-label="Anterior">⏮</button><button class="play" id="tPlay" aria-label="Reproducir">${playing ? '⏸' : '▶'}</button><button id="tNext" aria-label="Siguiente">⏭</button><button id="tRep">↺ Repetir</button><div class="prog">${slides.map((_, j) => `<i class="${j <= si ? 'on' : ''}"></i>`).join('')}</div>${opts.skip ? `<button id="tSkip">${esc(opts.skip)}</button>` : ''}</div></div>`;
    const q = x => box.querySelector(x);
    q('#tPlay').onclick = () => { if (playing) { stop(); } else play(); };
    q('#tPrev').onclick = () => { if (si > 0) { stop(); si--; draw(); play(); } };
    q('#tNext').onclick = () => { stop(); if (si + 1 < slides.length) { si++; draw(); play(); } else { draw(); opts.onEnd && opts.onEnd(); } };
    q('#tRep').onclick = () => { stop(); draw(); play(); };
    if (q('#tSkip')) q('#tSkip').onclick = () => { stop(); opts.onEnd && opts.onEnd(); };
  };
  const stop = () => { tchTok++; playing = false; hush(); const b = box.querySelector('#tPlay'); if (b) b.textContent = '▶'; };
  async function play() {
    const t = ++tchTok; playing = true; box.querySelector('#tPlay').textContent = '⏸';
    const s = slides[si], sub = box.querySelector('#tSub');
    await speakScript(s.voz || [['es', s.t]], (i, l) => {
      box.querySelectorAll('.ex').forEach(x => x.classList.toggle('hl', l[0] === 'en' && +x.dataset.ei === l[2]));
      sub.innerHTML = l[0] === 'en' ? `<b class="enl">${tw(l[1])}</b>` : `<span>${esc(l[1])}</span>`;
    }, () => t === tchTok);
    if (t !== tchTok) return;
    box.querySelectorAll('.ex').forEach(x => x.classList.remove('hl'));
    if (si + 1 < slides.length) { si++; draw(); await wait(400); if (t === tchTok) play(); }
    else { playing = false; draw(); opts.onEnd && opts.onEnd(); }
  };
  draw();
  return { play, stop };
}
/* =============== HOJA DE CLASE (estilo "Cómo se calcula") =============== */
const STOPS = [{ k: 'always', t: 's', es: 'siempre' }, { k: 'usually', t: 's', es: 'normalmente' }, { k: 'every day', t: 's', es: 'todos los días', end: true }, { k: 'right now', t: 'c', es: 'ahorita' }, { k: 'these days', t: 'c', es: 'estos días' }];
const VB = [['exercise', 'exercises', 'exercising', 'hacer ejercicio'], ['work', 'works', 'working', 'trabajar'], ['sleep', 'sleeps', 'sleeping', 'dormir'], ['eat fruit', 'eats fruit', 'eating fruit', 'comer fruta'], ['watch TV', 'watches TV', 'watching TV', 'ver la tele'], ['study', 'studies', 'studying', 'estudiar'], ['run', 'runs', 'running', 'correr']];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function buildSent(su, ti, fo, v) {
  const third = su === 'he' || su === 'she', S = su === 'I' ? 'I' : cap(su), sl = su === 'I' ? 'I' : su;
  const be = su === 'I' ? 'am' : third ? 'is' : 'are', ctr = { I: "I'm", you: "You're", he: "He's", she: "She's", we: "We're", they: "They're" }[su];
  const neg = { I: "I'm not", you: "You aren't", he: "He isn't", she: "She isn't", we: "We aren't", they: "They aren't" }[su];
  if (ti === 's') {
    if (fo === 'a') return [`${S} usually ${third ? v[1] : v[0]}.`, third ? `Con he / she, el verbo lleva -s: ${v[1].split(' ')[0]}.` : 'Con I / you / we / they, el verbo va normal, sin -s.'];
    if (fo === 'n') return [`${S} ${third ? "doesn't" : "don't"} usually ${v[0]}.`, `Negativa en presente simple: ${third ? "doesn't" : "don't"} + verbo normal (sin -s).`];
    return [`${third ? 'Does' : 'Do'} ${sl} usually ${v[0]}?`, `Pregunta en presente simple: ${third ? 'Does' : 'Do'} + persona + verbo normal.`];
  }
  if (fo === 'a') return [`${ctr} ${v[2]} right now.`, `Ahorita → ${be} + verbo-ing (${ctr} = ${S} ${be}).`];
  if (fo === 'n') return [`${neg} ${v[2]} right now.`, `Negativa en presente continuo: ${be} not + verbo-ing.`];
  return [`${cap(be)} ${sl} ${v[2]} right now?`, `Pregunta en presente continuo: ${cap(be)} + persona + verbo-ing.`];
}
function renderH(s, i) {
  const exRow = (e, k) => `<div class="ex" data-k="${k}"><div><b>${tw(e[0])}</b><span>${esc(e[1])}</span></div>${sb(e[0], 'en')}</div>`;
  switch (s.tipo) {
    case 'idea': return `<div class="g2"><div class="exs">${s.ej.map((e, k) => exRow(e, k)).join('')}</div><div class="mt" data-k="m"><h4 style="margin:0 0 6px">Al terminar vas a poder:</h4><ul class="rules">${s.metas.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div></div>`;
    case 'linea': return `<div class="pick vsel">${s.verbos.map((v, k) => `<button data-v="${k}" aria-pressed="${k === 0}">${esc(v[0])}</button>`).join('')}</div>
      <div class="tl"><div class="tlz"><span class="tls">Costumbre → presente simple</span><span class="tlc">Ahora / estos días → presente continuo</span></div>
      <input type="range" min="0" max="4" step="1" value="1" class="tlr" aria-label="Palabra de tiempo"><div class="tll">${STOPS.map((x, k) => `<span data-st="${k}">${esc(x.k)}</span>`).join('')}</div></div>
      <div class="tlout"><small class="tlt"></small><div class="tlsent"></div><div class="tles"></div><div class="tlf"></div><button class="spk tlsay">${SPK}Escuchar</button></div>`;
    case 'pasos': return `<div class="g2">${s.casos.map((c, ci) => `<div class="case" data-k="${ci}"><p class="qq" style="font-size:20px">${tw(c.q)}</p><ol class="steps">${c.pasos.map((p, pi) => `<li data-k="${ci}.${pi}"><b>${esc(p[0])}</b><span>${pi === 3 ? tw(p[1]) : esc(p[1])}</span></li>`).join('')}</ol></div>`).join('')}</div>`;
    case 'builder': return `<div class="bld"><div class="bg"><small>Persona</small><div class="pick" data-bg="su">${['I', 'you', 'he', 'she', 'we', 'they'].map(x => `<button data-x="${x}" aria-pressed="${x === 'I'}">${x}</button>`).join('')}</div></div>
      <div class="bg"><small>Tiempo</small><div class="pick" data-bg="ti"><button data-x="s" aria-pressed="true">usually (costumbre)</button><button data-x="c" aria-pressed="false">right now (ahorita)</button></div></div>
      <div class="bg"><small>Forma</small><div class="pick" data-bg="fo"><button data-x="a" aria-pressed="true">Afirmativa</button><button data-x="n" aria-pressed="false">Negativa</button><button data-x="q" aria-pressed="false">Pregunta</button></div></div>
      <div class="bg"><small>Verbo</small><div class="pick" data-bg="v">${VB.map((v, k) => `<button data-x="${k}" aria-pressed="${k === 0}">${esc(v[0])}</button>`).join('')}</div></div></div>
      <div class="tlout"><small class="bv"></small><div class="tlsent bs"></div><div class="tlf be"></div><button class="spk bsay">${SPK}Escuchar</button></div>`;
    case 'estado': return `<div class="pick est">${s.verbos.map((v, k) => `<button data-k="${k}">${esc(v[0])}</button>`).join('')}</div><div class="estout"><p class="note">Toca un verbo.</p></div>`;
    case 'whenif': return `<div class="pick wsel"><button data-w="When" aria-pressed="true">When (cuando)</button><button data-w="If" aria-pressed="false">If (si)</button></div>
      <div class="bg"><small>Situación</small><div class="pick wsit">${s.sits.map((x, k) => `<button data-k="${k}" aria-pressed="${k === 0}">${esc(x[0])}</button>`).join('')}</div></div>
      <div class="bg"><small>Lo que haces</small><div class="pick wact">${s.acts.map((x, k) => `<button data-k="${k}" aria-pressed="${k === 0}">${esc(x[0])}</button>`).join('')}</div></div>
      <div class="formula"><span>When / If</span>+<span>situación con I</span>+<span>,</span>+<span>lo que haces</span></div>
      <div class="tlout"><small>Pregunta</small><div class="wq"></div><small>Respuesta</small><div class="tlsent wa1"></div><div class="tles wes"></div><div class="tlf">También: <b class="wa2"></b> (sin coma)</div><button class="spk wsay">${SPK}Escuchar</button></div>`;
    case 'reaccion': return `<div class="flow">${s.pasos.map((p, k) => `<div class="fl" data-k="${k}"><small>${k + 1}. ${esc(p[0])}</small><b>${tw(p[1])}</b><span>${esc(p[2])}</span>${sb(p[1], 'en')}</div>`).join('<i class="arr">→</i>')}</div><div class="pick" data-k="f" style="margin-top:12px">${s.frases.map(f => `<button data-say="${esc(f[0])}" data-lang="en">${esc(f[0])} · ${esc(f[1])}</button>`).join('')}</div>`;
    case 'errores': return `<div class="ojo" style="margin-top:0">${s.ojo.map((o, k) => `<div data-k="${k}"><span class="x">❌ ${esc(o[0])}</span><span class="v">✅ ${tw(o[1])}</span><small>${esc(o[2])}</small></div>`).join('')}</div>`;
  }
  return '';
}
function paneHoja(box, c, onDone) {
  const H = c.hoja; let cur = -1;
  box.innerHTML = `<div class="hbar" id="hBar"><div class="hbtn"><button class="pri" id="hPlay">▶ Explicación con voz</button><button id="hPrev">‹ Atrás</button><button id="hNext">Siguiente ›</button><button id="hStop">■ Detener</button></div><div class="hnow" id="hNow">Toca <b>▶ Explicación con voz</b> y el maestro te explica sección por sección. Toca cualquier palabra en inglés para ver qué significa.</div></div>
    ${H.map((s, i) => `<section class="hs" id="hs${i}"><div class="hsh"><b>${i + 1}</b><h3>${esc(s.t)}</h3><button class="hsp" data-hs="${i}">▶ Esta sección</button></div>${s.x ? `<p class="hx">${esc(s.x)}</p>` : ''}<div class="hsb">${renderH(s, i)}</div></section>`).join('')}
    <div class="next" style="justify-content:flex-end"><button class="pri" id="hDone">Ir a la práctica guiada →</button></div>`;
  const sec = i => box.querySelector('#hs' + i), W = {};
  H.forEach((s, i) => {
    const el = sec(i);
    if (s.tipo === 'linea') {
      let vi = 0; const r = el.querySelector('.tlr');
      const draw = () => { const st = STOPS[+r.value], v = s.verbos[vi]; const sent = st.t === 's' ? (st.end ? `I ${v[0]} every day.` : `I ${st.k} ${v[0]}.`) : `${cap(st.k)} I'm ${v[1]}.`;
        el.querySelector('.tlt').textContent = st.t === 's' ? 'PRESENTE SIMPLE · costumbre' : 'PRESENTE CONTINUO · ahora o temporal'; el.querySelector('.tlt').className = 'tlt ' + st.t;
        el.querySelector('.tlsent').innerHTML = tw(sent); el.querySelector('.tles').textContent = `${st.es}: ${v[2]}`;
        el.querySelector('.tlf').textContent = st.t === 's' ? 'Fórmula: I + verbo normal' : "Fórmula: I + am ('m) + verbo-ing";
        el.querySelectorAll('.tll span').forEach((x, k) => x.classList.toggle('on', k === +r.value)); el.querySelector('.tl').dataset.t = st.t; el.querySelector('.tlsay').dataset.say = sent; };
      r.oninput = draw; el.querySelector('.vsel').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; vi = +b.dataset.v; el.querySelectorAll('.vsel button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
      el.querySelectorAll('.tll span').forEach(x => x.onclick = () => { r.value = x.dataset.st; draw(); });
      el.querySelector('.tlsay').setAttribute('data-lang', 'en'); W[i] = { tl: n => { r.value = n; vi = 0; el.querySelectorAll('.vsel button').forEach((x, k) => x.setAttribute('aria-pressed', k === 0)); draw(); } }; draw();
    }
    if (s.tipo === 'builder') {
      const S = { su: 'I', ti: 's', fo: 'a', v: 0 };
      const draw = () => { const [t, why] = buildSent(S.su, S.ti, S.fo, VB[S.v]); el.querySelector('.bs').innerHTML = tw(t); el.querySelector('.be').textContent = why; el.querySelector('.bv').textContent = `${VB[S.v][0]} = ${VB[S.v][3]}`; const b = el.querySelector('.bsay'); b.dataset.say = t; b.dataset.lang = 'en';
        el.querySelectorAll('[data-bg]').forEach(g => g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(S[g.dataset.bg]) === x.dataset.x))); };
      el.querySelector('.bld').onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const g = b.closest('[data-bg]').dataset.bg; S[g] = g === 'v' ? +b.dataset.x : b.dataset.x; draw(); };
      W[i] = { b: (su, ti, fo) => { S.su = su; S.ti = ti; S.fo = fo; S.v = 0; draw(); } }; draw();
    }
    if (s.tipo === 'estado') {
      const show = k => { const v = s.verbos[k]; el.querySelectorAll('.est button').forEach((x, j) => x.setAttribute('aria-pressed', j === k)); el.querySelector('.estout').innerHTML = `<div class="ojo" style="margin-top:8px"><div><span class="v">✅ ${tw(v[1])}</span><span class="x">❌ ${esc(v[2])}</span><small>${esc(v[0])} = ${esc(v[3])} · verbo de estado: sin -ing</small></div></div>`; };
      el.querySelector('.est').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { show(+b.dataset.k); say(s.verbos[+b.dataset.k][1], 'en', { rate: .9 }); } };
      W[i] = { hl: k => show(+k) };
    }
    if (s.tipo === 'whenif') {
      let w = 'When', si = 0, ai = 0;
      const draw = () => { const st = s.sits[si], ac = s.acts[ai], a1 = `${w} ${st[1]}, I ${ac[0]}.`, a2 = `I ${ac[0]} ${w.toLowerCase()} ${st[1]}.`, q = `What do you do ${w.toLowerCase()} you ${st[0]}?`;
        el.querySelector('.wq').innerHTML = tw(q); el.querySelector('.wa1').innerHTML = tw(a1); el.querySelector('.wa2').textContent = a2; el.querySelector('.wes').textContent = `${w === 'When' ? 'Cuando' : 'Si'} ${st[2]}, ${ac[1]}.`; const b = el.querySelector('.wsay'); b.dataset.say = q + ' ' + a1; b.dataset.lang = 'en'; };
      const grp = (cls, fn) => el.querySelector(cls).onclick = e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll(cls + ' button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b); draw(); };
      grp('.wsel', b => w = b.dataset.w); grp('.wsit', b => si = +b.dataset.k); grp('.wact', b => ai = +b.dataset.k); draw();
      W[i] = { w: (x, s1, a1) => { w = x; si = +s1; ai = +a1; [['.wsel', 'w', x], ['.wsit', 'k', s1], ['.wact', 'k', a1]].forEach(([c, d, v]) => el.querySelectorAll(c + ' button').forEach(b => b.setAttribute('aria-pressed', b.dataset[d] === v))); draw(); } };
    }
  });
  const clearHl = () => box.querySelectorAll('.hl').forEach(x => x.classList.remove('hl'));
  // La pantalla sigue al maestro: deja a la vista, debajo de la barra fija, lo que está explicando.
  const hb = box.querySelector('#hBar'); let dest = 0, destT = -1e9;
  const glide = y => { dest = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight)); destT = performance.now(); scrollTo({ top: dest, behavior: 'smooth' }); };
  const follow = els => {
    els = els.filter(Boolean); if (!els.length) return;
    const top = (parseFloat(getComputedStyle(hb).top) || 0) + hb.offsetHeight + 16, room = innerHeight - 20 - top;
    const y0 = scrollY, base = performance.now() - destT < 900 ? dest : y0; // si aún se está moviendo, cuenta desde donde va a quedar
    const R = els.map(e => e.getBoundingClientRect());
    let a = Math.min(...R.map(r => r.top)) + y0, b = Math.max(...R.map(r => r.bottom)) + y0;
    if (b - a > room) { const r = R[R.length - 1]; a = r.top + y0; b = r.bottom + y0; } // no cabe todo: muestra lo más importante
    if (a - base >= top - 4 && b - base <= innerHeight - 16) return;
    glide(a - top - Math.max(0, (room - (b - a)) / 3));
  };
  const act = (i, a) => {
    clearHl(); if (!a) return; const [k, v] = a.split(/:(.*)/s), el = sec(i), out = el.querySelector('.tlout');
    if (k === 'hl') {
      if (W[i] && W[i].hl) W[i].hl(v);
      const t = el.querySelector(`[data-k="${v}"]`), p = v.includes('.') ? el.querySelector(`.case[data-k="${v.split('.')[0]}"]`) : null, o = el.querySelector('.estout .ojo > div');
      [p, t, o].forEach(x => x && x.classList.add('hl')); follow([p, t, o]);
      return;
    }
    if (!W[i] || !W[i][k]) return;
    W[i][k](...v.split(',')); if (out) out.classList.add('hl');
    follow([el.querySelector('.tl, .bld, .formula'), out]);
  };
  const setCur = i => { cur = i; box.querySelectorAll('.hs').forEach((x, j) => x.classList.toggle('on', j === i)); const el = sec(i); if (el) glide(el.getBoundingClientRect().top + scrollY - (hb.offsetHeight + 80)); };
  const rich = t => String(t).split(/(\{[^}]*\})/).map(x => x[0] === '{' ? `<b class="enl">${tw(x.slice(1, -1))}</b>` : esc(x)).join('');
  // La barra muestra la idea clave (l[3]) y no la transcripción de lo que dice el maestro.
  const board = l => l[0] === 'en' ? `<b class="enl">${tw(l[1])}</b>${l[3] ? `<small>${esc(l[3])}</small>` : ''}` : rich(l[3] || l[1]);
  const now = box.querySelector('#hNow'), playBtn = box.querySelector('#hPlay');
  async function playFrom(i, only) {
    const t = ++tchTok; playBtn.textContent = '⏸ Pausar';
    for (let k = i; k < H.length; k++) {
      setCur(k); await wait(450); if (t !== tchTok) return;
      await speakScript(H[k].voz || [['es', H[k].x || H[k].t]], (j, l) => { now.innerHTML = `<b class="hn">${k + 1}</b>` + board(l); act(k, l[2]); }, () => t === tchTok);
      if (t !== tchTok) return; clearHl(); if (only) break;
    }
    if (t === tchTok) { playBtn.textContent = '↺ Escuchar otra vez'; now.innerHTML = only ? 'Listo. Toca <b>Siguiente ›</b> para la próxima sección.' : '¡Terminaste la explicación! Ahora vamos a la <b>práctica guiada</b>.'; if (!only) onDone && onDone(false); }
  }
  const stop = () => { tchTok++; hush(); clearHl(); playBtn.textContent = '▶ Continuar'; };
  playBtn.onclick = () => { if (playBtn.textContent.startsWith('⏸')) stop(); else playFrom(cur < 0 || cur >= H.length - 1 && playBtn.textContent.startsWith('↺') ? 0 : Math.max(0, cur)); };
  box.querySelector('#hStop').onclick = stop;
  box.querySelector('#hNext').onclick = () => { stop(); if (cur + 1 < H.length) playFrom(cur + 1, true); };
  box.querySelector('#hPrev').onclick = () => { stop(); playFrom(Math.max(0, cur - 1), true); };
  box.querySelectorAll('.hsp').forEach(b => b.onclick = () => { stop(); playFrom(+b.dataset.hs, true); });
  box.querySelector('#hDone').onclick = () => { stop(); onDone && onDone(true); };
}

const CPASOS0 = [['intro', 'Introducción'], ['explica', 'Explicación'], ['guiada', 'Práctica guiada'], ['ejer', 'Ejercicios'], ['resumen', 'Repaso final']];
const CPASOSH = [['hoja', 'Clase'], ['guiada', 'Práctica guiada'], ['ejer', 'Ejercicios'], ['resumen', 'Repaso final']];
function paneClase() {
  const u = curU, c = u.clase, k = key(curL, u), C = U(k).clase || (U(k).clase = { st: c.hoja ? 'hoja' : 'intro', best: {}, p: 0 });
  const CPASOS = c.hoja ? CPASOSH : CPASOS0;
  if (c.hoja && (C.st === 'intro' || C.st === 'explica')) C.st = 'hoja';
  const passed = j => (C.best[j] || 0) >= 80, allPassed = () => c.ejercicios.every((_, j) => passed(j));
  if (C.st === 'resumen' && !allPassed()) C.st = 'ejer';
  const st = C.st;
  $('#pane').innerHTML = `<div class="stepper">${CPASOS.map(([id, n], i) => `<button data-cs="${id}" aria-current="${id === st}" class="${CPASOS.findIndex(x => x[0] === st) > i || C.fin ? 'done' : ''}"><b>${id === 'resumen' && !allPassed() ? '🔒' : i + 1}</b>${n}</button>`).join('')}</div><div id="cls"></div>`;
  $('#pane .stepper').onclick = e => { const b = e.target.closest('[data-cs]'); if (b) go(b.dataset.cs); };
  const go = s => { if (s === 'resumen' && !allPassed()) { toast('Primero aprueba los 5 ejercicios (4 de 5 o más)'); s = 'ejer'; } hush(); tchTok++; C.st = s; save(); paneClase(); scrollTo({ top: 0, behavior: 'smooth' }); };
  const box = $('#cls'), nextBtn = (s, label) => `<div class="next" style="justify-content:flex-end"><button class="pri" data-go="${s}">${label} →</button></div>`;
  const wireGo = () => box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  if (st === 'hoja') {
    paneHoja(box, c, manual => { if (manual) go('guiada'); else { const b = box.querySelector('#hDone'); b && b.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  } else if (st === 'intro') {
    box.innerHTML = `<div class="g2 w"><div><div class="card" style="margin-bottom:14px"><small class="note">Clase · ${esc(curL.titulo)} · Unidad ${u.n}</small><h2 style="font-size:clamp(26px,4vw,36px)">${esc(c.intro.t)}</h2><p style="font-size:17px">${esc(c.intro.x)}</p></div><div id="tI"></div></div>
      <div class="card"><h3>Al terminar vas a poder:</h3><ul class="rules">${c.intro.metas.map(m => `<li>${esc(m)}</li>`).join('')}</ul><p class="tip">Toca cualquier palabra en inglés para ver qué significa.</p></div></div>${nextBtn('explica', 'Empezar la explicación')}`;
    teacher($('#tI'), [{ t: 'Así suena lo que vas a aprender', ej: c.intro.situ, voz: c.intro.voz || [['es', c.intro.x]] }], { kicker: 'Introducción' });
  } else if (st === 'explica') {
    const P = c.pasos, i = Math.min(C.p || 0, P.length - 1), p = P[i];
    box.innerHTML = `<div class="card"><div class="qhead"><span>Explicación ${i + 1} de ${P.length}</span></div><div class="qbar"><i style="width:${(i + 1) / P.length * 100}%"></i></div>
      <h2 style="font-size:clamp(24px,3.6vw,32px)">${esc(p.t)}</h2>
      <div class="tch-mini"><button class="spk" id="pT">${SPK}▶ Clase con el maestro</button><div class="tch-sub" id="pSub">Escucha la explicación: el maestro te habla en español y los ejemplos en inglés.</div></div>
      <p style="font-size:17px">${esc(p.x)}</p>
      <ul class="rules">${(p.reglas || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      <h3>Ejemplos</h3><div class="exs">${p.ej.map((e, j) => `<div class="ex" data-ei="${j}"><div><b>${tw(e[0])}</b><span>${esc(e[1])}</span></div>${sb(e[0], 'en')}</div>`).join('')}</div>
      ${(p.ojo || []).length ? `<div class="ojo"><b>Ojo, error común</b>${p.ojo.map(o => `<div><span class="x">❌ ${esc(o[0])}</span><span class="v">✅ ${esc(o[1])}</span></div>`).join('')}</div>` : ''}
      <div class="next" style="justify-content:space-between"><button id="pP" ${i === 0 ? 'disabled' : ''}>← Anterior</button><button class="pri" id="pN">${i + 1 < P.length ? 'Siguiente explicación →' : 'Ir a la práctica guiada →'}</button></div></div>`;
    let on = false;
    $('#pT').onclick = async () => {
      if (on) { on = false; tchTok++; hush(); $('#pT').innerHTML = SPK + '▶ Clase con el maestro'; return; }
      on = true; const t = ++tchTok; $('#pT').innerHTML = SPK + '⏸ Pausar'; const sub = $('#pSub');
      await speakScript(p.voz || [['es', p.x]], (j, l) => { box.querySelectorAll('.ex').forEach(x => x.classList.toggle('hl', l[0] === 'en' && +x.dataset.ei === l[2])); sub.innerHTML = l[0] === 'en' ? `<b class="enl">${tw(l[1])}</b>` : esc(l[1]); }, () => t === tchTok);
      if (t === tchTok) { on = false; $('#pT') && ($('#pT').innerHTML = SPK + '↺ Escuchar otra vez'); box.querySelectorAll('.ex').forEach(x => x.classList.remove('hl')); sub.textContent = 'Listo. Lee los ejemplos y el recuadro de “Ojo”, y sigue con la siguiente explicación.'; }
    };
    $('#pP').onclick = () => { tchTok++; hush(); C.p = i - 1; save(); paneClase(); };
    $('#pN').onclick = () => { tchTok++; hush(); if (i + 1 < P.length) { C.p = i + 1; save(); paneClase(); box.scrollIntoView({ behavior: 'smooth' }); } else go('guiada'); };
  } else if (st === 'guiada') {
    box.innerHTML = `<div class="card"><h2 style="font-size:26px">Práctica guiada</h2><p>Primero ve un ejemplo resuelto. Después te toca a ti, con <b>pista</b> si la necesitas. Aquí no importa equivocarse: es para practicar.</p></div><div id="gx" style="margin-top:14px"></div>`;
    let i = 0; const items = c.guiada;
    const draw = () => {
      const it = items[i];
      $('#gx').innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>${it.ejemplo ? 'Ejemplo resuelto' : 'Te toca'} · ${i + 1} de ${items.length}</span></div><div id="g1"></div><div class="next"><button class="pri" id="gN" ${it.ejemplo ? '' : 'hidden'}>${i + 1 < items.length ? 'Siguiente →' : 'Ir a los ejercicios →'}</button></div></div>`;
      EX[it.tipo]($('#g1'), it, (g) => { const b = $('#gN'); if (!g) b.textContent = 'Entendido, ' + b.textContent.toLowerCase(); b.hidden = false; }, { ejemplo: it.ejemplo });
      $('#gN').onclick = () => { hush(); i++; if (i < items.length) draw(); else go('ejer'); };
    };
    draw();
  } else if (st === 'ejer') {
    const E = c.ejercicios;
    const stx = j => passed(j) ? `<em>✅ Aprobado · ${C.best[j]}%</em>` : (j === 0 || passed(j - 1)) ? `<em class="pend">▶ Disponible${C.best[j] != null ? ` · mejor ${C.best[j]}%` : ''}</em>` : '<em class="lk">🔒 Aprueba el anterior</em>';
    box.innerHTML = `<div class="card"><h2 style="font-size:26px">Ejercicios</h2><p>Son 5 ejercicios de 5 preguntas. <b>Se aprueba con 4 de 5.</b> Cada uno se abre cuando apruebas el anterior, y al aprobar los 5 se abre el repaso final.</p></div>
      <div class="games" style="margin-top:14px">${E.map((e, j) => `<button class="gm ${passed(j) ? 'ok' : ''}" data-e="${j}" ${j > 0 && !passed(j - 1) ? 'aria-disabled="true"' : ''}><b>${j + 1}. ${esc(e.t)}</b><span>${esc(e.x)}</span>${stx(j)}</button>`).join('')}</div><div id="ex" style="margin-top:14px"></div>${allPassed() ? nextBtn('resumen', 'Ir al repaso final') : '<p class="note" style="text-align:right">🔒 El repaso final se abre al aprobar los 5 ejercicios.</p>'}`;
    box.querySelector('.games').onclick = e => {
      const b = e.target.closest('[data-e]'); if (!b) return; const j = +b.dataset.e, set = E[j];
      if (j > 0 && !passed(j - 1)) { toast(`Primero aprueba el ejercicio ${j} (4 de 5)`); return; }
      runSet($('#ex'), set, (ok, tot, errs) => {
        const pc = tot ? Math.round(ok / tot * 100) : 0, pass = pc >= 80; C.best[j] = Math.max(C.best[j] || 0, pc); save(); addXP(ok * 3, set.t);
        $('#ex').innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>${esc(set.t)}</h3><div class="score">${ok} / ${tot}</div><p class="${pass ? 'fb ok' : 'fb no'}" style="text-align:center">${pass ? '✅ ¡Aprobado! ' + (j + 1 < E.length ? 'Ya puedes pasar al siguiente ejercicio.' : 'Aprobaste los 5 ejercicios: ya se abrió el repaso final.') : `Necesitas al menos 4 de 5 para pasar. Revisa tus errores y vuelve a intentarlo.`}</p></div>
          ${errs.length ? `<h3>Tus errores para repasar</h3><ul class="rules">${errs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="fb ok" style="text-align:center">¡Sin errores!</p>'}
          <div class="next" style="justify-content:center"><button class="${pass ? '' : 'pri'}" data-ag>Repetir</button>${!pass ? '<button data-go="hoja">Volver a la clase</button>' : j + 1 < E.length ? `<button class="pri" data-nx>Siguiente ejercicio →</button>` : `<button class="pri" data-go="resumen">Ir al repaso final →</button>`}</div></div>`;
        $('#ex [data-ag]').onclick = () => b.click(); const nx = $('#ex [data-nx]'); if (nx) nx.onclick = () => { paneClase(); setTimeout(() => { const nb = $(`#cls [data-e="${j + 1}"]`); nb && nb.click(); }, 50); }; wireGo();
        box.querySelectorAll('.gm').forEach((g, jj) => { const em = g.querySelector('em'); if (em) em.outerHTML = stx(jj); g.classList.toggle('ok', passed(jj)); if (jj > 0) g.toggleAttribute('aria-disabled', !passed(jj - 1)); });
      });
      $('#ex').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  } else {
    const slides = c.repaso || [{ t: 'Resumen', puntos: c.resumen, voz: [['es', (c.resumen || []).join('. ')]] }];
    box.innerHTML = `<div class="card" style="margin-bottom:14px"><h2 style="font-size:26px">Repaso final con el maestro</h2><p>El maestro repasa contigo lo más importante de la clase y al final te hace unas preguntas rápidas.</p></div><div id="rT"></div><div id="rQ" style="margin-top:14px"></div>`;
    const finishBtns = () => `<div class="card" style="margin-top:14px"><div class="next" style="margin:0"><button class="pri" id="cF">${C.fin ? 'Clase terminada ✓' : 'Terminar la clase · +20 XP'}</button><button data-tab2="cine">Ver la película</button><button data-tab2="conv">Practicar conversación</button><button data-tab2="juegos">Jugar</button><button data-tab2="examen">Presentar el examen</button></div></div>`;
    const quick = () => {
      if (!(c.repasoQ || []).length) { $('#rQ').innerHTML = finishBtns(); wireFin(); return; }
      $('#rQ').innerHTML = `<h3>Preguntas rápidas del maestro</h3><div id="rQ1"></div>`;
      quiz($('#rQ1'), c.repasoQ, (ok, n) => { addXP(ok * 3, 'Preguntas rápidas'); $('#rQ1').innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>${ok === n ? '¡Perfecto! Te quedó muy claro.' : ok >= n - 1 ? '¡Muy bien!' : 'Repasa la explicación y vuelve a intentarlo.'}</h3><div class="score">${ok} / ${n}</div></div></div>` + finishBtns(); wireFin(); });
      $('#rQ').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const wireFin = () => { const f = $('#cF'); if (f) f.onclick = () => { if (!C.fin) { C.fin = true; addXP(20, 'Clase terminada'); f.textContent = 'Clase terminada ✓'; view.querySelectorAll('.stepper button').forEach(b => b.classList.add('done')); } }; box.querySelectorAll('[data-tab2]').forEach(b => b.onclick = () => setTab(b.dataset.tab2)); };
    let quizzed = false;
    teacher($('#rT'), slides, { kicker: 'Repaso final', skip: 'Ir a las preguntas', onEnd: () => { if (!quizzed) { quizzed = true; quick(); } } });
  }
  wireGo();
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
    if (right) { fb.className = 'fb ok'; fb.textContent = '¡Correcto! ' + target; }
    else { fb.className = 'fb no'; const T = toks.map(w => w.toLowerCase()); fb.innerHTML = `Revisa el orden:<div class="errx"><div><span class="x">Tu oración: ${got.map((w, i) => `<u class="${w.toLowerCase() === T[i] ? 'gw' : 'bw'}">${esc(w)}</u>`).join(' ')}</span><span class="v">Correcta: ${esc(target)}</span>${opts.why ? `<small>${esc(opts.why)}</small>` : '<small>Las palabras en rojo están en otro lugar o sobran.</small>'}</div></div>`; }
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
    const go = () => { i++; if (i < qs.length) draw(); else end(); };
    if (right) { await wait(1300); go(); }
    else { $('#rC').innerHTML = `Era: <b>${esc(w[0])}</b> ${esc(w[2])} = ${esc(w[1])}`; box.querySelector('.kbig').insertAdjacentHTML('beforeend', '<div class="kbtns"><button class="k1" id="rGoN">Entendido ▶</button></div>'); $('#rGoN').onclick = go; }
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
    box.innerHTML = `<p class="qq">${tw(it.q)}</p><div class="opts">${o.map((x, j) => `<button data-j="${j}">${esc(x.t)}</button>`).join('')}</div><div class="fb"></div>`;
    box.querySelector('.opts').onclick = e => { const b = e.target.closest('button'); if (!b || box.querySelector('.ok')) return; const x = o[b.dataset.j]; box.querySelectorAll('.opts button').forEach((y, j) => { if (o[j].ok) y.classList.add('ok'); }); if (!x.ok) b.classList.add('no'); const f = box.querySelector('.fb'); f.className = 'fb ' + (x.ok ? 'ok' : 'no'); f.innerHTML = x.ok ? '¡Correcto! ' + esc(it.why) : `<div class="errx"><div><span class="x">Elegiste: ${esc(x.t)}</span><span class="v">Correcto: ${esc(it.o[it.a])}</span><small>${esc(it.why)}</small></div></div>`; done(x.ok); };
  } else if (it.t === 'voc' || it.t === 'oye') {
    const o = opts(it.v[1], it.pool.map(v => v[1])), oye = it.t === 'oye';
    box.innerHTML = `${oye ? `<div style="text-align:center"><button class="spk" id="vP" style="font-size:18px;padding:14px 26px">${SPK}Escuchar</button></div><div class="big">?</div>` : `<p class="note" style="margin:0">¿Qué significa?</p><div class="big" style="display:flex;justify-content:center;gap:10px;align-items:center">${esc(it.v[0])} ${sb(it.v[0], 'en')}</div>`}<div class="opts">${o.map(x => `<button data-e="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="fb"></div>`;
    if (oye) { $('#vP').onclick = () => say(it.v[0], 'en', { rate: .8 }); say(it.v[0], 'en', { rate: .85 }); }
    box.querySelector('.opts').onclick = e => { const b = e.target.closest('button'); if (!b || box.querySelector('.ok')) return; const good = b.dataset.e === it.v[1]; box.querySelectorAll('.opts button').forEach(y => { if (y.dataset.e === it.v[1]) y.classList.add('ok'); }); if (!good) b.classList.add('no'); if (oye) box.querySelector('.big').textContent = it.v[0]; const f = box.querySelector('.fb'); f.className = 'fb ' + (good ? 'ok' : 'no'); markWord(it.v[0], it.v[1], good); const ch = it.pool.find(v => v[1] === b.dataset.e); f.innerHTML = good ? '¡Bien! ' + esc(it.v[0] + ' = ' + it.v[1]) : `<div class="errx"><div><span class="x">Elegiste: ${esc(b.dataset.e)}${ch ? ` (eso es “${esc(ch[0])}”)` : ''}</span><span class="v">Correcto: ${esc(it.v[0])} = ${esc(it.v[1])}</span></div></div>`; done(good); };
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
  a.querySelector('#kO').onclick = e => { const b = e.target.closest('button'); if (!b || left <= 0) return; if (b.dataset.e === w[1]) { score++; b.classList.add('ok'); markWord(w[0], w[1], true); } else { b.classList.add('no'); left = Math.max(1, left - 3); markWord(w[0], w[1], false); } a.querySelector('#kInfo').textContent = 'Puntos: ' + score; setTimeout(next, 250); };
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
  const ans = async (b, w) => { if (!b || lock) return; lock = true; const good = b.dataset.w === w[0]; box.querySelectorAll('[data-w]').forEach(x => { if (x.dataset.w === w[0]) x.classList.add('ok'); }); const fin = () => { i++; if (i < qs.length) draw(); else endQ(); }; if (good) { ok++; cheer($('#mC')); await wait(1200); fin(); } else { b.classList.add('no'); $('#mC').innerHTML = `Era: <b>${esc(w[0])}</b> ${esc(w[2])} = ${esc(w[1])}`; box.querySelector('.kbig').insertAdjacentHTML('beforeend', '<div class="kbtns"><button class="k1" id="mGoN">Entendido ▶</button></div>'); $('#mGoN').onclick = fin; await say(w[0], 'en', { rate: .8 }); } };
  const endQ = () => { onEnd(ok); box.innerHTML = `<div class="kbig" style="margin-top:16px"><div class="sticker">🏆</div><h2 style="font-size:34px">¡${ok} de ${qs.length}!</h2><div class="kbtns"><button class="k1" id="mA">Otra vez</button></div></div>`; say('¡Muy bien! Acertaste ' + ok + ' de ' + qs.length, 'es'); $('#mA').onclick = () => kMixQuiz(box, W, n, onEnd); };
  draw();
}


/* =============== MIS PALABRAS: página =============== */
function palabras() {
  hush(); stopCine(); curU = null; document.title = 'Mis palabras · Inglés';
  const W = W8();
  if (!Object.keys(W).length) allUnits().filter(x => seen(x.k)).forEach(x => x.u.v.forEach(v => addWord(v[0], v[1])));
  const all = Object.values(W), due = dueWords(), hard = hardWords(), dom = all.filter(w => w.b >= 4);
  view.style.setProperty('--lv', '#ffc23c');
  view.innerHTML = `<section class="uhead"><div class="wrap" style="padding-bottom:20px"><a class="back" href="#inicio">← Inicio</a><h1>Mis palabras</h1><p class="sub">Tu mazo personal de vocabulario. Las palabras que fallas regresan más seguido; las que ya sabes, cada vez menos.</p></div></section>
  <section class="pane"><div class="wrap">
    <div class="stats2"><div><b>${due.length}</b><span>para repasar hoy</span></div><div><b>${hard.length}</b><span>difíciles</span></div><div><b>${dom.length}</b><span>dominadas</span></div><div><b>${all.length}</b><span>en tu mazo</span></div></div>
    <div class="card" style="margin-top:16px"><h2 style="font-size:24px">¿Qué practicamos?</h2>
      <div class="pick" id="pDeck"><button data-d="hoy" aria-pressed="true">Repaso de hoy (${due.length})</button><button data-d="dif" aria-pressed="false">Difíciles (${hard.length})</button><button data-d="todas" aria-pressed="false">Todas (${all.length})</button></div>
      <h3 style="margin-top:16px">¿Con qué juego?</h3>
      <div class="pick" id="pGame"><button data-g="mix" aria-pressed="true">Mezclado</button><button data-g="tar" aria-pressed="false">Tarjetas</button><button data-g="oye" aria-pressed="false">Escucha y elige</button><button data-g="esc" aria-pressed="false">Escribe la palabra</button><button data-g="mem" aria-pressed="false">Memorama</button><button data-g="rush" aria-pressed="false">Contrarreloj</button></div>
      <div class="next"><button class="pri" id="pGo" style="font-size:18px;padding:12px 26px">Empezar →</button><button id="pAdd">Agregar palabras de unidades</button></div></div>
    <div id="px" style="margin-top:16px"></div>
    <div class="card" style="margin-top:16px"><h2 style="font-size:24px">Tu mazo</h2><input type="search" id="pS" class="gap wide" placeholder="Buscar palabra…" aria-label="Buscar palabra"><div class="lst" id="pL" style="max-height:420px;overflow:auto"></div></div>
  </div></section>`;
  let deck = 'hoy', game = 'mix';
  const pick = (id, attr, set) => $(id).onclick = e => { const b = e.target.closest(`[data-${attr}]`); if (!b) return; $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); set(b.dataset[attr]); };
  pick('#pDeck', 'd', v => deck = v); pick('#pGame', 'g', v => game = v);
  const lvl = w => ['Nueva', 'Aprendiendo', 'Aprendiendo', 'Casi', 'Dominada', 'Dominada'][w.b];
  const list = q => { const f = normA(q || ''); $('#pL').innerHTML = Object.values(W8()).filter(w => !f || normA(w.en).includes(f) || w.es.toLowerCase().includes(f)).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 300).map(w => `<div><span><b>${esc(w.en)}</b> · ${esc(w.es)} <small class="note">· ${lvl(w)}${w.miss ? ` · fallada ${w.miss}` : ''}</small></span><span style="display:flex;gap:6px">${sb(w.en, 'en')}<button data-del="${esc(w.en)}" aria-label="Quitar">✕</button></span></div>`).join('') || '<p class="note">Todavía no tienes palabras. Toca “Agregar palabras de unidades”.</p>'; };
  list(); $('#pS').oninput = e => list(e.target.value);
  $('#pL').onclick = e => { const b = e.target.closest('[data-del]'); if (b) { delete W8()[b.dataset.del.toLowerCase()]; save(); list($('#pS').value); } };
  $('#pAdd').onclick = () => {
    $('#px').innerHTML = `<div class="card"><h3>Elige unidades para agregar su vocabulario</h3>${LV.map(L => `<h4 style="margin:12px 0 6px">${esc(L.titulo)}</h4><div class="pick">${L.unidades.map(u => `<button data-k="${key(L, u)}" aria-pressed="false"><b>${u.n}</b> ${esc(u.t)}</button>`).join('')}</div>`).join('')}<div class="next"><button class="pri" id="pAddGo">Agregar</button></div></div>`;
    const sel = new Set(); $('#px .card').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { sel.has(b.dataset.k) ? sel.delete(b.dataset.k) : sel.add(b.dataset.k); b.setAttribute('aria-pressed', sel.has(b.dataset.k)); } };
    $('#pAddGo').onclick = () => { let n = 0; allUnits().filter(x => sel.has(x.k)).forEach(x => x.u.v.forEach(v => { if (!W8()[v[0].toLowerCase()]) n++; addWord(v[0], v[1]); })); toast(n + ' palabras agregadas'); palabras(); };
    $('#px').scrollIntoView({ behavior: 'smooth' });
  };
  $('#pGo').onclick = () => {
    let ws = deck === 'hoy' ? dueWords() : deck === 'dif' ? hardWords() : Object.values(W8());
    if (!ws.length) { toast(deck === 'hoy' ? '¡Ya repasaste todo lo de hoy!' : 'No hay palabras en ese grupo'); return; }
    ws = shuffle(ws).slice(0, game === 'mem' ? 6 : 20);
    const pool = Object.values(W8()).map(w => [w.en, w.es]), pairs = ws.map(w => [w.en, w.es]);
    if (game === 'rush') rushOn($('#px'), pairs.length >= 4 ? pairs : pool, sc => addXP(sc, 'Contrarreloj'));
    else if (game === 'mem') wordMemo($('#px'), pairs);
    else wordSession($('#px'), ws, game, pool);
    $('#px').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  scrollTo(0, 0);
}
function wordSession(box, ws, game, pool) {
  let i = 0, ok = 0; const miss = [];
  const draw = () => {
    const w = ws[i], g = game === 'mix' ? ['tar', 'oye', 'esc'][Math.random() * 3 | 0] : game;
    box.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>Palabra ${i + 1} de ${ws.length}</span><span>Aciertos: ${ok}</span></div><div class="qbar"><i style="width:${i / ws.length * 100}%"></i></div><div id="w1"></div><div class="next"><button class="pri" id="wN" hidden></button></div></div>`;
    const b1 = box.querySelector('#w1');
    const done = (good, msg) => { markWord(w.en, w.es, good); if (good) ok++; else miss.push(w); const n = box.querySelector('#wN'); n.textContent = (good ? '' : 'Entendido, ') + (i + 1 < ws.length ? 'siguiente →' : 'ver resultado →'); n.textContent = n.textContent[0].toUpperCase() + n.textContent.slice(1); n.hidden = false; n.focus({ preventScroll: true }); if (msg) b1.insertAdjacentHTML('beforeend', msg); };
    if (g === 'tar') {
      b1.innerHTML = `<p class="note" style="margin:0">¿Te acuerdas qué significa?</p><div class="big" style="display:flex;gap:10px;justify-content:center;align-items:center">${esc(w.en)} ${sb(w.en, 'en')}</div><div class="next" style="justify-content:center"><button class="pri" id="tV">Ver significado</button></div>`;
      say(w.en, 'en', { rate: .85 });
      b1.querySelector('#tV').onclick = () => { b1.querySelector('.next').outerHTML = `<p class="big" style="color:var(--coral);font-size:clamp(24px,4vw,34px)">${esc(w.es)}</p><p class="note" style="text-align:center">Sé honesto: así la app sabe cuándo volver a preguntarte.</p><div class="next" style="justify-content:center"><button id="tN">No la sabía</button><button class="pri" id="tY">Sí la sabía</button></div>`; b1.querySelector('#tY').onclick = () => { b1.querySelector('.next').remove(); done(true); }; b1.querySelector('#tN').onclick = () => { b1.querySelector('.next').remove(); done(false, '<p class="note" style="text-align:center">Te la vuelvo a preguntar pronto.</p>'); }; };
    } else if (g === 'oye') {
      const opts = shuffle([w.es, ...shuffle(pool.filter(p => p[1] !== w.es).map(p => p[1])).slice(0, 3)]);
      b1.innerHTML = `<div style="text-align:center"><button class="spk" id="oP" style="font-size:18px;padding:14px 26px">${SPK}Escuchar</button></div><div class="big">?</div><div class="opts">${opts.map(o => `<button data-e="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="fb"></div>`;
      b1.querySelector('#oP').onclick = () => say(w.en, 'en', { rate: .75 }); say(w.en, 'en', { rate: .85 });
      b1.querySelector('.opts').onclick = e => { const b = e.target.closest('button'); if (!b || b1.querySelector('.opts .ok')) return; const good = b.dataset.e === w.es; b1.querySelectorAll('.opts button').forEach(x => { if (x.dataset.e === w.es) x.classList.add('ok'); }); if (!good) b.classList.add('no'); b1.querySelector('.big').textContent = w.en; const ch = pool.find(p => p[1] === b.dataset.e); b1.querySelector('.fb').innerHTML = good ? `<p class="fb ok">¡Bien! ${esc(w.en)} = ${esc(w.es)}</p>` : `<div class="errx"><div><span class="x">Elegiste: ${esc(b.dataset.e)}${ch ? ` (eso es “${esc(ch[0])}”)` : ''}</span><span class="v">Escuchaste: ${esc(w.en)} = ${esc(w.es)}</span></div></div>`; done(good); };
    } else {
      b1.innerHTML = `<p class="note" style="margin:0">Escribe en inglés:</p><div class="big" style="color:var(--coral)">${esc(w.es)}</div><input class="gap wide" id="eI" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Escribe aquí" aria-label="Palabra en inglés"><div class="next"><button class="pri" id="eC">Revisar</button><button id="eH">Pista</button></div><div class="fb"></div>`;
      const inp = b1.querySelector('#eI'); setTimeout(() => inp.focus({ preventScroll: true }), 50); let hint = 0, tries = 0;
      b1.querySelector('#eH').onclick = () => { hint = Math.min(w.en.length, hint + 1); inp.placeholder = w.en.slice(0, hint) + '…'; };
      const check = () => { const v = inp.value.trim(); if (!v) return; tries++; const good = sameA(v, w.en); if (good || tries >= 2) { inp.disabled = true; b1.querySelector('.next').remove(); say(w.en, 'en', { rate: .85 }); b1.querySelector('.fb').innerHTML = good ? `<p class="fb ok">¡Correcto! ${esc(w.en)}</p>` : `<div class="errx"><div><span class="x">Pusiste: ${esc(v)}</span><span class="v">Correcto: ${esc(w.en)}</span><small>Fíjate letra por letra y escúchala.</small></div></div>`; done(good && tries === 1 && hint === 0); } else { b1.querySelector('.fb').innerHTML = '<p class="fb no">Casi. Revisa cómo se escribe y prueba otra vez (puedes pedir una pista).</p>'; } };
      b1.querySelector('#eC').onclick = check; inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    }
    box.querySelector('#wN').onclick = () => { hush(); i++; if (i < ws.length) draw(); else end(); };
  };
  const end = () => { addXP(ok * 2, 'Repaso de palabras'); box.innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>Repaso terminado</h3><div class="score">${ok} / ${ws.length}</div></div>${miss.length ? `<h3>Para seguir practicando</h3><div class="lst">${miss.map(w => `<div><span><b>${esc(w.en)}</b> = ${esc(w.es)}</span>${sb(w.en, 'en')}</div>`).join('')}</div>` : '<p class="fb ok" style="text-align:center">¡Te las sabes todas!</p>'}<div class="next" style="justify-content:center"><button class="pri" id="wA">Volver a Mis palabras</button></div></div>`; box.querySelector('#wA').onclick = palabras; };
  draw();
}
function wordMemo(box, pairs) {
  const cards = shuffle(pairs.flatMap((p, i) => [{ i, t: p[0], en: 1 }, { i, t: p[1], en: 0 }])); let open = [], got = 0, tries = 0, lock = false;
  box.innerHTML = `<div class="arena" style="margin-top:0"><div class="ahead"><span>Memorama</span><span id="mI">Intentos: 0 · Parejas: 0/${pairs.length}</span></div><div class="mem">${cards.map((c, j) => `<button class="mc ${c.en ? '' : 'es'}" data-j="${j}">${esc(c.t)}</button>`).join('')}</div></div>`;
  box.querySelector('.mem').onclick = e => {
    const b = e.target.closest('.mc'); if (!b || lock || b.classList.contains('open')) return; const c = cards[b.dataset.j]; b.classList.add('open'); if (c.en) say(c.t, 'en', { rate: .9 }); open.push(b); if (open.length < 2) return; tries++;
    const [x, y] = open.map(o => cards[o.dataset.j]);
    if (x.i === y.i) { open.forEach(o => o.classList.add('ok')); open = []; got++; markWord(pairs[x.i][0], pairs[x.i][1], true); } else { lock = true; setTimeout(() => { open.forEach(o => o.classList.remove('open')); open = []; lock = false; }, 900); }
    box.querySelector('#mI').textContent = `Intentos: ${tries} · Parejas: ${got}/${pairs.length}`;
    if (got === pairs.length) { addXP(10, 'Memorama'); setTimeout(() => { box.insertAdjacentHTML('beforeend', '<div class="next" style="justify-content:center"><button class="pri" id="mB">Volver a Mis palabras</button></div>'); box.querySelector('#mB').onclick = palabras; }, 500); }
  };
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
    <button id="verBienv" style="width:100%;margin-top:6px">🤖 Ver pantalla de bienvenida</button><p class="note">Versión ${APP_VERSION}</p></div>`;
  const q = s => $('#sheet').querySelector(s);
  q('#shX').onclick = closeSheet;
  q('#verBienv').onclick = () => { closeSheet(); window.mostrarBienvenida && window.mostrarBienvenida(); };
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
  if (h === 'palabras') { if (MODO !== 'adulto') { MODO = 'adulto'; ls.set('ingles-modo', MODO); bar(); } return palabras(); }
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
loadData().then(() => { route(); loadDic(); }).catch(() => { $('#loadMsg').textContent = 'No se pudieron cargar las clases. Revisa tu conexión la primera vez que abras la app.'; });
})();
