/* Fushy playground — pixel pet di kanvas */
(() => {
  const SPRITE = [
    "....AA.....",
    "....AA.....",
    ".....A.....",
    "...KKKKK...",
    "..KRYWCBB..",
    ".KRYWWWCBK.",
    "KKREYCECBKK",
    "KBKEYCECBKK",
    ".KRYWWWCBK.",
    "..KRYWCBK..",
    ".KRYKWKCBK.",
    "..KK.K.KK..",
  ];
  const PAL = { K:"#1a1a21", A:"#1a1a21", E:"#1a1a21", R:"#e8293a", Y:"#f5bd1a", W:"#f7f7f2", C:"#26b8e0", B:"#1f4dd1" };
  const EYE_BG = { 3:"#f5bd1a", 6:"#f7f7f2" };
  const COLS = 11, ROWS = SPRITE.length;
  const CELLS = [];
  SPRITE.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== ".") CELLS.push({ r, c, ch }); }));

  const stage = document.getElementById("stage");
  const cv = document.getElementById("fcv");
  if (!stage || !cv) return;
  const ctx = cv.getContext("2d");
  const label = document.getElementById("actNow");
  const autoBox = document.getElementById("auto");
  let W = 0, H = 0, P = 10, DPR = 1;

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = stage.clientWidth; H = stage.clientHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    P = W < 560 ? 9 : 13;
  }
  resize(); addEventListener("resize", resize);

  const rnd = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeOut = k => 1 - Math.pow(1 - k, 3);

  // ---------- state ----------
  const pet = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, sx: 1, sy: 1, rot: 0, ant: 0,
    eyes: "open", rainbow: 0, alpha: 1, grey: 0, mode: "float", t: 0, dur: 0 };
  let clones = [], bits = [], puffs = [], texts = [];
  let mouse = { x: 0, y: 0, in: false, t: 0 };
  let drag = null, taps = [], lastUser = -99, now = 0, blinkAt = 2;

  const ACTS = {
    muncul:   { name: "Muncul",        start: startIntro },
    melayang: { name: "Melayang",      start: () => setMode("float") },
    lempar:   { name: "Dilempar",      start: startThrow },
    antena:   { name: "Antena muter",  start: () => setMode("antena", 2.2) },
    pelangi:  { name: "Pelangi",       start: () => setMode("pelangi", 2.6) },
    getar:    { name: "Getar",         start: () => setMode("getar", 1.4) },
    nyamperin:{ name: "Nyamperin",     start: () => setMode("nyamperin", 3) },
    ngambek:  { name: "Ngambek",       start: () => setMode("ngambek", 3.2) },
    tidur:    { name: "Tidur",         start: () => setMode("tidur", 4.2) },
    klon:     { name: "Klon ×4",       start: startClone },
    meledak:  { name: "Meledak",       start: startBoom },
  };

  // buttons
  const box = document.getElementById("fbtns");
  Object.entries(ACTS).forEach(([k, a]) => {
    const b = document.createElement("button");
    b.textContent = a.name; b.dataset.k = k;
    b.onclick = () => { lastUser = now; play(k); };
    box.appendChild(b);
  });
  function markBtn(k) { box.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.k === k)); }

  let cur = "melayang";
  function play(k) {
    cur = k; label.textContent = ACTS[k].name.toLowerCase(); markBtn(k);
    pet.rainbow = 0; pet.grey = 0; pet.eyes = "open"; pet.rot = 0; pet.alpha = 1;
    ACTS[k].start();
  }
  function setMode(m, dur = 0) { pet.mode = m; pet.t = 0; pet.dur = dur; }

  // ---------- acts ----------
  function startIntro(x, y) {
    pet.x = x ?? W / 2; pet.y = y ?? H / 2;
    bits = CELLS.map(cell => ({ cell, x: rnd(0, W), y: rnd(0, H), sx: 0, sy: 0 }));
    bits.forEach(b => { b.sx = b.x; b.sy = b.y; });
    setMode("intro", 1.3);
  }
  function startThrow() {
    const a = rnd(0, Math.PI * 2);
    pet.vx = Math.cos(a) * rnd(700, 1000); pet.vy = Math.sin(a) * rnd(700, 1000);
    setMode("lempar", 3);
  }
  function startClone() {
    puff(pet.x, pet.y, 22);
    clones = [0, 1, 2, 3].map(i => ({ x: pet.x, y: pet.y, i }));
    setMode("klon", 4.5);
  }
  function startBoom() {
    const { ox, oy } = origin();
    bits = CELLS.map(cell => {
      const px = ox + cell.c * P, py = oy + cell.r * P;
      const a = Math.atan2(py - pet.y, px - pet.x) + rnd(-.5, .5);
      const sp = rnd(250, 650);
      return { cell, x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200, rot: 0, vr: rnd(-10, 10) };
    });
    puff(pet.x, pet.y, 30, ["#fff", "#f5bd1a", "#e8293a"]);
    setMode("boom", 1.4);
  }
  function puff(x, y, n, colors = ["#ffffff", "#9fb6ff", "#5b8cff"]) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), s = rnd(60, 260);
      puffs.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(.4, .9), t: 0, c: colors[i % colors.length], r: rnd(2, 5) });
    }
  }
  function say(txt, x, y, color = "#cfd3dd") { texts.push({ txt, x, y, t: 0, life: 1.6, color }); }

  // ---------- drawing ----------
  function origin(x = pet.x, y = pet.y) { return { ox: x - COLS * P / 2, oy: y - ROWS * P / 2 }; }
  function cellColor(cell, eyes, rainbow, grey, t) {
    let col = PAL[cell.ch];
    if (cell.ch === "E" && eyes !== "open") col = cell.r === 6 ? EYE_BG[cell.c] : PAL.K;
    if (rainbow && !"KAE".includes(cell.ch)) col = `hsl(${(cell.c * 32 + cell.r * 10 + t * 360) % 360},90%,60%)`;
    if (grey && !"KAE".includes(cell.ch)) col = `color-mix(in srgb, ${col} ${100 - grey * 70}%, #7a7f8c)`;
    return col;
  }
  function drawPet(x, y, o = {}) {
    const sx = o.sx ?? pet.sx, sy = o.sy ?? pet.sy, rot = o.rot ?? pet.rot, ant = o.ant ?? pet.ant;
    const eyes = o.eyes ?? pet.eyes, rainbow = o.rainbow ?? pet.rainbow, grey = o.grey ?? pet.grey;
    ctx.save();
    ctx.globalAlpha = o.alpha ?? pet.alpha;
    // bayangan di lantai
    ctx.fillStyle = "rgba(0,0,0,.35)";
    const gy = Math.min(H - 24, y + ROWS * P * .5 + 30);
    const dist = Math.max(0, gy - y);
    ctx.beginPath(); ctx.ellipse(x, gy, Math.max(10, 46 - dist * .08), 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy);
    const ox = -COLS * P / 2, oy = -ROWS * P / 2;
    const pvx = ox + 5.5 * P, pvy = oy + 3 * P;
    for (const cell of CELLS) {
      ctx.fillStyle = cellColor(cell, eyes, rainbow, grey, now);
      if (cell.ch === "A") {
        ctx.save(); ctx.translate(pvx, pvy); ctx.rotate(ant);
        ctx.fillRect(ox + cell.c * P - pvx, oy + cell.r * P - pvy, P + .5, P + .5);
        ctx.restore();
      } else ctx.fillRect(ox + cell.c * P, oy + cell.r * P, P + .5, P + .5);
    }
    if (eyes === "x") { // mata >< pas getar
      ctx.strokeStyle = PAL.K; ctx.lineWidth = 2;
      [[3, 6], [6, 6]].forEach(([c, r]) => {
        const cx = ox + c * P + P / 2, cy = oy + r * P + P;
        ctx.beginPath(); ctx.moveTo(cx - 4, cy - 5); ctx.lineTo(cx + 4, cy + 5); ctx.moveTo(cx + 4, cy - 5); ctx.lineTo(cx - 4, cy + 5); ctx.stroke();
      });
    }
    ctx.restore();
  }

  // ---------- update ----------
  function update(dt) {
    pet.t += dt;
    const k = pet.dur ? Math.min(1, pet.t / pet.dur) : 0;
    const bob = Math.sin(now * 2.4) * 8;
    // kedip natural
    if (now > blinkAt && pet.eyes === "open" && !["tidur", "getar"].includes(pet.mode)) { pet.eyes = "shut"; setTimeout(() => { if (pet.eyes === "shut" && pet.mode !== "tidur") pet.eyes = "open"; }, 140); blinkAt = now + rnd(2, 5); }
    pet.sx = lerp(pet.sx, 1, .15); pet.sy = lerp(pet.sy, 1, .15);
    pet.ant = lerp(pet.ant, Math.sin(now * 3) * .15, .1);

    if (drag) { return; }

    switch (pet.mode) {
      case "intro":
        if (k >= 1) { bits = []; puff(pet.x, pet.y, 16); setMode("float"); }
        break;
      case "float":
      case "nyamperin": {
        if (pet.mode === "float" && (!pet.tx || Math.hypot(pet.tx - pet.x, pet.ty - pet.y) < 20 || Math.random() < .004)) {
          pet.tx = rnd(90, W - 90); pet.ty = rnd(110, H - 110);
        }
        if (pet.mode === "nyamperin") {
          const tx = mouse.in ? mouse.x : W * (.5 + .35 * Math.cos(now * 1.3));
          const ty = mouse.in ? mouse.y - 70 : H * (.5 + .25 * Math.sin(now * 2.6));
          pet.tx = tx; pet.ty = ty;
          if (k >= 1) setMode("float");
        }
        const sp = pet.mode === "nyamperin" ? 5 : 1.2;
        pet.vx = lerp(pet.vx, (pet.tx - pet.x) * sp, .04); pet.vy = lerp(pet.vy, (pet.ty - pet.y) * sp, .04);
        pet.x += pet.vx * dt; pet.y += pet.vy * dt + Math.cos(now * 2.4) * .35;
        pet.rot = lerp(pet.rot, pet.vx * .0006, .1);
        break;
      }
      case "antena":
        pet.ant = now * 14; pet.y += Math.cos(now * 2.4) * .35;
        if (k >= 1) { pet.ant = 0; setMode("float"); }
        break;
      case "pelangi":
        pet.rainbow = 1; pet.sx = 1 + Math.sin(now * 12) * .05; pet.sy = 1 - Math.sin(now * 12) * .05;
        if (Math.random() < .3) puff(pet.x + rnd(-50, 50), pet.y + rnd(-60, 60), 1, [`hsl(${rnd(0, 360)},90%,65%)`]);
        if (k >= 1) { pet.rainbow = 0; setMode("float"); }
        break;
      case "getar":
        pet.eyes = "x"; pet.x += rnd(-3, 3); pet.y += rnd(-3, 3); pet.ant = Math.sin(now * 40) * .6;
        if (k >= 1) { pet.eyes = "open"; setMode("float"); }
        break;
      case "lempar":
        pet.x += pet.vx * dt; pet.y += pet.vy * dt; pet.rot += pet.vx * dt * .004;
        pet.vx *= .992; pet.vy *= .992;
        bounce();
        if (k >= 1 || Math.hypot(pet.vx, pet.vy) < 40) { pet.rot = 0; setMode("float"); }
        break;
      case "ngambek": {
        pet.grey = Math.min(1, pet.grey + dt * 2);
        pet.tx = W - 110; pet.ty = H - 110;
        pet.x = lerp(pet.x, pet.tx, .05); pet.y = lerp(pet.y, pet.ty, .05);
        pet.rot = lerp(pet.rot, -.25, .1); pet.sy = .92; pet.ant = -.5;
        if (pet.t > .6 && pet.t - dt <= .6) say("hmph!", pet.x - 30, pet.y - 80, "#ff8a8a");
        if (k >= 1) { pet.grey = 0; pet.rot = 0; say("...oke deh", pet.x - 30, pet.y - 80, "#9fb6ff"); setMode("float"); }
        break;
      }
      case "tidur":
        pet.eyes = "shut";
        pet.y = lerp(pet.y, H - 90, .04); pet.x = lerp(pet.x, W / 2, .03);
        pet.sy = 1 - Math.sin(now * 2) * .04; pet.sx = 1 + Math.sin(now * 2) * .04; pet.rot = lerp(pet.rot, .12, .05);
        if (Math.floor(pet.t / .9) !== Math.floor((pet.t - dt) / .9)) say("z", pet.x + 40 + rnd(-6, 6), pet.y - 60, "#9fb6ff");
        if (k >= 1) { pet.eyes = "open"; pet.rot = 0; pet.vy = -300; setMode("float"); say("!", pet.x, pet.y - 80, "#fecf5e"); }
        break;
      case "klon": {
        // kereta-keretaan muter
        const R = Math.min(W, H) * .3;
        clones.forEach((c, i) => {
          const a = now * 1.6 - i * .55;
          const tx = W / 2 + Math.cos(a) * R * 1.4, ty = H / 2 + Math.sin(a) * R * .8;
          c.x = lerp(c.x, tx, .08); c.y = lerp(c.y, ty, .08);
        });
        pet.x = clones[0].x; pet.y = clones[0].y;
        if (k >= 1) { clones.forEach(c => puff(c.x, c.y, 10)); clones = []; setMode("float"); }
        break;
      }
      case "boom":
        bits.forEach(b => { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; });
        if (k >= 1) startIntro(rnd(120, W - 120), rnd(130, H - 130));
        break;
    }
    if (!["lempar", "boom", "intro"].includes(pet.mode)) clamp();
  }
  function bounce() {
    const mx = COLS * P / 2 + 6, my = ROWS * P / 2 + 6;
    if (pet.x < mx) { pet.x = mx; pet.vx = Math.abs(pet.vx) * .8; squish("x"); }
    if (pet.x > W - mx) { pet.x = W - mx; pet.vx = -Math.abs(pet.vx) * .8; squish("x"); }
    if (pet.y < my) { pet.y = my; pet.vy = Math.abs(pet.vy) * .8; squish("y"); }
    if (pet.y > H - my) { pet.y = H - my; pet.vy = -Math.abs(pet.vy) * .8; squish("y"); }
  }
  function squish(ax) { if (ax === "x") { pet.sx = .7; pet.sy = 1.2; } else { pet.sx = 1.25; pet.sy = .7; } puff(pet.x, pet.y, 5); }
  function clamp() {
    const mx = COLS * P / 2 + 6, my = ROWS * P / 2 + 6;
    pet.x = Math.max(mx, Math.min(W - mx, pet.x)); pet.y = Math.max(my, Math.min(H - my, pet.y));
  }

  // ---------- render ----------
  function render(dt) {
    ctx.clearRect(0, 0, W, H);
    if (pet.mode === "intro") {
      const k = easeOut(Math.min(1, pet.t / pet.dur));
      const { ox, oy } = origin();
      bits.forEach(b => {
        ctx.fillStyle = PAL[b.cell.ch];
        ctx.fillRect(lerp(b.sx, ox + b.cell.c * P, k), lerp(b.sy, oy + b.cell.r * P, k), P + .5, P + .5);
      });
    } else if (pet.mode === "boom") {
      const a = 1 - Math.min(1, pet.t / pet.dur);
      ctx.globalAlpha = a;
      bits.forEach(b => {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        ctx.fillStyle = PAL[b.cell.ch]; ctx.fillRect(-P / 2, -P / 2, P, P); ctx.restore();
      });
      ctx.globalAlpha = 1;
    } else if (pet.mode === "klon") {
      clones.slice().reverse().forEach(c => drawPet(c.x, c.y, { rot: Math.sin(now * 6 + c.i) * .12, ant: Math.sin(now * 8 + c.i * 1.3) * .5 }));
    } else drawPet(pet.x, pet.y);

    // puffs
    puffs = puffs.filter(p => (p.t += dt) < p.life);
    puffs.forEach(p => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94;
      ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.c;
      ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    });
    ctx.globalAlpha = 1;
    // teks melayang
    texts = texts.filter(t => (t.t += dt) < t.life);
    texts.forEach(t => {
      ctx.globalAlpha = 1 - t.t / t.life; ctx.fillStyle = t.color;
      ctx.font = `700 ${t.txt.length === 1 ? 22 : 16}px ui-monospace,Menlo,monospace`;
      ctx.fillText(t.txt, t.x + t.t * 10, t.y - t.t * 30);
    });
    ctx.globalAlpha = 1;
  }

  // ---------- auto pilot ----------
  const AUTO = ["pelangi", "antena", "lempar", "nyamperin", "getar", "ngambek", "tidur", "klon", "meledak", "melayang", "melayang"];
  let nextAuto = 3, lastAuto = "";
  function autopilot() {
    if (!autoBox.checked || drag || now - lastUser < 6) return;
    if (pet.mode !== "float" || now < nextAuto) return;
    let k; do { k = AUTO[Math.floor(Math.random() * AUTO.length)]; } while (k === lastAuto);
    lastAuto = k; play(k); nextAuto = now + rnd(4, 6.5);
  }

  // ---------- input ----------
  function pos(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function onPet(p) { return Math.abs(p.x - pet.x) < COLS * P / 2 + 8 && Math.abs(p.y - pet.y) < ROWS * P / 2 + 8; }
  cv.addEventListener("pointerdown", e => {
    const p = pos(e); lastUser = now;
    if (!onPet(p) || ["boom", "intro", "klon"].includes(pet.mode)) return;
    taps = taps.filter(t => now - t < 2); taps.push(now);
    if (taps.length >= 5) { taps = []; play("meledak"); return; }
    drag = { dx: pet.x - p.x, dy: pet.y - p.y, hist: [{ ...p, t: now }] };
    cv.setPointerCapture(e.pointerId); stage.style.cursor = "grabbing";
    pet.eyes = "x"; label.textContent = "dipegang"; markBtn("");
  });
  cv.addEventListener("pointermove", e => {
    const p = pos(e); mouse = { ...p, in: true, t: now };
    if (!drag) { stage.style.cursor = onPet(p) ? "grab" : "default"; return; }
    pet.x = p.x + drag.dx; pet.y = p.y + drag.dy; pet.rot = Math.sin(now * 20) * .1;
    drag.hist.push({ ...p, t: now }); if (drag.hist.length > 6) drag.hist.shift();
  });
  const release = () => {
    if (!drag) return;
    const h = drag.hist, a = h[0], b = h[h.length - 1], d = Math.max(.016, b.t - a.t);
    drag = null; stage.style.cursor = "grab"; pet.eyes = "open"; lastUser = now;
    pet.vx = (b.x - a.x) / d; pet.vy = (b.y - a.y) / d;
    if (Math.hypot(pet.vx, pet.vy) > 200) { cur = "lempar"; label.textContent = "dilempar"; markBtn("lempar"); setMode("lempar", 3); }
    else { pet.rot = 0; play("melayang"); }
  };
  cv.addEventListener("pointerup", release);
  cv.addEventListener("pointercancel", release);
  cv.addEventListener("pointerleave", () => { mouse.in = false; });

  // ---------- loop (jalan cuma pas keliatan) ----------
  let visible = false, last = 0, started = false;
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !started) { started = true; resize(); play("muncul"); }
  }, { threshold: .2 }).observe(stage);
  function loop(ts) {
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (visible) { now += dt; update(dt); autopilot(); render(dt); }
    requestAnimationFrame(loop);
  }
  pet.x = W / 2; pet.y = H / 2;
  requestAnimationFrame(loop);
})();
