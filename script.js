/* =====================================================================
   Birthday card: behaviour
   Sections: helpers · content · sky · effects (fx canvas) · music ·
             cover · letters · party · balloons · navigation · start
   ===================================================================== */
(() => {
  "use strict";

  /* ------------------------------------------------------------ helpers */
  const DEFAULTS = {
    name: "Divya",
    age: 24,
    date: "31st December 2026",
    note1: "",
    note2: "",
    finalMessage: "Happy birthday! 💖",
    signOff: "With love,",
    senderName: "",
    musicFile: "assets/dilruba-dilnasheen-koshalworldcom_Zbo4S8fe.mp3",
    musicVolume: 0.7,
  };
  const CFG = Object.assign({}, DEFAULTS, window.BIRTHDAY_CONFIG || {});
  CFG.age = Math.max(0, parseInt(CFG.age, 10) || 0);
  CFG.musicVolume = Math.min(1, Math.max(0, Number(CFG.musicVolume)));
  if (Number.isNaN(CFG.musicVolume)) CFG.musicVolume = DEFAULTS.musicVolume;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  const mqRM = window.matchMedia("(prefers-reduced-motion: reduce)");
  let RM = mqRM.matches;
  if (mqRM.addEventListener) mqRM.addEventListener("change", (e) => (RM = e.matches));

  const els = {
    body: document.body,
    stage: $("#stage"),
    cover: $("#cover"),
    card: $("#card"),
    scaler: $("#cardScaler"),
    seal: $("#seal"),
    openBtn: $("#openBtn"),
    letters: $("#letters"),
    page1: $("#page1"),
    page2: $("#page2"),
    note1: $("#note1"),
    note2: $("#note2"),
    signature: $("#signature"),
    party: $("#party"),
    partyScroll: $("#partyScroll"),
    ageWrap: $("#ageWrap"),
    ageNum: $("#ageNum"),
    cake: $("#cake"),
    cakeHint: $("#cakeHint"),
    wish: $("#wish"),
    replayBtn: $("#replayBtn"),
    finale: $("#finale"),
    finaleClose: $("#finaleClose"),
    finaleReplay: $("#finaleReplay"),
    nav: $("#nav"),
    prevBtn: $("#prevBtn"),
    nextBtn: $("#nextBtn"),
    nextLabel: $("#nextLabel"),
    dots: $$(".dot"),
    muteBtn: $("#muteBtn"),
  };

  const state = {
    page: 0,          // 0 cover · 1 note one · 2 note two · 3 party
    busy: false,      // true while a page is turning
    btnReady: false,  // the open button has appeared
    cakeBlown: false,
  };

  /* ------------------------------------------------------------ content */
  const PALETTE = ["#ff7aa2", "#ffc857", "#b59cff", "#7fd8c0", "#8cc8ff", "#ffa07a", "#ff9ed8"];

  function buildNote(el, text) {
    el.textContent = "";
    el.classList.remove("show");
    String(text || "").replace(/\r/g, "").split("\n").forEach((line) => {
      if (!line.trim()) {
        const gap = document.createElement("div");
        gap.className = "gap";
        el.appendChild(gap);
        return;
      }
      const p = document.createElement("p");
      line.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          p.appendChild(document.createTextNode(" "));
        } else {
          const w = document.createElement("span");
          w.className = "w";
          w.textContent = part;
          p.appendChild(w);
        }
      });
      el.appendChild(p);
    });
  }

  /* Shows the note line by line: words that share a line fade in together. */
  function revealNote(el, after) {
    if (el.dataset.revealed) return;
    el.dataset.revealed = "1";
    const words = $$(".w", el);
    // group words into visual lines
    const lineOf = [];
    let line = -1;
    let lastTop = null;
    words.forEach((w) => {
      const top = w.offsetTop;
      if (lastTop === null || Math.abs(top - lastTop) > 4) {
        line++;
        lastTop = top;
      }
      lineOf.push(line);
    });
    const lines = line + 1;
    // long notes write a little faster, so the whole note appears within ~8 seconds
    const step = Math.min(0.42, 8 / Math.max(lines, 1));
    let prevLine = -1;
    let wordInLine = 0;
    words.forEach((w, i) => {
      if (lineOf[i] !== prevLine) { prevLine = lineOf[i]; wordInLine = 0; }
      const delay = RM ? lineOf[i] * 0.05 : 0.15 + lineOf[i] * step + wordInLine * 0.03;
      w.style.transitionDelay = delay.toFixed(2) + "s";
      wordInLine++;
    });
    requestAnimationFrame(() => el.classList.add("show"));
    const total = RM ? 300 : (0.15 + lines * step) * 1000 + 300;
    // show the scroll cue early (once the first lines are visible); run 'after' when writing is done
    setTimeout(() => updateMoreCue(el.closest(".paper")), Math.min(total, 1800));
    if (after) setTimeout(after, total);
  }

  /* "more ⌄" cue at the bottom of a letter whose text continues below */
  function updateMoreCue(paper) {
    if (!paper) return;
    const sc = paper.querySelector(".paper-scroll");
    // ignore the empty bottom padding: only show the cue when real text is hidden
    const pad = parseFloat(getComputedStyle(sc).paddingBottom) || 0;
    paper.classList.toggle("has-more", sc.scrollHeight - sc.scrollTop - sc.clientHeight > pad + 8);
  }
  function setupMoreCues() {
    $$(".paper").forEach((paper) => {
      const cue = document.createElement("span");
      cue.className = "more-cue";
      cue.setAttribute("aria-hidden", "true");
      cue.textContent = "more ⌄";
      paper.appendChild(cue);
      paper.querySelector(".paper-scroll").addEventListener("scroll", () => updateMoreCue(paper), { passive: true });
    });
  }

  function buildBuntingRow(row, text) {
    const chars = Array.from(text.toUpperCase());
    const n = Math.max(chars.length, 1);
    row.style.setProperty("--n", n);
    row.innerHTML =
      '<svg class="bunting-string" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M0,2 Q50,22 100,2"/></svg>';
    let colour = 0;
    chars.forEach((ch, i) => {
      if (ch.trim() === "") return;
      // flags hang on the same curve as the string (quadratic, sag in the middle)
      const u = (i + 0.5) / n;
      const su = (u * 100 + 2) / 104; // string is 104% wide and starts at -2%
      const y = (2 + 40 * su * (1 - su)) / 20;
      const flag = document.createElement("span");
      flag.className = "flag";
      flag.style.left = (u * 100).toFixed(2) + "%";
      flag.style.setProperty("--y", y.toFixed(3));
      flag.style.setProperty("--c", PALETTE[colour++ % PALETTE.length]);
      flag.style.setProperty("--d", (-Math.random() * 2.8).toFixed(2) + "s");
      const inner = document.createElement("i");
      inner.textContent = ch;
      flag.appendChild(inner);
      row.appendChild(flag);
    });
    row.setAttribute("aria-label", text);
  }

  const STICKERS = [
    // emoji, left %, top %, rotation
    ["🎂", 3, 17, -8], ["🎁", 86, 19, 10],
    ["🧸", 2, 34, 6], ["⭐", 87, 36, -12],
    ["🌸", 4, 51, -4], ["🦋", 86, 53, 8],
    ["🥳", 2, 67, 10], ["💖", 87, 69, -6],
    ["🍰", 5, 82, -10], ["🎈", 85, 83, 6],
  ];

  function buildStickers() {
    const box = $("#stickers");
    box.textContent = "";
    STICKERS.forEach(([emoji, x, y, r], i) => {
      const s = document.createElement("span");
      s.className = "sticker";
      s.textContent = emoji;
      s.style.left = x + "%";
      s.style.top = y + "%";
      s.style.setProperty("--r", r + "deg");
      s.style.setProperty("--d", (0.9 + i * 0.12).toFixed(2) + "s");
      s.style.setProperty("--wd", rand(1.4, 2.4).toFixed(2) + "s");
      box.appendChild(s);
    });
  }

  function fillContent() {
    const name = String(CFG.name || "").trim() || "You";
    document.title = "For " + name + " 💌";
    $$("[data-name]").forEach((el) => (el.textContent = name));
    $$("[data-initial]").forEach((el) => (el.textContent = name.charAt(0).toUpperCase()));
    $$("[data-sender]").forEach((el) => (el.textContent = CFG.senderName));
    $$("[data-signoff]").forEach((el) => (el.textContent = CFG.signOff));
    $$("[data-final]").forEach((el) => (el.textContent = CFG.finalMessage));
    if (!String(CFG.senderName).trim()) {
      $$(".finale-from, .wish-from").forEach((el) => el.remove());
      $(".sig-name").remove();
    }
    $("#dateText").textContent = CFG.date;
    $("#ageLine").textContent = "You are " + CFG.age + " years old now! 🎉";
    els.ageNum.setAttribute("aria-label", String(CFG.age));
    buildNote(els.note1, CFG.note1);
    buildNote(els.note2, CFG.note2);
    buildBuntingRow($("#bunting1"), "Happy Birthday");
    buildBuntingRow($("#bunting2"), name);
    buildStickers();
  }

  /* ---------------------------------------------------------------- sky */
  const Sky = (() => {
    const c = $("#sky");
    const x = c.getContext("2d");
    let w = 0, h = 0, stars = [], glows = [], shoot = null, nextShoot = 0;
    let raf = 0, running = false;

    function sprite(r, g, b) {
      const s = document.createElement("canvas");
      s.width = s.height = 64;
      const sx = s.getContext("2d");
      const gr = sx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
      gr.addColorStop(0.25, `rgba(${r},${g},${b},.45)`);
      gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      sx.fillStyle = gr;
      sx.fillRect(0, 0, 64, 64);
      return s;
    }
    const roseGlow = sprite(255, 190, 210);
    const goldGlow = sprite(255, 220, 150);

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(150, Math.round((w * h) / 6000));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() < 0.12 ? rand(1.1, 1.7) : rand(0.35, 1),
        p: rand(0, Math.PI * 2),
        s: rand(0.6, 2.2),
        b: rand(0.35, 0.95),
        gold: Math.random() < 0.15,
      }));
      const gn = w < 600 ? 10 : 16;
      glows = Array.from({ length: gn }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: rand(12, 34),
        vx: rand(-0.12, 0.12),
        vy: rand(-0.28, -0.06),
        p: rand(0, Math.PI * 2),
        img: Math.random() < 0.55 ? roseGlow : goldGlow,
      }));
      draw(performance.now(), 0);
    }

    function draw(t, dt) {
      const time = t / 1000;
      x.clearRect(0, 0, w, h);
      for (const s of stars) {
        const a = RM ? s.b : s.b * (0.55 + 0.45 * Math.sin(time * s.s + s.p));
        x.globalAlpha = Math.max(0.05, a);
        x.fillStyle = s.gold ? "#ffe2a8" : "#fff";
        x.beginPath();
        x.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        x.fill();
      }
      x.globalCompositeOperation = "lighter";
      for (const g of glows) {
        if (!RM && dt) {
          g.x += g.vx * dt + Math.sin(time * 0.3 + g.p) * 0.08 * dt;
          g.y += g.vy * dt;
          if (g.y < -50) { g.y = h + 40; g.x = Math.random() * w; }
          if (g.x < -50) g.x = w + 40;
          if (g.x > w + 50) g.x = -40;
        }
        x.globalAlpha = 0.35 + 0.25 * Math.sin(time * 0.8 + g.p);
        const d = g.r * 2;
        x.drawImage(g.img, g.x - g.r, g.y - g.r, d, d);
      }
      if (!RM && dt) {
        if (!shoot && t > nextShoot) {
          shoot = { x: rand(w * 0.2, w), y: rand(0, h * 0.35), life: 0 };
          nextShoot = t + rand(7000, 14000);
        }
        if (shoot) {
          shoot.life += dt;
          const k = shoot.life / 50;
          const sx = shoot.x - k * w * 0.45;
          const sy = shoot.y + k * w * 0.22;
          const gr = x.createLinearGradient(sx, sy, sx + 70, sy - 34);
          gr.addColorStop(0, "rgba(255,255,255,.9)");
          gr.addColorStop(1, "rgba(255,255,255,0)");
          x.globalAlpha = Math.sin(Math.min(1, k) * Math.PI);
          x.strokeStyle = gr;
          x.lineWidth = 1.6;
          x.beginPath();
          x.moveTo(sx, sy);
          x.lineTo(sx + 70, sy - 34);
          x.stroke();
          if (k >= 1) shoot = null;
        }
      }
      x.globalCompositeOperation = "source-over";
      x.globalAlpha = 1;
    }

    let last = 0;
    function loop(t) {
      const dt = last ? Math.min(t - last, 50) / 16.67 : 1;
      last = t;
      draw(t, dt);
      raf = running ? requestAnimationFrame(loop) : 0;
    }

    return {
      resize,
      start() {
        if (running) return;
        running = true;
        if (RM) { draw(performance.now(), 0); return; }
        last = 0;
        nextShoot = performance.now() + 4000;
        raf = requestAnimationFrame(loop);
      },
      stop() {
        running = false;
        cancelAnimationFrame(raf);
        raf = 0;
      },
    };
  })();

  /* ---------------------------------------------------- effects (fx canvas) */
  const FX = (() => {
    const c = $("#fx");
    const x = c.getContext("2d");
    let w = 0, h = 0, raf = 0, last = 0;
    const parts = [];
    const sprites = {};
    const MAX = () => (RM ? 140 : 420);

    function glowSprite(color) {
      if (sprites[color]) return sprites[color];
      const s = document.createElement("canvas");
      s.width = s.height = 32;
      const sx = s.getContext("2d");
      const gr = sx.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, "#fff");
      gr.addColorStop(0.22, color);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      sx.fillStyle = gr;
      sx.fillRect(0, 0, 32, 32);
      return (sprites[color] = s);
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function add(p) {
      if (parts.length >= MAX()) return false;
      parts.push(p);
      if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
      return true;
    }

    function confetti(x0, y0, vx, vy, color) {
      add({
        kind: "confetti", x: x0, y: y0, vx, vy,
        w: rand(6, 10), h: rand(4, 7),
        rot: rand(0, 6.28), vr: rand(-0.2, 0.2),
        flip: rand(0, 6.28), vf: rand(0.08, 0.2),
        color: color || pick(PALETTE),
        life: 0, max: rand(220, 320), g: 0.2, drag: 0.985,
      });
    }

    function spark(x0, y0, vx, vy, color, size, max, g) {
      return add({
        kind: "spark", x: x0, y: y0, vx, vy, color,
        size: size || rand(1.6, 2.8), life: 0, max: max || rand(50, 85),
        g: g == null ? 0.05 : g, drag: 0.975, twinkle: Math.random() < 0.4, glow: Math.random() < 0.3,
      });
    }

    function star(x0, y0, vx, vy, color, size) {
      add({
        kind: "star", x: x0, y: y0, vx, vy, color, size,
        rot: rand(0, 6.28), vr: rand(-0.15, 0.15), life: 0, max: rand(45, 75), g: 0.04, drag: 0.95,
      });
    }

    function loop(t) {
      const dt = last ? Math.min(t - last, 48) / 16.67 : 1;
      last = t;
      x.clearRect(0, 0, w, h);
      const rockets = [];

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        if (p.kind === "rocket") {
          p.vy += p.g * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (Math.random() < 0.7) spark(p.x, p.y + 4, rand(-0.3, 0.3), rand(0.5, 1.4), "#ffe2a8", 1.4, 22, 0.02);
          if (p.vy >= -1.2 || p.y <= p.ty) {
            parts.splice(i, 1);
            rockets.push(p);
          }
          continue;
        }
        p.vx *= Math.pow(p.drag, dt);
        p.vy = p.vy * Math.pow(p.drag, dt) + p.g * dt;
        if (p.kind === "confetti") {
          if (p.vy > 3.2) p.vy = 3.2;
          p.x += (p.vx + Math.sin(p.life * 0.08 + p.flip) * 0.5) * dt;
          p.flip += p.vf * dt;
          p.rot += p.vr * dt;
        } else {
          p.x += p.vx * dt;
          if (p.kind === "star") p.rot += p.vr * dt;
        }
        p.y += p.vy * dt;
        if (p.life > p.max || p.y > h + 40 || p.x < -60 || p.x > w + 60) parts.splice(i, 1);
      }
      rockets.forEach(explode);

      // confetti first (normal blending), then glowing sparks (additive)
      for (const p of parts) {
        if (p.kind !== "confetti") continue;
        const fade = p.max - p.life < 40 ? Math.max(0, (p.max - p.life) / 40) : 1;
        x.globalAlpha = fade;
        x.save();
        x.translate(p.x, p.y);
        x.rotate(p.rot);
        x.scale(1, Math.cos(p.flip));
        x.fillStyle = p.color;
        x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        x.restore();
      }
      x.globalCompositeOperation = "lighter";
      x.lineCap = "round";
      for (const p of parts) {
        if (p.kind === "confetti") continue;
        let a = 1 - p.life / p.max;
        if (a <= 0) continue;
        if (p.twinkle) a *= 0.6 + 0.4 * Math.sin(p.life * 0.9);
        x.globalAlpha = a;
        if (p.kind === "star") {
          drawStar(p.x, p.y, p.size * (0.6 + a * 0.4), p.rot, p.color);
        } else if (p.kind === "rocket") {
          x.drawImage(glowSprite("#ffe2a8"), p.x - 8, p.y - 8, 16, 16);
        } else {
          // a short streak along the direction of travel, with a soft glow at the head
          x.strokeStyle = p.color;
          x.lineWidth = p.size * (0.5 + a * 0.5);
          x.beginPath();
          x.moveTo(p.x - p.vx * 3, p.y - p.vy * 3);
          x.lineTo(p.x, p.y);
          x.stroke();
          if (p.glow) {
            const s = p.size * 5 * a;
            x.drawImage(glowSprite(p.color), p.x - s / 2, p.y - s / 2, s, s);
          }
        }
      }
      x.globalCompositeOperation = "source-over";
      x.globalAlpha = 1;

      if (parts.length) raf = requestAnimationFrame(loop);
      else { raf = 0; x.clearRect(0, 0, w, h); }
    }

    function drawStar(px, py, r, rot, color) {
      x.save();
      x.translate(px, py);
      x.rotate(rot);
      x.fillStyle = color;
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 === 0 ? r : r * 0.32;
        const a = (i * Math.PI) / 4;
        x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      x.closePath();
      x.fill();
      x.restore();
    }

    function explode(p) {
      const n = RM ? 24 : rand(46, 62) | 0;
      const color = p.color;
      const alt = pick(["#fff4d6", "#ffd1dc", color]);
      const ring = Math.random() < 0.35;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
        const sp = ring ? rand(3.6, 4.2) : rand(1.2, 4.6);
        spark(p.x, p.y, Math.cos(a) * sp, Math.sin(a) * sp, i % 3 ? color : alt, rand(1.8, 2.8), rand(55, 90), 0.045);
      }
      Music.boom();
    }

    return {
      resize,
      clear() {
        parts.length = 0;
        x.clearRect(0, 0, w, h);
      },
      /* fade out fireworks quickly (confetti keeps falling) */
      calm() {
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          if (p.kind === "rocket") parts.splice(i, 1);
          else if (p.kind !== "confetti") p.max = Math.min(p.max, p.life + 14);
        }
      },
      sparkle(cx, cy, count) {
        const n = RM ? 10 : count || 34;
        const colors = ["#f7e3b0", "#eccb82", "#ffd9e3", "#fff"];
        for (let i = 0; i < n; i++) {
          const a = rand(0, Math.PI * 2);
          const sp = rand(1.5, 6);
          if (i % 2) star(cx, cy, Math.cos(a) * sp, Math.sin(a) * sp - 1, pick(colors), rand(4, 8));
          else spark(cx, cy, Math.cos(a) * sp, Math.sin(a) * sp - 1, pick(colors), rand(1.4, 2.4), rand(40, 70), 0.03);
        }
      },
      cannon(side) {
        const n = RM ? 18 : 70;
        const fromLeft = side === "left";
        const x0 = fromLeft ? 20 : w - 20;
        const y0 = h - 110;
        const power = Math.sqrt(Math.max(h, 420) / 800);
        for (let i = 0; i < n; i++) {
          const deg = fromLeft ? rand(-80, -40) : rand(-140, -100);
          const a = (deg * Math.PI) / 180;
          const sp = rand(10, 18) * power;
          confetti(x0, y0, Math.cos(a) * sp, Math.sin(a) * sp);
        }
      },
      pop(cx, cy, color) {
        const n = RM ? 8 : 20;
        for (let i = 0; i < n; i++) {
          const a = rand(0, Math.PI * 2);
          const sp = rand(2, 6);
          confetti(cx, cy, Math.cos(a) * sp, Math.sin(a) * sp - 2, i % 2 ? color : pick(PALETTE));
        }
      },
      firework() {
        const tx = rand(w * 0.15, w * 0.85);
        const ty = rand(h * 0.12, h * 0.42);
        const g = 0.14;
        add({
          kind: "rocket", x: tx + rand(-30, 30), y: h + 10, vx: rand(-0.4, 0.4),
          vy: -Math.sqrt(2 * g * (h + 10 - ty)), g, ty, life: 0, max: 999,
          color: pick(["#ff7aa2", "#ffc857", "#b59cff", "#7fd8c0", "#8cc8ff", "#ff9ed8", "#ffe08a"]),
        });
      },
    };
  })();

  /* -------------------------------------------------------------- music */
  const Music = (() => {
    const el = new Audio();
    el.loop = true;
    el.preload = "auto";
    let fileOk = null;          // null = unknown yet, true = can play, false = failed
    let ctx = null, master = null, musicGain = null, sfxGain = null, synthBus = null;
    let source = null;
    let mode = null;            // "file" | "synth"
    let started = false;
    let muted = false;
    let synthTimer = 0, loopStart = 0, evIndex = 0;
    let stallTimer = 0;

    if (CFG.musicFile) {
      el.src = CFG.musicFile;
      el.addEventListener("error", () => {
        fileOk = false;
        if (started && mode === "file") playSynth();
      });
      el.addEventListener("canplay", () => { if (fileOk === null) fileOk = true; });
      el.addEventListener("playing", () => {
        fileOk = true;
        clearTimeout(stallTimer);
        if (!started) { el.pause(); return; }
        if (mode === "synth") {
          // the song finished loading after the fallback began: switch to the real song
          stopSynth();
          mode = "file";
          fadeIn();
        }
      });
    } else {
      fileOk = false;
    }

    function ensureContext() {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 1;
        master.connect(ctx.destination);
        musicGain = ctx.createGain();
        musicGain.gain.value = 0;
        musicGain.connect(master);
        sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.9;
        sfxGain.connect(master);

        // music-box bus with a soft echo
        synthBus = ctx.createGain();
        synthBus.gain.value = 0.9;
        const delay = ctx.createDelay(1);
        delay.delayTime.value = 0.27;
        const fb = ctx.createGain();
        fb.gain.value = 0.28;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 2600;
        const wet = ctx.createGain();
        wet.gain.value = 0.32;
        synthBus.connect(musicGain);
        synthBus.connect(delay);
        delay.connect(lp);
        lp.connect(fb);
        fb.connect(delay);
        lp.connect(wet);
        wet.connect(musicGain);
      } catch (e) {
        ctx = null;
      }
    }

    function targetVolume() { return CFG.musicVolume; }

    function fadeIn() {
      if (ctx && musicGain) {
        const t = ctx.currentTime;
        musicGain.gain.cancelScheduledValues(t);
        musicGain.gain.setValueAtTime(Math.max(musicGain.gain.value, 0.0001), t);
        musicGain.gain.linearRampToValueAtTime(targetVolume(), t + 2);
      } else {
        // no Web Audio: fade the element itself (ignored on iOS, which is fine)
        el.volume = 0;
        const t0 = performance.now();
        const step = () => {
          const k = Math.min(1, (performance.now() - t0) / 2000);
          el.volume = k * targetVolume();
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    }

    /* Must run synchronously inside the tap handler so mobile browsers allow playback. */
    function start() {
      ensureContext();
      if (ctx && ctx.state === "suspended") ctx.resume();
      started = true;
      els.body.classList.add("audio-on");

      if (fileOk === false) { playSynth(); return; }

      if (ctx && !source) {
        try {
          source = ctx.createMediaElementSource(el);
          source.connect(musicGain);
        } catch (e) { source = null; }
      }
      mode = "file";
      try { if (el.readyState > 0) el.currentTime = 0; } catch (e) { /* ignore */ }
      el.muted = muted && !ctx;
      let p;
      try { p = el.play(); } catch (e) { playSynth(); return; }
      fadeIn();
      if (p && p.catch) p.catch(() => { if (mode === "file") playSynth(); });
      // a slow connection: start the music box, and switch to the song once it plays
      clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        if (started && mode === "file" && (el.paused || el.readyState < 3)) playSynth();
      }, 5000);
    }

    /* ---- music-box "Happy Birthday" (traditional melody) ---- */
    const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79;
    const MELODY = [
      [G4, 0.75], [G4, 0.25], [A4, 1], [G4, 1], [C5, 1], [B4, 2],
      [G4, 0.75], [G4, 0.25], [A4, 1], [G4, 1], [D5, 1], [C5, 2],
      [G4, 0.75], [G4, 0.25], [G5, 1], [E5, 1], [C5, 1], [B4, 1], [A4, 1],
      [F5, 0.75], [F5, 0.25], [E5, 1], [C5, 1], [D5, 1], [C5, 3],
    ];
    // chord per bar (bars start after the one-beat pick-up)
    const CHORDS = [
      [48, 55, 64], [43, 55, 62], [43, 55, 65], [48, 55, 64],
      [48, 55, 64], [41, 57, 65], [48, 55, 64], [48, 55, 64],
    ];
    const BEAT = 0.56;     // seconds per beat (gentle tempo)
    const LOOP_BEATS = 28; // 25 beats of song + a short breath before it repeats
    const EVENTS = (() => {
      const ev = [];
      let t = 0;
      MELODY.forEach(([m, d]) => { ev.push({ t, f: N(m + 12), v: 0.22, len: 1.8 }); t += d; });
      CHORDS.forEach((ch, bar) => {
        const bt = 1 + bar * 3;
        if (bar === 6) {
          ev.push({ t: bt, f: N(ch[0]), v: 0.12, len: 1.6 });
          ev.push({ t: bt + 2, f: N(43), v: 0.1, len: 1.4 });
        } else {
          ev.push({ t: bt, f: N(ch[0]), v: 0.13, len: 1.8 });
        }
        ev.push({ t: bt + 1, f: N(ch[1] + 12), v: 0.055, len: 1 });
        ev.push({ t: bt + 2, f: N(ch[2] + 12), v: 0.055, len: 1 });
      });
      return ev.sort((a, b) => a.t - b.t);
    })();

    function tine(f, t, v, len) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      const g2 = ctx.createGain();
      o1.type = "sine";
      o2.type = "sine";
      o1.frequency.value = f;
      o2.frequency.value = f * 4.02; // metallic overtone of a music-box tine
      g2.gain.value = 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(synthBus);
      o1.start(t);
      o2.start(t);
      o1.stop(t + len + 0.05);
      o2.stop(t + len + 0.05);
    }

    function schedule() {
      if (!ctx) return;
      const horizon = ctx.currentTime + 0.4;
      while (true) {
        const ev = EVENTS[evIndex];
        const when = loopStart + ev.t * BEAT;
        if (when > horizon) break;
        if (when >= ctx.currentTime - 0.05) tine(ev.f, Math.max(when, ctx.currentTime), ev.v, ev.len);
        evIndex++;
        if (evIndex >= EVENTS.length) {
          evIndex = 0;
          loopStart += LOOP_BEATS * BEAT;
        }
      }
    }

    function playSynth() {
      clearTimeout(stallTimer);
      try { el.pause(); } catch (e) { /* ignore */ }
      mode = "synth";
      ensureContext();
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();
      stopSynth();
      evIndex = 0;
      loopStart = ctx.currentTime + 0.15;
      fadeIn();
      schedule();
      synthTimer = setInterval(schedule, 90);
    }

    function stopSynth() {
      clearInterval(synthTimer);
      synthTimer = 0;
    }

    function stop() {
      started = false;
      clearTimeout(stallTimer);
      const done = () => {
        try { el.pause(); } catch (e) { /* ignore */ }
        stopSynth();
        mode = null;
      };
      if (ctx && musicGain) {
        const t = ctx.currentTime;
        musicGain.gain.cancelScheduledValues(t);
        musicGain.gain.setValueAtTime(musicGain.gain.value, t);
        musicGain.gain.linearRampToValueAtTime(0, t + 0.9);
        setTimeout(() => { if (!started) done(); }, 950);
      } else {
        done();
      }
    }

    function setMuted(m) {
      muted = m;
      if (ctx && master) {
        master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.06);
      } else {
        el.muted = m;
      }
    }

    function onVisibility(hidden) {
      if (!started) return;
      if (hidden) {
        if (mode === "file") el.pause();
        if (ctx && ctx.state === "running") ctx.suspend();
      } else {
        if (ctx && ctx.state === "suspended") ctx.resume();
        if (mode === "file") {
          const p = el.play();
          if (p && p.catch) p.catch(() => {});
        }
      }
    }

    /* ---- small sound effects ---- */
    function noiseBuffer(sec) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      return b;
    }

    function pop(vol) {
      if (!ctx || ctx.state !== "running") return;
      const t = ctx.currentTime;
      const v = vol == null ? 1 : vol;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer(0.12);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1400;
      bp.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.7 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      n.connect(bp);
      bp.connect(g);
      g.connect(sfxGain);
      n.start(t);
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.frequency.setValueAtTime(520, t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.08);
      og.gain.setValueAtTime(0.35 * v, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(og);
      og.connect(sfxGain);
      o.start(t);
      o.stop(t + 0.12);
    }

    function whoosh() {
      if (!ctx || ctx.state !== "running") return;
      const t = ctx.currentTime;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer(0.7);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(600, t);
      lp.frequency.linearRampToValueAtTime(1800, t + 0.25);
      lp.frequency.linearRampToValueAtTime(400, t + 0.65);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.5, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
      n.connect(lp);
      lp.connect(g);
      g.connect(sfxGain);
      n.start(t);
    }

    function boom() {
      if (!ctx || ctx.state !== "running") return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.3);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g);
      g.connect(sfxGain);
      o.start(t);
      o.stop(t + 0.4);
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer(0.5);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 3000;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t + 0.05);
      ng.gain.linearRampToValueAtTime(0.06, t + 0.1);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(sfxGain);
      n.start(t);
    }

    return {
      start, stop, setMuted, onVisibility, pop, whoosh, boom,
      get muted() { return muted; },
      get mode() { return mode; },
      get started() { return started; },
    };
  })();

  /* -------------------------------------------------------------- cover */
  let buttonTimer = 0;

  function showOpenButton() {
    clearTimeout(buttonTimer);
    buttonTimer = setTimeout(() => {
      if (state.page !== 0) return;
      els.openBtn.classList.remove("hide");
      els.openBtn.classList.add("show");
      els.openBtn.tabIndex = 0;
      state.btnReady = true;
    }, 1500);
  }

  function computeOpenScale() {
    const cw = els.scaler.offsetWidth || 1;
    const s = Math.min(1, (window.innerWidth * 0.94) / (cw * 2));
    els.cover.style.setProperty("--open-scale", s.toFixed(3));
  }

  /* Tap handler: audio must start right here, synchronously. */
  function openCard() {
    if (state.page !== 0 || state.busy || !state.btnReady) return;
    state.busy = true;
    state.btnReady = false;
    Music.start();
    runOpening();
  }

  async function runOpening() {
    els.openBtn.classList.remove("show");
    els.openBtn.classList.add("hide");
    els.openBtn.tabIndex = -1;
    els.cover.classList.add("cracking");
    await wait(RM ? 60 : 380);
    els.cover.classList.add("unsealed");
    const r = els.seal.getBoundingClientRect();
    FX.sparkle(r.left + r.width / 2, r.top + r.height / 2, 38);
    await wait(RM ? 100 : 420);
    computeOpenScale();
    els.cover.classList.add("open");
    await wait(RM ? 700 : 1500);
    const inside = $(".card-inside").getBoundingClientRect();
    FX.sparkle(inside.left + inside.width / 2, inside.top + inside.height * 0.35, 22);
    await wait(RM ? 1500 : 4200); // let her read the open card before the letter appears
    els.cover.classList.add("leaving");
    await wait(RM ? 150 : 450);
    els.cover.classList.remove("active");
    els.letters.classList.add("active");
    Sky.start();
    await wait(RM ? 200 : 700);
    setPage(1);
    els.body.classList.add("show-nav");
    revealNote(els.note1);
    state.busy = false;
  }

  function resetCover() {
    els.cover.classList.add("no-anim");
    els.cover.classList.remove("cracking", "unsealed", "open", "leaving");
    els.openBtn.classList.remove("show", "hide");
    void els.cover.offsetWidth; // apply the closed state without animating
    els.cover.classList.remove("no-anim");
  }

  /* ------------------------------------------------------------ letters */
  function resetLetters() {
    [els.page1, els.page2].forEach((p) => p.classList.remove("gone", "fold-away", "fold-back", "top"));
    [els.note1, els.note2].forEach((n) => delete n.dataset.revealed);
    buildNote(els.note1, CFG.note1);
    buildNote(els.note2, CFG.note2);
    els.signature.classList.remove("show");
    $$(".paper-scroll").forEach((s) => (s.scrollTop = 0));
    $$(".paper").forEach((p) => p.classList.remove("has-more"));
  }

  /* -------------------------------------------------------------- party */
  let partyTimers = [];
  let fireworkTimers = [];
  let countRaf = 0;
  const later = (fn, ms) => partyTimers.push(setTimeout(fn, ms));

  function firePoppers() {
    $$(".popper").forEach((p) => {
      p.classList.remove("fire");
      void p.offsetWidth;
      p.classList.add("fire");
    });
    FX.cannon("left");
    FX.cannon("right");
    Music.pop(0.6);
  }

  function countUp() {
    const target = CFG.age;
    const done = () => {
      els.ageNum.textContent = target;
      els.ageWrap.classList.add("done");
      const r = els.ageNum.getBoundingClientRect();
      FX.sparkle(r.left + r.width / 2, r.top + r.height / 2, 26);
    };
    if (RM) { done(); return; }
    const dur = 1900;
    const t0 = performance.now();
    let last = -1;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const v = Math.round((1 - Math.pow(1 - k, 3)) * target);
      if (v !== last) { els.ageNum.textContent = v; last = v; }
      if (k < 1) countRaf = requestAnimationFrame(step);
      else done();
    };
    countRaf = requestAnimationFrame(step);
  }

  function enterParty() {
    els.letters.classList.remove("active");
    els.body.classList.add("party-mode");
    els.party.classList.add("active");
    els.partyScroll.scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => els.party.classList.add("in")));
    later(() => Sky.stop(), 1000);
    later(firePoppers, 500);
    later(() => { FX.cannon("left"); FX.cannon("right"); }, RM ? 99999 : 1700);
    later(countUp, 900);
    Balloons.start();
  }

  function resetParty() {
    partyTimers.forEach(clearTimeout);
    partyTimers = [];
    cancelAnimationFrame(countRaf);
    Balloons.stop();
    FX.clear();
    els.party.classList.remove("in", "lights-off");
    $$(".popper").forEach((p) => p.classList.remove("fire"));
    els.ageNum.textContent = "0";
    els.ageWrap.classList.remove("done");
    els.cake.classList.remove("blown");
    els.cake.removeAttribute("aria-disabled");
    els.cakeHint.classList.remove("out");
    els.cakeHint.hidden = false;
    els.wish.hidden = true;
    hideFinale(true);
    state.cakeBlown = false;
  }

  function leaveParty() {
    resetParty();
    els.party.classList.remove("active");
    els.body.classList.remove("party-mode");
    Sky.start();
  }

  function blowCandles() {
    if (state.page !== 3 || state.cakeBlown || state.busy) return;
    state.cakeBlown = true;
    els.cake.classList.add("blown");
    els.cake.setAttribute("aria-disabled", "true");
    els.cakeHint.classList.add("out");
    Music.whoosh();
    later(() => {
      els.party.classList.add("lights-off");
      const n = RM ? 3 : 14;
      for (let i = 0; i < n; i++) {
        fireworkTimers.push(setTimeout(() => FX.firework(), i * (RM ? 700 : 340) + rand(0, 120)));
      }
    }, 800);
    later(showFinale, RM ? 1400 : 2600);
  }

  function showFinale() {
    if (state.page !== 3) return;
    els.finale.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => els.finale.classList.add("show")));
    els.wish.hidden = false;
    els.cakeHint.hidden = true;
    later(() => els.finaleClose.focus({ preventScroll: true }), 700);
  }

  function stopFireworks() {
    fireworkTimers.forEach(clearTimeout);
    fireworkTimers = [];
    FX.calm();
  }

  function hideFinale(instant) {
    stopFireworks();
    els.finale.classList.remove("show");
    els.party.classList.remove("lights-off");
    if (instant) { els.finale.hidden = true; return; }
    setTimeout(() => { if (!els.finale.classList.contains("show")) els.finale.hidden = true; }, 600);
    if (!els.wish.hidden) els.wish.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "center" });
  }

  async function replay() {
    if (state.busy || state.page === 0) return;
    state.busy = true;
    Music.stop();
    els.body.classList.remove("show-nav");
    if (state.page === 3) leaveParty();
    else els.letters.classList.remove("active");
    hideFinale(true);
    await wait(700);
    resetLetters();
    resetCover();
    computeOpenScale();
    els.cover.classList.add("active");
    Sky.start();
    state.page = 0;
    updateNav();
    state.busy = false;
    showOpenButton();
  }

  /* ----------------------------------------------------------- balloons */
  const Balloons = (() => {
    const layer = $("#balloons");
    const COLORS = [
      ["#ff86ab", "#d9467a"], ["#ffd36e", "#e39a1c"], ["#c1aaff", "#8a6cf0"],
      ["#8fe3cb", "#3fae92"], ["#9fd0ff", "#4f97e6"], ["#ffb08f", "#f06e48"], ["#ffaee0", "#e66fb8"],
    ];
    let timer = 0;
    let active = false;

    function remove(b) {
      clearTimeout(b._t);
      b.remove();
    }

    function pop(b, byUser) {
      if (b._popped) return;
      b._popped = true;
      clearTimeout(b._t);
      const r = b.querySelector(".b-body").getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (cy > -20 && cy < window.innerHeight + 20) {
        FX.pop(cx, cy, b._color);
        Music.pop(byUser ? 1 : 0.45);
      }
      b.classList.add("popped");
      setTimeout(() => remove(b), 160);
    }

    function spawn() {
      const small = window.innerWidth < 700;
      const size = rand(44, 62) * (small ? 1 : 1.25);
      const maxLeft = Math.max(4, 100 - (size / window.innerWidth) * 100 - 3);
      const dur = rand(9, 14) * (RM ? 1.6 : 1);
      const [c, c2] = pick(COLORS);
      const b = document.createElement("div");
      b.className = "balloon";
      b.style.setProperty("--x", rand(1, maxLeft).toFixed(1) + "%");
      b.style.setProperty("--s", size.toFixed(0) + "px");
      b.style.setProperty("--dur", dur.toFixed(1) + "s");
      b.style.setProperty("--sw", rand(2.2, 3.6).toFixed(1) + "s");
      b.style.setProperty("--c", c);
      b.style.setProperty("--c2", c2);
      b._color = c;
      b.setAttribute("aria-hidden", "true");
      b.innerHTML = '<div class="b-sway"><div class="b-body"></div><div class="b-string"></div></div>';
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        pop(b, true);
      });
      b.addEventListener("animationend", (e) => {
        if (e.animationName === "rise") remove(b);
      });
      if (Math.random() < 0.35) b._t = setTimeout(() => pop(b, false), dur * 1000 * rand(0.3, 0.65));
      layer.appendChild(b);
    }

    function tick() {
      if (!active) return;
      const max = window.innerWidth < 700 ? 7 : 10;
      if (!document.hidden && layer.children.length < max) spawn();
      timer = setTimeout(tick, rand(900, 1600) * (RM ? 2 : 1));
    }

    return {
      start() {
        if (active) return;
        active = true;
        timer = setTimeout(tick, 600);
      },
      stop() {
        active = false;
        clearTimeout(timer);
        Array.from(layer.children).forEach(remove);
      },
    };
  })();

  /* --------------------------------------------------------- navigation */
  function setPage(p) {
    state.page = p;
    updateNav();
  }

  function updateNav() {
    const p = state.page;
    els.dots.forEach((d, i) => d.classList.toggle("on", i === p - 1));
    els.prevBtn.classList.toggle("is-hidden", p <= 1);
    els.prevBtn.disabled = p <= 1;
    els.nextBtn.classList.toggle("is-gone", p >= 3);
    els.nextLabel.textContent = p === 2 ? "Surprise ✨" : "Next";
    els.nextBtn.setAttribute("aria-label", p === 2 ? "Open the surprise" : "Next page");
  }

  async function go(dir) {
    if (state.busy || state.page < 1) return;
    const from = state.page;
    const to = from + dir;
    if (to < 1 || to > 3) return;
    state.busy = true;
    const T = RM ? 380 : 950;
    try {
      if (from === 1 && to === 2) {
        els.page1.classList.add("fold-away");
        els.page2.classList.add("top");
        setPage(2);
        await wait(T);
        els.page1.classList.add("gone");
        els.page1.classList.remove("fold-away");
        revealNote(els.note2, () => {
          els.signature.classList.add("show");
          updateMoreCue(els.page2);
        });
      } else if (from === 2 && to === 1) {
        els.page1.classList.remove("gone");
        els.page1.classList.add("fold-back");
        els.page2.classList.remove("top");
        setPage(1);
        await wait(T);
        els.page1.classList.remove("fold-back");
      } else if (from === 2 && to === 3) {
        els.page2.classList.add("fold-away");
        setPage(3);
        await wait(T * 0.8);
        enterParty();
        await wait(700);
        els.page2.classList.add("gone");
        els.page2.classList.remove("fold-away");
      } else if (from === 3 && to === 2) {
        leaveParty();
        setPage(2);
        await wait(350);
        els.letters.classList.add("active");
        els.page2.classList.remove("gone");
        els.page2.classList.add("fold-back");
        await wait(T);
        els.page2.classList.remove("fold-back");
      }
    } finally {
      state.busy = false;
    }
  }

  function bindInput() {
    els.openBtn.addEventListener("click", openCard);
    els.card.addEventListener("click", openCard);
    els.nextBtn.addEventListener("click", () => go(1));
    els.prevBtn.addEventListener("click", () => go(-1));
    els.cake.addEventListener("click", blowCandles);
    els.replayBtn.addEventListener("click", replay);
    els.finaleReplay.addEventListener("click", replay);
    els.finaleClose.addEventListener("click", () => hideFinale(false));
    els.finale.addEventListener("click", (e) => { if (e.target === els.finale) hideFinale(false); });

    els.muteBtn.addEventListener("click", () => {
      const m = !Music.muted;
      Music.setMuted(m);
      els.muteBtn.setAttribute("aria-pressed", String(m));
      els.muteBtn.setAttribute("aria-label", m ? "Unmute music" : "Mute music");
    });

    document.addEventListener("keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight") {
        if (state.page === 0) openCard();
        else if (els.finale.hidden) go(1);
      } else if (e.key === "ArrowLeft") {
        if (els.finale.hidden) go(-1);
      } else if (e.key === "Escape" && !els.finale.hidden) {
        hideFinale(false);
      } else if ((e.key === "Enter" || e.key === " ") && state.page === 0 && document.activeElement === document.body) {
        e.preventDefault();
        openCard();
      }
    });

    // swipe (touch)
    let sx = 0, sy = 0, st = 0, tracking = false;
    els.stage.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) { tracking = false; return; }
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      st = Date.now();
      tracking = true;
    }, { passive: true });
    els.stage.addEventListener("touchend", (e) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - st < 900) {
        if (state.page >= 1 && els.finale.hidden) go(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    // drag with a mouse on desktop
    let mx = null, my = 0;
    els.stage.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") { mx = e.clientX; my = e.clientY; }
    });
    window.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "mouse" || mx === null) return;
      const dx = e.clientX - mx;
      const dy = e.clientY - my;
      mx = null;
      if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.4 && state.page >= 1 && els.finale.hidden) go(dx < 0 ? 1 : -1);
    });

    document.addEventListener("visibilitychange", () => {
      Music.onVisibility(document.hidden);
    });

    let resizeT = 0;
    window.addEventListener("resize", () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(() => {
        Sky.resize();
        FX.resize();
        $$(".paper").forEach(updateMoreCue);
        computeOpenScale();
      }, 150);
    });
  }

  /* -------------------------------------------------------------- start */
  fillContent();
  setupMoreCues();
  Sky.resize();
  FX.resize();
  Sky.start();
  bindInput();
  updateNav();
  showOpenButton();

  // test hook (harmless): lets an automated check see which music source is playing
  window.__birthday = { get musicMode() { return Music.mode; }, get page() { return state.page; } };
})();
