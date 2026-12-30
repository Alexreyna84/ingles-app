/* Pantalla de bienvenida animada · Inglés paso a paso
   Aparece al abrir la app y al volver después de 10 min. Funciona sin internet. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

  const css = `
#spl{position:fixed;inset:0;z-index:9999;display:flex;justify-content:center;overflow:hidden;color:#fff;font-family:Lexend,system-ui,sans-serif;
 background:radial-gradient(120% 70% at 50% 42%,#1d6f8a 0%,#16346e 45%,#120f3a 100%);transition:opacity .45s,transform .45s;
 padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
#spl.out{opacity:0;transform:scale(1.06);pointer-events:none}
#spl canvas{position:absolute;inset:0;width:100%;height:100%}
#spl .col{position:relative;width:100%;max-width:480px;display:flex;flex-direction:column;align-items:center;padding:22px 20px 18px;gap:10px}
#spl .lg{display:flex;align-items:center;gap:12px;font-weight:600;font-size:18px;color:#d8f6ff;align-self:flex-start}
#spl .tile{position:relative;width:48px;height:48px;border-radius:14px;background:#ffc23c;color:#0e3b43;display:grid;place-items:center;font-weight:800;font-size:22px;overflow:hidden}
#spl .tile span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:1}
#spl .tile::after{z-index:2;content:"";position:absolute;left:0;top:0;width:100%;height:10px;background:rgba(255,255,255,.55);animation:sScan 2.2s linear infinite}
#spl .rng{position:absolute;left:-10px;top:-10px;width:68px;height:68px;border-radius:50%;border:2px dashed #38e1ff;animation:sSpin 6s linear infinite}
#spl h1{margin:6px 0 0;font-size:clamp(38px,11vw,54px);line-height:1;font-weight:800;text-align:center;letter-spacing:-.02em}
#spl h1 span{display:inline-block;animation:sIn .6s cubic-bezier(.2,1.6,.4,1) both}
#spl h1 .c{color:#5ff0ff;text-shadow:0 0 18px rgba(56,225,255,.7)}
#spl .sub{margin:0;text-align:center;color:#c8dcf0;font-size:15px;animation:sFade .8s .9s both}
#spl .stage{position:relative;width:100%;flex:1;min-height:300px}
#spl .stage svg.rb{position:absolute;left:50%;top:50%;width:min(62vw,250px);transform:translate(-50%,-46%);z-index:5;overflow:visible}
#spl .chip{position:absolute;left:0;top:0;display:flex;align-items:center;gap:6px;padding:7px 12px 7px 8px;border-radius:999px;white-space:nowrap;font-size:13px;font-weight:600;
 background:rgba(22,52,110,.82);border:1px solid rgba(95,240,255,.55);box-shadow:0 0 14px rgba(95,240,255,.25)}
#spl .chip i{font-style:normal;font-size:18px}
#spl .bub{position:absolute;right:2%;top:2%;z-index:8;background:rgba(255,255,255,.95);color:#13224a;border-radius:20px 20px 20px 6px;padding:10px 16px;min-width:150px;box-shadow:0 10px 30px rgba(0,0,0,.3);animation:sFade .6s 1.1s both}
#spl .bub b{display:block;font-size:22px;font-weight:800;min-height:28px}
#spl .bub small{display:block;color:#e2731f;font-weight:600;font-size:14px;min-height:18px}
#spl .card{width:100%;display:flex;justify-content:space-around;gap:6px;padding:12px 10px;border-radius:20px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);animation:sUp .7s 1.3s both}
#spl .card div{text-align:center;font-size:12px;color:#c8dcf0}
#spl .card b{display:block;font-size:20px;color:#fff;font-weight:800}
#spl .go{width:100%;min-height:58px;border:0;border-radius:20px;font:800 19px Lexend,system-ui,sans-serif;color:#fff;cursor:pointer;
 background:linear-gradient(90deg,#ff6b4a,#ff9a3c);box-shadow:0 0 0 0 rgba(255,107,74,.6);animation:sUp .7s 1.5s both,sPulse 2s 2.2s infinite}
#spl .go small{display:block;font:600 13px Lexend,system-ui,sans-serif;opacity:.9}
#spl .hint{font-size:12px;color:#9fb6cf;animation:sFade 1s 2.4s both}
@keyframes sIn{from{opacity:0;transform:translateY(30px) scale(.6)}}
@keyframes sFade{from{opacity:0}}
@keyframes sUp{from{opacity:0;transform:translateY(24px)}}
@keyframes sSpin{to{transform:rotate(360deg)}}
@keyframes sScan{from{top:-12px}to{top:52px}}
@keyframes sPulse{0%{box-shadow:0 0 0 0 rgba(255,107,74,.55)}70%{box-shadow:0 0 0 16px rgba(255,107,74,0)}100%{box-shadow:0 0 0 0 rgba(255,107,74,0)}}
@media (min-height:820px){#spl .col{padding-top:40px;gap:14px}}
@media (max-height:640px){#spl .card{display:none}#spl .sub{display:none}}`;

  // Robot original: cabeza con visor, audífonos, pantalla en el pecho, piernas cortas.
  const ROBOT = `
<svg class="rb" viewBox="-160 -230 320 470" xmlns="${NS}">
<defs>
 <linearGradient id="sSh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#dfe7f0"/><stop offset="1" stop-color="#a7b6c8"/></linearGradient>
 <linearGradient id="sVi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10213a"/><stop offset="1" stop-color="#03070f"/></linearGradient>
 <filter id="sGl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <radialGradient id="sPl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#5ff0ff" stop-opacity=".55"/><stop offset="1" stop-color="#5ff0ff" stop-opacity="0"/></radialGradient>
 <clipPath id="sVc"><rect x="-92" y="-52" width="184" height="104" rx="46"/></clipPath>
</defs>
<!-- plataforma holográfica -->
<ellipse cx="0" cy="218" rx="150" ry="34" fill="url(#sPl)"/>
<ellipse id="sR1" cx="0" cy="214" rx="120" ry="24" fill="none" stroke="#5ff0ff" stroke-width="2.5" opacity=".8"/>
<ellipse id="sR2" cx="0" cy="214" rx="120" ry="24" fill="none" stroke="#5ff0ff" stroke-width="1.5"/>
<g id="sBody">
 <!-- piernas -->
 <g id="sLegs">
  <rect x="-48" y="120" width="34" height="70" rx="16" fill="url(#sSh)"/><rect x="14" y="120" width="34" height="70" rx="16" fill="url(#sSh)"/>
  <rect x="-58" y="182" width="52" height="24" rx="12" fill="#e9eff6"/><rect x="6" y="182" width="52" height="24" rx="12" fill="#e9eff6"/>
  <rect x="-54" y="194" width="44" height="6" rx="3" fill="#5ff0ff" opacity=".8"/><rect x="10" y="194" width="44" height="6" rx="3" fill="#5ff0ff" opacity=".8"/>
 </g>
 <g id="sTop">
  <!-- brazo izquierdo -->
  <g transform="translate(-86 20)"><circle r="18" fill="#c9d4e0"/><g id="sArmL"><rect x="-15" y="0" width="30" height="86" rx="15" fill="url(#sSh)"/><circle cx="0" cy="92" r="19" fill="#eef3f8"/></g></g>
  <!-- torso -->
  <path d="M-84 0 Q-92 -18 -64 -22 L64 -22 Q92 -18 84 0 L70 120 Q60 142 30 144 L-30 144 Q-60 142 -70 120Z" fill="url(#sSh)"/>
  <rect x="-44" y="18" width="88" height="62" rx="18" fill="url(#sVi)"/>
  <g id="sEq" fill="#5ff0ff" filter="url(#sGl)"></g>
  <text x="0" y="112" text-anchor="middle" font-size="20" font-weight="800" fill="#16346e" font-family="Lexend,system-ui">Aa</text>
  <!-- brazo derecho (saluda) -->
  <g transform="translate(86 20)"><circle r="18" fill="#c9d4e0"/><g id="sArmR"><rect x="-15" y="-86" width="30" height="86" rx="15" fill="url(#sSh)"/>
   <g transform="translate(0 -96)"><circle r="21" fill="#eef3f8"/><rect x="-16" y="-34" width="8" height="20" rx="4" fill="#eef3f8"/><rect x="-5" y="-38" width="8" height="24" rx="4" fill="#eef3f8"/><rect x="6" y="-34" width="8" height="20" rx="4" fill="#eef3f8"/></g></g></g>
  <rect x="-22" y="-44" width="44" height="26" rx="8" fill="#8fa0b5"/>
  <!-- cabeza -->
  <g id="sHead">
   <line x1="0" y1="-150" x2="0" y2="-186" stroke="#a7b6c8" stroke-width="5" stroke-linecap="round"/>
   <circle id="sOrb" cx="0" cy="-192" r="11" fill="#ff6b4a" filter="url(#sGl)"/>
   <rect x="-118" y="-156" width="236" height="122" rx="58" fill="url(#sSh)"/>
   <!-- audífonos -->
   <path d="M-106 -128 Q0 -196 106 -128" fill="none" stroke="#5ff0ff" stroke-width="7" stroke-linecap="round" opacity=".9"/>
   <rect x="-138" y="-118" width="30" height="62" rx="15" fill="#5ff0ff" filter="url(#sGl)"/><rect x="108" y="-118" width="30" height="62" rx="15" fill="#5ff0ff" filter="url(#sGl)"/>
   <g transform="translate(0 -95)">
    <rect x="-92" y="-52" width="184" height="104" rx="46" fill="url(#sVi)"/>
    <g clip-path="url(#sVc)">
     <rect id="sScanV" x="-92" y="-52" width="184" height="8" fill="#5ff0ff" opacity=".14"/>
     <g id="sEyes" fill="#5ff0ff" filter="url(#sGl)"><rect id="sEL" x="-56" y="-26" width="32" height="38" rx="16"/><rect id="sER" x="24" y="-26" width="32" height="38" rx="16"/></g>
     <path id="sMouth" d="" fill="none" stroke="#5ff0ff" stroke-width="4.5" stroke-linecap="round" filter="url(#sGl)"/>
    </g>
    <path d="M-72 -38 Q-44 -50 -12 -48" stroke="#fff" stroke-opacity=".28" stroke-width="5" fill="none" stroke-linecap="round"/>
   </g>
  </g>
 </g>
</g>
</svg>`;

  const FEATS = [['🎓', 'Clase con maestro'], ['🎬', 'Película'], ['💬', 'Conversación'], ['🎮', 'Juegos'],
    ['✍️', 'Ejercicios'], ['📝', 'Examen'], ['🔤', 'Mis palabras'], ['🎙️', 'Habla y pronuncia']];
  const SAY = [['Hello! 👋', '¡Hola!'], ["Let's learn!", '¡Aprendamos!'], ['You can do it!', '¡Tú puedes!'], ['Good job! ⭐', '¡Muy bien!'], ['Step by step', 'Paso a paso']];

  function info() {
    const st = get('ingles-app', {}) || {}, modo = get('ingles-modo', 'adulto') === 'nino' ? 'nino' : 'adulto';
    const p = st[modo] || {}, days = (p.days || []).slice().sort();
    let streak = 0;
    if (days.length) {
      const d = new Date(); d.setHours(12, 0, 0, 0);
      const f = x => x.toISOString().slice(0, 10), set = new Set(days);
      if (!set.has(f(d))) d.setDate(d.getDate() - 1);
      while (set.has(f(d))) { streak++; d.setDate(d.getDate() - 1); }
    }
    let sig = 'Tu 1.ª clase';
    const m = /n(\d+)-u(\d+)/.exec(p.last || '');
    if (m) sig = `Nivel ${m[1]} · U${m[2]}`;
    else if (modo === 'nino' && p.last) sig = 'Lección ' + String(p.last).replace(/\D+/g, ' ').trim().split(' ').pop();
    return { xp: p.xp || 0, streak, sig, modo };
  }

  let open = false, raf = 0;
  function show() {
    if (open || document.getElementById('spl')) return;
    open = true;
    if (!document.getElementById('splCss')) { const s = document.createElement('style'); s.id = 'splCss'; s.textContent = css; document.head.appendChild(s); }
    const I = info();
    const title = 'Learn English'.split('').map((c, i) => `<span style="animation-delay:${.15 + i * .045}s">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    const title2 = 'paso a paso'.split('').map((c, i) => `<span class="c" style="animation-delay:${.75 + i * .045}s">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    const el = document.createElement('div'); el.id = 'spl'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Bienvenida');
    el.innerHTML = `<canvas></canvas><div class="col">
      <div class="lg"><div style="position:relative"><span class="rng"></span><div class="tile"><span>Aa</span></div></div>Inglés paso a paso</div>
      <h1>${title}<br>${title2}</h1>
      <p class="sub">${I.modo === 'nino' ? 'Tu amigo robot te enseña jugando' : 'Tu maestro robot: clases, ejercicios y juegos'}</p>
      <div class="stage">${ROBOT}<div class="bub"><b></b><small></small></div>
        ${FEATS.map(f => `<div class="chip"><i>${f[0]}</i>${f[1]}</div>`).join('')}</div>
      <div class="card"><div><b>🔥 ${I.streak}</b>${I.streak === 1 ? 'día seguido' : 'días seguidos'}</div><div><b>⭐ ${I.xp}</b>puntos XP</div><div><b>▶ ${I.sig}</b>${I.xp ? 'te toca' : 'te espera'}</div></div>
      <button class="go">¡Empieza aquí! ▶<small>Start learning</small></button>
      <div class="hint">Toca en cualquier parte para entrar</div></div>`;
    document.body.appendChild(el);

    const t0 = performance.now(), Q = s => el.querySelector(s);
    const chips = [...el.querySelectorAll('.chip')], stage = Q('.stage');
    const eq = Q('#sEq'), bars = [];
    for (let i = 0; i < 7; i++) { const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', -36 + i * 11); r.setAttribute('width', 7); r.setAttribute('rx', 3.5); eq.appendChild(r); bars.push(r); }
    const bb = Q('.bub b'), bs = Q('.bub small');

    // fondo: estrellas y partículas
    const cv = Q('canvas'), cx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1;
    const pts = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + .4, s: Math.random() * .3 + .05, p: Math.random() * 6.3 }));
    function size() { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; }
    size(); addEventListener('resize', size);

    const set = (id, a, v) => { const e = Q('#' + id); if (e) e.setAttribute(a, v); };
    function frame(now) {
      const T = Math.max(0, (now - t0) / 1000);
      // fondo
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
      for (const p of pts) { p.y -= p.s * .0016; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
        cx.globalAlpha = .35 + .4 * Math.sin(T * 2 + p.p); cx.fillStyle = '#d6f4ff'; cx.beginPath(); cx.arc(p.x * W, p.y * H, p.r, 0, 6.3); cx.fill(); }
      // rejilla del piso
      cx.globalAlpha = 1; cx.strokeStyle = 'rgba(95,240,255,.18)'; cx.lineWidth = 1; const hy = H * .66;
      for (let i = -12; i <= 12; i++) { cx.beginPath(); cx.moveTo(W / 2 + i * 10, hy); cx.lineTo(W / 2 + i * W * .16, H); cx.stroke(); }
      for (let i = 0; i < 9; i++) { const k = ((i + T * .5) % 9) / 9, y = hy + (H - hy) * k * k; cx.globalAlpha = k; cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); }
      // robot
      const bob = Math.sin(T * 3.2) * 6;
      set('sTop', 'transform', `translate(0 ${bob * .6})`);
      set('sLegs', 'transform', `translate(0 ${Math.max(0, bob) * .15})`);
      set('sHead', 'transform', `rotate(${Math.sin(T * 1.1) * 5} 0 -60)`);
      set('sArmR', 'transform', `rotate(${(T % 6 < 2.6 ? Math.sin(T * 9) * 24 : Math.sin(T * 1.5) * 8) + 8})`);
      set('sArmL', 'transform', `rotate(${12 + Math.sin(T * 3.2) * 6})`);
      const bl = (T % 3.6 > 3.42) ? .12 : 1;
      for (const id of ['sEL', 'sER']) { set(id, 'height', 38 * bl); set(id, 'y', -26 + 19 * (1 - bl)); }
      set('sEyes', 'transform', `translate(${Math.sin(T * .8) * 7} 0)`);
      set('sScanV', 'y', -52 + ((T * 70) % 112));
      set('sOrb', 'opacity', .55 + .45 * Math.abs(Math.sin(T * 2.6)));
      const r1 = 1 + ((T * .6) % 1) * .5; set('sR1', 'transform', `translate(0 214) scale(${r1}) translate(0 -214)`); set('sR1', 'opacity', 1.4 - r1);
      // boca: habla mientras escribe la frase
      const cyc = T % 2.6, talking = cyc < 1.4;
      let d = 'M-30 30'; for (let i = 0; i <= 14; i++) { const a = talking ? Math.sin(i * .9 + T * 18) * Math.sin(i / 14 * Math.PI) * 8 : 0; d += ` L${-30 + i * 4.3} ${30 + a}`; }
      set('sMouth', 'd', talking ? d : 'M-22 26 Q0 42 22 26');
      bars.forEach((r, i) => { const h = 8 + Math.abs(Math.sin(T * 6 + i * 1.3)) * (talking ? 40 : 14); r.setAttribute('height', h); r.setAttribute('y', 72 - h); });
      // globo de diálogo
      const [en, es] = SAY[Math.floor(T / 2.6) % SAY.length], n = Math.min(en.length, Math.floor(cyc * 18));
      bb.textContent = en.slice(0, n); bs.textContent = cyc > 1.2 ? es : '';
      // íconos en órbita alrededor del robot
      const sw = stage.clientWidth, sh = stage.clientHeight, ox = sw / 2, oy = sh * .6, rx = Math.max(60, Math.min(sw / 2 - 78, 200)), ry = Math.min(sh * .3, 120);
      chips.forEach((c, i) => {
        const a = T * .35 + i * Math.PI * 2 / chips.length, s = Math.sin(a), z = (s + 1) / 2;
        const appear = Math.min(1, Math.max(0, (T - .9 - i * .12) / .5));
        c.style.transform = `translate(${ox + Math.cos(a) * rx - c.offsetWidth / 2}px,${oy + s * ry - c.offsetHeight / 2}px) scale(${(.72 + z * .34) * appear})`;
        c.style.opacity = (.45 + z * .55) * appear; c.style.zIndex = s > 0 ? 7 : 3;
      });
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    let ready = false; setTimeout(() => ready = true, 900);
    const close = say => {
      if (!open) return; open = false;
      if (say) try { const u = new SpeechSynthesisUtterance("Let's go!"); u.lang = 'en-US'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
      el.classList.add('out'); setTimeout(() => { cancelAnimationFrame(raf); el.remove(); removeEventListener('resize', size); }, 480);
    };
    Q('.go').onclick = e => { e.stopPropagation(); close(true); };
    el.onclick = () => { if (ready) close(false); };
    setTimeout(() => close(false), 12000);
  }

  window.mostrarBienvenida = show;
  show();
  let hid = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hid = Date.now();
    else if (hid && Date.now() - hid > 10 * 60 * 1000) show();
  });
})();
