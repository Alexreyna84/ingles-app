/* Inglés paso a paso: app instalable, funciona sin internet y sincroniza con Firebase cuando hay conexión. */
(() => {
'use strict';
const APP_VERSION = '1.7.0';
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
function save() { ls.set('ingles-app', ST); Sync.queue(); try { pathUpd(); } catch (e) {} }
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
    // Conversación, clase y vocabulario: se queda el mejor resultado de los dos lados.
    const mejor = (p = {}, q = {}) => { const o = Object.assign({}, p); for (const j in q) o[j] = Math.max(o[j] || 0, q[j] || 0); return o; };
    if (x.conv || y.conv) a.u[k].conv = mejor(x.conv, y.conv);
    if (x.clase || y.clase) { const c = x.clase || {}, d = y.clase || {}; a.u[k].clase = Object.assign({}, d, c, { best: mejor(c.best, d.best) }); ['fin', 'hj', 'gd'].forEach(f => { if (c[f] || d[f]) a.u[k].clase[f] = 1; }); }
    if (x.voc || y.voc) { const c = x.voc || {}, d = y.voc || {}; a.u[k].voc = Object.assign({}, d, c, { rd: mejor(c.rd, d.rd) }); if (c.fin || d.fin) a.u[k].voc.fin = 1; }
    if (x.jg || y.jg) a.u[k].jg = 1;
    if (x.jgs || y.jgs) a.u[k].jgs = mejor(x.jgs, y.jgs);
    if (x.pl || y.pl) a.u[k].pl = ((y.pl || {}).t || 0) > ((x.pl || {}).t || 0) ? y.pl : x.pl || y.pl;
  }
for (const k in (r.learned || {})) a.learned[k] = 1;
  if (!a.last && r.last) a.last = r.last;
  if (r.vb) { // verbos: se juntan las rondas hechas, y de los fallados gana lo más reciente
    const c = a.vb || {}, d = r.vb, f = Object.assign({}, d.f || {}); for (const k in (c.f || {})) if (!f[k] || (c.f[k].t || 0) >= (f[k].t || 0)) f[k] = c.f[k];
    a.vb = Object.assign({}, d, c, { rd: Object.assign({}, d.rd || {}, c.rd || {}), f });
  }
  a.words = a.words || {}; for (const k in (r.words || {})) { const x = a.words[k], y = r.words[k]; if (!x || (y.t || 0) > (x.t || 0)) a.words[k] = y; }
  const n = ST.nino, q = remote.nino || {};
  n.xp = Math.max(n.xp || 0, q.xp || 0); n.days = [...new Set([...(n.days || []), ...(q.days || [])])].sort().slice(-400);
  for (const k in (q.k || {})) { const x = n.k[k] || {}, y = q.k[k] || {}; n.k[k] = { stars: Math.max(x.stars || 0, y.stars || 0), steps: Object.assign({}, y.steps || {}, x.steps || {}), p: Math.max(x.p || 0, y.p || 0) }; }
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
  if (!o.slow) slowTok++;
  text = speakable(text, lang);
  return new Promise(res => {
    const W = wordsOf(text); let done = false, tm, fake, gotB = false; const hb = ++hablaN; document.documentElement.classList.add('habla');
    const fin = () => { if (done) return; done = true; if (hb === hablaN) document.documentElement.classList.remove('habla'); clearTimeout(tm); clearInterval(fake); o.onWord && o.onWord(W.length); res(); };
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
// Despacio de verdad: palabra por palabra, con pausas. Así se nota aunque la voz del celular no cambie de velocidad.
let slowTok = 0, hablaN = 0; // hablaN: mueve la boca del robot solo mientras se oye la voz
async function saySlow(text, voice = 0) {
  hush(); const t = slowTok, W = speakable(text, 'en').split(' ').filter(w => /[\p{L}\d]/u.test(w));
  for (const w of W) { await say(w, 'en', { rate: .55, voice, slow: true }); if (t !== slowTok) return; await wait(260); if (t !== slowTok) return; }
}
function hush() { slowTok++; hablaN++; document.documentElement.classList.remove('habla'); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }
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
// Compara lo que oyó el micrófono: iguala contracciones, números (8 = eight) y letras parecidas.
const NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const SUENA = { one: ['won'], two: ['to', 'too'], four: ['for'], eight: ['ate'], red: ['read'], blue: ['blew'], eyes: ['ice'], nose: ['knows'], feet: ['feed'], bird: ['bert'], read: ['red'], hi: ['high'], cough: ['coffee', 'cuff'], son: ['sun'] };
const normW = t => normA(t).replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean).map(w => /^\d+$/.test(w) && NUMW[+w] ? NUMW[+w] : w);
function dist(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
const near = (w, h) => w === h || (SUENA[w] || []).includes(h) || (w.length > 3 && h.length > 2 && dist(w, h) <= (w.length > 6 ? 2 : 1));
function scoreSpeech(target, alts) {
  const T = normW(target); let best = { pct: 0, ok: T.map(() => false), heard: '' };
  for (const a of alts) {
    const pool = normW(a), junto = pool.join('') === T.join('');
    const ok = T.map(w => { if (junto) return true; let i = pool.indexOf(w); if (i < 0) i = pool.findIndex(h => near(w, h)); if (i >= 0) { pool.splice(i, 1); return true; } return false; });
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
let LV = [], KD = [], PROX = [], PLA = {}, MAN = {};
async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); }
async function loadData() {
  let man = { adulto: [], nino: [], proximos: [] };
  try { man = await getJSON('data/niveles.json'); } catch (e) {}
  MAN = man;
  const [base, cls, pla, vb, nuevos] = await Promise.all([Promise.all([...(man.adulto || []), ...(man.nino || [])].map(f => getJSON(f).catch(() => null))), Promise.all((man.clases || []).map(f => getJSON(f).catch(() => ({})))), getJSON('data/platica.json').catch(() => PLA), getJSON('data/verbos.json').catch(() => null), nivelesGuardados()]);
  const extra = Object.assign({}, ...cls); PLA = Object.assign({}, pla); if (vb) armaVerbos(vb);
  // Junta todo por nivel: los de la app, los que subiste a GitHub y los importados a mano. Una unidad suelta entra en su nivel.
  const all = new Map();
  for (const j of [...base.filter(Boolean), ...nuevos, ...ls.get('ingles-importados', []).map(j => Object.assign({ importado: true }, j))]) {
    if (!j || !j.nivel) continue; const c = j.modo === 'nino' ? 'lecciones' : 'unidades', id = c + j.nivel, y = all.get(id); if (!Array.isArray(j[c])) continue;
    if (!y) { all.set(id, Object.assign({}, j, { [c]: j[c].slice().sort((a, b) => a.n - b.n) })); continue; }
    const m = new Map(y[c].map(u => [u.n, u])); j[c].forEach(u => m.set(u.n, u)); y[c] = [...m.values()].sort((a, b) => a.n - b.n); y.dic = Object.assign({}, y.dic, j.dic); if (j.importado) y.importado = true;
  }
  LV = [...all.values()].filter(j => j.modo !== 'nino' && Array.isArray(j.unidades)).sort((a, b) => a.nivel - b.nivel);
  // Las clases y los dibujos del vocabulario vienen en archivos aparte: aquí se juntan con su unidad.
  for (const L of LV) for (const u of L.unidades) { if (u.bip) PLA[key(L, u)] = u.bip; const x = u.corta || extra[key(L, u)]; if (!x) continue; if (x.vx) u.v = u.v.map((v, i) => v.length > 2 ? v : v.concat(x.vx[i] || [])); if (x.hoja && !u.clase) u.clase = expandClase(x); }
  KD = [...all.values()].filter(j => j.modo === 'nino' && Array.isArray(j.lecciones)).sort((a, b) => a.nivel - b.nivel);
  PROX = (man.proximos || []).filter(p => !LV.some(l => l.nivel === p.nivel));
}
// Convierte la clase del formato corto (data/clases-N.json) al formato que usa la app.
function expandClase(x) {
  const voz = l => l[0][0] === '>' ? ['en', l[0].slice(1), l[1], l[2]] : ['es', ...l];
  const verbo = i => { const L = i[0].split(' ~ '); return { tipo: 'verbo', conv: L.map((t, n) => [n % 2 ? 'B' : 'A', t]), es: i[1] ? i[1].split(' ~ ') : null, why: i[2], hint: i[3] }; };
  const pista = i => ({ tipo: 'pista', q: i[0], es: i[1], cue: i[2], ans: i[3], hint: i[4] });
  const error = i => { const T = i[0].split(' '), B = i[1].split(' '); let a = T.findIndex((_, n) => B.every((b, m) => T[n + m] === b)); if (a < 0) a = 0; const o = shuffle(i[2]); return { tipo: 'error', s: i[0], bad: B.map((_, m) => a + m), opts: o, a: o.indexOf(i[2][0]), why: i[3], es: i[4] + ' (incorrecta)' }; };
  const dial = d => ({ p: d.p, l: d.l.map(l => typeof l[1] === 'string' ? l : [l[0], null, l[1].map((o, n) => [o[0], n ? 0 : 1, o[1], o[2] || ''])]) });
  const sobre = i => ({ s: i[0], neg: i[1], es: i[2] });
  const T = [['verbo', verbo, 'Completa con la forma correcta', 'Completa los espacios usando la pista de los paréntesis.'], ['pista', pista, 'Contesta con la pista', 'Contesta con la pista. Puedes armar la respuesta con fichas o escribirla.'], ['error', error, 'Encuentra el error', 'Toca la parte que está mal y luego elige cómo se corrige.'], ['dialogo', dial, 'Completa el diálogo', 'Elige la mejor respuesta para que la plática siga. Son 5 respuestas en total.'], ['sobreti', sobre, 'Sobre ti', '¿Es cierto para ti? Si es falso, arma la oración contraria.']];
  return {
    hoja: x.hoja.map(s => Object.assign({}, s, { voz: s.voz.map(voz) })),
    guiada: x.g.map((i, n) => Object.assign(Array.isArray(i[3]) ? pista(i) : verbo(i), n ? {} : { ejemplo: true })),
    ejercicios: T.map(([tipo, f, t, d], n) => ({ tipo, t, x: d, items: x.e[n].map(f) })),
    resumen: x.r,
    repaso: x.rp.map(([t, puntos, ej, v]) => ({ t, puntos, ej, voz: v.map(l => l[0] === '>' ? ['en', l.slice(1), ej.findIndex(e => e[0] === l.slice(1))] : ['es', l]) })),
    repasoQ: x.rq
  };
}
function validLevel(j) {
  if (!j || typeof j !== 'object' || !j.id || typeof j.nivel !== 'number') return 'Falta id o nivel.';
  if (j.modo === 'nino') { if (!Array.isArray(j.lecciones) || !j.lecciones.length) return 'No trae lecciones.'; for (const l of j.lecciones) if (!l.n || !l.t || !Array.isArray(l.w) || !l.cuento) return 'Lección incompleta: ' + (l.t || l.n); }
  else { if (!Array.isArray(j.unidades) || !j.unidades.length) return 'No trae unidades.'; for (const u of j.unidades) if (!u.n || !u.t || !u.g || !Array.isArray(u.v) || !u.d || !Array.isArray(u.q)) return 'Unidad incompleta: ' + (u.t || u.n); }
  return '';
}
/* =============== NIVELES NUEVOS: se detectan solos al subirlos a GitHub =============== */
// Un archivo puede traer un nivel completo o una sola unidad (nivel-3-u1.json). Aquí se dejan iguales.
function pieza(j) {
  if (!j || typeof j !== 'object') return j; const nino = j.modo === 'nino', uno = nino ? 'leccion' : 'unidad', c = nino ? 'lecciones' : 'unidades', L = nino ? 'k' : 'n';
  if (j[uno] && !j[c]) { j[c] = [j[uno]]; delete j[uno]; }
  if (Array.isArray(j[c]) && j[c].length === 1 && j[c][0]) j.id = `${L}${j.nivel}-${nino ? 'l' : 'u'}${j[c][0].n}`; else if (!j.id) j.id = L + j.nivel;
  j.titulo = j.titulo || 'Nivel ' + j.nivel; j.color = /^#[0-9a-f]{6}$/i.test(j.color || '') ? j.color : ['#2f7ea0', '#06a77d', '#9b5de5', '#ff6b4a'][j.nivel % 4]; return j;
}
// Revisa que no le falte nada. Regresa la lista de errores, en español, para pasársela a Claude.
function revisaNivel(j) {
  const v0 = validLevel(j); if (v0) return [v0]; const E = [], S = x => typeof x === 'string' && x.trim() !== '', par = (a, n = 2) => Array.isArray(a) && a.slice(0, n).every(S) && a.length >= n;
  if (!Number.isInteger(j.nivel) || j.nivel < 1 || j.nivel > 89) E.push('"nivel" debe ser un número entero, por ejemplo 3.');
  const lista = (d, x, n, f, t) => { if (!Array.isArray(x) || x.length < n) d(`${t}: hacen falta al menos ${n}.`); else x.forEach((y, i) => { let ok = false; try { ok = f(y); } catch (e) {} if (!ok) d(`${t}: el número ${i + 1} está mal escrito.`); }); };
  const dialogo = d => S(d.t) && Array.isArray(d.p) && d.p.length === 2 && d.l.length >= 4 && d.l.every(l => (l[0] === 0 || l[0] === 1) && S(l[1]) && S(l[2]));
  const visto = new Set();
  for (const u of j.lecciones && j.modo === 'nino' ? j.lecciones : j.unidades) {
    const d = m => E.push(`${j.modo === 'nino' ? 'Lección' : 'Unidad'} ${u.n} (${u.t}): ${m}`);
    if (!Number.isInteger(u.n)) d('"n" debe ser un número entero.'); if (visto.has(u.n)) d('el número está repetido.'); visto.add(u.n);
    try {
      if (!S(u.es)) d('falta el título en español ("es").');
      if (j.modo === 'nino') {
        if (!S(u.ico)) d('falta el dibujo ("ico").'); if (!S(u.intro)) d('falta "intro".');
        lista(d, u.w, 6, w => par(w, 3), 'Palabras (w)'); if (new Set(u.w.map(w => w[2])).size < u.w.length) d('hay dibujos repetidos en las palabras.'); if (new Set(u.w.map(w => w[0])).size < u.w.length) d('hay palabras repetidas.');
        lista(d, u.f, 3, f => par(f), 'Frases (f)'); const c = u.cuento; if (!S(c.t) || !Array.isArray(c.p) || c.p.length !== 2 || !c.p.every(p => par(p))) d('el cuento necesita título y 2 personajes con dibujo.'); lista(d, c.l, 4, l => (l[0] === 0 || l[0] === 1) && S(l[1]) && S(l[2]), 'Cuento');
        if (u.simon && !u.simon.includes('{w}')) d('"simon" debe llevar {w}.'); continue;
      }
      lista(d, u.meta, 2, S, 'Metas'); lista(d, u.v, 8, v => par(v), 'Vocabulario (v)'); lista(d, u.g.r, 2, S, 'Reglas (g.r)'); lista(d, u.g.e, 3, e => par(e), 'Ejemplos (g.e)'); if (!S(u.g.t) || !S(u.g.x)) d('falta el título o la explicación de la gramática (g).');
      if (u.c) lista(d, u.c.e, 1, e => par(e), 'Frases útiles (c.e)'); if (!dialogo(u.d)) d('el diálogo principal (d) está incompleto.'); lista(d, u.dx, 1, dialogo, 'Diálogos extra (dx)');
      lista(d, u.q, 6, q => S(q[0]) && q[1].length >= 3 && q[1].every(S) && new Set(q[1]).size === q[1].length && q[1][q[2]] != null && S(q[3]), 'Examen (q)'); lista(d, u.s, 4, s => par(s), 'Oraciones (s)');
      lista(d, u.bip, 5, b => { new RegExp(b[2]); return S(b[0]) && S(b[1]) && typeof b[2] === 'string' && b[3].length === 2 && b[3].every(x => par(x)) && par(b[4]); }, 'Preguntas de Bip (bip)');
      const x = u.corta; if (!x) { if (!u.clase) d('falta la clase ("corta").'); continue; }
      if (!Array.isArray(x.vx) || x.vx.length !== u.v.length) d(`"vx" debe traer ${u.v.length} frases, una por palabra.`); else x.vx.forEach((f, i) => { if (!par(f, 3)) d(`vx ${i + 1} está incompleta.`); else if (!f[1].toLowerCase().includes(u.v[i][0].toLowerCase())) d(`la frase "${f[1]}" no contiene "${u.v[i][0]}".`); });
      const hueco = t => { GAP.lastIndex = 0; const r = GAP.test(t); GAP.lastIndex = 0; return r; }, verbo = i => hueco(i[0]) && S(i[1]) && S(i[2]), pista = i => S(i[0]) && S(i[1]) && S(i[2]) && Array.isArray(i[3]) && i[3].length > 0 && i[3].every(S);
      lista(d, x.g, 4, i => Array.isArray(i[3]) ? pista(i) : verbo(i), 'Práctica guiada (g)'); if (Array.isArray(x.g) && x.g[0] && Array.isArray(x.g[0][3])) d('la primera pregunta de la práctica guiada debe ser de completar.');
      if (!Array.isArray(x.e) || x.e.length !== 5) d('deben ser 5 ejercicios (e).'); else {
        [[0, verbo], [1, pista], [2, i => (' ' + i[0] + ' ').includes(' ' + i[1] + ' ') && i[2].length >= 2 && i[2].every(S) && S(i[3]) && S(i[4])], [4, i => S(i[0]) && S(i[1]) && S(i[2])]].forEach(([n, f]) => { if (Array.isArray(x.e[n]) && x.e[n].length !== 5) d(`el ejercicio ${n + 1} debe tener 5 preguntas.`); lista(d, x.e[n], 1, f, `Ejercicio ${n + 1}`); });
        let h = 0; x.e[3].forEach(g => { if (g.p.length !== 2) d('cada diálogo del ejercicio 4 lleva 2 personas.'); g.l.forEach(l => { if (typeof l[1] === 'string') { if (!S(l[2])) d('ejercicio 4: falta una traducción.'); } else { h++; if (l[1].length < 2 || !l[1].every((o, n) => par(o, n ? 3 : 2))) d('ejercicio 4: una pregunta tiene opciones incompletas.'); } }); }); if (h !== 5) d(`el ejercicio 4 debe tener 5 respuestas y tiene ${h}.`);
      }
      lista(d, x.r, 3, S, 'Resumen (r)'); lista(d, x.rp, 5, r => S(r[0]) && r[1].every(S) && r[2].every(e => par(e)) && r[3].every(l => S(l) && (l[0] !== '>' || r[2].some(e => e[0] === l.slice(1)))), 'Repaso (rp)'); lista(d, x.rq, 5, q => S(q[0]) && q[1].length >= 2 && q[1][q[2]] != null && S(q[3]), 'Preguntas rápidas (rq)');
      lista(d, x.hoja, 4, s => {
        if (!S(s.t) || !Array.isArray(s.voz) || !s.voz.length || !s.voz.every(l => S(l[0]) && /^(hl:(\d+(\.\d+)?|m|f)|a:\d+(,\d+)*)$/.test(l[1]) && S(l[2]))) return false;
        if (s.tipo === 'armador') { let K = ['']; s.grupos.forEach(g => { K = K.flatMap(a => g.o.map((_, z) => a ? a + ',' + z : '' + z)); }); return K.every(k => par(s.res[k], 3)) && s.voz.every(l => l[1][0] !== 'a' || s.res[l[1].slice(2)]); }
        if (s.tipo === 'idea') return s.ej.every(e => par(e)); if (s.tipo === 'tabla') return s.filas.length > 0 && s.filas.every(f => par(f)); if (s.tipo === 'pasos') return s.casos.every(c => S(c.q) && c.pasos.every(p => par(p))); if (s.tipo === 'errores') return s.ojo.every(o => par(o, 3)); if (s.tipo === 'reaccion') return true; return false;
      }, 'Secciones de la clase (hoja)');
    } catch (e) { d('hay una parte que falta o está en otro formato (' + e.message + ').'); }
  }
  return E;
}
const CAJA = 'ingles-niveles', numDe = f => +(f.match(/(?:nivel|ninos)-(\d+)/) || [])[1] || 0; let nivErr = [], recargar = false, buscando = false, ultBusca = 0;
const topes = () => ({ a: Math.max(0, ...(MAN.adulto || []).map(numDe)), k: Math.max(0, ...(MAN.nino || []).map(numDe)) });
async function nivelesGuardados() {
  if (!('caches' in window)) return []; const T = topes(), out = [];
  try { const c = await caches.open(CAJA); for (const f of ls.get('ingles-nuevos', [])) { if (numDe(f) <= (f[0] === 'n' && f[1] === 'i' && f[2] === 'n' ? T.k : T.a)) continue; const r = await c.match('data/' + f); if (r) try { out.push(pieza(await r.json())); } catch (e) {} } } catch (e) {}
  return out;
}
async function buscaNiveles(avisa) {
  if (buscando || !('caches' in window)) return; if (!Net.ok()) { if (avisa) toast('Conéctate a wifi para buscar'); return; }
  buscando = true; ultBusca = Date.now(); const T = topes(), viejos = ls.get('ingles-nuevos', []), hay = [], err = []; let cambio = false, nuevo = false;
  try {
    const caja = await caches.open(CAJA);
    const toma = async f => {
      let t = null; for (const p of ['data/' + f, f]) { const r = await fetch(p + '?red=1', { cache: 'no-cache' }); if (r.status === 404) continue; if (!r.ok) throw new Error('red'); t = await r.text(); break; } // también lo encuentra si lo dejaste fuera de la carpeta data
      if (t == null) return false; let e;
      try { const j = pieza(JSON.parse(t)); e = revisaNivel(j); if (!e.length && j.nivel !== numDe(f)) e = [`El archivo dice nivel ${j.nivel}, pero se llama ${f}.`]; if (!e.length && (j.modo === 'nino') !== f.startsWith('ninos')) e = ['El nombre del archivo no corresponde: adultos es nivel-N-uN.json y niños es ninos-N.json.']; } catch (x) { e = ['El archivo está cortado o mal escrito.']; }
      if (e.length) { err.push([f, e]); if (viejos.includes(f)) hay.push(f); return true; }
      const a = await caja.match('data/' + f); if (!viejos.includes(f) || !a || await a.text() !== t) { await caja.put('data/' + f, new Response(t, { headers: { 'Content-Type': 'application/json' } })); cambio = nuevo = true; }
      hay.push(f); return true;
    };
    for (let n = T.a + 1; n < 90; n++) { let x = await toma(`nivel-${n}.json`); for (let u = 1, no = 0; u <= 40 && no < 2; u++) { if (await toma(`nivel-${n}-u${u}.json`)) { x = true; no = 0; } else no++; } if (!x) break; }
    for (let n = T.k + 1; n < 90; n++) if (!await toma(`ninos-${n}.json`)) break;
    for (const f of viejos) if (!hay.includes(f)) { await caja.delete('data/' + f); cambio = true; }
    ls.set('ingles-nuevos', hay); nivErr = err;
    if (cambio) { recargar = true; toast(nuevo ? '¡Hay clases nuevas! 🎉' : 'Se actualizaron los niveles'); if (/^#?(inicio)?$/.test(location.hash)) route(); } else if (avisa) toast(err.length ? 'Encontré un archivo con errores' : 'No hay niveles nuevos por ahora');
    if (err.length && !avisa) toast('Un nivel nuevo tiene errores: ve a ⚙ → Niveles');
  } catch (e) { if (avisa) toast('No pude buscar. Revisa tu internet.'); }
  buscando = false; if (avisa && $('.sh')) settings();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && LV.length && Date.now() - ultBusca > 36e5) buscaNiveles(); });
// Instrucciones para que Claude arme un nivel a partir de un libro, con un ejemplo real de la app.
async function instrucciones(nino) {
  const r = await fetch(`data/instrucciones-${nino ? 'ninos' : 'adultos'}.txt`); if (!r.ok) throw new Error('txt'); const t = await r.text(); let ej, n;
  if (nino) { const k = await getJSON('data/ninos-1.json'); n = Math.max(...KD.filter(K => K.nivel < 90).map(K => K.nivel)) + 1; ej = { modo: 'nino', nivel: 1, titulo: 'Mis primeras palabras', libro: 'Mi libro', color: '#ff6b4a', lecciones: [k.lecciones[k.lecciones.length - 1]] }; }
  else { const [a, b, c] = await Promise.all(['data/nivel-1.json', 'data/clases-1.json', 'data/platica.json'].map(getJSON)), u = a.unidades.find(x => x.n === 9); n = Math.max(...LV.map(L => L.nivel)) + (LV.some(L => L.nivel > topes().a) ? 0 : 1); ej = { nivel: 1, titulo: 'Nivel 1', libro: 'Mi libro', color: '#ff6b4a', unidad: Object.assign({}, u, { corta: b['n1-u9'], bip: c['n1-u9'] }), dic: { homesick: 'con nostalgia de su casa' } }; }
  return t.replace(/\{\{NIVEL\}\}/g, n).replace('{{EJEMPLO}}', () => JSON.stringify(ej));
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
  const pasoDe = x => pathOf(x.u).find(s => !stepDone(s, x.L, x.u)), ult = all.find(x => x.k === p.last);
  const nx = (ult && pasoDe(ult) && ult) || all.slice(ult ? all.indexOf(ult) + 1 : 0).find(pasoDe) || all.find(pasoDe) || ult || all[0];
  const st = p.u[nx.k] || {}, ps = pasoDe(nx), psN = pathOf(nx.u).indexOf(ps) + 1;
  view.innerHTML = `
  <section class="hero"><div class="wrap"><div class="hgrid">
    <div><h1>Aprende inglés a tu ritmo, en español</h1>
      <p>Cada unidad trae una escena tipo película con voz y subtítulos, la lección explicada, vocabulario, juegos y un examen para ganar estrellas. Funciona aunque no tengas internet.</p>
      <div class="steps"><span>1. Aprende las palabras</span><span>2. Mira la escena</span><span>3. Toma la clase y practica</span><span>4. Platica con el robot, juega y presenta el examen</span></div>
      <div class="next"><a class="go" href="#repaso" style="background:var(--sun);color:#10222a">Repaso a mi medida</a><a class="go" href="#palabras" style="background:#fff;color:#10222a">Mis palabras${dueWords().length ? ` · ${dueWords().length} para hoy` : ''}</a>${VBS.V.length ? `<a class="go" href="#verbos" style="background:#36c5d8;color:#10222a">Verbos · ${Object.keys(VX().rd).length} de ${VBS.R.length} rondas</a>` : ''}</div></div>
    <div class="cont"><small>${p.last ? 'Continúa donde te quedaste' : 'Empieza aquí'} · ${esc(nx.L.titulo)}, unidad ${nx.u.n}</small>
      <h2>${esc(nx.u.t)}</h2><div style="color:#56676e">${esc(nx.u.es)} · ${esc(nx.u.g.t)}</div>
      <div class="stars">${stars(st.stars || 0)}</div>${ps ? `<div class="sigue"><span class="gbot">${Robot.svg()}</span><span>Te toca el <b>paso ${psN}: ${STEPN[ps]}</b></span></div>` : ''}<a class="go" id="goNx" href="#${nx.k}">${ps ? `${p.last ? 'Continuar' : 'Empezar'}: ${STEPN[ps]}` : 'Repasar'} →</a></div>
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
  <section class="lvl"><div class="wrap">${PROX.map(x => `<div class="lock"><b>${esc(x.titulo)} · ${esc(x.libro)}</b><span>Aparece aquí solo cuando subas sus clases. Cómo hacerlo: ⚙ → Niveles.</span></div>`).join('')}</div></section>`;
  $('#goNx').onclick = () => { curU = null; }; // entra directo al paso que toca
  const fold = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hay = all.map(x => ({ x, h: fold([x.u.t, x.u.es, x.u.g.t, x.u.g.x, (x.u.g.r || []).join(' '), (x.u.meta || []).join(' '), x.u.c ? x.u.c.t : '', x.u.v.map(v => v.join(' ')).join(' ')].join(' ')) }));
  $('#srch').oninput = e => { const q = fold(e.target.value.trim()); const r = q.length < 2 ? [] : hay.filter(o => q.split(/\s+/).every(w => o.h.includes(w))).slice(0, 8);
    $('#srchR').innerHTML = q.length < 2 ? '' : r.length ? r.map(({ x }) => `<a class="tile" href="#${x.k}" style="--lv:${esc(x.L.color)}"><span class="num">${x.u.n}</span><span><b>${esc(x.u.t)}</b><span>${esc(x.L.titulo)} · ${esc(x.u.g.t)}</span></span></a>`).join('') : '<p class="note">No encontré ese tema. Prueba con otra palabra.</p>'; };
  scrollTo(0, 0);
}

/* =============== ADULTOS: UNIDAD =============== */
let curL = null, curU = null, tab = 'cine';
// El camino de la unidad: un solo orden, con ✓ en lo que ya hiciste.
const CLS = ['hoja', 'guiada', 'ejer', 'resumen'];
const STEPN = { vocab: 'Vocabulario', cine: 'Película', hoja: 'Clase', guiada: 'Práctica guiada', ejer: 'Ejercicios', leccion: 'Lección', conv: 'Conversación', juegos: 'Juegos', resumen: 'Repaso final', examen: 'Examen' };
const pathOf = u => u.clase ? ['vocab', 'cine', 'hoja', 'guiada', 'ejer', 'conv', 'juegos', 'resumen', 'examen'] : ['vocab', 'cine', 'leccion', 'conv', 'juegos', 'examen'];
const U = k => ST.adulto.u[k] || (ST.adulto.u[k] = { stars: 0, best: 0 });
const clsOf = k => U(k).clase || (U(k).clase = { st: 'hoja', best: {}, p: 0 });
const exPassed = (C, j) => ((C.best || {})[j] || 0) >= 80;
function stepDone(id, L = curL, u = curU) {
  const x = ST.adulto.u[key(L, u)] || {}, C = x.clase || {}, hizo = Object.keys(C.best || {}).length > 0;
  switch (id) {
    case 'vocab': return !!(x.voc && x.voc.fin);
    case 'cine': return !!x.video;
    case 'hoja': return !!(C.hj || C.gd || hizo);
    case 'guiada': return !!(C.gd || hizo);
    case 'ejer': return !!(u.clase && u.clase.ejercicios.every((_, j) => exPassed(C, j)));
    case 'leccion': return !!x.lesson;
    case 'conv': return !!x.conv;
    case 'juegos': return !!(x.jg || x.rush || (x.mem && x.mem < 99));
    case 'resumen': return !!C.fin;
    case 'examen': return (x.stars || 0) > 0;
  }
  return false;
}
function unit(L, u) {
  hush(); stopCine(); const nueva = curU !== u; curL = L; curU = u; const P = pathOf(u);
  if (nueva || !STEPN[tab]) tab = P.find(s => !stepDone(s)) || 'vocab';
  ST.adulto.last = key(L, u); save();
  document.title = u.t + ' · Inglés';
  view.style.setProperty('--lv', L.color || '#ff6b4a');
  view.innerHTML = `
  <section class="uhead"><div class="wrap"><a class="back" href="#inicio">← Todas las unidades</a>
    <div style="margin-top:6px;color:var(--top2);font-weight:600">${esc(L.titulo)} · Unidad ${u.n} <span class="stars">${stars(U(key(L, u)).stars || 0)}</span></div>
    <h1>${esc(u.t)}</h1><p class="sub">${esc(u.es)}</p><div class="chips">${(u.meta || []).map(m => `<span>${esc(m)}</span>`).join('')}</div>
    <div class="tabs" id="path" role="tablist" aria-label="Pasos de la unidad">${P.map((id, i) => `<button role="tab" data-tab="${id}" data-n="${i + 1}" aria-selected="false"><i>${i + 1}</i>${STEPN[id]}</button>`).join('')}${u.clase ? '<button role="tab" data-tab="leccion" aria-selected="false">📖 Apuntes</button>' : ''}</div></div></section>
  <section class="pane"><div class="wrap">${(() => { const i = L.unidades.indexOf(u), pv = L.unidades.slice(0, i).find(x => !((ST.adulto.u[key(L, x)] || {}).stars)); return pv ? `<div class="sugb">🔒 Sugerencia: todavía no apruebas la <a href="#${key(L, pv)}">unidad ${pv.n} · ${esc(pv.t)}</a>. Puedes estudiar esta, pero te conviene ir en orden.</div>` : ''; })()}<div id="guia"></div><div id="pane"></div><div id="pnext"></div></div></section><button id="lupaU" type="button" aria-pressed="false" title="Ver qué significa una palabra"></button>`;
  lupaPon(false); $('#lupaU').onclick = () => lupaPon(!lupaOn);
  $('#guia').onclick = e => { const b = e.target.closest('[data-nxt]'); if (b) goTab(b.dataset.nxt); else if (e.target.closest('[data-goir]')) { const g = GUIA[tab]; hush(); say(`${STEPN[tab]}. ${g[0]} Queda listo ${g[1]}`, 'es'); } };
  view.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); };
  $('#pnext').onclick = e => { const b = e.target.closest('[data-nxt]'); if (b) goTab(b.dataset.nxt); };
  setTab(tab); scrollTo(0, 0);
}
function setTab(t) {
  if (t === 'clase') t = 'hoja';
  if (t === 'resumen' && !stepDone('ejer')) { toast('Primero aprueba los 5 ejercicios'); t = 'ejer'; }
  hush(); stopCine(); tab = t; if (CLS.includes(t)) clsOf(key(curL, curU)).st = t;
  const nav = $('#path'); nav.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', on); if (on) nav.scrollTo({ left: b.offsetLeft - nav.offsetLeft - 50, behavior: 'smooth' }); });
  $('#pnext').innerHTML = '';
  (CLS.includes(t) ? paneClase : { cine: paneCine, conv: paneConv, leccion: paneLesson, vocab: paneVocab, juegos: paneGames, examen: paneExam }[t])();
  pathUpd();
}
function goTab(t) { setTab(t); const p = $('#guia'); if (p) p.scrollIntoView({ block: 'start' }); }
// La guía: en cada paso el robot dice qué se hace, cuándo queda listo y qué sigue.
const GUIA = {
  vocab: ['Toca “Empezar”. Conoces 5 palabras, juegas con ellas y las que falles regresan hasta que te salgan.', 'cuando completas todas las rondas.'],
  cine: ['Toca ▶ para ver la escena. Luego toca cada línea del guion y repítela en voz alta.', 'cuando empiezas a ver la escena.'],
  hoja: ['Toca “▶ Explicación con voz”. El maestro te explica y en cada sección te pone un mini reto.', 'cuando termina la explicación.'],
  guiada: ['Mira el ejemplo resuelto y contesta las demás. Si te atoras, usa Pista. Aquí equivocarte no te quita nada.', 'cuando contestas la última pregunta.'],
  ejer: ['Haz los 5 ejercicios en orden. Cada uno se pasa con 4 de 5, y solo repites las que falles.', 'cuando apruebas los 5.'],
  leccion: ['Lee la regla, escucha los ejemplos y repítelos.', 'cuando tocas “Ya la estudié”.'],
  conv: ['Platica con Bip, el robot: te pregunta en inglés, tú contestas y él te corrige. Luego sigue con las demás, en orden.', 'cuando terminas una actividad.'],
  juegos: ['Juega con las palabras de la unidad. Empieza por el número 1.', 'cuando terminas un juego.'],
  resumen: ['El maestro repasa lo importante contigo y al final te hace 5 preguntas rápidas.', 'cuando contestas las preguntas.'],
  examen: ['Contesta el examen. Si no te sale, no pasa nada: ves tus errores y lo repites cuando quieras.', 'con 1 estrella (la mitad bien).']
};
function vaEn(id) {
  const x = ST.adulto.u[key(curL, curU)] || {}, C = x.clase || {};
  if (id === 'vocab') { const n = Math.ceil(curU.v.length / 5), h = Object.keys((x.voc || {}).rd || {}).length; return `Llevas ${Math.min(h, n)} de ${n} rondas.`; }
  if (id === 'ejer' && curU.clase) { const h = curU.clase.ejercicios.filter((_, j) => exPassed(C, j)).length; return `Llevas ${h} de ${curU.clase.ejercicios.length} ejercicios.`; }
  if (id === 'guiada' && C.g > 0) return `Vas en la pregunta ${C.g + 1}.`;
  return '';
}
function guiaUpd() {
  const G = $('#guia'); if (!G || !curU) return; const P = pathOf(curU), i = P.indexOf(tab), g = GUIA[tab]; if (i < 0 || !g) { G.innerHTML = ''; G.dataset.h = ''; return; }
  const d = stepDone(tab), falta = s => !stepDone(s) && !(s === 'resumen' && !stepDone('ejer')), nx = P.slice(i + 1).find(falta) || P.find(falta);
  const h = d ? `<b>✓ Paso ${i + 1} de ${P.length} · ${STEPN[tab]}: listo</b><p>${nx ? `Puedes repetirlo cuando quieras. Lo que sigue es el paso ${P.indexOf(nx) + 1}.` : '¡Terminaste toda la unidad!'}</p>${nx ? `<button class="pri" data-nxt="${nx}">Ir al paso ${P.indexOf(nx) + 1}: ${STEPN[nx]} →</button>` : ''}`
    : `<b>Paso ${i + 1} de ${P.length} · ${STEPN[tab]}</b><p>${g[0]}</p><small>${vaEn(tab)} Queda listo ${g[1]}${P[i + 1] ? ` Después sigue: ${STEPN[P[i + 1]]}.` : ''}</small><small>¿No conoces una palabra? Toca 🔍 abajo y luego la palabra.</small>`;
  if (G.dataset.h === h) return; G.dataset.h = h;
  G.innerHTML = `<div class="guia ${d ? 'ok' : ''}"><button class="gbot" data-goir aria-label="Escuchar qué hago aquí">${Robot.svg()}<i>🔊</i></button><div>${h}</div></div>`;
}
// La lupa: encendida, tocas cualquier palabra (también en opciones y botones) y ves qué significa sin contestar.
let lupaOn = false;
function lupaPon(on) { lupaOn = on; const b = $('#lupaU'); document.documentElement.classList.toggle('lupa-on', on); if (!b) return; b.setAttribute('aria-pressed', on); b.innerHTML = on ? '🔍 <span>Toca una palabra · <u>Apagar</u></span>' : '🔍 <span class="lup">¿Qué significa?</span>'; if (!on) closePop(); }
function palabraEn(el, x, y) {
  const it = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), rg = document.createRange(); let n;
  while ((n = it.nextNode())) { const r = /[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’]*(?:-[A-Za-zÀ-ÿ]+)*/g; let m; while ((m = r.exec(n.data))) { rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); for (const c of rg.getClientRects()) if (x >= c.left - 3 && x <= c.right + 3 && y >= c.top - 3 && y <= c.bottom + 3) return { w: m[0], r: c }; } }
  return null;
}
window.addEventListener('click', e => {
  if (!lupaOn || !e.target.closest || !e.target.closest('#view') || e.target.closest('#lupaU')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.target.closest('.mc:not(.open)')) { toast('Primero voltea la carta'); return; }
  const b = e.target.closest('button'), t = b ? b.textContent.trim() : '', f = b && / /.test(t) && lookup(t) ? { w: t, r: b.getBoundingClientRect() } : palabraEn(e.target, e.clientX, e.clientY) || (b && /^[^\s]+$/.test(t) && lookup(t) ? { w: t, r: b.getBoundingClientRect() } : null);
  if (f) showWord(null, f.w, f.r); else toast('Toca justo encima de una palabra, o apaga la lupa');
}, true);
// Pone las ✓ y el botón para seguir.
function pathUpd() {
  const nav = $('#path'), box = $('#pnext'); if (!curU || !nav || !box) return;
  const P = pathOf(curU), i = P.indexOf(tab);
  nav.querySelectorAll('[data-n]').forEach(b => { const d = stepDone(b.dataset.tab); b.classList.toggle('dn', d); b.querySelector('i').textContent = d ? '✓' : b.dataset.n; });
  let h;
  if (i < 0) { const s = P.find(x => !stepDone(x)) || 'examen'; h = `<div><small>Apuntes para consultar</small></div><button class="pri" data-nxt="${s}">Volver al paso ${P.indexOf(s) + 1}: ${STEPN[s]} →</button>`; }
  else {
    const d = stepDone(tab), nx = P[i + 1], falta = P.slice(0, i).filter(x => !stepDone(x));
    h = `<div><small>Paso ${i + 1} de ${P.length}</small><b>${d ? '✓ ' : ''}${STEPN[tab]}</b></div>${i >= P.length - 2 && falta.length ? `<button data-nxt="${falta[0]}">Te falta: ${STEPN[falta[0]]}</button>` : ''}${nx ? `<button class="${d ? 'pri' : ''}" data-nxt="${nx}">${d ? 'Continuar' : 'Saltar por ahora'}: ${STEPN[nx]} →</button>` : d ? nextLink() : ''}`;
  }
  if (box.dataset.h !== h || !box.innerHTML) { box.dataset.h = h; box.innerHTML = `<div class="pnx">${h}</div>`; }
  guiaUpd();
}
function nextLink() { const all = allUnits(), i = all.findIndex(x => x.u === curU), n = all[i + 1]; return n ? `<a class="go" href="#${n.k}">Siguiente: ${esc(n.u.t)} →</a>` : ''; }
function paneCine() {
  const u = curU, d = u.d, k = key(curL, u);
  $('#pane').innerHTML = `<div class="g2 w"><div id="cbox"></div><div class="card"><h3>Guion</h3><p class="note">Toca una línea para escucharla y repítela en voz alta.</p><ol class="script" id="scr">${d.l.map((l, i) => `<li data-i="${i}"><b>${esc(d.p[l[0]])}</b><div>${esc(l[1])}<span>${esc(l[2])}</span></div></li>`).join('')}</ol></div></div>`;
  const pl = cinema($('#cbox'), { kicker: esc(curL.titulo).toUpperCase() + ' · UNIDAD ' + u.n, title: d.t, sub: 'Escucha la conversación. Las palabras se iluminan mientras se dicen.', set: u.set || SETMAP[k] || SETS[(u.n + curL.nivel) % SETS.length], people: d.p.map(n => ({ name: n })), lines: d.l,
    onStart: () => { if (!U(k).video) { U(k).video = true; addXP(10, 'Escena vista'); } },
    onLine: i => document.querySelectorAll('#scr li').forEach((x, j) => x.classList.toggle('on', j === i)),
    onEnd: () => toast('¡Fin de la escena!') });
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
  </div><div class="next"><button class="pri" id="lDone">${U(k).lesson ? 'Lección estudiada ✓' : 'Ya la estudié · +15 XP'}</button></div>`;
  $('#lDone').onclick = () => { if (!U(k).lesson) { U(k).lesson = true; addXP(15, 'Lección estudiada'); $('#lDone').textContent = 'Lección estudiada ✓'; } };
}
/* Vocabulario como juego: rondas de 5 palabras, de fácil a difícil; lo que fallas regresa. */
function paneVocab() {
  const u = curU, k = key(curL, u), V = u.v, X = U(k).voc || (U(k).voc = { rd: {} }); X.rd = X.rd || {};
  const R = []; for (let i = 0; i < V.length; i += 5) R.push(V.slice(i, i + 5).map((_, j) => i + j));
  // Dos palabras que significan lo mismo (hello / hi) nunca salen juntas como opciones, y al escribir vale cualquiera.
  const sig = v => v[1].toLowerCase().replace(/\(.*?\)/g, '').split(/[\/,;]/).map(x => x.trim()).filter(Boolean);
  const igual = (a, b) => a !== b && sig(a).some(x => sig(b).includes(x)), otras = v => V.filter(x => !igual(x, v));
  let racha = 0; const pane = $('#pane');
  V.forEach(v => { const W = W8(), kk = v[0].toLowerCase(); if (!W[kk]) W[kk] = { en: v[0], es: v[1], b: 0, due: fmt(new Date()), ok: 0, miss: 0, t: Date.now() }; }); save();
  const pic = v => v[2] ? `<div class="vpic" aria-hidden="true">${esc(v[2])}</div>` : '';
  const queue = ids => { const q = []; for (let a = 0; a < ids.length; a += 2) { const p = ids.slice(a, a + 2); p.forEach(i => q.push(['c', i])); p.forEach(i => q.push(['m', i])); } shuffle(ids).forEach((i, j) => q.push([j % 2 ? 'f' : 'o', i])); q.push(['p', ids[0]]); shuffle(ids).slice(0, 2).forEach(i => q.push(['s', i])); shuffle(ids).forEach(i => q.push(['e', i])); return q; };
  const BIEN = ['¡Bien!', '¡Eso!', '¡Excelente!', '¡Así se hace!', '¡Muy bien!'];
  const home = () => {
    hush(); const enCurso = (X.q || []).length ? X.cur : -1, nx = enCurso >= 0 ? enCurso : R.findIndex((_, r) => !X.rd[r]);
    pane.innerHTML = `<div class="card"><h2 style="font-size:28px">Aprende las palabras jugando</h2><p>Son ${R.length} rondas cortas. Conoces 5 palabras, juegas con ellas y las que falles regresan hasta que te salgan.</p>
      <div class="games">${R.map((ids, r) => `<button class="gm ${X.rd[r] ? 'ok' : ''}" data-r="${r}"><b>Ronda ${r + 1}</b><span>${ids.map(i => esc(V[i][2] || V[i][0])).join(' ')}</span><em class="${X.rd[r] ? '' : 'pend'}">${X.rd[r] ? '✅ Completada · repetir' : r === enCurso ? '▶ Sigue donde te quedaste' : '▶ Jugar'}</em></button>`).join('')}</div>
      <div class="next">${nx >= 0 ? `<button class="pri" id="vGo" style="font-size:18px;padding:12px 26px">${enCurso >= 0 ? 'Continuar' : 'Empezar'} ronda ${nx + 1} →</button>` : ''}<button id="vList">Ver todas las palabras</button></div></div><div id="vL" hidden style="margin-top:14px"><div class="vgrid">${V.map(v => `<div class="fc k0"><div class="w">${esc(v[2] || '')} ${esc(v[0])}</div><div class="row"><span class="t">${esc(v[1])}</span>${sb(v[0], 'en')}</div>${v[3] ? `<small>${tw(v[3])}<br><span class="note">${esc(v[4] || '')}</span></small>` : ''}</div>`).join('')}</div></div>`;
    pane.querySelector('.games').onclick = e => { const b = e.target.closest('[data-r]'); if (b) play(+b.dataset.r); };
    if ($('#vGo')) $('#vGo').onclick = () => play(nx);
    $('#vList').onclick = () => { const L = $('#vL'); L.hidden = !L.hidden; $('#vList').textContent = L.hidden ? 'Ver todas las palabras' : 'Ocultar las palabras'; };
  };
  const play = r => { if (X.cur !== r || !(X.q || []).length) { X.cur = r; X.q = queue(R[r]); X.d = 0; X.ms = {}; save(); } pane.scrollIntoView({ block: 'start' }); step(); };
  const step = () => {
    hush(); if (!X.q.length) return end();
    const [type, i] = X.q[0], v = V[i], ids = R[X.cur];
    if (type === 's' && !canListen()) { X.q.shift(); X.d++; save(); return step(); } // sin micrófono, se salta
    pane.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>Ronda ${X.cur + 1} de ${R.length}</span><span>${racha > 1 ? `🔥 ${racha} seguidas` : ''}</span></div><div class="qbar"><i style="width:${X.d / (X.d + X.q.length) * 100}%"></i></div><div id="vT"></div><div class="fbx" id="vF"></div></div>`;
    const T = $('#vT'), F = $('#vF'), root = pane.firstElementChild; let hecho = false;
    const adv = () => { if (document.body.contains(root)) step(); };
    const done = (good, elegida, w = v, sinRepetir) => {
      if (hecho) return; hecho = true; X.q.shift(); X.d++; if (!good) { X.ms[i] = 1; if (!sinRepetir) X.q.push([type, i]); racha = 0; } else racha++; save();
      if (good) { F.innerHTML = `<p class="fb ok vok">${BIEN[X.d % BIEN.length]} ${esc(w[2] || '')} ${esc(w[0])} = ${esc(w[1])}</p>`; setTimeout(adv, 1200); }
      else { F.innerHTML = `<div class="errx"><div>${elegida ? `<span class="x">Pusiste: ${esc(elegida)}</span>` : ''}<span class="v">Correcto: ${esc(w[2] || '')} ${esc(w[0])} = ${esc(w[1])}</span><small>Te la vuelvo a preguntar en un momento.</small></div></div><div class="next"><button class="pri" id="vN">Entendido →</button></div>`; $('#vN').onclick = adv; $('#vN').focus({ preventScroll: true }); }
    };
    const elige = (right, wrong, fn) => { const o = shuffle([right, ...shuffle([...new Set(wrong)].filter(x => x !== right)).slice(0, 3)]); T.insertAdjacentHTML('beforeend', `<div class="opts">${o.map((x, j) => `<button data-j="${j}">${esc(x)}</button>`).join('')}</div>`); T.querySelector('.opts').onclick = e => { const b = e.target.closest('[data-j]'); if (!b || hecho) return; const x = o[b.dataset.j]; T.querySelectorAll('.opts button').forEach((y, j) => { if (o[j] === right) y.classList.add('ok'); }); if (x !== right) b.classList.add('no'); (fn || done)(x === right, x); }; };
    const t = type === 'f' && !(v[3] && v[3].toLowerCase().includes(v[0].toLowerCase())) ? 'm' : type;
    if (t === 'c') {
      T.innerHTML = `<div class="vcard">${pic(v)}<div class="big">${esc(v[0])}</div><p class="ves">${esc(v[1])}</p>${v[3] ? `<p class="vex">${tw(v[3])} ${sb(v[3], 'en')}<span>${esc(v[4] || '')}</span></p>` : ''}<div class="next" style="justify-content:center"><button class="spk" id="vS">${SPK}Escuchar</button><button class="spk" id="vSl">${SPK}Despacio</button></div><div class="next" style="justify-content:center"><button class="pri" id="vK">Siguiente →</button><button id="vY">Ya la sé</button></div></div>`;
      say(v[0], 'en', { rate: .85 }); $('#vS').onclick = () => say(v[0], 'en', { rate: .85 }); $('#vSl').onclick = () => saySlow(v[0]);
      $('#vK').onclick = () => { X.q.shift(); X.d++; save(); step(); };
      $('#vY').onclick = () => { hush(); T.innerHTML = `<p class="note" style="margin:0">A ver, demuéstralo. ¿Qué significa?</p><div class="big">${esc(v[0])}</div>`; elige(v[1], otras(v).map(x => x[1]), good => { if (good) { X.q = [X.q[0], ...X.q.slice(1).filter(q => q[1] !== i || q[0] === 'p')]; done(true); } else { hecho = true; racha = 0; X.ms[i] = 1; save(); F.innerHTML = `<div class="errx"><div><span class="v">${esc(v[0])} = ${esc(v[1])}</span><small>No pasa nada: vamos a practicarla.</small></div></div><div class="next"><button class="pri" id="vN">Practicarla →</button></div>`; $('#vN').onclick = () => { X.q.shift(); X.d++; save(); adv(); }; } }); };
    } else if (t === 's') {
      let n = 0;
      const pinta = msg => {
        T.innerHTML = `<p class="note" style="margin:0">Ahora dila tú en voz alta:</p>${pic(v)}<div class="big">${esc(v[0])}</div><p class="ves">${esc(v[1])}</p>${msg || ''}<div class="next" style="justify-content:center"><button class="${n >= 2 ? '' : 'pri'}" id="vM">🎤 ${n ? 'Otra vez' : 'Hablar'}</button><button class="spk" id="vS">${SPK}Escuchar</button><button class="spk" id="vSl">${SPK}Despacio</button><button class="${n >= 2 ? 'pri' : ''}" id="vJ">${n ? 'Continuar →' : 'Ahora no'}</button></div>`;
        $('#vS').onclick = () => say(v[0], 'en', { rate: .85 }); $('#vSl').onclick = () => saySlow(v[0]); $('#vJ').onclick = () => { hecho = true; X.q.shift(); X.d++; save(); adv(); };
        $('#vM').onclick = async () => { const b = $('#vM'); b.textContent = '🎤 Te escucho…'; b.disabled = true; let al = []; try { al = await listen(); } catch (e) {} if (hecho || !document.body.contains(b)) return; if (al.length && scoreSpeech(v[0], al).pct >= .5) return done(true); n++; pinta(`<p class="fb no">${al.length ? `Te entendí “${esc(al[0])}”. Escúchala otra vez y repítela.` : 'No te escuché. Acércate y dila fuerte.'}</p>`); say(v[0], 'en', { rate: .7 }); };
      };
      pinta(); say(v[0], 'en', { rate: .85 });
    } else if (t === 'm') {
      T.innerHTML = `<p class="note" style="margin:0">¿Qué significa?</p><div class="big">${esc(v[0])} ${sb(v[0], 'en')}</div>`; say(v[0], 'en', { rate: .85 }); elige(v[1], otras(v).map(x => x[1]));
    } else if (t === 'o') {
      T.innerHTML = `<p class="note" style="margin:0">Escucha. ¿Qué palabra oíste?</p><div class="next" style="justify-content:center"><button class="spk" id="vS" style="font-size:18px">${SPK}Escuchar</button><button class="spk" id="vSl">${SPK}Despacio</button></div>`; say(v[0], 'en', { rate: .85 }); $('#vS').onclick = () => say(v[0], 'en', { rate: .85 }); $('#vSl').onclick = () => saySlow(v[0]); elige(v[0], V.map(x => x[0]));
    } else if (t === 'f') {
      const at = v[3].toLowerCase().indexOf(v[0].toLowerCase());
      T.innerHTML = `<p class="note" style="margin:0">Completa la frase:</p><p class="qq">${tw(v[3].slice(0, at))}<b>_____</b>${tw(v[3].slice(at + v[0].length))}</p><p class="note">${esc(v[4] || '')}</p>`; elige(v[0], otras(v).map(x => x[0]), (g, x) => { say(v[3], 'en', { rate: .9 }); done(g, x); });
    } else if (t === 'p') {
      const L = shuffle(ids), D = shuffle(ids); let a = null, b = null, n = 0, malo = false;
      T.innerHTML = `<p class="note" style="margin:0">Une cada palabra con su significado:</p><div class="vpar"><div>${L.map(x => `<button data-a="${x}">${esc(V[x][0])}</button>`).join('')}</div><div>${D.map(x => `<button data-b="${x}">${esc(V[x][2] || '')} ${esc(V[x][1])}</button>`).join('')}</div></div>`;
      T.querySelector('.vpar').onclick = e => {
        const y = e.target.closest('button'); if (!y || y.disabled || hecho) return; const izq = y.dataset.a != null;
        if (izq) { a && a.classList.remove('sel'); a = y; say(V[y.dataset.a][0], 'en', { rate: .85 }); } else { b && b.classList.remove('sel'); b = y; } y.classList.add('sel'); if (!a || !b) return;
        const p = a, q = b; a = b = null; p.classList.remove('sel'); q.classList.remove('sel');
        if (p.dataset.a === q.dataset.b) { [p, q].forEach(z => { z.classList.add('ok'); z.disabled = true; }); if (++n === ids.length) { hecho = true; X.q.shift(); X.d++; if (!malo) racha++; save(); F.innerHTML = '<p class="fb ok vok">¡Todas las parejas! 🎉</p>'; setTimeout(adv, 1200); } }
        else { malo = true; X.ms[p.dataset.a] = 1; racha = 0; [p, q].forEach(z => { z.classList.add('no'); setTimeout(() => z.classList.remove('no'), 600); }); }
      };
    } else {
      let hint = 0, tries = 0;
      T.innerHTML = `<p class="note" style="margin:0">Escríbela en inglés:</p>${pic(v)}<div class="big" style="color:var(--coral)">${esc(v[1])}</div><input class="gap wide" id="vI" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Escribe aquí" aria-label="Palabra en inglés"><div class="next"><button class="pri" id="vC">Revisar</button><button id="vH">Pista</button><button class="spk" id="vS">${SPK}Escuchar</button></div>`;
      const inp = $('#vI'); setTimeout(() => inp.focus({ preventScroll: true }), 50); $('#vS').onclick = () => { hint++; say(v[0], 'en', { rate: .8 }); };
      const lim = s => normA(s).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      $('#vH').onclick = () => { hint++; inp.placeholder = v[0].slice(0, Math.min(v[0].length, hint * 2)) + '…'; inp.value = ''; inp.focus(); };
      const check = () => { const x = inp.value.trim(); if (!x || hecho) return; tries++; const g = [v, ...V.filter(o => igual(o, v) && !(/\(/.test(o[1]) && /\(/.test(v[1])))].some(o => lim(x).replace(/ /g, '') === lim(o[0]).replace(/ /g, '')); if (g || tries >= 2) { inp.disabled = true; say(v[0], 'en', { rate: .85 }); if (g && (hint || tries > 1)) X.ms[i] = 1; done(g, x); } else F.innerHTML = '<p class="fb no">Casi. Revisa las letras o pide una pista.</p>'; };
      $('#vC').onclick = check; inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
    }
  };
  const end = () => {
    const r = X.cur, ids = R[r], mal = ids.filter(i => X.ms[i]), nueva = !X.rd[r]; X.rd[r] = 1; X.q = []; if (R.every((_, j) => X.rd[j])) X.fin = 1;
    ids.forEach(i => { markWord(V[i][0], V[i][1], !X.ms[i]); if (!X.ms[i]) ST.adulto.learned[k + '|' + V[i][0]] = 1; }); save(); addXP(nueva ? 15 : 5, `Ronda ${r + 1}`);
    const nx = R.findIndex((_, j) => !X.rd[j]);
    pane.innerHTML = `<div class="arena fiesta" style="margin-top:0"><div class="res"><div class="sticker" aria-hidden="true">🎉</div><h3>¡Ronda ${r + 1} completada!</h3><div class="score">${ids.length - mal.length} / ${ids.length}</div><p class="note">palabras sin un solo error</p></div>${mal.length ? `<h3>Estas te costaron más</h3><p class="note">Ya están en “Mis palabras” para repasarlas otro día.</p><div class="lst">${mal.map(i => `<div><span>${esc(V[i][2] || '')} <b>${esc(V[i][0])}</b> = ${esc(V[i][1])}</span>${sb(V[i][0], 'en')}</div>`).join('')}</div>` : ''}<div class="next" style="justify-content:center">${nx >= 0 ? `<button class="pri" id="vNx">Ronda ${nx + 1} →</button>` : `<button class="pri" id="vNx">Continuar: Película →</button>`}<button id="vHm">Ver las rondas</button></div></div>`;
    $('#vNx').onclick = () => nx >= 0 ? play(nx) : goTab('cine'); $('#vHm').onclick = home;
  };
  if ((X.q || []).length && !R[X.cur]) X.q = [];
  home();
}
const GAMES = [['mem', 'Memorama', 'Encuentra las parejas inglés – español.'], ['oye', 'Escucha y elige', 'Oye la palabra y elige qué significa.'], ['ord', 'Ordena la oración', 'Arma oraciones palabra por palabra.'], ['rush', 'Contrarreloj', 'Cada acierto te regresa tiempo. ¡Llega a 20!']];
function paneGames() {
  const st = ST.adulto.u[key(curL, curU)] || {}, jugo = g => (st.jgs || {})[g] || (g === 'mem' && st.mem < 99) || (g === 'rush' && st.rush), sig = (GAMES.find(g => !jugo(g[0])) || [])[0];
  $('#pane').innerHTML = `<div class="games">${GAMES.map((g, i) => `<button class="gm ${jugo(g[0]) ? 'ok' : ''} ${g[0] === sig ? 'sig' : ''}" data-g="${g[0]}"><b>${i + 1}. ${g[1]}</b>${g[0] === sig ? `<em class="pend">▶ ${i ? 'Sigue con este' : 'Empieza por este'}</em>` : ''}<span>${g[2]}</span>${g[0] === 'rush' && st.rush ? `<em>Récord: ${st.rush}</em>` : ''}${g[0] === 'mem' && st.mem && st.mem < 99 ? `<em>Mejor: ${st.mem} intentos</em>` : ''}</button>`).join('')}</div><div id="arena"></div>`;
  $('#pane .games').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; hush(); jgAct = b.dataset.g; ({ mem: gMem, oye: gOye, ord: gOrd, rush: gRush })[jgAct](); $('#arena').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
let jgAct = '';
function arena(h) { $('#arena').innerHTML = `<div class="arena">${h}</div>`; return $('#arena .arena'); }
function finish(title, score, extra) { return `<div class="res"><h3>${esc(title)}</h3><div class="score">${score}</div>${extra || ''}<div class="next" style="justify-content:center">${tab === 'conv' ? '<button class="pri" data-other>Seguir con otra actividad →</button><button data-again>Repetir</button>' : tab === 'juegos' ? '<button class="pri" data-other>Otro juego →</button><button data-again>Jugar otra vez</button>' : '<button class="pri" data-again>Jugar otra vez</button><button data-other>Otro juego</button>'}</div></div>`; }
function wireEnd(a, fn) { if (tab === 'juegos' && curU) { const x = U(key(curL, curU)); x.jg = 1; x.jgs = x.jgs || {}; if (jgAct) x.jgs[jgAct] = 1; save(); } a.querySelector('[data-again]').onclick = fn; a.querySelector('[data-other]').onclick = () => { hush(); if (tab === 'juegos' && curU && $('#guia')) paneGames(); else if (tab === 'conv' && curU && $('#guia')) paneConv(); else $('#arena').innerHTML = ''; const g = $('#guia'); g ? g.scrollIntoView({ behavior: 'smooth', block: 'start' }) : scrollTo({ top: 0, behavior: 'smooth' }); }; }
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
// Fichas con ayuda: con la lupa encendida ves qué significa una palabra sin moverla.
function chipKit(line, bank) {
  let lupa = false;
  bank.insertAdjacentHTML('afterend', '<div class="chh"><button class="lupa" type="button" aria-pressed="false">🔍 ¿Qué significa?</button><span class="chm" aria-live="polite">Toca una palabra para subirla.</span></div>');
  const h = bank.nextElementSibling, L = h.querySelector('.lupa'), M = h.querySelector('.chm');
  L.onclick = () => { lupa = !lupa; L.setAttribute('aria-pressed', lupa); M.textContent = lupa ? 'Toca cualquier palabra: no se va a mover.' : 'Toca una palabra para subirla.'; };
  const mean = b => { const w = b.textContent, r = lookup(w); M.innerHTML = r ? `<b>${esc(w)}</b> = ${esc(r.es)}` : lupa ? `<b>${esc(w)}</b>: es un nombre o no la tengo` : ''; };
  const tap = to => e => { const b = e.target.closest('.chip'); if (!b) return; mean(b); if (lupa) say(b.textContent, 'en', { rate: .85 }); else to.appendChild(b); };
  bank.onclick = tap(line); line.onclick = tap(bank);
}
function gOrd() {
  const list = shuffle((curU.s || []).concat((curU.g.e || []).filter(e => e[0].split(' ').length <= 8).map(e => [e[0].replace(/[.?!]$/, ''), e[1]]))).slice(0, 5); let r = 0, ok = 0;
  const a = arena(`<div class="ahead"><span>Ordena la oración</span><span id="rInfo"></span></div><div id="rB"></div><div class="next"><button class="pri" id="rN" hidden></button></div>`);
  const show = () => { const s = list[r]; a.querySelector('#rInfo').textContent = `Oración ${r + 1} de ${list.length} · Correctas: ${ok}`; const n = a.querySelector('#rN'); n.hidden = true; buildLine(a.querySelector('#rB'), s[0], { es: s[1], extra: [], nExtra: 0, onDone: g => { if (g) ok++; n.textContent = (g ? '' : 'Entendido, ') + (r + 1 < list.length ? 'siguiente →' : 'ver resultado →'); n.textContent = n.textContent[0].toUpperCase() + n.textContent.slice(1); n.hidden = false; n.focus({ preventScroll: true }); } }); };
  a.querySelector('#rN').onclick = () => { hush(); r++; if (r < list.length) show(); else { addXP(ok * 5, 'Ordena la oración'); wireEnd(arena(finish('Ordena la oración', ok + ' / ' + list.length, '<p class="note">Lee las oraciones en voz alta para que se te queden.</p>')), gOrd); } };
  show();
}
function gRush() {
  const pool = curL.unidades.filter(u => u.n <= curU.n).flatMap(u => u.v), x = U(key(curL, curU));
  rushOn($('#arena'), pool, sc => { if (sc > (x.rush || 0)) x.rush = sc; x.jg = 1; x.jgs = x.jgs || {}; x.jgs.rush = 1; save(); addXP(sc, 'Contrarreloj'); });
}
function quiz(target, qs, onEnd) {
  const list = shuffle(qs).map(q => ({ q: q[0], o: shuffle(q[1].map((t, i) => ({ t, ok: i === q[2] }))), why: q[3] || '', src: q[4] })); let i = 0, ok = 0; const errs = [];
  const draw = () => {
    const q = list[i];
    target.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>Pregunta ${i + 1} de ${list.length}</span><span>Aciertos: ${ok}</span></div><div class="qbar"><i style="width:${i / list.length * 100}%"></i></div>${q.src ? `<p class="note" style="margin:0 0 4px">${esc(q.src)}</p>` : ''}<p class="qq">${tw(q.q)}</p><div class="opts">${q.o.map((o, j) => `<button data-j="${j}">${esc(o.t)}</button>`).join('')}</div><div class="fb" id="qFb"></div><div class="next"><button class="pri" id="qN" hidden>${i + 1 < list.length ? 'Siguiente →' : 'Ver resultado'}</button></div></div>`;
    target.querySelector('.opts').onclick = e => {
      const b = e.target.closest('button'); if (!b || target.querySelector('.opts .ok')) return; const o = q.o[b.dataset.j];
      target.querySelectorAll('.opts button').forEach((x, j) => { if (q.o[j].ok) x.classList.add('ok'); }); if (o.ok) ok++; else b.classList.add('no');
      const fb = target.querySelector('#qFb'), right = q.o.find(x => x.ok).t; if (!o.ok) errs.push([q.q, right, q.why]); fb.className = 'fb ' + (o.ok ? 'ok' : 'no');
      fb.innerHTML = o.ok ? '¡Correcto! ' + esc(q.why) : `<div class="errx"><div><span class="x">Elegiste: ${esc(o.t)}</span><span class="v">Correcto: ${esc(right)}</span><small>${esc(q.why)}</small></div></div>`;
      const n = target.querySelector('#qN'); if (!o.ok) n.textContent = 'Entendido, ' + n.textContent.toLowerCase(); n.hidden = false; n.focus();
    };
    target.querySelector('#qN').onclick = () => { i++; if (i < list.length) draw(); else onEnd(ok, list.length, errs); };
  };
  draw();
}
const errLista = E => E.length ? `<div class="errl"><h3>Lo que fallaste</h3><p class="note">Léelas con calma: así se contestan.</p>${E.map(([q, r, w]) => `<div><b>${tw(/___+/.test(q) ? q.replace(/___+/, r) : q)}</b>${/___+/.test(q) ? '' : `<span class="v">${esc(r)}</span>`}<small>${esc(w)}</small></div>`).join('')}</div>` : '';
function paneExam() {
  const k = key(curL, curU), u = curU;
  $('#pane').innerHTML = `<div class="g2 w"><div id="ex"></div><div class="card"><h3>Cómo ganar estrellas</h3><p>★ 50% o más · ★★ 70% · ★★★ 90%</p><p class="note">Con una estrella la unidad queda aprobada. Se guarda tu mejor resultado.</p><p>Tu mejor resultado: <span class="stars">${stars(U(k).stars || 0)}</span></p></div></div>`;
  const ss = u.s || [];
  const qs = u.q.concat(ss.slice(0, 2).map(s => [`¿Qué significa: "${s[0]}"?`, [s[1], ...shuffle(ss.filter(x => x !== s)).slice(0, 2).map(x => x[1])], 0, 'Significa: ' + s[1]]));
  quiz($('#ex'), qs, (ok, n, errs) => {
    const pc = ok / n, st = pc >= .9 ? 3 : pc >= .7 ? 2 : pc >= .5 ? 1 : 0;
    U(k).stars = Math.max(U(k).stars || 0, st); U(k).best = Math.max(U(k).best || 0, Math.round(pc * 100)); addXP(ok * 5 + (st === 3 ? 10 : 0), 'Examen');
    $('#ex').innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>${st ? '¡Unidad aprobada!' : 'Te falta poquito'}</h3><div class="bigstars">${stars(st)}</div><div class="score">${ok} / ${n}</div><p class="note">${st ? 'Mañana repasa el vocabulario para no olvidarlo.' : 'Repasa la lección y el vocabulario, y vuelve a intentarlo.'}</p><div class="next" style="justify-content:center"><button class="pri" id="eA">Repetir examen</button>${st ? nextLink() : '<button id="eL">Repasar la lección</button>'}</div></div>${errLista(errs)}</div>`;
    $('#eA').onclick = paneExam; const el = $('#eL'); if (el) el.onclick = () => setTab('leccion');
  });
}
function mixed(L) {
  hush(); stopCine(); curU = null; curL = L; view.style.setProperty('--lv', L.color || '#ff6b4a'); document.title = 'Práctica mixta · Inglés';
  const qs = shuffle(L.unidades.flatMap(u => u.q.map(q => q.slice(0, 4).concat('Unidad ' + u.n + ' · ' + u.t)))).slice(0, 12);
  view.innerHTML = `<section class="uhead"><div class="wrap" style="padding-bottom:20px"><a class="back" href="#inicio">← Todas las unidades</a><h1>Práctica mixta</h1><p class="sub">${esc(L.titulo)} · 12 preguntas al azar</p></div></section><section class="pane"><div class="wrap" id="mx"></div></section>`;
  quiz($('#mx'), qs, (ok, n, errs) => { addXP(ok * 3, 'Práctica mixta'); $('#mx').innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>Práctica mixta</h3><div class="score">${ok} / ${n}</div><p class="note">Cada vez salen preguntas distintas.</p><div class="next" style="justify-content:center"><button class="pri" id="mA">Otra ronda</button><a class="go" href="#inicio">Volver al inicio</a></div></div>${errLista(errs)}</div>`; $('#mA').onclick = () => mixed(L); });
  scrollTo(0, 0);
}



/* =============== DICCIONARIO (tocar palabras) =============== */
let DIC = { d: {}, irr: {} };
async function loadDic() {
  try { DIC = await getJSON('data/diccionario.json'); } catch (e) {}
  for (const L of LV) for (const u of L.unidades) for (const v of u.v) { const k = v[0].toLowerCase(); if (!DIC.d[k]) DIC.d[k] = v[1]; }
  for (const K of KD) for (const l of K.lecciones) for (const w of l.w) { const k = w[0].toLowerCase(); if (!DIC.d[k]) DIC.d[k] = w[1]; }
  for (const X of [...LV, ...KD]) for (const k in (X.dic || {})) if (!DIC.d[k.toLowerCase()]) DIC.d[k.toLowerCase()] = X.dic[k];
  for (const v of VBS.V) { if (!DIC.d[v.b]) DIC.d[v.b] = v.es; for (const f of [v.b, ...v.p, ...v.pp, v.g]) { const w = f.split(' ')[0]; if (w !== v.b && !DIC.irr[w] && !(w === v.b.split(' ')[0] && DIC.d[w])) DIC.irr[w] = v.b; } }
}
function lookup(raw) {
  const w = String(raw).toLowerCase().replace(/[’‘´`]/g, "'").replace(/^[^a-zà-ÿ']+|[^a-zà-ÿ']+$/g, ''); if (!w) return null;
  const d = DIC.d, tryK = k => d[k] ? { base: k, es: d[k] } : null;
  let r = tryK(w); if (r) { const o = DIC.irr[w]; return o && o !== w && d[o] && d[o] !== r.es ? Object.assign(r, { note: `También es una forma de “${o}” (${d[o]})` }) : r; }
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
const tw = t => String(t ?? '').split(/([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’]*(?:-[A-Za-zÀ-ÿ]+)*)/).map((p, i) => i % 2 ? `<span class="tw">${esc(p)}</span>` : esc(p)).join('');
function closePop() { document.querySelectorAll('.wpop').forEach(x => x.remove()); document.querySelectorAll('.tw.sel').forEach(x => x.classList.remove('sel')); }
function showWord(el, w = el.textContent, rect = null) {
  const r = lookup(w); closePop(); if (el) el.classList.add('sel');
  const pop = document.createElement('div'); pop.className = 'wpop'; pop.setAttribute('role', 'dialog');
  pop.innerHTML = `<div class="wp1"><b>${esc(r ? r.base : w)}</b>${sb(r ? r.base : w, 'en')}<button class="wpx" aria-label="Cerrar">✕</button></div><div class="wp2">${r ? esc(r.es) : (/^[A-ZÀ-Ý]/.test(w) ? 'Es un nombre propio (de una persona o un lugar).' : 'Todavía no tengo esta palabra en el diccionario.')}</div>${r && r.note ? `<small>${esc(r.note)}</small>` : ''}${r && MODO === 'adulto' ? '<small class="wp3">Se agregó a Mis palabras para repasarla.</small>' : ''}`;
  document.body.appendChild(pop); popY = scrollY;
  const b = rect || el.getBoundingClientRect(), pw = Math.min(300, innerWidth - 24);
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
const CONTR = [[/\bcan't\b|\bcan not\b/g, 'cannot'], [/\bwon't\b/g, 'will not'], [/\blet's\b/g, 'let us'], [/\b(do|does|did|is|are|was|were|have|has|had|should|would|could|must)n't\b/g, '$1 not'], [/\bi'm\b/g, 'i am'], [/\b(you|we|they|who|what|where|how|there)'re\b/g, '$1 are'], [/\b(he|she|it|that|this|what|where|who|when|how|there|here)'s\b/g, '$1 is'], [/\b(i|you|he|she|it|we|they|there|that|who)'ll\b/g, '$1 will'], [/\b(i|you|we|they)'ve\b/g, '$1 have'], [/\b(i|you|he|she|we|they)'d\b/g, '$1 would'], [/^'m\b/, 'am'], [/^'s\b/, 'is'], [/^'re\b/, 'are'], [/^'ll\b/, 'will'], [/^'d\b/, 'would'], [/^m\b/, 'am'], [/^re\b/, 'are']];
function normA(t) { let x = String(t).toLowerCase().replace(/[’‘`´ʼ′‛]/g, "'").replace(/[.,!?¿¡;:"]/g, ' ').replace(/\s+/g, ' ').trim(); for (const [r, v] of CONTR) x = x.replace(r, v); return x.replace(/\s+/g, ' ').trim(); }
const sameA = (a, b) => normA(a) === normA(b);
const sameGap = (v, a) => sameA(v, a) || sameA(String(v).replace(/^\s*(i|he|she|we|they|you|it)\b\s*/i, ''), a) || sameA(String(v).replace(/^\s*[a-z]+['’´`](?=(m|s|re|ll|d)\b)/i, "'"), a);
const GAP = /\[\[(.+?)\|(.+?)\]\]/g;
const prefAlt = alts => alts.find(a => !a.startsWith("'")) || alts[0];
const fillLine = line => line.replace(GAP, (m, a) => a.split('/')[0]).replace(/ '/g, "'");
function pistaAnswers(it) { if (it.ans) return it.ans; const sit = it.sit, cue = it.cue; return ['When', 'If'].flatMap(w => [`${w} ${sit}, I ${cue}.`, `I ${cue} ${w.toLowerCase()} ${sit}.`]); }
function diagVerb(u, alts) {
  const U = normA(u), C = normA(prefAlt(alts));
  if (!U) return 'Lo dejaste vacío.';
  const cCont = /\b(am|is|are)\b.*ing\b/.test(C), uIng = /ing\b/.test(U), uBe = /\b(am|is|are)\b/.test(U);
  const pas = /\b(did|was|were)\b/;
  if (/\bgoing to\b/.test(C)) return /\bgoing to\b/.test(U) ? 'Revisa am / is / are según la persona, y deja el verbo normal después de going to.' : 'Para un plan va am / is / are + going to + verbo normal.';
  if (/\bdid\b/.test(C)) return /\bdid\b/.test(U) ? 'Después de did o didn’t el verbo regresa a su forma normal.' : 'Para preguntar o negar en pasado va did o didn’t + verbo normal.';
  if (/\b(was|were)\b/.test(C)) return /\b(was|were)\b/.test(U) ? (/ing\b/.test(C) && !uIng ? 'Falta el verbo con -ing después de was o were.' : 'Recuerda: was con I, he, she, it · were con you, we, they.') : 'Aquí va el pasado de be: was o were.';
  if (!pas.test(C) && /ed$/.test(C) && !/ed$/.test(U)) return 'Habla de algo que ya terminó: el verbo va en pasado.';
  if (cCont && !uIng) return 'Aquí va am / is / are + el verbo con -ing.';
  if (cCont && !uBe) return 'Te faltó am, is o are antes del verbo con -ing.';
  if (cCont) return 'Revisa am / is / are según la persona: I am · he / she is · you / we / they are.';
  if (uIng && !/ing\b/.test(C)) return 'Aquí el verbo no lleva -ing.';
  if (/ing\b/.test(C) && !uIng) return 'Aquí el verbo lleva -ing.';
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
    fbx.innerHTML = good ? `<p class="fb ok">¡Correcto! ${esc(it.why || '')}</p>` : `<p class="fb no">Revisa tu error:</p>${errBox(bad.map(r => ({ you: r.you, ok: okTxt(r), why: diagVerb(r.you, r.alts) })))}${it.why ? `<p class="why">📘 ${esc(it.why)}</p>` : ''}${bad.some(r => r.alts.length > 1 && r.alts.some(a => /'/.test(a))) ? '<p class="note">Las dos formas valen igual: la corta con apóstrofo y la larga.</p>' : ''}`;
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
      const toks = model.replace(/[.]$/, '').split(' '), extra = (it.ans ? shuffle(['do', 'is', 'are', 'to', 'the', 'does']) : ['if', 'when', 'will', 'am', 'my']).filter(x => !toks.map(t => t.toLowerCase()).includes(x)).slice(0, 2);
      w.innerHTML = `<p class="note" style="margin:6px 0 0">B: Toca las fichas en orden${it.ans ? '' : ' (puede empezar con When o If)'}.</p><div class="line"></div><div class="bank">${shuffle(toks.concat(extra)).map(c => `<button class="chip">${esc(c)}</button>`).join('')}</div><div class="fbx"></div><div class="next"><button class="pri" data-p="ck">Revisar</button><button data-p="cl">Borrar</button>${it.hint ? '<button data-p="h">Pista</button>' : ''}<button data-p="sh">Ver respuesta</button></div>`;
      const line = w.querySelector('.line'), bank = w.querySelector('.bank');
      chipKit(line, bank);
      w.querySelector('[data-p=cl]').onclick = () => [...line.children].forEach(c => bank.appendChild(c));
      w.querySelector('[data-p=ck]').onclick = () => check([...line.children].map(c => c.textContent).join(' '));
    } else {
      w.innerHTML = `<label class="note" for="pt" style="display:block;margin-top:6px">B: Escribe tu respuesta</label><input id="pt" class="gap wide" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="${it.ans ? 'Tu respuesta' : 'When I…'}"><div class="fbx"></div><div class="next"><button class="pri" data-p="ck">Revisar</button>${it.hint ? '<button data-p="h">Pista</button>' : ''}<button data-p="sh">Ver respuesta</button></div>`;
      const t = w.querySelector('#pt'); t.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(t.value); } });
      w.querySelector('[data-p=ck]').onclick = () => check(t.value);
    }
    w.querySelector('[data-p=sh]').onclick = () => reveal(false, '', 'Así se contesta:');
    const h = w.querySelector('[data-p=h]'); if (h) h.onclick = () => { box.querySelector('.hintb').hidden = false; };
  };
  const reveal = (ok, you, tip) => {
    if (ended) return; ended = true; const fbx = box.querySelector('#pw .fbx');
    const tb = good[1] ? `<p class="note">También se vale: ${tw(good[1])}</p>` : '', ch = box.querySelector('.chh'); if (ch) { ch.remove(); box.querySelector('.line').onclick = box.querySelector('.bank').onclick = null; }
    fbx.innerHTML = (ok ? `<p class="fb ok">¡Correcto! ${tw(model)}</p>` : `<p class="fb no">Revisa tu respuesta:</p><div class="errx"><div>${you ? `<span class="x">Pusiste: ${esc(you)}</span>` : ''}<span class="v">Correcto: ${tw(model)}</span>${tip ? `<small>${esc(tip)}</small>` : ''}</div></div>`) + tb + '<p class="note">Toca cualquier palabra para ver qué significa.</p>';
    box.querySelectorAll('#pw .next button').forEach(b => b.disabled = true); const sg = box.querySelector('.seg3'); sg && sg.remove();
    say(model, 'en', { rate: .9 }); done(ok, undefined, ok ? '' : `${it.q} → ${model}`);
  };
  const check = txt => {
    if (ended) return; const fbx = box.querySelector('#pw .fbx');
    if (!txt.trim()) { fbx.innerHTML = '<p class="fb no">Primero arma tu respuesta.</p>'; return; }
    tries++;
    if (good.some(g => sameA(txt, g) || sameA(txt.replace(/,/g, ''), g.replace(/,/g, '')))) return reveal(tries === 1, txt);
    const t = normA(txt);
    const tip = it.ans ? (it.hint || 'Revisa el orden de las palabras y la forma del verbo.') : /\bwill\b/.test(t) ? 'Después de when / if no se usa will.' : !/\b(when|if)\b/.test(t) ? 'Te faltó when o if.' : !t.includes(normA(it.cue)) ? `Usa la pista tal cual: ${it.cue}.` : !t.includes(normA(it.sit)) ? `Repite la situación con I: ${it.sit}.` : 'Revisa el orden: When I …, I ….';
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
function exDialogo(box, it, done, opts0 = {}) {
  let i = 0, ok = 0, gaps = 0; const errs = [], list = [], prev = opts0.r || []; // prev: huecos que ya contestaste bien
  box.innerHTML = `<div class="next" style="margin:0 0 8px;justify-content:flex-end"><button class="esb" data-es>Ver en español</button></div><div class="chat" id="dc"></div><div id="dt"></div>`;
  wireEs(box);
  const chat = box.querySelector('#dc'), turn = box.querySelector('#dt');
  const bub = (who, en, es) => { const b = document.createElement('div'); b.className = 'cb ' + (who ? 'me' : 'them'); b.innerHTML = `<small>${esc(it.p[who])}</small>${tw(en)}${es ? `<em class="es1">${esc(es)}</em>` : ''}`; chat.appendChild(b); chat.scrollTop = 1e9; };
  const step = async () => {
    if (i >= it.l.length) { turn.innerHTML = `<p class="fb ok">¡Diálogo completo! ${ok} de ${gaps} bien.</p>`; done(ok, gaps, errs.join(' · '), list); return; }
    const l = it.l[i];
    if (l[1]) { bub(l[0], l[1], l[2]); await say(l[1], 'en', { voice: l[0], rate: .9 }); i++; step(); return; }
    const g = gaps++;
    if (prev[g]) { const o = l[2].find(x => x[1]); ok++; list[g] = 1; bub(l[0], o[0], o[2]); await say(o[0], 'en', { voice: l[0], rate: .9 }); if (!document.body.contains(chat)) return; i++; step(); return; }
    let first = true; const opts = shuffle(l[2]);
    turn.innerHTML = `<p class="note" style="margin:6px 0">¿Qué contesta ${esc(it.p[l[0]])}?</p><div class="opts">${opts.map((o, j) => `<button data-j="${j}">${esc(o[0])}${o[2] ? `<em class="es1">${esc(o[2])}</em>` : ''}</button>`).join('')}</div><div class="fbx"></div>`;
    turn.querySelector('.opts').onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const o = opts[+b.dataset.j];
      if (o[1]) { if (first) ok++; list[g] = first ? 1 : 0; turn.querySelectorAll('button').forEach(x => x.disabled = true); bub(l[0], o[0], o[2]); turn.innerHTML = ''; await say(o[0], 'en', { voice: l[0], rate: .9 }); i++; step(); }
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
    buildLine(x.querySelector('#sb'), it.neg, { es: '', extra: ["don't", "doesn't", 'not', 'is'], nExtra: 2, why: /\bnot\b|n't/.test(it.s) ? 'Para volverla positiva, quita not / n’t.' : /^(I'm|I am|He's|She's)/.test(it.s) ? 'Con am / is / are, la negación es am not / isn’t.' : 'La negación va con el auxiliar (don’t, didn’t, can’t…) y el verbo normal.', onDone: ok => { x.insertAdjacentHTML('beforeend', `<p class="note">Ahora di la verdad en voz alta y agrega lo que sí haces.</p>`); done(ok, undefined, ok ? '' : `${it.s} → ${it.neg}`); } });
    const hb = x.querySelector('[data-bl=hint]'); if (hb) hb.hidden = true;
  };
}
const EX = { verbo: exVerbo, pista: exPista, error: exError, dialogo: exDialogo, sobreti: exSobre };
// Hace un ejercicio. S guarda el avance: r = resultado de cada pregunta, q = las que faltan.
// La primera vuelta trae todas; las siguientes, solo las que se fallaron.
function runSet(box, set, S, onEnd) {
  const items = set.items, gaps = it => set.tipo === 'dialogo' ? it.l.filter(l => !l[1]).length : 1, tot = items.reduce((a, it) => a + gaps(it), 0);
  S.r = S.r || {}; S.e = S.e || {};
  const full = i => (S.r[i] || []).length > 0 && S.r[i].every(Boolean), okN = () => Object.values(S.r).flat().filter(Boolean).length;
  if (!(S.q || []).length) {
    S.q = items.map((_, i) => i).filter(i => !full(i));
    if (!S.q.length) { S.r = {}; S.e = {}; S.q = items.map((_, i) => i); }
    S.n = S.q.length; S.re = Object.keys(S.r).length > 0; save();
  }
  const draw = () => {
    const i = S.q[0], it = items[i], pos = S.n - S.q.length + 1;
    box.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>${esc(set.t)} · ${pos} de ${S.n}</span><span>Aciertos: ${okN()} de ${tot}</span></div><div class="qbar"><i style="width:${(pos - 1) / S.n * 100}%"></i></div>${S.re ? '<p class="note" style="margin-top:0">↺ Solo las que fallaste. Las correctas ya están guardadas.</p>' : pos > 1 ? '' : set.x ? `<p class="note" style="margin-top:0">${esc(set.x)}</p>` : ''}<div id="ex1"></div><div class="next"><button class="pri" id="exN" hidden></button></div></div>`;
    EX[set.tipo](box.querySelector('#ex1'), it, (g, n, info, list) => {
      S.r[i] = list || [g ? 1 : 0]; if (info) S.e[i] = info; else delete S.e[i]; S.q.shift(); save();
      const b = box.querySelector('#exN'), good = n === undefined ? g : g === n;
      b.textContent = (good ? '' : 'Entendido, ') + (S.q.length ? 'siguiente →' : 'ver resultado →'); b.textContent = b.textContent[0].toUpperCase() + b.textContent.slice(1);
      b.hidden = false; b.focus({ preventScroll: true });
    }, { ejemplo: it.ejemplo, r: S.r[i] });
    box.querySelector('#exN').onclick = () => { hush(); if (S.q.length) draw(); else onEnd(okN(), tot, Object.values(S.e)); };
  };
  draw();
}
let tchTok = 0;
// Maestro: presenta diapositivas y las explica con voz (español para explicar, inglés para ejemplos).
function teacher(box, slides, opts = {}) {
  let si = 0, playing = false;
  const draw = () => {
    const s = slides[si];
    box.innerHTML = `<div class="tch"><div class="tch-top"><span class="tch-av" aria-hidden="true">${Robot.svg()}</span><div><small>${esc(opts.kicker || 'Clase con el maestro')}</small><b>${esc(s.t)}</b></div><span class="tch-n">${si + 1} / ${slides.length}</span></div>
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
    case 'armador': return `<div class="bld">${s.grupos.map((g, gi) => `<div class="bg"><small>${esc(g.t)}</small><div class="pick" data-ag="${gi}">${g.o.map((o, k) => `<button data-x="${k}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>
      <div class="tlout"><small class="tlt">Tu oración</small><div class="tlsent"></div><div class="tles"></div><div class="tlf"></div><button class="spk tlsay" data-lang="en">${SPK}Escuchar</button></div>`;
    case 'tabla': return `<div class="exs">${s.filas.map((e, k) => `<div class="ex" data-k="${k}"><div><b>${tw(e[0])}</b><span>${esc(e[1])}${e[2] ? ` · ${esc(e[2])}` : ''}</span></div>${sb(e[0], 'en')}</div>`).join('')}</div>`;
    case 'errores': return `<div class="ojo" style="margin-top:0">${s.ojo.map((o, k) => `<div data-k="${k}"><span class="x">❌ ${esc(o[0])}</span><span class="v">✅ ${tw(o[1])}</span><small>${esc(o[2])}</small></div>`).join('')}</div>`;
  }
  return '';
}
// Mini retos: salen de lo que el maestro acaba de explicar, así que cada vez son distintos.
function retoDe(s) {
  const uno = a => a[Math.random() * a.length | 0], op = (q, ok, mal, why, oir) => { const m = shuffle([...new Set(mal)].filter(x => x && x !== ok)).slice(0, 2); return m.length ? { q, ok, o: shuffle([ok, ...m]), why, oir } : null; };
  const par = R => { R = R.filter(x => !/…/.test(x[0] + x[1])); const r = uno(R); return r ? [r, R.filter(x => x[0] !== r[0] && x[1] !== r[1])] : null; };
  let p;
  switch (s.tipo) {
    case 'idea': p = par(s.ej); return p && op(`¿Qué quiere decir <b>“${tw(p[0][0].replace(/\.$/, ''))}”</b>?`, p[0][1], p[1].map(x => x[1]), `${p[0][0]} = ${p[0][1]}`);
    case 'tabla': p = par(s.filas); return p && op(`¿Cómo se dice <b>“${esc(p[0][1])}”</b>?`, p[0][0], p[1].map(x => x[0]), p[0][2] ? `Clave: ${p[0][2]}` : '');
    case 'reaccion': p = par(s.pasos.map(x => [x[1], x[2]]).concat(s.frases)); return p && op('Escucha. ¿Qué te dijeron?', p[0][1], p[1].map(x => x[1]), `${p[0][0]} = ${p[0][1]}`, p[0][0]);
    case 'errores': { const o = uno(s.ojo); return op('¿Cuál está bien dicha?', o[1], [o[0]], o[2]); }
    case 'estado': { const v = uno(s.verbos); return op(`¿Cómo se dice bien con <b>${esc(v[0])}</b>?`, v[1], [v[2]], `${v[0]} es verbo de estado: va sin -ing.`); }
    case 'linea': return op('¿Con cuál hablas de lo que pasa <b>en este momento</b>?', 'right now', ['always', 'usually'], 'Right now = ahorita: va con am / is / are + verbo-ing.');
    case 'pasos': { const c = uno(s.casos), r = c.pasos[3]; return r && / /.test(r[1]) ? { orden: r[1], es: c.q } : null; }
    case 'armador': { const k = uno(Object.keys(s.res).slice(1)), v = k.split(',').map(Number); return { arma: v, es: s.res[k][1], en: s.res[k][0] }; }
    case 'builder': { const b = uno([['she', 'c', 'n', 'Ella no está haciendo ejercicio ahorita.'], ['he', 's', 'q', '¿Él normalmente hace ejercicio?'], ['they', 'c', 'a', 'Ellos están haciendo ejercicio ahorita.'], ['we', 's', 'n', 'Nosotros normalmente no hacemos ejercicio.']]); return { arma: b.slice(0, 3).concat(0), es: b[3], en: buildSent(b[0], b[1], b[2], VB[0])[0] }; }
    case 'whenif': { const w = uno(['When', 'If']), a = 1 + Math.random() * (s.sits.length - 1) | 0, b = 1 + Math.random() * (s.acts.length - 1) | 0; return { arma: [w, a, b], es: `${w === 'When' ? 'Cuando' : 'Si'} ${s.sits[a][2]}, ${s.acts[b][1]}.`, en: `${w} ${s.sits[a][1]}, I ${s.acts[b][0]}.` }; }
  }
  return null;
}
function paneHoja(box, c, onDone) {
  const H = c.hoja; let cur = -1, espera = -1;
  box.innerHTML = `<div class="hbar" id="hBar"><div class="hbtn"><button class="pri" id="hPlay">▶ Explicación con voz</button><button id="hPrev">‹ Atrás</button><button id="hNext">Siguiente ›</button><button id="hStop">■ Detener</button></div><div class="hrow"><span class="hbot">${Robot.svg()}</span><div class="hnow" id="hNow">Toca <b>▶ Explicación con voz</b>. Te explico sección por sección y en cada una te pongo un mini reto.</div></div></div>
    ${H.map((s, i) => `<section class="hs" id="hs${i}"><div class="hsh"><b>${i + 1}</b><h3>${esc(s.t)}</h3><button class="hsp" data-hs="${i}">▶ Esta sección</button></div>${s.x ? `<p class="hx">${esc(s.x)}</p>` : ''}<div class="hsb">${renderH(s, i)}</div><div class="reto"></div></section>`).join('')}
    <div class="next" style="justify-content:flex-end"><button class="pri" id="hDone">Ir a la práctica guiada →</button></div>`;
  const sec = i => box.querySelector('#hs' + i), W = {}, RT = [], fin = {};
  const listoReto = i => { const f = fin[i]; if (f) { delete fin[i]; f(); } };
  const pintaReto = i => {
    let r, n = 0; do r = retoDe(H[i]); while (r && r.arma && W[i] && W[i].st && String(r.arma) === String(W[i].st()) && n++ < 20); // que no salga ya resuelto
    RT[i] = r; const b = sec(i).querySelector('.reto'); if (!r) { b.hidden = true; return; }
    b.className = 'reto'; b.innerHTML = `<div class="reh"><b>🎯 Mini reto</b><button class="resk" data-rs>Saltar</button></div><div class="reb"></div><div class="fbx"></div>`;
    const Q = b.querySelector('.reb'), F = b.querySelector('.fbx'); let ya = false; b.querySelector('[data-rs]').onclick = () => { hush(); listoReto(i); };
    b.querySelector('[data-rs]').hidden = espera !== i;
    const cierra = (ok, h) => {
      if (ya) return; ya = true; b.classList.add(ok ? 'bien' : 'mal'); const sg = !!fin[i]; b.querySelector('[data-rs]').hidden = true;
      F.innerHTML = h + `<div class="next">${sg ? `<button class="pri" data-rc>${ok ? 'Seguir con la clase →' : 'Entendido, seguir →'}</button>` : ''}<button data-ro>Otro reto</button></div>`;
      F.querySelector('[data-ro]').onclick = () => pintaReto(i); const n = F.querySelector('[data-rc]'); if (n) n.onclick = () => { hush(); listoReto(i); };
      const C = clsOf(key(curL, curU)); C.rt = C.rt || {}; if (ok && !C.rt[i]) { C.rt[i] = 1; addXP(2, '¡Reto superado!'); } follow([b]);
    };
    if (r.orden) buildLine(Q, r.orden, { es: r.es, pide: 'Sin ver arriba, arma completa: ', extra: [], nExtra: 0, onDone: ok => cierra(ok, '') });
    else if (r.arma) {
      Q.innerHTML = `<p>Mueve los botones de arriba hasta que diga en inglés:<br><b>“${esc(r.es)}”</b></p>`;
      r.toco = st => { if (ya) return; const n = r.arma.filter((x, j) => String(x) === String(st[j])).length; if (n === r.arma.length) { cierra(true, `<p class="fb ok">¡Eso es! ${tw(r.en)}</p>`); say(r.en, 'en', { rate: .9 }); } else if (espera === i || F.innerHTML) F.innerHTML = `<p class="note">Vas bien: ${n} de ${r.arma.length} botones ya están como deben.</p>`; };

    } else {
      Q.innerHTML = `<p>${r.q}</p>${r.oir ? `<div class="next" style="margin:0 0 8px"><button class="spk" data-re>${SPK}Escuchar</button><button class="spk" data-rl>${SPK}Despacio</button></div>` : ''}<div class="opts">${r.o.map((x, j) => `<button data-j="${j}">${esc(x)}</button>`).join('')}</div>`;
      if (r.oir) { Q.querySelector('[data-re]').onclick = () => say(r.oir, 'en', { rate: .9 }); Q.querySelector('[data-rl]').onclick = () => saySlow(r.oir); }
      Q.querySelector('.opts').onclick = e => { const x = e.target.closest('[data-j]'); if (!x || ya) return; const v = r.o[x.dataset.j], ok = v === r.ok; Q.querySelectorAll('.opts button').forEach((y, j) => { if (r.o[j] === r.ok) y.classList.add('ok'); }); if (!ok) x.classList.add('no'); cierra(ok, ok ? `<p class="fb ok">¡Eso es! ${esc(r.why || '')}</p>` : `<div class="errx"><div><span class="v">Es: ${esc(r.ok)}</span><small>${esc(r.why || '')}</small></div></div>`); };
    }
  };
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
      el.querySelector('.bld').onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const g = b.closest('[data-bg]').dataset.bg; S[g] = g === 'v' ? +b.dataset.x : b.dataset.x; draw(); RT[i] && RT[i].toco && RT[i].toco([S.su, S.ti, S.fo, S.v]); };
      W[i] = { b: (su, ti, fo) => { S.su = su; S.ti = ti; S.fo = fo; S.v = 0; draw(); }, st: () => [S.su, S.ti, S.fo, S.v] }; draw();
    }
    if (s.tipo === 'armador') {
      const S = s.grupos.map(() => 0);
      const draw = () => { const r = s.res[S.join(',')]; el.querySelectorAll('[data-ag]').forEach(g => g.querySelectorAll('button').forEach((x, k) => x.setAttribute('aria-pressed', S[g.dataset.ag] === k))); el.querySelector('.tlsent').innerHTML = tw(r[0]); el.querySelector('.tles').textContent = r[1]; el.querySelector('.tlf').textContent = r[2] || ''; el.querySelector('.tlsay').dataset.say = r[0]; };
      el.querySelector('.bld').onclick = e => { const b = e.target.closest('[data-x]'); if (b) { S[b.closest('[data-ag]').dataset.ag] = +b.dataset.x; draw(); RT[i] && RT[i].toco && RT[i].toco(S); } };
      W[i] = { a: (...v) => { v.forEach((x, k) => S[k] = +x); draw(); }, st: () => S }; draw();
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
      const grp = (cls, fn) => el.querySelector(cls).onclick = e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll(cls + ' button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b); draw(); RT[i] && RT[i].toco && RT[i].toco([w, si, ai]); };
      grp('.wsel', b => w = b.dataset.w); grp('.wsit', b => si = +b.dataset.k); grp('.wact', b => ai = +b.dataset.k); draw();
      W[i] = { w: (x, s1, a1) => { w = x; si = +s1; ai = +a1; [['.wsel', 'w', x], ['.wsit', 'k', s1], ['.wact', 'k', a1]].forEach(([c, d, v]) => el.querySelectorAll(c + ' button').forEach(b => b.setAttribute('aria-pressed', b.dataset[d] === v))); draw(); }, st: () => [w, si, ai] };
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
  H.forEach((_, i) => pintaReto(i));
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
    const t = ++tchTok; playBtn.textContent = '⏸ Pausar'; espera = -1; Object.keys(fin).forEach(k => delete fin[k]);
    for (let k = i; k < H.length; k++) {
      setCur(k); await wait(450); if (t !== tchTok) return;
      await speakScript(H[k].voz || [['es', H[k].x || H[k].t]], (j, l) => { now.innerHTML = `<b class="hn">${k + 1}</b>` + board(l); act(k, l[2]); }, () => t === tchTok);
      if (t !== tchTok) return; clearHl(); if (only) { if (RT[k]) follow([sec(k).querySelector('.reto')]); break; }
      if (RT[k]) {
        // Te toca: el maestro espera tu respuesta antes de seguir.
        espera = k; const pr = new Promise(r => { fin[k] = r; }); pintaReto(k); const rb = sec(k).querySelector('.reto'); rb.classList.add('ahora'); now.innerHTML = `<b class="hn">${k + 1}</b>🎯 <b>¡Te toca!</b> Contesta el mini reto para seguir.`; follow([rb]);
        await say('¡Te toca!', 'es'); if (t !== tchTok) return; if (RT[k].oir && fin[k]) say(RT[k].oir, 'en', { rate: .9 });
        await pr; if (t !== tchTok) return; rb.classList.remove('ahora'); espera = -1; hush();
      }
    }
    if (t === tchTok) { playBtn.textContent = '↺ Escuchar otra vez'; now.innerHTML = only ? 'Listo. Haz el mini reto o toca <b>Siguiente ›</b> para la próxima sección.' : '¡Terminaste la explicación! Ahora vamos a la <b>práctica guiada</b>.'; if (!only) onDone && onDone(false); }
  }
  const stop = () => { tchTok++; hush(); clearHl(); playBtn.textContent = '▶ Continuar'; };
  playBtn.onclick = () => { if (playBtn.textContent.startsWith('⏸')) stop(); else if (espera >= 0 && espera === cur) playFrom(cur + 1); else playFrom(cur < 0 || cur >= H.length - 1 && playBtn.textContent.startsWith('↺') ? 0 : Math.max(0, cur)); };
  box.querySelector('#hStop').onclick = stop;
  box.querySelector('#hNext').onclick = () => { stop(); if (cur + 1 < H.length) playFrom(cur + 1, true); };
  box.querySelector('#hPrev').onclick = () => { stop(); playFrom(Math.max(0, cur - 1), true); };
  box.querySelectorAll('.hsp').forEach(b => b.onclick = () => { stop(); playFrom(+b.dataset.hs, true); });
  box.querySelector('#hDone').onclick = () => { stop(); onDone && onDone(true); };
}

function paneClase() {
  const u = curU, c = u.clase, C = clsOf(key(curL, u)), st = C.st; C.best = C.best || {};
  const passed = j => exPassed(C, j), allPassed = () => c.ejercicios.every((_, j) => passed(j));
  $('#pane').innerHTML = '<div id="cls"></div>';
  const box = $('#cls'), wireGo = () => box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => goTab(b.dataset.go));
  if (st === 'hoja') {
    paneHoja(box, c, manual => { C.hj = 1; save(); if (manual) goTab('guiada'); else { const b = box.querySelector('#hDone'); b && b.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  } else if (st === 'guiada') {
    const items = c.guiada; let i = C.g > 0 && C.g < items.length ? C.g : 0;
    box.innerHTML = `<div class="card"><h2 style="font-size:26px">Práctica guiada</h2><p>${i ? `Sigues donde te quedaste: <b>pregunta ${i + 1}</b>.` : 'Primero ve un ejemplo resuelto. Después te toca a ti, con <b>pista</b> si la necesitas. Aquí no importa equivocarse: es para practicar.'}</p></div><div id="gx" style="margin-top:14px"></div>`;
    const draw = () => {
      const it = items[i], last = i + 1 >= items.length, saw = () => { C.g = last ? 0 : i + 1; if (last) C.gd = 1; save(); };
      $('#gx').innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>${it.ejemplo ? 'Ejemplo resuelto' : 'Te toca'} · ${i + 1} de ${items.length}</span></div><div class="qbar"><i style="width:${i / items.length * 100}%"></i></div><div id="g1"></div><div class="next"><button class="pri" id="gN" ${it.ejemplo ? '' : 'hidden'}>${last ? 'Ir a los ejercicios →' : 'Siguiente →'}</button></div></div>`;
      EX[it.tipo]($('#g1'), it, g => { const b = $('#gN'); if (!g) b.textContent = 'Entendido, ' + b.textContent.toLowerCase(); b.hidden = false; saw(); }, { ejemplo: it.ejemplo });
      $('#gN').onclick = () => { hush(); if (it.ejemplo) saw(); if (last) goTab('ejer'); else { i++; draw(); } };
    };
    draw();
  } else if (st === 'ejer') {
    const E = c.ejercicios; C.ex = C.ex || {};
    const enCurso = j => { const S = C.ex[j]; return S && (S.q || []).length && Object.keys(S.r || {}).length ? S : null; };
    const stx = j => passed(j) ? `<em>✅ Aprobado · ${C.best[j]}%</em>` : (j === 0 || passed(j - 1)) ? `<em class="pend">${enCurso(j) ? '▶ Sigue donde te quedaste' : C.best[j] != null ? `↺ Corrige las que fallaste · llevas ${C.best[j]}%` : '▶ Disponible'}</em>` : '<em class="lk">🔒 Aprueba el anterior</em>';
    box.innerHTML = `<div class="card"><h2 style="font-size:26px">Ejercicios</h2><p>Son 5 ejercicios de 5 preguntas. <b>Se aprueba con 4 de 5.</b> Si te equivocas, solo repites las que fallaste.</p></div>
      <div class="games" style="margin-top:14px">${E.map((e, j) => `<button class="gm ${passed(j) ? 'ok' : ''}" data-e="${j}" ${j > 0 && !passed(j - 1) ? 'aria-disabled="true"' : ''}><b>${j + 1}. ${esc(e.t)}</b><span>${esc(e.x)}</span>${stx(j)}</button>`).join('')}</div><div id="ex" style="margin-top:14px"></div>`;
    const open = j => {
      const set = E[j];
      if (j > 0 && !passed(j - 1)) { toast(`Primero aprueba el ejercicio ${j} (4 de 5)`); return; }
      const S = C.ex[j] || (C.ex[j] = {});
      runSet($('#ex'), set, S, (ok, tot, errs) => {
        const pc = tot ? Math.round(ok / tot * 100) : 0; C.best[j] = Math.max(C.best[j] || 0, pc); const pass = passed(j), falta = tot - ok; save();
        addXP(Math.max(0, ok - (S.xp || 0)) * 3, set.t); S.xp = Math.max(S.xp || 0, ok); save();
        const sig = j + 1 < E.length ? '<button class="pri" data-nx>Siguiente ejercicio →</button>' : '<button class="pri" data-go="conv">Continuar: Conversación →</button>';
        $('#ex').innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>${esc(set.t)}</h3><div class="score">${ok} / ${tot}</div><p class="${pass ? 'fb ok' : 'fb no'}" style="text-align:center">${pass ? '✅ ¡Aprobado!' : `Te falta poco: corrige ${falta === 1 ? 'la que fallaste' : 'las ' + falta + ' que fallaste'}. Las demás ya están guardadas.`}</p></div>
          ${errs.length ? `<h3>Para repasar</h3><ul class="rules">${errs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          <div class="next" style="justify-content:center">${pass ? sig : ''}<button class="${pass ? '' : 'pri'}" data-ag>${falta ? 'Corregir las que fallé' : 'Repetir todo'}</button>${pass ? '' : '<button data-go="hoja">Volver a la clase</button>'}</div></div>`;
        $('#ex [data-ag]').onclick = () => open(j); const nx = $('#ex [data-nx]'); if (nx) nx.onclick = () => open(j + 1); wireGo();
        box.querySelectorAll('.gm').forEach((g, jj) => { const em = g.querySelector('em'); if (em) em.outerHTML = stx(jj); g.classList.toggle('ok', passed(jj)); if (jj > 0) g.toggleAttribute('aria-disabled', !passed(jj - 1)); });
      });
      $('#ex').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    box.querySelector('.games').onclick = e => { const b = e.target.closest('[data-e]'); if (b) open(+b.dataset.e); };
  } else {
    const start = () => {
      const slides = c.repaso || [{ t: 'Resumen', puntos: c.resumen, voz: [['es', (c.resumen || []).join('. ')]] }];
      box.innerHTML = `<div class="card" style="margin-bottom:14px"><h2 style="font-size:26px">Repaso final con el maestro</h2><p>El maestro repasa contigo lo más importante y al final te hace unas preguntas rápidas.</p></div><div id="rT"></div><div id="rQ" style="margin-top:14px"></div>`;
      let quizzed = false;
      teacher($('#rT'), slides, { kicker: 'Repaso final', skip: 'Ir a las preguntas', onEnd: () => {
        if (quizzed) return; quizzed = true;
        $('#rQ').innerHTML = '<h3>Preguntas rápidas del maestro</h3><div id="rQ1"></div>';
        quiz($('#rQ1'), c.repasoQ || [], (ok, n) => { const nuevo = !C.fin; C.fin = 1; C.rep = { ok: Math.max(ok, (C.rep || {}).ok || 0), n }; save(); addXP(ok * 3 + (nuevo ? 20 : 0), nuevo ? 'Repaso terminado' : 'Preguntas rápidas'); listo(ok, n); $('#pane').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
        $('#rQ').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } });
    };
    const listo = (ok, n) => {
      hush(); box.innerHTML = `<div class="arena" style="margin-top:0"><div class="res"><h3>✓ Ya completaste el Repaso final</h3>${n ? `<div class="score">${ok} / ${n}</div>` : ''}<p class="note">Tu resultado está guardado. No tienes que repetirlo.</p><div class="next" style="justify-content:center"><button class="pri" data-go="examen">Continuar al examen →</button><button id="rR">Repetir el repaso</button></div></div></div>`;
      $('#rR').onclick = start; wireGo();
    };
    if (C.fin) listo((C.rep || {}).ok, (C.rep || {}).n); else start();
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
  const ACTS = [...(PLA[k] ? [['robot', 'Platica con Bip', 'Te pregunta en inglés, contestas con tus propias palabras y te corrige.']] : []), ['comp', 'Completa lo que dicen', 'Escucha y elige la palabra que falta.'], ['arma', 'Escucha y arma', 'Oye una frase y ármala con las fichas.'], ['rep', 'Repite como nativo', 'Escucha despacio, grábate y compara.'], ['rol', 'Tu turno', 'Actúa el diálogo: el robot hace al otro personaje.']];
  const sig = (ACTS.find(a => st[a[0]] == null) || [])[0], enCurso = (U(k).pl || {}).i > 0;
  const carta = (a, i) => `<button class="gm ${st[a[0]] != null ? 'ok' : ''} ${a[0] === sig ? 'sig' : ''} ${a[0] === 'robot' ? 'gbip' : ''}" data-a="${a[0]}">${a[0] === 'robot' ? `<span class="gbipr">${Robot.svg(true)}</span>` : ''}<b>${i + 1}. ${a[1]}</b><span>${a[2]}</span>${a[0] === 'robot' && enCurso ? '<em class="pend">▶ Sigue donde te quedaste</em>' : a[0] === sig ? `<em class="pend">▶ ${i ? 'Sigue con esta' : 'Empieza por aquí'}</em>` : ''}${st[a[0]] > 1 ? `<em>Mejor: ${st[a[0]]}%</em>` : st[a[0]] != null ? '<em>✓ Practicada</em>' : ''}</button>`;
  $('#pane').innerHTML = `
    <div class="lhead"><div><h2 style="font-size:28px">Conversación</h2><p>${canListen() ? 'El micrófono está listo para revisar lo que dices.' : Net.kind() === 'pausa' ? 'Con datos del celular el micrófono no revisa tu voz; puedes grabarte o elegir tu respuesta.' : !SRcls ? 'Este navegador no revisa la voz; puedes grabarte o elegir tu respuesta.' : 'Sin internet el micrófono no revisa tu voz; puedes grabarte o elegir tu respuesta.'}</p></div></div>
    ${PLA[k] ? `<div class="games">${carta(ACTS[0], 0)}</div>` : ''}
    <h3 style="margin:20px 0 6px">${PLA[k] ? 'Practica con los diálogos' : 'Elige un diálogo y una actividad'}</h3>
    <div class="dsel">${D.map((d, i) => `<button data-d="${i}" aria-pressed="${i === convD}">${i + 1}. ${esc(d.t)}</button>`).join('')}</div>
    <div class="games" style="margin-top:14px">${ACTS.map((a, i) => a[0] === 'robot' ? '' : carta(a, i)).join('')}</div><div id="arena"></div>`;
  $('#pane .dsel').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { convD = +b.dataset.d; paneConv(); } };
  $('#pane').querySelectorAll('.games').forEach(g => g.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; hush(); ({ robot: cBot, arma: cArma, comp: cComp, rol: cRol, rep: cRep })[b.dataset.a](D[convD], D); $('#arena').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
/* ---- plática con Bip: pregunta, escucha (o lee) y corrige. Todo con reglas del dispositivo, sin servicios de internet. ---- */
// Si se te sale una palabra en español, te dice cómo es en inglés.
let ESEN = null; const sinAc = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function aIngles(txt) {
  if (!ESEN) { ESEN = { casa: 'house', bien: 'fine' }; const M = []; for (const k in DIC.d) String(DIC.d[k]).split(/[\/,;]/).forEach((p, n) => M.push([sinAc(p.replace(/\(.*?\)/g, '').replace(/[¡!¿?]/g, '').trim()), k, n])); M.sort((x, y) => x[2] - y[2]).forEach(([p, k]) => { if (p && !/ /.test(p) && !ESEN[p]) ESEN[p] = k; }); } // gana el significado principal de cada palabra
  const e = []; const t = txt.replace(/[A-Za-zÀ-ÿ'’]+/g, (w, i) => { if (lookup(w) || (i > 0 && /^[A-ZÀ-Ý]/.test(w))) return w; const x = ESEN[sinAc(w)]; if (!x) return w; e.push({ mal: w, bien: x, por: `“${w}” en inglés es {${x}}.` }); return x; });
  return { t, e };
}
// Marca con {llaves} lo que va en inglés dentro de una explicación, para decirlo con la voz en inglés.
const ENGW = new Set("i i'm i'd i’m i’d am is are was were be do does did don't doesn't didn't don’t doesn’t didn’t can can't can’t should might will would have has to use used you he she it we they want need like love enjoy good better worse bigger cheaper cheap bad more much many than there these this at in on of for about the an red car apple work working going home downtown go shopping listen music married depends exercise agree born hungry old years ago two teacher nurse people eat anything night weekend monday june morning afternoon evening seven pizza very really how get your left hair short long my broke arm mine yours ours theirs our their his her fewer study water lot any some himself nice mom always never interested".split(' '));
function conVoz(t) {
  if (t.includes('{')) return t; const T = t.split(/([A-Za-zÀ-ÿ'’]+)/), en = T.map((w, i) => i % 2 ? ENGW.has(w.toLowerCase()) : null); let o = '', d = false;
  T.forEach((w, i) => { if (i % 2) { const e = en[i] || (d && en[i + 2] && /^ ?$/.test(T[i + 1]) && /^(a|no|me)$/i.test(w)); if (e && !d) { o += '{'; d = true; } else if (!e && d) { o = o.replace(/([^\w'’]*)$/, '}$1'); d = false; } } o += w; });
  return d ? o.replace(/([^\w'’]*)$/, '}$1') : o;
}
function cBot() {
  const k = key(curL, curU), Q = PLA[k], X = U(k); if (!Q) return; let S = X.pl; if (!S || !(S.i < Q.length)) S = X.pl = { i: 0, ok: 0, c: [], t: Date.now() };
  const a = arena(`<div class="ahead"><span>Platica con Bip</span><span id="bI"></span></div><div class="botw"><div class="botr">${Robot.svg(true)}</div><div class="botb" id="bB" aria-live="polite"></div></div><div id="bT"></div>`);
  const B = a.querySelector('#bB'), T = a.querySelector('#bT'), W = a.querySelector('.botw'); let tk = 0, verEs = false, inten = 0, limpio = true, n0 = S.i;
  const vivo = t => t === tk && document.body.contains(a), cara = c => { W.className = 'botw ' + (c || ''); };
  const habla = async (...L) => { const t = ++tk; hush(); for (const [g, x, r] of L) for (const [h, y] of voiceParts(x, g)) { await say(y, h, { rate: r || (h === 'en' ? .85 : 1) }); if (!vivo(t)) return; await wait(140); if (!vivo(t)) return; } };
  const encaja = (x, pat) => pat ? new RegExp('\\b(' + pat.replace(/(^|\|)ing(?=\||$)/g, '$1\\w+ing') + ')').test(x + ' ') : /^(yes|no|yeah|yep|sure|of course|not|sometimes|always|never|maybe|i |he |she |it |they |there |we |thanks|thank)/.test(x + ' ');
  const oir = async (b, fn) => {
    if (b.disabled) return; const tx = b.textContent; tk++; b.textContent = '🎤 Te escucho…'; b.disabled = true; W.classList.add('oye'); let al = [], er = '';
    try { al = await listen(); } catch (e) { er = e || 'error'; } W.classList.remove('oye'); if (!document.body.contains(b)) return; b.textContent = tx; b.disabled = false; fn(al, er);
  };
  const micMal = er => er ? (er === 'not-allowed' ? 'Permite el micrófono, o escribe tu respuesta.' : 'No pude usar el micrófono. Escribe tu respuesta o toca 💡.') : 'No te escuché. Acércate al celular y habla de corrido, o escribe.';
  const globo = (en, es) => { B.innerHTML = `<b>${tw(en)}</b><em class="es1" ${verEs ? 'style="display:block"' : ''}>${esc(es)}</em><div class="next"><button class="spk" data-b="o">${SPK}Escuchar</button><button class="spk" data-b="d">${SPK}Despacio</button><button class="esb" data-b="e">${verEs ? 'Ocultar español' : 'Ver en español'}</button></div>`;
    B.querySelector('[data-b=o]').onclick = () => habla(['en', en]); B.querySelector('[data-b=d]').onclick = () => { tk++; saySlow(en); };
    B.querySelector('[data-b=e]').onclick = e => { verEs = !verEs; B.querySelector('.es1').style.display = verEs ? 'block' : 'none'; e.currentTarget.textContent = verEs ? 'Ocultar español' : 'Ver en español'; }; };
  const pregunta = () => {
    const [q, es] = Q[S.i]; inten = 0; limpio = true; cara(); a.querySelector('#bI').textContent = `Pregunta ${S.i + 1} de ${Q.length} · Sin error: ${S.ok}`; globo(q, es); turno();
    if (S.i === n0) habla(['es', S.i ? 'Seguimos donde nos quedamos.' : '¡Hola! Soy Bip. Yo te pregunto en inglés y tú me contestas hablando o escribiendo. Si te equivocas, te digo cómo se dice.'], ['en', q]); else habla(['en', q]);
  };
  const ideas = ej => `<div class="ideas">${ej.map((x, j) => `<button data-i="${j}">${esc(x[0])}<em>${esc(x[1])}</em></button>`).join('')}<p class="note">Toca una para usarla. Cámbiale lo que quieras y envíala, o dila con el micrófono.</p></div>`;
  const turno = (msg = '', abre = false, val = '') => {
    const ej = Q[S.i][3], mic = canListen();
    T.innerHTML = `<div class="turn">${msg}<p class="note" style="margin:0 0 6px">${mic ? 'Contéstale a Bip: habla o escribe.' : 'Contéstale a Bip por escrito.'} No hay una sola respuesta correcta.</p>${mic ? '<div class="next" style="margin:0 0 10px"><button class="pri" data-t="m">🎤 Hablar</button></div>' : ''}
      <div class="bin"><input class="gap wide" data-t="i" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="Escribe en inglés" aria-label="Tu respuesta en inglés" value="${esc(val)}"><button class="${mic ? '' : 'pri'}" data-t="s">Enviar</button></div>
      <div class="next"><button data-t="d" ${abre ? 'hidden' : ''}>💡 Dame una idea</button>${inten >= 2 ? '<button class="pri" data-t="c">Siguiente pregunta →</button>' : ''}</div><div data-t="x">${abre ? ideas(ej) : ''}</div></div>`;
    const q = s => T.querySelector(`[data-t=${s}]`), I = q('i'), env = () => { const v = I.value.trim(); if (v) contesta(v); else { I.focus(); toast('Escribe tu respuesta o toca 💡'); } };
    q('s').onclick = env; I.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); env(); } };
    const wx = () => q('x').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const x = ej[b.dataset.i][0]; I.value = x; habla(['en', x]); }); wx();
    q('d').onclick = () => { q('x').innerHTML = ideas(ej); q('d').hidden = true; wx(); };
    if (q('c')) q('c').onclick = sigue; if (q('m')) q('m').onclick = () => oir(q('m'), (al, er) => { if (!al.length) { inten++; turno(`<p class="fb no">${micMal(er)}</p>`, true); return; } const pat = Q[S.i][2]; contesta(al.find(x => encaja(Robot.abre(x), pat)) || al[0]); });
  };
  const contesta = txt => {
    tk++; hush(); const [q, es, pat, ej, rx] = Q[S.i], z = aIngles(txt), c = Robot.corrige(z.t, { q }), E = z.e.concat(c.e.filter(x => x.por)), bien = E.length ? (c.e.length ? c.bien : Robot.cierra(Robot.abre(z.t), z.t)) : txt;
    if (!encaja(c.x, pat)) {
      inten++; limpio = false; cara('duda'); turno(`<div class="errx"><div><span class="x">Te entendí: ${esc(txt)}</span><small>Te pregunté: “${esc(es)}”. Mira cómo se puede contestar:</small></div></div>`, true, txt); habla(['es', 'Mmm, no te entendí bien. Te pregunto otra vez.'], ['en', q, .75]); return;
    }
    if (E.length) { if (limpio) S.c.push({ mal: txt, bien, por: [...new Set(E.map(x => x.por))].slice(0, 3) }); limpio = false; save(); return corrige(txt, bien, E); }
    if (limpio) S.ok++; cara('feliz'); globo(rx[0], rx[1]); const corto = pat && c.x.split(' ').length < 3 && !/^(bye|goodbye|congratulations)/.test(c.x);
    T.innerHTML = `<div class="turn"><p class="fb ok" style="margin-top:0">¡Muy bien! “${tw(txt)}”</p>${corto ? `<p class="note">Se entiende. Una respuesta más completa sería: <b>${tw(ej[0][0])}</b></p>` : ''}<div class="next"><button class="pri" data-t="c">${S.i + 1 < Q.length ? 'Siguiente pregunta →' : 'Ver cómo me fue →'}</button></div></div>`;
    T.querySelector('[data-t=c]').onclick = sigue; T.querySelector('[data-t=c]').focus({ preventScroll: true }); habla(['en', rx[0]]);
  };
  const corrige = (txt, bien, E) => {
    const por = [...new Map(E.map(x => [x.por, x])).values()].slice(0, 3); let f = 0; cara();
    const pinta = (msg = '') => {
      const mic = canListen();
      B.innerHTML = `<small>Casi. Se dice así:</small><b class="bienb">${tw(bien)}</b><div class="next"><button class="spk" data-b="o">${SPK}Escuchar</button><button class="spk" data-b="d">${SPK}Despacio</button></div>`;
      B.querySelector('[data-b=o]').onclick = () => habla(['en', bien]); B.querySelector('[data-b=d]').onclick = () => { tk++; saySlow(bien); };
      T.innerHTML = `<div class="turn"><div class="errx"><div><span class="x">Dijiste: ${esc(txt)}</span>${por.map(x => `<small>📘 ${esc(x.por.replace(/[{}]/g, ''))}</small>`).join('')}</div></div>${msg}<p class="note" style="margin:0 0 6px">Ahora ${mic ? 'repítela' : 'escríbela'} bien:</p>${mic ? `<div class="next" style="margin:0 0 10px"><button class="${f >= 2 ? '' : 'pri'}" data-t="m">🎤 ${f ? 'Otra vez' : 'Repetir'}</button></div>` : ''}
        <div class="bin"><input class="gap wide" data-t="i" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="Escríbela bien" aria-label="Escribe la oración corregida"><button data-t="s">Revisar</button></div><div class="next"><button class="${f >= 2 || !mic ? 'pri' : ''}" data-t="c">Siguiente pregunta →</button>${mic ? '<button data-t="n">No dije eso</button>' : ''}</div></div>`;
      const q = s => T.querySelector(`[data-t=${s}]`), bravo = () => { tk++; cara('feliz'); T.innerHTML = `<div class="turn"><p class="fb ok" style="margin:0">¡Eso es! “${tw(bien)}”</p><div class="next"><button class="pri" data-t="c">Siguiente pregunta →</button></div></div>`; T.querySelector('button').onclick = sigue; habla(['es', '¡Eso es!'], ['en', Q[S.i][4][0]]); };
      const rev = () => { const v = q('i').value.trim(); if (!v) return; if (sameA(v, bien)) bravo(); else { f++; const x = v; pinta(`<p class="fb no">Todavía no. Cópiala tal cual: <b>${esc(bien)}</b></p>`); T.querySelector('[data-t=i]').value = x; } };
      q('s').onclick = rev; q('i').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); rev(); } }; q('c').onclick = sigue;
      if (q('n')) q('n').onclick = () => { S.c.pop(); limpio = true; save(); tk++; hush(); globo(Q[S.i][0], Q[S.i][1]); turno('<p class="note">Va, el micrófono te oyó mal. Corrígelo aquí o dilo otra vez.</p>', false, txt); };
      if (q('m')) q('m').onclick = () => oir(q('m'), (al, er) => { const r = scoreSpeech(bien, al); if (al.length && r.pct >= .6) return bravo(); f++; pinta(al.length ? `<p style="font-size:19px;margin:4px 0">${colorWords(bien, r.ok)}</p><p class="note">En verde, lo que ya te entendí. Inténtalo otra vez o sigue adelante.</p>` : `<p class="fb no">${micMal(er)}</p>`); });
    };
    pinta(); habla(['es', 'Casi. Se dice así:'], ['en', bien], ['es', conVoz(por[0].por)]);
  };
  const sigue = () => { tk++; hush(); S.i++; S.t = Date.now(); save(); if (S.i < Q.length) pregunta(); else final(); };
  const final = () => {
    const C = S.c, n = Q.length, ok = S.ok; X.pl = { i: 0, ok: 0, c: [], t: Date.now() }; convScore('robot', ok, n, 'Plática con Bip'); cara('feliz'); a.querySelector('#bI').textContent = '';
    B.innerHTML = `<b>${ok === n ? '¡Platicaste sin un solo error!' : '¡Ya platicaste en inglés!'}</b>`; habla(['es', ok === n ? '¡Felicidades! Platicaste sin un solo error.' : '¡Muy bien! Ya platicaste en inglés. Mira lo que corregimos.']);
    T.innerHTML = `<div class="res"><div class="score">${ok} / ${n}</div><p class="note">respuestas sin error</p></div>${C.length ? `<div class="errl"><h3>Lo que corregimos</h3>${C.map(x => `<div><span class="x">${esc(x.mal)}</span><b>${tw(x.bien)} ${sb(x.bien, 'en')}</b>${x.por.map(p => `<small>${esc(p.replace(/[{}]/g, ''))}</small>`).join('')}</div>`).join('')}</div>` : ''}<div class="next" style="justify-content:center"><button data-again>Platicar otra vez</button><button class="pri" data-other>Seguir con la siguiente actividad →</button></div>`;
    wireEnd(a, cBot);
  };
  pregunta();
}
function convScore(act, ok, n, msg) {
  const k = key(curL, curU), pc = n ? Math.round(ok / n * 100) : 0; U(k).conv = U(k).conv || {}; U(k).conv[act] = Math.max(U(k).conv[act] || 0, pc);
  save(); addXP(ok * 3, msg); return pc;
}
// Arma una frase con fichas (sirve para conversación y para el repaso).
function buildLine(box, target, opts) {
  // opts: {extra:[], es, play:bool, onDone(ok)}
  const toks = target.split(/\s+/).map(cleanTok).filter(Boolean), norm = a => a.map(w => w.toLowerCase()).join(' ');
  const chips = shuffle(toks.concat(shuffle((opts.extra || []).filter(w => !toks.some(t => t.toLowerCase() === w.toLowerCase()))).slice(0, opts.nExtra ?? 2)));
  box.innerHTML = `${opts.play ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="spk" data-bl="p">${SPK}Escuchar</button><button class="spk" data-bl="s">${SPK}Despacio</button><button data-bl="es">Ver en español</button></div>` : ''}
    <p class="note" data-bl="hint" style="margin:8px 0 0;font-size:16px" ${opts.play ? 'hidden' : ''}>${opts.play ? '' : opts.pide || 'En español: '}<b>${esc(opts.es || '')}</b></p>
    <div class="line"></div><div class="bank">${chips.map(w => `<button class="chip">${esc(w)}</button>`).join('')}</div>
    <div class="fbx"></div><div class="next"><button class="pri" data-bl="ck">Comprobar</button><button data-bl="cl">Borrar</button></div>`;
  const q = s => box.querySelector(s), line = q('.line'), bank = q('.bank'); chipKit(line, bank);
  if (opts.play) { q('[data-bl=p]').onclick = () => say(target, 'en', { rate: .9 }); q('[data-bl=s]').onclick = () => saySlow(target); q('[data-bl=es]').onclick = e => { const H = q('[data-bl=hint]'); H.hidden = !H.hidden; e.currentTarget.textContent = H.hidden ? 'Ver en español' : 'Ocultar español'; }; setTimeout(() => { if (document.body.contains(line)) say(target, 'en', { rate: .9 }); }, 250); }
  q('[data-bl=cl]').onclick = () => [...line.children].forEach(c => bank.appendChild(c));
  q('[data-bl=ck]').onclick = () => {
    const got = [...line.children].map(c => c.textContent), fb = q('.fbx');
    if (!got.length) { fb.innerHTML = '<p class="fb no">Toca las palabras en orden.</p>'; return; }
    const right = norm(got) === norm(toks), T = toks.map(w => w.toLowerCase()), toca = '<p class="note">Toca cualquier palabra para ver qué significa.</p>';
    fb.innerHTML = right ? `<p class="fb ok">¡Correcto! ${tw(target)}</p>${toca}` : `<p class="fb no">Revisa el orden:</p><div class="errx"><div><span class="x">Tu oración: ${got.map((w, i) => `<u class="${w.toLowerCase() === T[i] ? 'gw' : 'bw'}">${esc(w)}</u>`).join(' ')}</span><span class="v">Correcta: ${tw(target)}</span>${opts.why ? `<small>${esc(opts.why)}</small>` : '<small>Las palabras en rojo están en otro lugar o sobran.</small>'}</div></div>${toca}`;
    q('[data-bl=ck]').disabled = true; q('[data-bl=cl]').disabled = true; q('.chh').remove(); line.onclick = bank.onclick = null; say(target, 'en', { rate: .9 });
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
    a.querySelector('#cQ').innerHTML = tw(it.toks.map((w, j) => j === it.j ? w.replace(cleanTok(w), '_____') : w).join(' '));
    a.querySelector('#cE').textContent = it.l[2]; a.querySelector('#cF').textContent = ''; a.querySelector('#cF').className = 'fb'; a.querySelector('#cN').hidden = true;
    const opts = shuffle([it.w, ...shuffle(pool.filter(w => w.toLowerCase() !== it.w.toLowerCase())).slice(0, 3)]);
    a.querySelector('#cO').innerHTML = opts.map(o => `<button data-w="${esc(o)}">${esc(o)}</button>`).join('');
    say(it.l[1], 'en', { rate: .9 });
  };
  a.querySelector('#cP').onclick = () => say(items[i].l[1], 'en', { rate: .9 });
  a.querySelector('#cS').onclick = () => saySlow(items[i].l[1]);
  a.querySelector('#cO').onclick = e => {
    const b = e.target.closest('button'); if (!b || a.querySelector('#cO .ok')) return; const it = items[i], right = b.dataset.w === it.w;
    a.querySelectorAll('#cO button').forEach(x => { if (x.dataset.w === it.w) x.classList.add('ok'); }); if (right) ok++; else b.classList.add('no');
    a.querySelector('#cQ').innerHTML = tw(it.l[1]); const f = a.querySelector('#cF'), sg = x => { const r = lookup(x); return r ? ` = ${r.es}` : ''; }; f.className = 'fb ' + (right ? 'ok' : 'no'); f.innerHTML = right ? `¡Bien! ${esc(it.w + sg(it.w))}` : `<span class="errx"><span><span class="x">Elegiste: ${esc(b.dataset.w + sg(b.dataset.w))}</span><br><span class="v">La palabra era: ${esc(it.w + sg(it.w))}</span></span></span>`;
    const n = a.querySelector('#cN'); n.hidden = false; n.textContent = i + 1 < items.length ? 'Siguiente →' : 'Ver resultado'; n.focus();
  };
  a.querySelector('#cN').onclick = () => { i++; if (i < items.length) show(); else { const pc = convScore('comp', ok, items.length, 'Completa'); wireEnd(arena(finish('Completa lo que dicen', ok + ' / ' + items.length, `<p class="note">${pc}% correcto.</p>`)), () => cComp(d, D)); } };
  show();
}
function cRol(d, D) {
  const a = arena(`<div class="ahead"><span>Tu turno · ${esc(d.t)}</span></div><p>¿Quién quieres ser?</p><div class="seg2">${d.p.map((n, i) => `<button class="pri" data-r="${i}">${esc(n)}</button>`).join('')}</div>`);
  a.querySelector('.seg2').onclick = e => { const b = e.target.closest('[data-r]'); if (b) play(+b.dataset.r); };
  const otras = shuffle(D.flatMap(x => x.l).concat(curL.unidades.flatMap(u => u.d.l)));
  function play(me) {
    let i = 0, mine = 0, good = 0;
    a.innerHTML = `<div class="ahead"><span>Tu turno · eres ${esc(d.p[me])}</span><span id="rI"></span></div><div class="botw mini"><div class="botr">${Robot.svg()}</div><div class="botb" id="rB">Yo hago de <b>${esc(d.p[1 - me])}</b>. Escúchame y contesta cuando te toque.</div></div><div class="chat" id="rC"></div><div id="rT"></div>`;
    const chat = a.querySelector('#rC'), turn = a.querySelector('#rT');
    const bub = (who, en, es) => { const b = document.createElement('div'); b.className = 'cb ' + (who === me ? 'me' : 'them'); b.innerHTML = `<small>${esc(d.p[who])}</small>${tw(en)}<em class="cbe">${esc(es)}</em>`; chat.appendChild(b); if (who !== me) a.querySelector('#rB').innerHTML = `<b>${tw(en)}</b>`; chat.scrollTop = 1e9; b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return b; };
    const step = async () => {
      if (!document.body.contains(a)) return;
      if (i >= d.l.length) { const pc = convScore('rol', good, mine, 'Tu turno'); turn.innerHTML = `<div class="res"><h3>¡Terminaste la conversación!</h3><div class="score">${good} / ${mine}</div><p class="note">Respuestas sin ayuda: ${pc}%. Tu pronunciación mejora cada vez que lo intentas.</p><div class="next" style="justify-content:center"><button class="pri" id="rO">Ahora ser ${esc(d.p[1 - me])}</button><button id="rA">Otra vez</button><button id="rV">Ver las actividades</button></div></div>`; turn.querySelector('#rV').onclick = () => { hush(); paneConv(); $('#guia').scrollIntoView({ block: 'start' }); }; turn.querySelector('#rA').onclick = () => play(me); turn.querySelector('#rO').onclick = () => play(1 - me); return; }
      const l = d.l[i];
      if (l[0] !== me) { turn.innerHTML = ''; bub(l[0], l[1], l[2]); await say(l[1], 'en', { voice: l[0], rate: .9 }); i++; await wait(300); step(); return; }
      mine++; let first = true, fallas = 0, verEn = false, verEs = false, listo = false;
      const vistas = new Set([l[1]]), opts = [[l[1], l[2]]]; for (const o of otras) { if (opts.length > 2) break; if (!vistas.has(o[1])) { vistas.add(o[1]); opts.push([o[1], o[2]]); } } const O = shuffle(opts);
      const done = async ok => { if (listo) return; listo = true; hush(); if (ok) good++; bub(me, l[1], l[2]); turn.innerHTML = ''; i++; await wait(400); step(); };
      const draw = (msg = '') => {
        const mic = canListen();
        turn.innerHTML = `<div class="turn"><p class="note" style="margin:0">Te toca. Di en inglés:</p><p class="say">${esc(l[2])}</p>${msg}
          <div class="next" style="margin-top:8px">${fallas >= 2 ? '<button class="pri" id="tGo">Continuar →</button>' : ''}${mic ? `<button class="${fallas >= 2 ? '' : 'pri'}" id="tMic">🎤 ${fallas ? 'Intentar otra vez' : 'Hablar'}</button>` : ''}<button class="spk" id="tHear">${SPK}Escuchar cómo se dice</button><button class="spk" id="tSlow">${SPK}Despacio</button></div>
          <div class="next" style="margin-top:8px"><button id="tEnB" aria-pressed="${verEn}">${verEn ? 'Ocultar inglés' : 'Ver en inglés'}</button><button id="tEsB" aria-pressed="${verEs}">${verEs ? 'Ocultar español' : 'Ver respuestas en español'}</button></div>
          <p id="tEn" ${verEn ? '' : 'hidden'} style="font-size:20px;font-weight:700;margin:10px 0 0">${tw(l[1])}</p>
          <p class="note" style="margin:14px 0 6px">${mic ? 'O elige tu respuesta:' : 'Elige tu respuesta:'}</p><div class="opts">${O.map((o, j) => `<button data-o="${j}">${esc(o[0])}<em class="es1" ${verEs ? 'style="display:block"' : ''}>${esc(o[1])}</em></button>`).join('')}</div><div class="fbx"></div>
          ${mic ? '' : '<div class="recw" style="margin-top:12px"></div>'}</div>`;
        const q = s => turn.querySelector(s);
        q('#tEnB').onclick = () => { verEn = !verEn; if (verEn && !fallas) first = false; q('#tEn').hidden = !verEn; q('#tEnB').textContent = verEn ? 'Ocultar inglés' : 'Ver en inglés'; };
        q('#tEsB').onclick = () => { verEs = !verEs; if (verEs && !fallas) first = false; turn.querySelectorAll('.opts .es1').forEach(x => x.style.display = verEs ? 'block' : 'none'); q('#tEsB').textContent = verEs ? 'Ocultar español' : 'Ver respuestas en español'; };
        q('#tHear').onclick = () => { if (!fallas) first = false; say(l[1], 'en', { rate: .8 }); }; q('#tSlow').onclick = () => { if (!fallas) first = false; saySlow(l[1]); };
        if (q('#tGo')) q('#tGo').onclick = () => done(first);
        if (q('.recw')) recWidget(q('.recw'), 'Grábate diciéndolo');
        if (q('#tMic')) q('#tMic').onclick = async () => {
          const b = q('#tMic'); b.textContent = '🎤 Te escucho…'; b.disabled = true;
          try { const alts = await listen(); if (listo || !document.body.contains(turn)) return; const r = scoreSpeech(l[1], alts);
            if (alts.length && r.pct >= .5) { turn.innerHTML = `<p class="fb ok">¡Bien dicho!</p><p style="font-size:20px">${colorWords(l[1], r.ok)}</p>`; await wait(1500); done(first); return; }
            fallas++; verEn = true;
            draw(`<p class="fb no">${alts.length ? (r.pct > 0 ? 'Vas bien. En verde, lo que ya te entendí:' : 'Todavía no te entendí. Es esta frase:') : 'No te escuché. Acércate al celular y dilo de corrido.'}</p>${alts.length ? `<p style="font-size:20px;margin:4px 0">${colorWords(l[1], r.ok)}</p>` : ''}<p class="note">${fallas >= 2 ? 'Puedes seguir: hablar es para practicar y no te quita puntos.' : 'Inténtalo otra vez o elige tu respuesta abajo.'}</p>`); (async () => { await say(alts.length ? 'Casi. Se dice así:' : 'No te escuché. Se dice así:', 'es'); if (!listo && document.body.contains(turn) && !document.querySelector('#tMic:disabled')) say(l[1], 'en', { rate: .8 }); })();
          } catch (e) { if (listo) return; fallas++; draw(`<p class="fb no">${e === 'not-allowed' ? 'Permite el micrófono para hablar, o elige tu respuesta.' : 'No pude usar el micrófono. Elige tu respuesta abajo.'}</p>`); }
        };
        q('.opts').onclick = async e => {
          const b = e.target.closest('[data-o]'); if (!b || listo) return;
          if (O[b.dataset.o][0] === l[1]) { b.classList.add('ok'); const f = first; await say(l[1], 'en', { voice: me, rate: .9 }); done(f); }
          else { first = false; b.classList.add('no'); const o = O[b.dataset.o]; q('.fbx').innerHTML = `<div class="errx"><div><span class="x">Eso quiere decir: ${esc(o[1])}</span><small>Aquí te toca decir: “${esc(l[2])}”. Elige otra.</small></div></div>`; await say('Sorry? Can you say that again?', 'en', { voice: 1 - me }); }
        };
      };
      draw();
    };
    step();
  }
}
function cRep(d) {
  const a = arena(`<div class="ahead"><span>Repite como nativo · ${esc(d.t)}</span></div><p class="note" style="margin-top:0">Escucha despacio, grábate diciendo la frase y compara tu voz con la del personaje.${canListen() ? ' Con “Revisar” la app te dice qué palabras entendió.' : ''}</p>
    <div class="rlist">${d.l.map((l, i) => `<div class="rl" data-i="${i}"><div><b>${esc(l[1])}</b><span>${esc(l[2])}</span><p class="sc"></p></div><div class="next" style="margin:0"><button class="spk" data-x="n">${SPK}Normal</button><button class="spk" data-x="s">${SPK}Despacio</button>${canListen() ? '<button class="pri" data-x="m">🎤 Revisar</button>' : ''}<span class="recw"></span></div></div>`).join('')}</div>`);
  a.querySelectorAll('.rl').forEach(row => { const w = row.querySelector('.recw'); recWidget(w, 'Grabar'); });
  let done = new Set();
  a.querySelector('.rlist').addEventListener('click', e => { if (!e.target.closest('.rec,[data-x]')) return; const x = U(key(curL, curU)); x.conv = x.conv || {}; if (!x.conv.rep) { x.conv.rep = 1; save(); } }); // practicar ya cuenta
  a.querySelector('.rlist').onclick = async e => {
    const b = e.target.closest('[data-x]'); if (!b) return; const row = b.closest('.rl'), l = d.l[+row.dataset.i];
    if (b.dataset.x === 'n') say(l[1], 'en', { voice: l[0], rate: .95 });
    if (b.dataset.x === 's') saySlow(l[1], l[0]);
    if (b.dataset.x === 'm') { b.textContent = '🎤 Te escucho…'; b.disabled = true; try { const alts = await listen(), r = scoreSpeech(l[1], alts); row.querySelector('.sc').innerHTML = alts.length ? `${colorWords(l[1], r.ok)} · <b>${Math.round(r.pct * 100)}%</b>` : 'No te escuché, inténtalo otra vez.'; if (r.pct >= .6 && !done.has(row.dataset.i)) { done.add(row.dataset.i); addXP(3, '¡Buena pronunciación!'); convScore('rep', done.size, d.l.length, ''); } } catch (x) { row.querySelector('.sc').textContent = 'No pude usar el micrófono.'; } b.textContent = '🎤 Revisar'; b.disabled = false; }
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
    ${KD.map((K, i) => `${i ? `<h2 class="kniv">${esc(K.titulo)}</h2>` : ''}<div class="path"${i ? ' style="margin-top:0"' : ''}>${K.lecciones.map(l => { const k = kkey(K, l), s = (N().k[k] || {}).stars || 0; return `<a class="kl ${s ? 'done' : ''} ${k === nx.k ? 'cur' : ''}" style="--c:${esc(l.color || K.color)}" href="#${k}"><span class="bub">${esc(l.ico)}</span><b>${esc(l.t)}</b><span>${esc(l.es)}</span><span class="stars">${stars(s)}</span></a>`; }).join('')}</div>`).join('')}
    <div class="album"><h2>Mis premios</h2><p class="note" style="font-size:17px">Gana un premio en cada lección cuando pases el reto final.</p>
      <div class="st">${all.map(x => `<i class="${N().stickers.includes(x.k) ? '' : 'no'}" title="${esc(x.l.t)}">${esc(x.l.ico)}</i>`).join('')}</div></div>
  </div></section>`;
  scrollTo(0, 0);
}
let curK = null, curKL = null, kstep = 'aprende';
const KSTEPS = [['aprende', 'Aprende', 'palabras'], ['cuento', 'Cuento', 'escucha'], ['habla', 'Habla', 'repite conmigo'], ['juega', 'Juega', 'elige un juego'], ['reto', 'Reto', 'gana premio']];
function lessonKid(K, l) {
  hush(); stopCine(); if (curKL !== l) kstep = (KSTEPS.find(s => !(KK(kkey(K, l)).steps || {})[s[0]]) || KSTEPS[0])[0]; curK = K; curKL = l; N().last = kkey(K, l); save();
  const c = l.color || K.color;
  view.style.setProperty('--c', c);
  view.innerHTML = `<section class="khead" style="--c:${esc(c)}"><div class="wrap"><a class="back" href="#inicio">← Todas las lecciones</a><h1><i>${esc(l.ico)}</i>${esc(l.t)}</h1><p>${esc(l.es)}</p></div></section>
    <section><div class="wrap" style="--c:${esc(c)}"><div class="ksteps" role="tablist">${KSTEPS.map(s => `<button role="tab" data-ks="${s[0]}" aria-selected="${s[0] === kstep}" class="${(KK(kkey(K, l)).steps || {})[s[0]] ? 'ok' : ''}">${s[1]}<small>${s[2]}</small></button>`).join('')}</div><div class="buddy" id="buddy"><i aria-hidden="true">🐶</i><span></span></div><div id="kp" style="padding-bottom:50px"></div></div></section>`;
  view.querySelector('.ksteps').onclick = e => { const b = e.target.closest('[data-ks]'); if (b) kStep(b.dataset.ks); };
  kStep(kstep); scrollTo(0, 0);
}
// Buddy, el perrito que acompaña: anima y celebra, nunca regaña.
function buddy(txt, salta) {
  const b = $('#buddy'); if (!b) return; b.querySelector('span').textContent = txt;
  b.classList.remove('hop'); if (salta) { void b.offsetWidth; b.classList.add('hop'); }
}
function markStep(s) { const k = kkey(curK, curKL); if (!KK(k).steps[s]) { KK(k).steps[s] = 1; addXP(5, '¡Muy bien!'); const b = view.querySelector(`[data-ks=${s}]`); if (b) b.classList.add('ok'); } }
function kStep(s) {
  hush(); stopCine(); kstep = s;
  view.querySelectorAll('[data-ks]').forEach(b => b.setAttribute('aria-selected', b.dataset.ks === s));
  buddy({ aprende: 'Paso 1 de 5. ¡Hola, soy Buddy! Mira, escucha y toca “Siguiente”.', cuento: 'Paso 2 de 5. ¡Un cuento! Toca ▶ para verlo.', habla: 'Paso 3 de 5. Escucha y dilo tú. ¡Quiero oír tu voz!', juega: 'Paso 4 de 5. ¿A qué jugamos? Toca un juego.', reto: 'Paso 5 de 5. ¡El reto! Al final ganas un premio.' }[s], true);
  ({ aprende: kAprende, cuento: kCuento, habla: kHabla, juega: kJuega, reto: kReto })[s]();
}
const otros = (W, w, n) => shuffle(W.filter(x => x[0] !== w[0] && x[2] !== w[2])).slice(0, n);
// Preguntas de los niños: si falla ve la correcta, toca "Entendido" y esa palabra regresa al final. Solo cuenta el primer intento.
function kAsk(box, qs, pool, o) {
  const cola = qs.map(q => ({ ...q, first: true })), tot = cola.length; let ok = 0, n = 0, tok = 0, lock = false;
  const vivo = t => t === tok && document.body.contains(box) && box.querySelector('.kask');
  const draw = async () => {
    const t = ++tok, q = cola[0], w = q.w, oye = q.t === 'oye', op = shuffle([w, ...otros(pool, w, oye ? 3 : 2)]); lock = false;
    box.innerHTML = `<div class="kbig kask"${o.margen ? ' style="margin-top:16px"' : ''}><p class="note" style="font-size:18px;margin:0">${q.first ? `${Math.min(n + 1, tot)} de ${tot}` : '🔁 Una vez más'} · ⭐ ${ok}</p><h2 style="font-size:30px">${oye ? 'Escucha y toca el dibujo' : '¿Cómo se dice en inglés?'}</h2>
      ${oye ? '<div class="kbtns" style="margin-top:6px"><button class="k1" data-oir>🔊 Escuchar</button></div>' : `<div class="pic">${esc(w[2])}</div>`}
      <div class="${oye ? 'kgrid' : 'kwords'}">${op.map(x => `<button data-w="${esc(x[0])}" aria-label="${esc(oye ? x[1] : x[0])}">${esc(oye ? x[2] : x[0])}</button>`).join('')}</div><div class="cheer"></div></div>`;
    const c = box.querySelector('.cheer'), oir = box.querySelector('[data-oir]'); if (oir) oir.onclick = () => { tok++; saySlow(w[0]); };
    box.querySelector('.kgrid,.kwords').onclick = async e => {
      const b = e.target.closest('[data-w]'); if (!b || lock) return; lock = true; tok++; hush();
      const good = b.dataset.w === w[0]; box.querySelectorAll('[data-w]').forEach(x => { if (x.dataset.w === w[0]) x.classList.add('ok'); });
      cola.shift(); if (q.first) { n++; if (good) ok++; }
      const go = () => { if (!document.body.contains(c)) return; cola.length ? draw() : o.onEnd(ok, tot); };
      if (good) { cheer(c); await wait(1300); go(); }
      else { cola.push({ ...q, first: false }); b.classList.add('no'); buddy('¡No pasa nada! La vemos otra vez.'); c.innerHTML = `Es <b>${esc(w[0])}</b> ${esc(w[2])} = ${esc(w[1])}`; box.querySelector('.kbig').insertAdjacentHTML('beforeend', '<div class="kbtns"><button class="k1" data-ent>Entendido ▶</button></div>'); box.querySelector('[data-ent]').onclick = () => { hush(); go(); }; say(w[0], 'en', { rate: .8 }); }
    };
    // Primero termina la instrucción y luego dice la palabra: así no se cortan.
    if (n === 0 && q.first && o.intro) { await say(o.intro, 'es'); if (!vivo(t)) return; }
    if (oye) say(w[0], 'en', { rate: .8 }); else if (q.first && !cola.dicho) { cola.dicho = true; await say('¿Cómo se dice en inglés?', 'es'); }
  };
  draw();
}
function kAprende() {
  const l = curKL, W = l.w, K = KK(kkey(curK, l)), box = $('#kp'), G = 5; let tok = 0;
  // Pasos: 5 palabras, un juego con ellas, y otras 5. K.p recuerda en cuál va.
  const P = []; for (let a = 0; a < W.length; a += G) { const ids = W.slice(a, a + G); ids.forEach(w => P.push({ w })); P.push({ juego: ids, g: a / G + 1 }); }
  const grupos = Math.ceil(W.length / G); let i = K.p > 0 && K.p < P.length ? K.p : 0;
  const pon = x => { tok++; hush(); i = x; K.p = i < P.length ? i : 0; save(); i < P.length ? draw() : phrases(); };
  const speakW = async (w, t) => { await say(w[0], 'en', { rate: .8 }); if (t !== tok) return; await wait(300); if (t !== tok) return; await say(w[1], 'es'); if (t !== tok) return; await wait(300); if (t !== tok) return; await say(w[0], 'en', { rate: .7 }); };
  const draw = async () => {
    const t = ++tok, p = P[i];
    if (p.juego) { buddy('¡A jugar con lo que aprendiste!', true); kAsk(box, shuffle(p.juego).map((w, j) => ({ w, t: j % 2 ? 'ver' : 'oye' })), p.juego, { intro: 'Ahora juega con estas palabras. Escucha y toca.', onEnd: () => pon(i + 1) }); return; }
    const w = p.w, g = P.slice(i).find(x => x.juego), j = g.juego.indexOf(w);
    box.innerHTML = `<div class="kbig"><p class="note" style="font-size:18px;margin:0">${i === 0 ? esc(l.intro || '') : `Grupo ${g.g} de ${grupos} · palabra ${j + 1} de ${g.juego.length}`}</p><div class="pic">${esc(w[2])}</div><div class="wd">${esc(w[0])}</div><div class="tr">${esc(w[1])}</div>
      <div class="kbtns"><button id="aP" aria-label="Anterior" ${i ? '' : 'disabled'}>◀</button><button class="k1" id="aS">🔊 Otra vez</button><button id="aL">🐢 Despacio</button><button id="aN">${j + 1 < g.juego.length ? 'Siguiente ▶' : '¡A jugar! ▶'}</button></div>
      <div class="kdots">${g.juego.map((_, x) => `<i class="${x <= j ? 'on' : ''}"></i>`).join('')}</div></div>`;
    $('#aP').onclick = () => { if (i > 0) pon(P[i - 1].juego ? i - 2 : i - 1); };
    $('#aS').onclick = () => { hush(); speakW(w, ++tok); };
    $('#aL').onclick = () => { tok++; saySlow(w[0]); };
    $('#aN').onclick = () => pon(i + 1);
    if (i === 0 && l.intro) { await say(l.intro, 'es'); if (t !== tok) return; }
    speakW(w, t);
  };
  const phrases = () => {
    tok++; buddy('¡Ya sabes muchas palabras!', true);
    box.innerHTML = `<div class="kbig"><h2 style="font-size:32px">Frases de hoy</h2><p class="note" style="font-size:18px">Toca cada frase para escucharla y repítela.</p><div class="kwords">${(l.f || []).map(f => `<button data-say="${esc(f[0])}" data-lang="en">${SPK}<span>${esc(f[0])}<br><small style="font-size:18px;color:var(--mut);font-weight:600">${esc(f[1])}</small></span></button>`).join('')}</div>
      <div class="kbtns"><button class="k1" id="toC">Ver el cuento ▶</button></div></div>`;
    markStep('aprende');
    $('#toC').onclick = () => kStep('cuento');
  };
  if (i) buddy('¡Seguimos donde te quedaste!', true);
  draw();
}
function kCuento() {
  const l = curKL, c = l.cuento;
  $('#kp').innerHTML = `<div id="kc"></div><div class="kbtns"><button class="k1" id="toJ">¡Ahora repite conmigo! ▶</button></div>`;
  cinema($('#kc'), { kid: true, kicker: 'CUENTO', title: c.t, sub: 'Escucha en inglés y luego en español.', set: c.fondo || 'parque', people: c.p.map(p => ({ name: p[0], emoji: p[1] })), lines: c.l, onEnd: () => { markStep('cuento'); buddy('¡Qué bonito cuento!', true); say('¡Muy bien! Ahora repite conmigo.', 'es'); } });
  $('#toJ').onclick = () => kStep('habla');
}

function kHabla() {
  const l = curKL, items = shuffle(l.w).slice(0, 5).map(w => ({ en: w[0], es: w[1], pic: w[2] })).concat((l.f || []).slice(0, 1).map(f => ({ en: f[0], es: f[1], pic: l.ico })));
  let i = 0, stars = 0, tries = 0, tok = 0; const box = $('#kp');
  const draw = async (msg) => {
    const it = items[i], mic = canListen(), t = ++tok;
    box.innerHTML = `<div class="kbig"><p class="note" style="font-size:18px;margin:0">${i + 1} de ${items.length} · ⭐ ${stars}</p><div class="pic">${esc(it.pic)}</div><div class="wd">${esc(it.en)}</div><div class="tr">${esc(it.es)}</div>
      <div class="cheer" id="hC">${msg || ''}</div>
      <div class="kbtns"><button id="hL">🔊 Escuchar</button><button id="hT">🐢 Despacio</button>${mic ? '<button class="k1" id="hM">🎤 ¡Dilo tú!</button>' : ''}</div>
      ${mic ? '' : '<div class="kbtns recw"></div><div class="kbtns"><button class="k1" id="hY">¡Lo dije! ▶</button></div>'}
      ${mic ? `<div class="kbtns"><button id="hS" class="${tries >= 2 ? 'k1' : ''}">${tries ? '¡Seguir! ▶' : 'Saltar'}</button></div>` : ''}</div>`;
    const next = ok => { if (!document.body.contains(box) || t !== tok) return; if (ok) stars++; tries = 0; i++; if (i < items.length) draw(); else end(); };
    $('#hL').onclick = () => say(it.en, 'en', { rate: .8 }); $('#hT').onclick = () => saySlow(it.en);
    if ($('#hS')) $('#hS').onclick = () => { hush(); next(tries > 0); }; // si lo intentó, su esfuerzo cuenta
    if (box.querySelector('.recw')) recWidget(box.querySelector('.recw'), 'Grábate');
    if ($('#hY')) $('#hY').onclick = () => { $('#hY').disabled = true; cheer($('#hC')); setTimeout(() => next(true), 1200); };
    if ($('#hM')) $('#hM').onclick = async () => {
      const b = $('#hM'); b.textContent = '👂 Te escucho…'; b.disabled = true;
      try {
        const alts = await listen(), r = scoreSpeech(it.en, alts); if (t !== tok || !document.body.contains(b)) return;
        if (alts.length && r.pct >= .5) { cheer($('#hC')); await wait(1300); next(true); }
        else { tries++; buddy('¡Buen intento!', true); draw(alts.length ? '¡Casi! Escucha y dilo otra vez.' : 'No te escuché. Habla más fuerte.'); say('¡Buen intento!', 'es').then(() => { if (document.body.contains(box) && kstep === 'habla') say(it.en, 'en', { rate: .75 }); }); }
      } catch (e) { if (t !== tok) return; tries++; draw('No pude usar el micrófono. Dilo fuerte y toca Seguir.'); }
    };
    if (i === 0 && !msg) { await say(mic ? 'Escucha la palabra y luego dila tú. Toca el micrófono.' : 'Escucha la palabra y dila en voz alta. Puedes grabarte.', 'es'); if (t !== tok || kstep !== 'habla') return; }
    if (!msg) say(it.en, 'en', { rate: .8 });
  };
  const end = () => {
    markStep('habla'); buddy('¡Hablas muy bien!', true);
    box.innerHTML = `<div class="kbig"><div class="sticker">🗣️</div><h2 style="font-size:34px">¡Hablaste en inglés!</h2><p style="font-size:22px">⭐ ${stars} de ${items.length}</p><div class="kbtns"><button id="hA">Otra vez</button><button class="k1" id="hJ">¡A jugar! ▶</button></div></div>`;
    say('¡Muy bien! Hablaste en inglés.', 'es');
    $('#hA').onclick = kHabla; $('#hJ').onclick = () => kStep('juega');
  };
  draw();
}

function kJuega() {
  const l = curKL, J = [['dale', l.verbos ? '🐶 ¿Qué quiere hacer Buddy?' : l.t === 'Food' ? '🍖 Dale de comer a Buddy' : '🦴 Dale a Buddy lo que pide', kDale], ['falta', '🙈 ¿Qué falta?', kFalta], ['frase', '🧩 Arma la frase', kFrase], ['toca', '👂 Escucha y toca', kToca], ['memo', '🃏 Memorama', kMemo], ['burb', '🫧 Revienta la burbuja', kBurb]];
  if (l.simon) J.unshift(['simon', '🐶 Buddy dice', kSimon]);
  $('#kp').innerHTML = `<div class="kbig"><h2 style="font-size:32px">Elige un juego</h2><div class="kwords kjg">${J.map(j => `<button data-kg="${j[0]}">${j[1]}</button>`).join('')}</div></div><div id="kg"></div>`;
  say('Elige un juego', 'es');
  $('#kp .kwords').onclick = e => { const b = e.target.closest('[data-kg]'); if (!b) return; hush(); J.find(j => j[0] === b.dataset.kg)[2](); $('#kg').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
const CHEERS = ['Great job!', 'Excellent!', 'Super!', 'Well done!', 'Awesome!'];
function cheer(el) { const c = CHEERS[Math.random() * CHEERS.length | 0]; el.textContent = c + ' 🎉'; buddy('¡Guau, guau! ' + c, true); say(c, 'en'); }
function kDone(msg, again) {
  markStep('juega'); buddy('¡Eres genial!', true);
  $('#kg').innerHTML = `<div class="kbig" style="margin-top:16px"><div class="sticker">🏆</div><h2 style="font-size:34px">${esc(msg)}</h2><div class="kbtns"><button class="k1" id="kA">Jugar otra vez</button><button id="kO">Otro juego</button><button id="kR">Ir al reto ▶</button></div></div>`;
  say('¡Lo lograste! ' + msg, 'es');
  $('#kA').onclick = again; $('#kO').onclick = () => { kJuega(); scrollTo({ top: 0, behavior: 'smooth' }); }; $('#kR').onclick = () => kStep('reto');
}
function kToca() {
  const W = curKL.w;
  kAsk($('#kg'), shuffle(W).slice(0, 6).map(w => ({ w, t: 'oye' })), W, { margen: 1, intro: 'Escucha la palabra y toca el dibujo correcto.', onEnd: (ok, n) => kDone(`Acertaste ${ok} de ${n}`, kToca) });
}
// Buddy pide algo en inglés: arrastra (o toca) el dibujo para dárselo.
function kDale() {
  const W = curKL.w, R = shuffle(W).slice(0, 6), come = curKL.t === 'Food', hace = !!curKL.verbos, box = $('#kg'); let r = 0, ok = 0, first = true, lock = false, tok = 0;
  const show = async () => {
    const w = R[r], op = shuffle([w, ...otros(W, w, 3)]), t = ++tok; lock = false; first = true;
    box.innerHTML = `<div class="kbig" style="margin-top:16px"><p class="note" style="font-size:18px;margin:0">${r + 1} de ${R.length} · ⭐ ${ok}</p><h2 style="font-size:28px">${hace ? 'Buddy quiere jugar' : come ? 'Buddy tiene hambre' : 'Buddy quiere algo'}</h2><div class="kdog" id="dD">🐶</div><div class="kbtns" style="margin-top:0"><button class="k1" id="dS">🔊 ¿Qué quiere${hace ? ' hacer' : ''}?</button></div><div class="kgrid kdale">${op.map(x => `<button data-w="${esc(x[0])}" aria-label="${esc(x[1])}">${esc(x[2])}</button>`).join('')}</div><div class="cheer" id="dC"></div></div>`;
    $('#dS').onclick = () => { tok++; saySlow(w[0]); };
    const dar = async b => {
      if (lock) return; tok++; hush();
      if (b.dataset.w === w[0]) {
        lock = true; if (first) ok++; const a = b.getBoundingClientRect(), d = $('#dD').getBoundingClientRect(); b.style.transition = 'transform .5s'; b.style.transform = `translate(${d.left + d.width / 2 - a.left - a.width / 2}px,${d.top + d.height / 2 - a.top - a.height / 2}px) scale(.2)`;
        await wait(500); if (!document.body.contains(b)) return; b.style.visibility = 'hidden'; $('#dD').classList.add('yum'); const c = $('#dC'); c.textContent = hace ? 'Yes! Let\'s go! 🎉' : come ? 'Yum, yum! 😋' : 'Thank you! 💛'; buddy(hace ? '¡Sí! ¡Eso quiero!' : come ? '¡Mmm, qué rico!' : '¡Gracias!', true); await say(w[0] + '! ' + (hace ? 'Yes! Let\'s go!' : come ? 'Yum, yum!' : 'Thank you!'), 'en');
        if (!document.body.contains(c)) return; r++; r < R.length ? show() : kDone(hace ? `¡Le entendiste ${ok} de ${R.length} a la primera!` : `Le diste ${ok} de ${R.length} a la primera`, kDale);
      } else { first = false; b.style.transform = ''; const x = W.find(y => y[0] === b.dataset.w); $('#dC').innerHTML = `Eso es <b>${esc(x[0])}</b>. ¡Prueba con otro!`; buddy('Ese no, ¡pero casi!'); await say(x[0], 'en', { rate: .8 }); if (!lock && document.body.contains(b)) say(w[0], 'en', { rate: .7 }); }
    };
    box.querySelectorAll('.kdale button').forEach(b => {
      let x0, y0, on = false;
      b.onpointerdown = e => { if (lock) return; on = true; x0 = e.clientX; y0 = e.clientY; b.style.transition = 'none'; try { b.setPointerCapture(e.pointerId); } catch (x) {} };
      b.onpointermove = e => { if (on) b.style.transform = `translate(${e.clientX - x0}px,${e.clientY - y0}px)`; };
      b.onpointercancel = () => { on = false; b.style.transform = ''; };
      b.onpointerup = e => { if (!on) return; on = false; const d = $('#dD').getBoundingClientRect(), mov = Math.hypot(e.clientX - x0, e.clientY - y0), cerca = e.clientX > d.left - 40 && e.clientX < d.right + 40 && e.clientY > d.top - 40 && e.clientY < d.bottom + 40; b.style.transform = ''; if (mov < 12 || cerca) { b.dataset.ya = 1; dar(b); setTimeout(() => delete b.dataset.ya, 400); } };
      b.onclick = () => { if (!b.dataset.ya) dar(b); }; // teclado
    });
    if (r === 0) { await say(hace ? 'Escucha y dale a Buddy el dibujo de lo que quiere hacer.' : come ? 'Buddy tiene hambre. Escucha y dale lo que pide.' : 'Escucha y dale a Buddy lo que pide.', 'es'); if (t !== tok || !box.querySelector('.kdale')) return; }
    say(w[0], 'en', { rate: .8 });
  };
  show();
}
// Memoria: se esconde un dibujo. ¿Cuál falta?
function kFalta() {
  const W = curKL.w, box = $('#kg'), R = 4; let r = 0, ok = 0, tok = 0;
  const show = async () => {
    const t = ++tok, S = []; for (const w of shuffle(W)) if (S.length < 4 && !S.some(x => x[2] === w[2])) S.push(w);
    const falta = S[Math.random() * S.length | 0], vivo = () => t === tok && document.body.contains(G), cab = `<p class="note" style="font-size:18px;margin:0">${r + 1} de ${R} · ⭐ ${ok}</p>`;
    box.innerHTML = `<div class="kbig" style="margin-top:16px">${cab}<h2 style="font-size:28px" id="fT">Mira bien los dibujos</h2><div class="kfila">${S.map(w => `<span>${esc(w[2])}</span>`).join('')}</div><div class="kbtns"><button class="k1" id="fL">¡Listo! ▶</button></div><div class="cheer" id="fC"></div></div>`;
    const G = box.querySelector('.kfila'); let paso = false;
    const tapa = () => {
      if (paso || !vivo()) return; paso = true; hush(); $('#fL').parentNode.remove(); $('#fT').textContent = '¿Cuál falta?';
      G.innerHTML = shuffle(S).map(w => `<span>${w === falta ? '❓' : esc(w[2])}</span>`).join(''); say('¿Cuál falta?', 'es');
      let first = true; const op = shuffle([falta, ...shuffle(W.filter(x => !S.includes(x) && x[2] !== falta[2])).slice(0, 2)]);
      G.insertAdjacentHTML('afterend', `<div class="kgrid k3">${op.map(x => `<button data-w="${esc(x[0])}" aria-label="${esc(x[1])}">${esc(x[2])}</button>`).join('')}</div>`);
      box.querySelector('.kgrid').onclick = async e => {
        const b = e.target.closest('button'); if (!b || box.querySelector('.kgrid .ok')) return; const c = $('#fC');
        if (b.dataset.w === falta[0]) { b.classList.add('ok'); if (first) ok++; c.textContent = `${falta[0]}! 🎉`; buddy('¡Qué buena memoria!', true); await say(falta[0], 'en', { rate: .8 }); await wait(700); if (!vivo()) return; r++; r < R ? show() : kDone(`¡Qué memoria! ${ok} de ${R}`, kFalta); }
        else { first = false; b.classList.add('no'); setTimeout(() => b.classList.remove('no'), 400); c.textContent = 'Ese no estaba. ¡Prueba otro!'; say(b.dataset.w, 'en', { rate: .8 }); }
      };
    };
    $('#fL').onclick = tapa;
    if (r === 0) { await say('Mira bien los dibujos y escucha.', 'es'); if (!vivo() || paso) return; }
    for (let k = 0; k < S.length; k++) { [...G.children].forEach((x, j) => x.classList.toggle('on', j === k)); await say(S[k][0], 'en', { rate: .8 }); if (!vivo() || paso) return; await wait(350); if (!vivo() || paso) return; }
    await wait(900); tapa();
  };
  show();
}
// Toca las palabras en orden para armar una frase corta.
function kFrase() {
  const F = shuffle(curKL.f || []), box = $('#kg'); let r = 0;
  const show = async () => {
    const f = F[r], T = f[0].split(' '), M = shuffle(T.map((w, i) => ({ w, i }))); let n = 0; const di = (...a) => { if (box.querySelector('.kbank')) return say(...a); };
    box.innerHTML = `<div class="kbig" style="margin-top:16px"><p class="note" style="font-size:18px;margin:0">Frase ${r + 1} de ${F.length}</p><h2 style="font-size:28px">${esc(f[1])}</h2><div class="kbtns" style="margin-top:4px"><button class="k1" id="pS">🔊 Escuchar</button><button id="pL">🐢 Despacio</button></div><div class="kline">${T.map(() => '<span>&nbsp;</span>').join('')}</div><div class="kbank">${M.map(x => `<button>${esc(x.w)}</button>`).join('')}</div><div class="cheer" id="pC"></div></div>`;
    $('#pS').onclick = () => say(f[0], 'en', { rate: .8 }); $('#pL').onclick = () => saySlow(f[0]);
    const L = box.querySelector('.kline');
    box.querySelector('.kbank').onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.textContent === T[n]) { b.disabled = true; L.children[n].textContent = T[n]; L.children[n].className = 'on'; n++; if (n < T.length) { say(b.textContent, 'en', { rate: .8 }); return; } $('#pC').textContent = '¡La armaste! 🎉'; buddy('¡Guau! ¡Qué frase!', true); await say(f[0], 'en', { rate: .85 }); await wait(700); if (!document.body.contains(L)) return; r++; r < F.length ? show() : kDone('¡Armaste todas las frases!', kFrase); }
      else { b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); $('#pC').textContent = n ? '¡Casi! ¿Cuál sigue?' : 'Empieza con la que tiene letra grande.'; }
    };
    if (r === 0) await say('Toca las palabras en orden para armar la frase.', 'es');
    if (document.body.contains(L) && n === 0) di(f[0], 'en', { rate: .8 });
  };
  show();
}
// Como "Simón dice", pero con Buddy: solo se hace si empieza con "Buddy says".
function kSimon() {
  const box = $('#kg'), R = shuffle(curKL.w).slice(0, 8), si = shuffle([1, 1, 1, 1, 1, 0, 0, 0]); if (!si[0]) { const x = si.indexOf(1); si[0] = 1; si[x] = 0; } let r = 0, ok = 0, tok = 0;
  const show = async () => {
    const t = ++tok, w = R[r], or = curKL.simon.replace('{w}', w[0]), txt = si[r] ? 'Buddy says: ' + or : cap(or); let lock = false;
    box.innerHTML = `<div class="kbig" style="margin-top:16px"><p class="note" style="font-size:18px;margin:0">${r + 1} de ${R.length} · ⭐ ${ok}</p><div class="kdog">🐶</div><h2 style="font-size:30px;color:var(--c)">${esc(txt)}</h2><div class="kbtns" style="margin-top:0"><button id="sS">🔊 Escuchar</button></div><div class="kbtns"><button class="k1" data-y="1">✅ ¡Ya lo hice!</button><button data-y="0">✋ ¡Buddy no dijo!</button></div><div class="cheer" id="sC"></div></div>`;
    $('#sS').onclick = () => { tok++; say(txt, 'en', { rate: .75 }); };
    box.querySelectorAll('[data-y]').forEach(b => b.onclick = async () => {
      if (lock) return; lock = true; tok++; const good = +b.dataset.y === si[r], c = $('#sC');
      if (good) { ok++; c.textContent = `${w[2]} ¡Muy bien! ${w[0]} = ${w[1]}`; buddy('¡Guau, guau!', true); }
      else { c.textContent = si[r] ? `${w[2]} ¡Sí dije “Buddy says”! ${w[0]} = ${w[1]}` : `${w[2]} ¡Te atrapé! No dije “Buddy says”. ${w[0]} = ${w[1]}`; buddy('¡Ja, ja! ¡Otra vez!', true); }
      await say(w[0], 'en', { rate: .8 }); await wait(good ? 900 : 2200); if (!document.body.contains(c)) return; r++; r < R.length ? show() : kDone(`¡Qué atento! ${ok} de ${R.length}`, kSimon);
    });
    if (r === 0) { await say('Ponte de pie. Haz lo que dice Buddy, pero solo si empieza con:', 'es'); if (t !== tok || !box.querySelector('[data-y]')) return; await say('Buddy says!', 'en'); if (t !== tok || !box.querySelector('[data-y]')) return; await wait(500); if (t !== tok) return; }
    say(txt, 'en', { rate: .8 });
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
    if (x.i === y.i && x.pic !== y.pic) { open.forEach(o => { o.classList.remove('open'); o.classList.add('ok'); }); open = []; got++; cheer($('#mC')); if (got === 4) setTimeout(() => { if ($('#mC')) kDone('¡Encontraste todas las parejas!', kMemo); }, 1200); }
    else { lock = true; setTimeout(() => { open.forEach(o => o.classList.remove('open')); open = []; lock = false; }, 1000); }
  };
}
function kBurb() {
  const W = curKL.w, rounds = shuffle(W).slice(0, 5); let r = 0, iv = null;
  const box = $('#kg');
  const show = () => {
    const w = rounds[r]; clearInterval(iv);
    box.innerHTML = `<div class="kbig" style="margin-top:16px"><p class="note" style="font-size:18px;margin:0">Ronda ${r + 1} de ${rounds.length}</p><h2 style="font-size:30px">Revienta la burbuja que dice</h2><div style="font-size:90px;line-height:1">${esc(w[2])}</div><div class="bubbles" id="bb"></div><div class="cheer" id="bC"></div></div>`;
    if (r === 0) say('Revienta la burbuja que dice el nombre del dibujo', 'es');
    const area = $('#bb'); let n = 0;
    const spawn = () => {
      if (!document.body.contains(area)) { clearInterval(iv); return; }
      const opt = n % 3 === 0 ? w : W[Math.random() * W.length | 0]; n++;
      const b = document.createElement('button'); b.className = 'bb'; b.textContent = opt[0]; b.dataset.w = opt[0];
      b.style.left = (5 + Math.random() * 60) + '%'; b.style.animationDuration = (8 + Math.random() * 3) + 's';
      b.addEventListener('animationend', ev => { if (ev.animationName === 'rise') b.remove(); });
      area.appendChild(b);
    };
    spawn(); iv = setInterval(spawn, 1300); let listo = false;
    area.onclick = async e => {
      const b = e.target.closest('.bb'); if (!b || listo) return;
      if (b.dataset.w === w[0]) { listo = true; b.classList.add('pop'); clearInterval(iv); await say(b.dataset.w, 'en', { rate: .85 }); if (!document.body.contains(area)) return; cheer($('#bC')); await wait(1300); if (!document.body.contains(area)) return; r++; if (r < rounds.length) show(); else kDone('¡Reventaste todas!', kBurb); }
      else { say(b.dataset.w, 'en', { rate: .85 }); $('#bC').textContent = 'Esa no. ¡Busca otra!'; b.classList.add('pop'); }
    };
  };
  show();
}
function kReto() {
  const l = curKL, W = l.w, k = kkey(curK, l), box = $('#kp');
  kAsk(box, shuffle(W).slice(0, 6).map((w, i) => ({ w, t: i % 2 ? 'ver' : 'oye' })), W, { intro: 'Reto final. Escucha y toca el dibujo correcto.', onEnd: (ok, n) => {
    // Las que falló ya las repasó aquí mismo, así que terminar siempre da al menos una estrella.
    const st = ok >= 6 ? 3 : ok >= 4 ? 2 : 1, first = !N().stickers.includes(k);
    KK(k).stars = Math.max(KK(k).stars || 0, st); KK(k).steps.reto = 1; if (first) N().stickers.push(k);
    const tb = view.querySelector('[data-ks=reto]'); if (tb) tb.classList.add('ok');
    addXP(ok * 3 + (first ? 10 : 3), '¡Reto superado!'); buddy('¡Lo lograste!', true);
    const all = allLessons(), nx = all[all.findIndex(x => x.l === l) + 1];
    box.innerHTML = `<div class="kbig"><div class="sticker">${esc(l.ico)}</div><h2 style="font-size:36px">${first ? '¡Ganaste un premio nuevo!' : '¡Muy bien!'}</h2>
      <div class="bigstars">${stars(st)}</div><p style="font-size:22px">Acertaste ${ok} de ${n} a la primera${ok < n ? ' y repasaste las demás' : ''}</p>
      <div class="kbtns"><button id="rA">Repetir reto</button>${nx ? `<a class="go" style="font-size:20px;min-height:60px;border-radius:20px" href="#${nx.k}">Siguiente lección ${esc(nx.l.ico)} ▶</a>` : `<button class="k1" id="rL">Repasar palabras</button>`}</div></div>`;
    say(first ? '¡Ganaste un premio nuevo! ¡Felicidades!' : '¡Muy bien!', 'es');
    $('#rA').onclick = kReto; const rl = $('#rL'); if (rl) rl.onclick = () => kStep('aprende');
  } });
}

/* =============== REPASO A MI MEDIDA (adultos) =============== */
const RMODOS = [['mix', 'Todo mezclado'], ['libro', 'Ejercicios tipo libro'], ['examen', 'Examen de gramática'], ['voc', 'Vocabulario'], ['oye', 'Escucha y elige'], ['ord', 'Ordena la oración'], ['arma', 'Escucha y arma (conversación)'], ['rush', 'Contrarreloj']];
const seen = k => { const x = ST.adulto.u[k]; return !!(x && (x.video || x.lesson || x.stars || x.conv || (x.voc && x.voc.rd && Object.keys(x.voc.rd).length))); };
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
// Contrarreloj: al acertar, el tiempo sube a la mitad (si te queda poco) o se llena. Meta: 20 aciertos.
function rushOn(box, pool, onEnd, mazo = true) {
  const FULL = 60, META = 20; let left = FULL, score = 0, w = null, pausa = false;
  box.innerHTML = `<div class="arena"><div class="ahead"><span>Contrarreloj</span><span id="kInfo"></span></div><div class="timer"><i id="kT" style="width:100%"></i></div><div class="big" id="kW"></div><div class="opts" id="kO"></div><div class="fbx" id="kF"></div><p class="note">Cada acierto te regresa tiempo. Un error quita 3 segundos. Meta: ${META} aciertos.</p></div>`;
  const a = box.firstElementChild, q = s => a.querySelector(s);
  const bar = () => { q('#kT').style.width = left / FULL * 100 + '%'; q('#kInfo').textContent = `⏱ ${left} s · ${score} de ${META}`; };
  const next = () => { if (!document.body.contains(a)) return; const p = w; do { w = pool[Math.random() * pool.length | 0]; } while (pool.length > 1 && w === p); const o = shuffle([w[1], ...shuffle([...new Set(pool.map(v => v[1]))].filter(x => x !== w[1])).slice(0, 3)]); q('#kF').innerHTML = ''; q('#kW').textContent = w[0]; q('#kO').innerHTML = o.map(x => `<button data-e="${esc(x)}">${esc(x)}</button>`).join(''); pausa = false; };
  const end = gano => { clearInterval(iv); onEnd(score); a.innerHTML = `<div class="res"><h3>${gano ? '🏆 ¡Llegaste a la meta!' : '¡Se acabó el tiempo!'}</h3><div class="score">${score} palabras</div><div class="next" style="justify-content:center"><button class="pri" id="kA">Otra vez</button></div></div>`; q('#kA').onclick = () => rushOn(box, pool, onEnd, mazo); };
  q('#kO').onclick = e => {
    const b = e.target.closest('button'); if (!b || pausa || left <= 0) return; pausa = true; const good = b.dataset.e === w[1]; if (mazo) markWord(w[0], w[1], good);
    if (good) { score++; left = left < FULL / 2 ? FULL / 2 : FULL; b.classList.add('ok'); bar(); setTimeout(() => score >= META ? end(true) : next(), 350); }
    else { left = Math.max(1, left - 3); b.classList.add('no'); q('#kO').querySelectorAll('button').forEach(x => { if (x.dataset.e === w[1]) x.classList.add('ok'); }); q('#kF').innerHTML = `<p class="fb no">Era: ${esc(w[0])} = ${esc(w[1])}</p>`; bar(); setTimeout(next, 2000); }
  };
  const iv = setInterval(() => { if (!document.body.contains(a)) { clearInterval(iv); return; } if (pausa) return; left--; if (left <= 0) end(false); else bar(); }, 1000);
  next(); bar();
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
  kAsk(box, shuffle(W).slice(0, n).map((w, i) => ({ w, t: i % 2 ? 'ver' : 'oye' })), W, { margen: 1, intro: 'Escucha y toca el dibujo correcto.', onEnd: (ok, t) => {
    onEnd(ok); box.innerHTML = `<div class="kbig" style="margin-top:16px"><div class="sticker">🏆</div><h2 style="font-size:34px">¡${ok} de ${t}!</h2><div class="kbtns"><button class="k1" id="mA">Otra vez</button></div></div>`;
    say('¡Muy bien! Acertaste ' + ok + ' de ' + t, 'es'); $('#mA').onclick = () => kMixQuiz(box, W, n, onEnd);
  } });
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

/* =============== VERBOS =============== */
let VBS = { formas: [], F: [], V: [], R: [] };
const VX = () => { const x = ST.adulto.vb || (ST.adulto.vb = {}); x.rd = x.rd || {}; x.f = x.f || {}; return x; };
const enW = (f, b) => { const [a, ...r] = b.split(' '); return [f(a), ...r].join(' '); };
const regP = (w, dob) => dob ? w + w.slice(-1) + 'ed' : /e$/.test(w) ? w + 'd' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ied' : w + 'ed';
const regG = (w, dob) => dob ? w + w.slice(-1) + 'ing' : /[^e]e$/.test(w) ? w.slice(0, -1) + 'ing' : w + 'ing';
function armaVerbos(j) {
  const V = [], R = [];
  for (const F of j.familias) F.v.forEach((x, i) => {
    const v = F.reg ? { b: x[0], p: [regP(x[0], F.dob)], g: regG(x[0], F.dob), es: x[1], ic: x[2], ex: x[3], exEs: x[4] } : { b: x[0], p: x[1].split('/'), pp: x[2].split('/'), g: x[3], es: x[4], ic: x[5], ex: x[6], exEs: x[7] };
    if (!v.pp) v.pp = v.b === 'show' ? ['shown', 'showed'] : v.p; v.id = V.length; v.F = F; if (i % 5 === 0) R.push({ F, id: F.id + '-' + (i / 5 + 1), n: i / 5 + 1, ids: [] }); R[R.length - 1].ids.push(v.id); V.push(v);
  });
  // Orden sugerido: una familia regular y una irregular, para no aburrirse.
  const re = j.familias.filter(f => f.reg), ir = j.familias.filter(f => !f.reg), F = []; for (let i = 0; i < Math.max(re.length, ir.length); i++) { if (re[i]) F.push(re[i]); if (ir[i]) F.push(ir[i]); }
  VBS = { formas: j.formas, F, V, R: F.flatMap(f => R.filter(r => r.F === f)) };
}
// "read" en pasado se escribe igual, pero suena "red".
const vSon = (w, pas) => w === 'read' && pas ? 'red' : ({ tear: 'tare', live: 'liv' })[w] || w;
const vTrio = v => `${vSon(v.b)}, ${vSon(v.p[0], 1)}, ${vSon(v.pp[0], 1)}`, vEx = v => v.b === 'read' ? v.ex.replace('read', 'red') : v.ex;
const vDice = t => { hush(); const k = slowTok; let vivo = true; (async () => { for (const [l, x] of voiceParts(t, 'es')) { if (!vivo) return; await say(x, l, { rate: l === 'en' ? .8 : 1, slow: true }); if (k !== slowTok) vivo = false; } })(); };
const vFormas = v => `<div class="vfor"><button data-say="${esc(vSon(v.b))}"><small>Normal</small><b>${esc(v.b)}</b></button><button data-say="${esc(vSon(v.p[0], 1))}"><small>Pasado</small><b>${esc(v.p.join(' / '))}</b></button><button data-say="${esc(vSon(v.pp[0], 1))}"><small>Participio</small><b>${esc(v.pp.join(' / '))}</b></button><button data-say="${esc(v.g)}"><small>Con -ing</small><b>${esc(v.g)}</b></button></div>`;
function verbos() {
  hush(); stopCine(); curU = null; document.title = 'Verbos · Inglés'; view.style.setProperty('--lv', '#36c5d8');
  const X = VX(), { V, R, F } = VBS, S = $; if (!V.length) { location.hash = '#inicio'; return; }
  view.innerHTML = `<section class="uhead"><div class="wrap" style="padding-bottom:20px"><a class="back" href="#inicio">← Inicio</a><h1>Verbos</h1><p class="sub">${V.length} verbos en rondas de 5: qué significan, su pasado, su participio y su forma con -ing.</p></div></section><section class="pane"><div class="wrap"><div id="vP" style="scroll-margin-top:74px"></div></div></section><button id="lupaU" type="button" aria-pressed="false" title="Ver qué significa una palabra"></button>`;
  lupaPon(false); S('#lupaU').onclick = () => lupaPon(!lupaOn);
  const pane = S('#vP'), fall = () => Object.keys(X.f).filter(b => X.f[b].m).map(b => V.find(v => v.b === b)).filter(Boolean), nom = r => `${r.F.t} · ronda ${r.n}`;
  const mezcla = ids => {
    const q = []; for (let a = 0; a < ids.length; a += 2) { const p = ids.slice(a, a + 2); p.forEach(i => q.push(['c', i])); p.forEach(i => q.push(['m', i])); }
    shuffle(ids).forEach(i => q.push(['a', i])); q.push(['p', ids[0]]); shuffle(ids.filter(i => !V[i].pp.includes(V[i].p[0]))).slice(0, 4).forEach(i => q.push(['h', i])); shuffle(ids).slice(0, 2).forEach(i => q.push(['g', i])); q.push(['s', shuffle(ids)[0]]); shuffle(ids).forEach(i => q.push(['e', i])); return q;
  };
  const arranca = (cur, ids, q) => { X.cur = cur; X.ids = ids; X.q = q; X.d = 0; X.ms = {}; X.t = Date.now(); save(); pane.scrollIntoView({ block: 'start' }); step(); };
  const juega = r => { if (X.cur === r.id && (X.q || []).length) { pane.scrollIntoView({ block: 'start' }); return step(); } arranca(r.id, r.ids, [['t', r.ids[0]], ...mezcla(r.ids)]); };
  const repasa = () => { const ids = shuffle(fall()).slice(0, 8).map(v => v.id); if (!ids.length) return toast('No tienes verbos fallados. ¡Bien!'); arranca('f', ids, [...ids.map(i => ['c', i]), ...shuffle(ids).map(i => ['a', i]), ...shuffle(ids).map(i => ['e', i])]); };
  const home = () => {
    hush(); const en = (X.q || []).length ? X.cur : '', nx = R.find(r => r.id === en) || R.find(r => !X.rd[r.id]), h = R.filter(r => X.rd[r.id]).length, fl = fall();
    const fam = f => { const rs = R.filter(r => r.F === f), n = rs.filter(r => X.rd[r.id]).length; return `<details class="vfam" ${nx && nx.F === f ? 'open' : ''}><summary><b>${esc(f.t)}</b><span>${n === rs.length ? '✅' : `${n} de ${rs.length}`}</span></summary><p>${esc(f.tip)}</p><button data-tip="${f.id}">🔊 Que Bip lo explique</button><div class="games">${rs.map(r => `<button class="gm ${X.rd[r.id] ? 'ok' : ''} ${r === nx ? 'sig' : ''}" data-r="${r.id}"><b>Ronda ${r.n}</b><span>${r.ids.map(i => esc(V[i].b)).join(', ')}</span><em class="${X.rd[r.id] ? '' : 'pend'}">${r.id === en ? '▶ Sigue donde te quedaste' : X.rd[r.id] ? '✅ Completada · repetir' : '▶ Jugar'}</em></button>`).join('')}</div></details>`; };
    pane.innerHTML = `<div class="guia"><span class="gbot">${Robot.svg()}</span><div><b>${nx ? `Te toca: ${esc(nom(nx))}` : '¡Terminaste todas las rondas!'}</b><p>${nx ? `Conoces 5 verbos, juegas con ellos y los que falles regresan. Llevas ${h} de ${R.length} rondas.` : 'Repasa los que se te olviden o juega contrarreloj.'}</p>${nx ? `<button class="pri" id="vGo">${en === nx.id ? 'Continuar' : 'Empezar'} →</button>` : ''}</div></div>
      <details class="vfam" ${h ? '' : 'open'}><summary><b>¿Para qué sirve cada forma?</b></summary><div class="vusos">${VBS.formas.map(f => `<div><small>${esc(f[0])}</small><b>${esc(f[1])}</b><p>${esc(f[4])}</p><p class="vej">${tw(f[2])} ${sb(f[2], 'en')}<span>${esc(f[3])}</span></p></div>`).join('')}</div><button data-tip="formas">🔊 Que Bip lo explique</button></details>
      <h2 class="vh">Practica</h2><div class="games"><button class="gm" id="vRe" ${fl.length ? '' : 'aria-disabled="true"'}><b>Repasar los que fallé</b><span>${fl.length ? `Tienes ${fl.length} ${fl.length === 1 ? 'verbo pendiente' : 'verbos pendientes'}.` : 'Todavía no tienes ninguno.'}</span></button><button class="gm" id="vRu"><b>Contrarreloj de pasados</b><span>Ves el verbo y eliges su pasado.${X.rush ? ` Récord: ${X.rush}.` : ''}</span></button></div><div id="vA"></div>
      <h2 class="vh">Verbos regulares</h2>${F.filter(f => f.reg).map(fam).join('')}<h2 class="vh">Verbos irregulares</h2>${F.filter(f => !f.reg).map(fam).join('')}
      <h2 class="vh">Lista de todos</h2><input type="search" id="vS" class="gap wide" placeholder="Busca en inglés o español" aria-label="Buscar un verbo"><div class="vlis" id="vL"></div>`;
    const lista = q => { const f = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(), r = V.filter(v => !f || [v.b, ...v.p, ...v.pp, v.g, v.es].some(x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(f))).sort((a, b) => a.b.localeCompare(b.b)); S('#vL').innerHTML = r.map(v => `<details><summary>${v.ic} <b>${esc(v.b)}</b> · ${esc(v.p[0])} · ${esc(v.pp[0])}<small>${esc(v.es)}</small></summary><div data-v="${v.id}"></div></details>`).join('') || '<p class="note">No tengo ese verbo. Prueba con otra palabra.</p>'; };
    lista(''); S('#vS').oninput = e => lista(e.target.value);
    S('#vL').addEventListener('toggle', e => { const d = e.target.querySelector('[data-v]'); if (e.target.open && d && !d.innerHTML) { const v = V[d.dataset.v]; d.innerHTML = `${vFormas(v)}<p class="vej">${tw(v.ex)} ${sb(vEx(v), 'en')}<span>${esc(v.exEs)}</span></p>`; } }, true);
    if (S('#vGo')) S('#vGo').onclick = () => juega(nx); S('#vRe').onclick = () => (X.cur === 'f' && (X.q || []).length ? step() : repasa());
    S('#vRu').onclick = () => { const vs = V.filter(v => X.rd[(R.find(r => r.ids.includes(v.id)) || {}).id]), P = (vs.length >= 10 ? vs : V.filter(v => ['i1', 'r1'].includes(v.F.id))).filter(v => v.b !== 'be').map(v => [v.b, v.p[0]]); rushOn(S('#vA'), P, sc => { if (sc > (X.rush || 0)) { X.rush = sc; save(); } addXP(sc, 'Contrarreloj'); }, false); S('#vA').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  };
  pane.addEventListener('click', e => {
    const r = e.target.closest('[data-r]'), t = e.target.closest('[data-tip]'); if (r) return juega(R.find(x => x.id === r.dataset.r));
    if (t) vDice(t.dataset.tip === 'formas' ? 'Cada verbo tiene cuatro formas. La normal es para lo de siempre: {I work every day}. El pasado, para lo que ya terminó: {I worked yesterday}. El participio va con have: {I have worked here for a year}. Y la que termina en i n g es para lo que pasa ahorita: {I am working now}.' : F.find(f => f.id === t.dataset.tip).voz);
  });
  const step = () => {
    hush(); if (!X.q.length) return fin(); const [type, i] = X.q[0], v = V[i], ids = X.ids, r = R.find(x => x.id === X.cur);
    if (type === 's' && !canListen()) { X.q.shift(); X.d++; save(); return step(); }
    pane.innerHTML = `<div class="arena" style="margin-top:0"><div class="qhead"><span>${r ? esc(nom(r)) : 'Repaso de los que fallaste'}</span><button id="vX" aria-label="Salir de la ronda">✕</button></div><div class="qbar"><i style="width:${X.d / (X.d + X.q.length) * 100}%"></i></div><div id="vT"></div><div class="fbx" id="vF"></div></div>`;
    const T = S('#vT'), Fb = S('#vF'), root = pane.firstElementChild; let hecho = false; S('#vX').onclick = home;
    const adv = () => { if (document.body.contains(root)) step(); }, pasa = () => { X.q.shift(); X.d++; X.t = Date.now(); save(); };
    const porq = `<small>${esc(v.b)} → ${esc(v.p.join(' / '))} → ${esc(v.pp.join(' / '))}. ${esc(v.F.tip)}</small>`;
    const done = (good, elegida, right, dice) => {
      if (hecho) return; hecho = true; pasa(); if (dice) say(dice, 'en', { rate: .85 });
      if (good) { Fb.innerHTML = `<p class="fb ok vok">${['¡Bien!', '¡Eso!', '¡Excelente!', '¡Así se hace!'][X.d % 4]} ${v.ic} ${esc(right)}</p>`; setTimeout(adv, 1300); }
      else { X.ms[i] = 1; X.q.push([type, i]); save(); Fb.innerHTML = `<div class="errx"><div>${elegida ? `<span class="x">Pusiste: ${esc(elegida)}</span>` : ''}<span class="v">Correcto: ${esc(right)}</span>${porq}</div></div><div class="next"><button class="pri" id="vN">Entendido →</button></div>`; S('#vN').onclick = adv; S('#vN').focus({ preventScroll: true }); }
    };
    const elige = (right, wrong, dice, okTxt) => { const o = shuffle([right, ...[...new Set(wrong)].filter(x => x && x !== right).slice(0, 3)]); T.insertAdjacentHTML('beforeend', `<div class="opts">${o.map((x, j) => `<button data-j="${j}">${esc(x)}</button>`).join('')}</div>`); T.querySelector('.opts').onclick = e => { const b = e.target.closest('[data-j]'); if (!b || hecho) return; const x = o[b.dataset.j]; T.querySelectorAll('.opts button').forEach((y, j) => { if (o[j] === right) y.classList.add('ok'); }); if (x !== right) b.classList.add('no'); done(x === right, x, okTxt || right, dice); }; };
    const cab = t => `<p class="note" style="margin:0">${t}</p>`, mal = enW(w => v.F.reg ? (v.F.dob ? w + 'ed' : /e$/.test(w) ? w + 'ed' : /[^aeiou]y$/.test(w) ? w + 'ed' : w + w.slice(-1) + 'ed') : regP(w), v.b), ese = enW(w => w + 's', v.b);
    const igualEs = x => x.es.split(/[;,(]/)[0].trim() === v.es.split(/[;,(]/)[0].trim();
    if (type === 't') {
      T.innerHTML = `<div class="vcard"><div class="vbip">${Robot.svg()}</div><h3>${esc(v.F.t)}</h3><p>${esc(v.F.tip)}</p><div class="next" style="justify-content:center"><button data-tip="${v.F.id}">🔊 Oír otra vez</button><button class="pri" id="vK">¡Vamos! →</button></div></div>`; vDice(v.F.voz); S('#vK').onclick = () => { pasa(); step(); };
    } else if (type === 'c') {
      T.innerHTML = `<div class="vcard"><div class="vpic" aria-hidden="true">${v.ic}</div><div class="big">${esc(v.b)}</div><p class="ves">${esc(v.es)}</p>${vFormas(v)}<p class="vex">${tw(v.ex)} ${sb(vEx(v), 'en')}<span>${esc(v.exEs)}</span></p>${cab('Toca cada forma para oírla.')}<div class="next" style="justify-content:center"><button class="spk" id="vS1">${SPK}Escuchar las tres</button><button class="pri" id="vK">Siguiente →</button></div></div>`;
      const d = () => say(vTrio(v), 'en', { rate: .75 }); d(); S('#vS1').onclick = d; S('#vK').onclick = () => { pasa(); step(); };
    } else if (type === 'm') {
      T.innerHTML = `${cab('¿Qué significa?')}<div class="big">${esc(v.b)} ${sb(vSon(v.b), 'en')}</div>`; say(vSon(v.b), 'en', { rate: .85 }); elige(v.es, shuffle(V.filter(x => !igualEs(x) && Math.abs(x.id - v.id) < 40)).map(x => x.es), null, `${v.b} = ${v.es}`);
    } else if (type === 'a') {
      T.innerHTML = `${cab('Ya pasó. ¿Cuál es el pasado?')}<div class="big">${v.ic} ${esc(v.b)}</div><p class="ves" style="text-align:center">${esc(v.es)}</p>`; elige(v.p[0], [v.b === 'be' ? '' : mal, v.pp[0], v.b, v.g, ese].filter(x => !v.p.includes(x)), `${vSon(v.b)}, ${vSon(v.p[0], 1)}`, `${v.b} → ${v.p.join(' / ')}`);
    } else if (type === 'h') {
      T.innerHTML = `${cab('Con have va el participio. ¿Cuál es?')}<p class="qq">I have <b>_____</b>.</p><p class="ves" style="text-align:center">${v.ic} ${esc(v.b)} = ${esc(v.es)}</p>`; elige(v.pp[0], [...v.p, v.g, v.b, mal].filter(x => !v.pp.includes(x)), `have ${v.pp[0]}`, `have ${v.pp.join(' / ')}`);
    } else if (type === 'g') {
      T.innerHTML = `${cab('Está pasando ahorita. ¿Cómo se escribe con -ing?')}<div class="big">${v.ic} ${esc(v.b)}</div>`; elige(v.g, [...[w => w + 'ing', w => w.slice(0, -1) + 'ing', w => w + w.slice(-1) + 'ing'].map(f => enW(f, v.b)).filter(x => x !== v.g).slice(0, 2), v.p[0]], v.g, `${v.b} → ${v.g}`);
    } else if (type === 'p') {
      const L = shuffle(ids.slice(0, 5)), D = shuffle(L); let a = null, b = null, n = 0;
      T.innerHTML = `${cab('Une cada verbo con su pasado:')}<div class="vpar"><div>${L.map(x => `<button data-a="${x}">${esc(V[x].b)}</button>`).join('')}</div><div>${D.map(x => `<button data-b="${x}">${esc(V[x].p.join(' / '))}</button>`).join('')}</div></div>`;
      T.querySelector('.vpar').onclick = e => {
        const y = e.target.closest('button'); if (!y || y.disabled || hecho) return; if (y.dataset.a != null) { a && a.classList.remove('sel'); a = y; say(vSon(V[y.dataset.a].b), 'en', { rate: .85 }); } else { b && b.classList.remove('sel'); b = y; say(vSon(V[y.dataset.b].p[0], 1), 'en', { rate: .85 }); } y.classList.add('sel'); if (!a || !b) return;
        const p = a, q = b; a = b = null; p.classList.remove('sel'); q.classList.remove('sel');
        if (p.dataset.a === q.dataset.b) { [p, q].forEach(z => { z.classList.add('ok'); z.disabled = true; }); if (++n === L.length) { hecho = true; pasa(); Fb.innerHTML = '<p class="fb ok vok">¡Todas las parejas! 🎉</p>'; setTimeout(adv, 1200); } } else { X.ms[p.dataset.a] = 1; [p, q].forEach(z => { z.classList.add('no'); setTimeout(() => z.classList.remove('no'), 600); }); }
      };
    } else if (type === 's') {
      let n = 0; const di = () => say(vTrio(v), 'en', { rate: .7 });
      const pinta = msg => {
        T.innerHTML = `${cab('Dilas tú en voz alta, las tres seguidas:')}<div class="big" style="font-size:clamp(24px,6vw,40px)">${esc(v.b)}, ${esc(v.p[0])}, ${esc(v.pp[0])}</div>${msg || ''}<div class="next" style="justify-content:center"><button class="${n >= 2 ? '' : 'pri'}" id="vM">🎤 ${n ? 'Otra vez' : 'Hablar'}</button><button class="spk" id="vS1">${SPK}Escuchar</button><button class="${n >= 2 ? 'pri' : ''}" id="vJ">${n ? 'Continuar →' : 'Ahora no'}</button></div>`;
        S('#vS1').onclick = di; S('#vJ').onclick = () => { hecho = true; pasa(); adv(); };
        S('#vM').onclick = async () => { const b = S('#vM'); b.textContent = '🎤 Te escucho…'; b.disabled = true; let al = []; try { al = await listen(); } catch (e) {} if (hecho || !document.body.contains(b)) return; if (al.length && Math.max(scoreSpeech(`${v.b} ${v.p[0]} ${v.pp[0]}`, al).pct, scoreSpeech(vTrio(v), al).pct) >= .6) return done(true, '', `${v.b}, ${v.p[0]}, ${v.pp[0]}`); n++; pinta(`<p class="fb no">${al.length ? `Te entendí “${esc(al[0])}”. Escúchalas y repítelas despacio.` : 'No te escuché. Acércate y dilas fuerte.'}</p>`); di(); };
      }; pinta(); di();
    } else {
      const w = v.p.find(p => new RegExp('\\b' + p + '\\b', 'i').test(v.ex)) || v.p[0], at = v.ex.search(new RegExp('\\b' + w + '\\b', 'i')); let hint = 0, tries = 0;
      T.innerHTML = `${cab('Escribe el verbo en pasado:')}<p class="qq">${tw(v.ex.slice(0, at))}<b>_____</b>${tw(v.ex.slice(at + w.length))}</p><p class="note">${esc(v.exEs)} <b>(${esc(v.b)})</b></p><input class="gap wide" id="vI" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Escribe aquí" aria-label="Verbo en pasado"><div class="next"><button class="pri" id="vC">Revisar</button><button id="vH">Pista</button></div>`;
      const inp = S('#vI'); setTimeout(() => inp.focus({ preventScroll: true }), 50); S('#vH').onclick = () => { hint++; inp.value = ''; inp.placeholder = w.slice(0, Math.min(w.length, hint)) + '…'; inp.focus(); };
      const ok = x => v.p.some(p => p === x && (v.b !== 'be' || p === w)), check = () => { const x = inp.value.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.]$/, ''); if (!x || hecho) return; tries++; if (ok(x) || tries >= 2) { inp.disabled = true; if (ok(x) && (hint || tries > 1)) X.ms[i] = 1; done(ok(x), x, v.ex, vEx(v)); } else Fb.innerHTML = `<p class="fb no">${x === v.b ? `“${esc(x)}” es la forma normal. Aquí ya pasó: usa el pasado.` : x === v.g ? 'Esa es la forma con -ing. Aquí va el pasado.' : v.pp.includes(x) ? 'Ese es el participio y va con have. Aquí va el pasado.' : 'Casi. Revisa las letras o pide una pista.'}</p>`; };
      S('#vC').onclick = check; inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
    }
  };
  const fin = () => {
    const r = R.find(x => x.id === X.cur), ids = X.ids, mal = ids.filter(i => X.ms[i]), nueva = r && !X.rd[r.id]; if (r) X.rd[r.id] = 1; X.q = []; X.cur = '';
    ids.forEach(i => { if (X.ms[i] || X.f[V[i].b]) X.f[V[i].b] = { m: X.ms[i] ? 1 : 0, t: Date.now() }; markWord(V[i].b, V[i].es, !X.ms[i]); }); save(); addXP(nueva ? 20 : 8, 'Verbos'); const nx = R.find(x => !X.rd[x.id]);
    pane.innerHTML = `<div class="arena fiesta" style="margin-top:0"><div class="res"><div class="sticker" aria-hidden="true">🎉</div><h3>${r ? '¡Ronda completada!' : '¡Repaso terminado!'}</h3><div class="score">${ids.length - mal.length} / ${ids.length}</div><p class="note">verbos sin un solo error</p></div>${mal.length ? `<h3>Estos te costaron más</h3><p class="note">Los guardé en “Repasar los que fallé”.</p><div class="lst">${mal.map(i => `<div><span>${V[i].ic} <b>${esc(V[i].b)}, ${esc(V[i].p[0])}, ${esc(V[i].pp[0])}</b> = ${esc(V[i].es)}</span>${sb(vTrio(V[i]), 'en')}</div>`).join('')}</div>` : ''}<div class="next" style="justify-content:center">${nx ? '<button class="pri" id="vNx">Siguiente ronda →</button>' : ''}<button id="vHm">Ver los verbos</button></div></div>`;
    if (nx) S('#vNx').onclick = () => juega(nx); S('#vHm').onclick = () => { home(); scrollTo(0, 0); };
  };
  if ((X.q || []).length && (!(X.ids || []).every(i => V[i]) || (X.cur !== 'f' && !R.some(r => r.id === X.cur)))) X.q = [];
  home(); scrollTo(0, 0);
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
    <section><h3>Cuenta y avance</h3><p>${esc(stTxt)}</p><p>Cada persona debe entrar con su propia cuenta de Google, para que no se mezclen los avances.</p>
      ${!Sync.ok() ? '<p>Falta poner la configuración de Firebase en <b>js/firebase-config.js</b>.</p>' : u ? `<div class="row"><span>${esc(u.email || '')}</span><button id="out">Cerrar sesión</button><button id="syncNow">Sincronizar ahora</button></div>` : `<button class="pri" id="in">Iniciar sesión con Google</button>`}</section>
    <section><h3>Datos del celular</h3>
      <p>${Net.canDetect() ? 'Este celular sí avisa si estás en wifi o con datos.' : 'Este dispositivo no avisa si es wifi o datos (pasa en iPhone). Usa “Modo sin datos” cuando salgas de casa, o en el iPhone ve a Ajustes → Datos celulares y apaga Safari.'}</p>
      <label class="tg"><input type="checkbox" id="sw1" ${CFG.soloWifi ? 'checked' : ''}><span><b>Usar internet solo con wifi</b><br><small>Con datos del celular la app funciona igual, pero no sincroniza ni usa el micrófono que revisa tu voz.</small></span></label>
      <label class="tg"><input type="checkbox" id="sw2" ${CFG.sinDatos ? 'checked' : ''}><span><b>Modo sin datos</b><br><small>La app no usa internet para nada hasta que lo apagues. Ideal para iPhone cuando sales de casa.</small></span></label>
      <p style="margin-top:8px"><b>Ahora:</b> ${({ on: 'conectado, usando internet', pausa: 'internet en pausa', off: 'sin internet' })[Net.kind()]}${Net.conn && Net.conn.type ? ` (${({ wifi: 'wifi', cellular: 'datos del celular', ethernet: 'cable', none: 'sin conexión' })[Net.conn.type] || Net.conn.type})` : ''}</p></section>
    <section><h3>Voz</h3><p>Usa la voz de tu dispositivo y funciona sin internet. Si se oye rara, prueba otra.</p>
      <label>Velocidad <input type="range" id="vr" min="0.7" max="1.2" step="0.05" value="${CFG.rate}"></label>
      <div class="row" style="margin-top:8px"><select id="vsel" style="min-height:44px;border-radius:12px;border:2px solid var(--line);background:var(--card);max-width:100%">${VO.en.map(v => `<option ${v.name === (VO.en[0] || {}).name ? 'selected' : ''}>${esc(v.name)}</option>`).join('') || '<option>Voz del sistema</option>'}</select><button id="vt">Probar</button></div></section>
    <section><h3>Niveles</h3><p>Para agregar clases de un libro nuevo:</p>
      <ol class="npas"><li>Baja las instrucciones.</li><li>Dáselas a Claude junto con el PDF del libro. Claude te regresa los archivos.</li><li>Súbelos a GitHub, dentro de la carpeta <b>data</b>. La app los detecta sola y les llegan a todos.</li></ol>
      <div class="row"><button data-ins="0">⬇ Instrucciones adultos</button><button data-ins="1">⬇ Instrucciones niños</button></div><div class="row" style="margin-top:8px"><button data-cop="0">Copiar (adultos)</button><button data-cop="1">Copiar (niños)</button></div>
      <button class="pri" id="nBus" style="margin-top:12px">Buscar niveles nuevos</button>
      ${nivErr.length ? `<div class="errx">${nivErr.map(([f, e]) => `<div><span class="x">${esc(f)}: hay que corregirlo</span><small>${e.slice(0, 5).map(esc).join('<br>')}${e.length > 5 ? `<br>y ${e.length - 5} más` : ''}</small></div>`).join('')}</div><button id="nErr">Copiar los errores para Claude</button>` : ''}
      ${ls.get('ingles-nuevos', []).length ? `<p style="margin-top:10px"><b>Detectados en GitHub:</b> ${ls.get('ingles-nuevos', []).map(esc).join(', ')}</p>` : ''}
      <p style="margin-top:14px">También puedes probar un archivo solo en tu cuenta antes de subirlo:</p>
      <label class="go" style="cursor:pointer">Importar archivo<input type="file" id="imp" accept=".json,application/json" multiple hidden></label>
      <div class="lst" id="impL">${imp.map(j => `<div><span>${esc(j.titulo || j.id)} · ${j.modo === 'nino' ? 'niños' : 'adultos'}</span><button data-del="${esc(j.id)}">Quitar</button></div>`).join('')}</div></section>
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
    const fs = [...e.target.files]; if (!fs.length) return; let n = 0; nivErr = [];
    for (const f of fs) {
      let j, er; try { j = pieza(JSON.parse(await f.text())); er = revisaNivel(j); } catch (x) { er = ['El archivo está cortado o mal escrito.']; }
      if (er.length) { nivErr.push([f.name, er]); continue; }
      const list = ls.get('ingles-importados', []).filter(x => x.id !== j.id); list.push(j); ls.set('ingles-importados', list); if (!ls.get('ingles-importados', []).some(x => x.id === j.id)) { nivErr.push([f.name, ['Ya no cabe en este dispositivo. Mejor súbelo a GitHub.']]); continue; } Sync.pushLevel(j); n++;
    }
    if (n) { await loadData(); await loadDic(); } toast(nivErr.length ? 'Hay archivos con errores: míralos en Niveles' : n === 1 ? 'Archivo importado' : n + ' archivos importados'); settings(); if (n) route();
  };
  q('#nBus').onclick = () => { q('#nBus').textContent = 'Buscando…'; buscaNiveles(true); };
  if (q('#nErr')) q('#nErr').onclick = () => copia('La app encontró estos errores en los archivos que me diste. Corrígelos y dame otra vez los archivos completos:\n\n' + nivErr.map(([f, e]) => f + '\n- ' + e.join('\n- ')).join('\n\n'));
  const copia = async t => { try { await navigator.clipboard.writeText(t); toast('Copiado. Pégalo en Claude.'); } catch (x) { toast('No se pudo copiar'); } };
  $('#sheet').querySelectorAll('[data-ins],[data-cop]').forEach(b => b.onclick = async () => {
    let t; const nino = (b.dataset.ins || b.dataset.cop) === '1'; try { t = await instrucciones(nino); } catch (x) { toast('No pude abrir las instrucciones'); return; }
    if (b.dataset.cop) return copia(t); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain;charset=utf-8' })); a.download = `instrucciones-${nino ? 'ninos' : 'adultos'}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Listo: búscalas en tus descargas');
  });
  $('#impL').onclick = async e => { const b = e.target.closest('[data-del]'); if (!b) return; const id = b.dataset.del; ls.set('ingles-importados', ls.get('ingles-importados', []).filter(x => x.id !== id)); Sync.dropLevel(id); await loadData(); settings(); route(); };
  if (q('#inst')) q('#inst').onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; settings(); };
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }
function setModo(m) { MODO = m === 'nino' ? 'nino' : 'adulto'; ls.set('ingles-modo', MODO); bar(); location.hash = '#inicio'; route(); }

/* =============== RUTAS =============== */
function route() {
  hush(); stopCine();
  if (!LV.length && !KD.length) return;
  if (recargar) { recargar = false; loadData().then(() => { route(); loadDic(); }); return; }
  const h = location.hash.slice(1); let m;
  if ((m = h.match(/^n(\d+)-u(\d+)$/))) { const L = LV.find(l => l.nivel == m[1]), u = L && L.unidades.find(x => x.n == m[2]); if (u) { if (MODO !== 'adulto') { MODO = 'adulto'; ls.set('ingles-modo', MODO); bar(); } return unit(L, u); } }
  if ((m = h.match(/^repaso-n(\d+)$/))) { const L = LV.find(l => l.nivel == m[1]); if (L) return mixed(L); }
  if (h === 'palabras') { if (MODO !== 'adulto') { MODO = 'adulto'; ls.set('ingles-modo', MODO); bar(); } return palabras(); }
  if (h === 'verbos') { if (MODO !== 'adulto') { MODO = 'adulto'; ls.set('ingles-modo', MODO); bar(); } return verbos(); }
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
loadData().then(() => { route(); loadDic(); setTimeout(() => buscaNiveles(), 4000); }).catch(() => { $('#loadMsg').textContent = 'No se pudieron cargar las clases. Revisa tu conexión la primera vez que abras la app.'; });
})();
