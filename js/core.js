"use strict";

(function () {
  const APP = (window.NY2027 = window.NY2027 || {});
  const CFG = APP.CONFIG;

  /* =========================================================================
     1. БЕЗОПАСНОЕ ХРАНИЛИЩЕ И TELEGRAM SDK
  ========================================================================= */
  const SafeStorage = (() => {
    const mem = {};
    return {
      get(k) {
        try { return window.localStorage.getItem(k); }
        catch (e) { return k in mem ? mem[k] : null; }
      },
      set(k, v) {
        mem[k] = String(v);
        try { window.localStorage.setItem(k, String(v)); } catch (e) {}
      },
      remove(k) {
        delete mem[k];
        try { window.localStorage.removeItem(k); } catch (e) {}
      }
    };
  })();

  function getTg() {
    try {
      return (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
    } catch (e) {
      return null;
    }
  }

  function haptic(type) {
    const tg = getTg();
    if (!tg || !tg.HapticFeedback) return;
    try {
      if (type === "success" || type === "error" || type === "warning") {
        tg.HapticFeedback.notificationOccurred(type);
      } else if (type === "selection") {
        tg.HapticFeedback.selectionChanged();
      } else {
        tg.HapticFeedback.impactOccurred(type || "light");
      }
    } catch (e) {}
  }

  /* =========================================================================
     2. ПРОЦЕДУРНЫЙ ЗВУК (WEB AUDIO API + АВТОЗАТУХАНИЕ РАДИОШУМА)
  ========================================================================= */
  const SFX = (() => {
    let ctx = null;
    let muted = false;
    let radioNode = null;
    let radioGain = null;
    let radioFadeTimer = null;

    function ensureCtx() {
      if (muted) return null;
      try {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          ctx = new AC();
        }
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        return ctx;
      } catch (e) {
        return null;
      }
    }

    function tone(freq, dur, type, vol, slideTo) {
      const c = ensureCtx();
      if (!c) return;
      try {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(freq, c.currentTime);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), c.currentTime + dur);
        }
        g.gain.setValueAtTime(vol || 0.08, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + dur);
        osc.connect(g);
        g.connect(c.destination);
        osc.start();
        osc.stop(c.currentTime + dur + 0.02);
      } catch (e) {}
    }

    return {
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        if (muted) this.stopRadio();
        return muted;
      },
      unlock() { ensureCtx(); },
      suspend() {
        this.stopRadio();
        try { if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); } catch (e) {}
      },
      click() { tone(520, 0.05, "triangle", 0.06, 360); },
      toggle(isOn) { tone(isOn ? 620 : 340, 0.06, "triangle", 0.075, isOn ? 880 : 210); },
      tvZap() {
        tone(220, 0.05, "square", 0.045, 760);
        setTimeout(() => tone(520, 0.05, "triangle", 0.04, 300), 35);
      },
      frost() { tone(1280 + Math.random() * 420, 0.03, "sine", 0.018, 900); },
      lockTick() { tone(880, 0.07, "sine", 0.075, 1180); },
      keyBeep() { tone(740, 0.04, "square", 0.035); },
      err() { tone(180, 0.16, "sawtooth", 0.07, 110); },
      shred() {
        tone(260, 0.14, "sawtooth", 0.07, 80);
        setTimeout(() => tone(190, 0.1, "square", 0.05, 70), 60);
      },
      stamp() {
        tone(145, 0.12, "triangle", 0.12, 55);
        setTimeout(() => tone(95, 0.08, "sine", 0.09, 45), 35);
      },
      cannon() {
        tone(130, 0.24, "sawtooth", 0.11, 42);
        setTimeout(() => tone(310, 0.12, "square", 0.06, 85), 30);
      },
      ricochet() {
        tone(920, 0.18, "sawtooth", 0.07, 320);
        setTimeout(() => tone(540, 0.12, "triangle", 0.05, 1180), 70);
      },
      pop() { tone(420, 0.08, "sine", 0.09, 780); },
      crank() {
        [0, 95, 190, 285, 380, 475].forEach((ms, i) => {
          setTimeout(() => tone(240 + i * 35, 0.045, "square", 0.055, 160), ms);
        });
      },
      gacha() {
        [440, 554, 659, 880].forEach((f, i) => {
          setTimeout(() => tone(f, 0.1, "triangle", 0.075), i * 65);
        });
      },
      sonar() { tone(820, 0.14, "sine", 0.08, 1220); },
      glitch() {
        tone(140, 0.09, "sawtooth", 0.08, 620);
        setTimeout(() => tone(520, 0.1, "square", 0.06, 110), 70);
      },
      midnightBell() {
        tone(261.6, 0.7, "sine", 0.11);
        tone(523.2, 0.65, "triangle", 0.07);
        setTimeout(() => tone(1046.5, 0.55, "sine", 0.06), 80);
      },
      egg() {
        [660, 880, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.14, "triangle", 0.08), i * 85));
      },
      fanfare() {
        [523.2, 659.2, 783.9, 1046.5].forEach((f, i) => setTimeout(() => tone(f, 0.28, "triangle", 0.09), i * 110));
      },
      firework() { tone(420, 0.18, "sawtooth", 0.05, 90); },
      reactorTick(pct) { tone(160 + pct * 4.5, 0.07, "sine", 0.05); },

      // Радиошум автоматически затухает через 1.5 сек, когда пользователь перестал крутить частоту
      setRadioNoise(level) {
        clearTimeout(radioFadeTimer);
        if (muted || level <= 0.005) {
          this.stopRadio();
          return;
        }
        const c = ensureCtx();
        if (!c) return;
        try {
          if (!radioNode) {
            const buf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            radioNode = c.createBufferSource();
            radioNode.buffer = buf;
            radioNode.loop = true;
            const filt = c.createBiquadFilter();
            filt.type = "bandpass";
            filt.frequency.value = 1100;
            radioGain = c.createGain();
            radioGain.gain.value = 0.001;
            radioNode.connect(filt);
            filt.connect(radioGain);
            radioGain.connect(c.destination);
            radioNode.start();
          }
          radioGain.gain.setTargetAtTime(Math.min(0.05, level * 0.05), c.currentTime, 0.05);

          radioFadeTimer = setTimeout(() => {
            try {
              if (radioGain && ctx) {
                radioGain.gain.setTargetAtTime(0.0005, ctx.currentTime, 0.22);
              }
            } catch (e) {}
            setTimeout(() => {
              if (radioGain && radioGain.gain.value < 0.003) this.stopRadio();
            }, 650);
          }, 1500);
        } catch (e) {}
      },
      stopRadio() {
        clearTimeout(radioFadeTimer);
        try {
          if (radioNode) { radioNode.stop(); radioNode.disconnect(); }
          if (radioGain) radioGain.disconnect();
        } catch (e) {}
        radioNode = null;
        radioGain = null;
      }
    };
  })();

  /* =========================================================================
     3. ФОНОВЫЙ CANVAS (4 РЕЖИМА АТМОСФЕРЫ + КОНФЕТТИ + САЛЮТЫ)
  ========================================================================= */
  const BG = (() => {
    let canvas, ctx, w = 360, h = 640;
    let mode = "snow"; // "snow" | "sparks" | "bokeh" | "stars"
    const ambient = [];
    const sparks = [];
    const papers = [];

    function resize() {
      if (!canvas) return;
      w = window.innerWidth || 360;
      h = window.innerHeight || 640;
      canvas.width = w;
      canvas.height = h;
    }

    function seedAmbient() {
      ambient.length = 0;
      const count = mode === "bokeh" ? 26 : (mode === "sparks" ? 42 : 48);
      for (let i = 0; i < count; i++) {
        if (mode === "bokeh") {
          const cols = ["rgba(251, 113, 133, 0.22)", "rgba(251, 191, 36, 0.2)", "rgba(244, 114, 182, 0.16)"];
          ambient.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 8 + Math.random() * 18,
            vy: -(0.18 + Math.random() * 0.42),
            ph: Math.random() * 6.28,
            color: cols[i % cols.length]
          });
        } else if (mode === "sparks") {
          const cols = ["rgba(59, 130, 246, 0.55)", "rgba(147, 197, 253, 0.45)", "rgba(251, 191, 36, 0.35)"];
          ambient.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 1.2 + Math.random() * 1.8,
            len: 6 + Math.random() * 14,
            vx: -(1.2 + Math.random() * 2.2),
            vy: 0.7 + Math.random() * 1.5,
            color: cols[i % cols.length]
          });
        } else if (mode === "stars") {
          ambient.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 1 + Math.random() * 2.2,
            vy: 0.22 + Math.random() * 0.55,
            ph: Math.random() * 6.28,
            isGold: i % 3 === 0
          });
        } else {
          ambient.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 1 + Math.random() * 2.1,
            vy: 0.45 + Math.random() * 1.1,
            ph: Math.random() * 6.28
          });
        }
      }
    }

    function spawnPaperBurst(x, y, accent) {
      const cols = [accent || "#38bdf8", "#f8fafc", "#cbd5e1", "#fbbf24"];
      for (let i = 0; i < 24; i++) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
        const spd = 2.2 + Math.random() * 4.8;
        papers.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.28,
          w: 5 + Math.random() * 6,
          h: 3 + Math.random() * 4,
          life: 1,
          decay: 0.02 + Math.random() * 0.015,
          color: cols[Math.floor(Math.random() * cols.length)]
        });
      }
    }

    function spawnFirework(x, y) {
      const cols = ["#fbbf24", "#38bdf8", "#fb7185", "#34d399", "#c084fc", "#ffffff"];
      const col = cols[Math.floor(Math.random() * cols.length)];
      for (let i = 0; i < 32; i++) {
        const ang = (Math.PI * 2 * i) / 32 + (Math.random() - 0.5) * 0.25;
        const spd = 1.6 + Math.random() * 4.2;
        sparks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          decay: 0.016 + Math.random() * 0.014,
          size: 1.8 + Math.random() * 2.2,
          color: col
        });
      }
    }

    function loop(ts) {
      if (ctx) {
        ctx.clearRect(0, 0, w, h);
        const t = (ts || 0) * 0.002;

        if (mode === "bokeh") {
          for (let i = 0; i < ambient.length; i++) {
            const b = ambient[i];
            b.y += b.vy;
            b.x += Math.sin(t + b.ph) * 0.25;
            if (b.y < -b.r * 2) { b.y = h + b.r * 2; b.x = Math.random() * w; }
            const pulse = 0.72 + 0.28 * Math.sin(t * 1.4 + b.ph);
            ctx.globalAlpha = pulse;
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else if (mode === "sparks") {
          ctx.lineCap = "round";
          for (let i = 0; i < ambient.length; i++) {
            const p = ambient[i];
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < -20 || p.y > h + 20) {
              p.x = Math.random() * (w + 140);
              p.y = -10 - Math.random() * 60;
            }
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.r;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * (p.len * 0.35), p.y - p.vy * (p.len * 0.35));
            ctx.stroke();
          }
        } else if (mode === "stars") {
          for (let i = 0; i < ambient.length; i++) {
            const s = ambient[i];
            s.y += s.vy;
            s.x += Math.sin(s.y * 0.012 + s.ph) * 0.3;
            if (s.y > h + 8) { s.y = -8; s.x = Math.random() * w; }
            const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.6 + s.ph));
            ctx.globalAlpha = tw;
            ctx.fillStyle = s.isGold ? "#fde68a" : "rgba(226, 232, 240, 0.75)";
            if (s.isGold) {
              const sz = s.r * 2.1;
              ctx.beginPath();
              ctx.moveTo(s.x, s.y - sz);
              ctx.lineTo(s.x + sz * 0.32, s.y - sz * 0.32);
              ctx.lineTo(s.x + sz, s.y);
              ctx.lineTo(s.x + sz * 0.32, s.y + sz * 0.32);
              ctx.lineTo(s.x, s.y + sz);
              ctx.lineTo(s.x - sz * 0.32, s.y + sz * 0.32);
              ctx.lineTo(s.x - sz, s.y);
              ctx.lineTo(s.x - sz * 0.32, s.y - sz * 0.32);
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = "rgba(226, 232, 240, 0.52)";
          for (let i = 0; i < ambient.length; i++) {
            const f = ambient[i];
            f.y += f.vy;
            f.x += Math.sin(f.y * 0.015 + f.ph) * 0.45;
            if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Салюты
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx;
          s.y += s.vy;
          s.vy += 0.06;
          s.vx *= 0.985;
          s.life -= s.decay;
          if (s.life <= 0) { sparks.splice(i, 1); continue; }
          ctx.globalAlpha = Math.max(0, s.life);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Конфетти
        for (let i = papers.length - 1; i >= 0; i--) {
          const p = papers[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.14;
          p.vx *= 0.98;
          p.rot += p.vrot;
          p.life -= p.decay;
          if (p.life <= 0) { papers.splice(i, 1); continue; }
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }

        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(loop);
    }

    return {
      init() {
        canvas = document.getElementById("bgCanvas");
        if (!canvas) return;
        ctx = canvas.getContext("2d");
        resize();
        window.addEventListener("resize", resize);
        seedAmbient();
        requestAnimationFrame(loop);
      },
      setMode(nextMode) {
        const clean = ["snow", "sparks", "bokeh", "stars"].includes(nextMode) ? nextMode : "snow";
        if (clean === mode && ambient.length) return;
        mode = clean;
        seedAmbient();
      },
      burst(x, y) {
        spawnFirework(
          x != null ? x : w * (0.2 + Math.random() * 0.6),
          y != null ? y : h * (0.15 + Math.random() * 0.35)
        );
      },
      paperBurst(x, y, accent) {
        spawnPaperBurst(
          x != null ? x : w * 0.5,
          y != null ? y : h * 0.45,
          accent
        );
      }
    };
  })();

  /* =========================================================================
     4. СОСТОЯНИЕ, ПРОГРЕСС И УТИЛИТЫ
  ========================================================================= */
  const STATE = {
    activeKey: "dima",
    isStranger: false,
    isAdmin: false,
    stage: "intro",
    completed: false,
    foundEggs: [],
    selectedPerk: "",
    dialogueEcho: "",
    startTime: Date.now(),
    elapsedSeconds: 0,
    fireworksTapped: 0,
    tgUser: { inTelegram: false, id: "", username: "", firstName: "" }
  };

  let activeStageRaf = null;
  let stageCleanups = [];
  let idleTimer = null;
  let toastTimer = null;
  let idleHelpConfig = { text: "", onAuto: null };

  function getActiveProfile() {
    const keys = Object.keys(APP.PROFILES);
    return APP.PROFILES[STATE.activeKey] || APP.PROFILES[keys[0]];
  }

  function getStages(profile) {
    const p = profile || getActiveProfile();
    return (p && Array.isArray(p.stages)) ? p.stages : [];
  }

  function progressKey(key) {
    return `${CFG.STORAGE_PREFIX}${key}`;
  }

  function loadProgress(key) {
    STATE.stage = "intro";
    STATE.completed = false;
    STATE.foundEggs = [];
    STATE.selectedPerk = "";
    STATE.dialogueEcho = "";
    STATE.startTime = Date.now();
    STATE.elapsedSeconds = 0;
    STATE.fireworksTapped = 0;
    try {
      const raw = SafeStorage.get(progressKey(key));
      if (raw) {
        const d = JSON.parse(raw);
        STATE.stage = d.stage || "intro";
        STATE.completed = Boolean(d.completed);
        STATE.foundEggs = Array.isArray(d.foundEggs) ? d.foundEggs : [];
        STATE.selectedPerk = d.selectedPerk || "";
        STATE.dialogueEcho = d.dialogueEcho || "";
        STATE.elapsedSeconds = Number(d.elapsedSeconds) || 0;
      }
    } catch (e) {}
  }

  function saveProgress() {
    if (STATE.isStranger) return;
    try {
      SafeStorage.set(progressKey(STATE.activeKey), JSON.stringify({
        stage: STATE.stage,
        completed: STATE.completed,
        foundEggs: STATE.foundEggs,
        selectedPerk: STATE.selectedPerk,
        dialogueEcho: STATE.dialogueEcho,
        elapsedSeconds: STATE.elapsedSeconds
      }));
    } catch (e) {}
  }

  function resetProgress(key) {
    SafeStorage.remove(progressKey(key));
    loadProgress(key);
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function hexToRgba(hex, alpha) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || "#38bdf8").trim());
    if (!m) return `rgba(56, 189, 248, ${alpha})`;
    return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
  }

  function formatDuration(sec) {
    const s = Math.max(1, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m}м ${String(r).padStart(2, "0")}с` : `${r}с`;
  }

  function normalizeCmd(str) {
    return String(str || "").trim().toLowerCase().replace(/ё/g, "е");
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("open");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
  }

  function getLiveContextLabel() {
    if (STATE.stage === "finale") return "00:00:00 · С НОВЫМ 2027 ГОДОМ";
    const now = new Date();
    const h = now.getHours();
    const d = now.getDate();
    const m = now.getMonth() + 1;
    if (m === 12 && d === 31 && h >= 18) return "23:59:59 · ПРЕДНОВОГОДНИЙ ЭФИР";
    if (m === 1 && d <= 2) return "2027 УЖЕ ЗДЕСЬ · С ПРАЗДНИКОМ";
    if (h < 6) return "23:59:59 · НОЧНАЯ СМЕНА";
    if (h < 12) return "23:59:59 · УТРЕННЯЯ НАСТРОЙКА";
    if (h < 18) return "23:59:59 · ДНЕВНОЙ РЕЖИМ";
    return "23:59:59 · КАНУН 2027";
  }

  /* =========================================================================
     5. ТЕМА, ШАПКА, ПАСХАЛКИ И УМНАЯ ПОМОЩЬ
  ========================================================================= */
  function updateHeaderAndProgress() {
    const p = STATE.isStranger ? null : getActiveProfile();
    const total = p ? getStages(p).length : 7;
    const pillsEl = document.getElementById("progressPills");
    const currNum = typeof STATE.stage === "number"
      ? STATE.stage
      : (STATE.stage === "finale" ? total + 1 : 0);

    if (pillsEl) {
      let html = "";
      for (let i = 1; i <= total; i++) {
        const cls = (STATE.completed || i < currNum) ? "done" : (i === currNum ? "curr" : "");
        html += `<span class="pill ${cls}"></span>`;
      }
      pillsEl.innerHTML = html;
    }

    const eggsCount = document.getElementById("eggsCount");
    const eggsBtn = document.getElementById("eggsBtn");
    if (eggsCount) eggsCount.textContent = `${STATE.foundEggs.length}/6`;
    if (eggsBtn) eggsBtn.classList.toggle("golden", STATE.foundEggs.length >= 6);

    const footerCtx = document.getElementById("footerContext");
    if (footerCtx) footerCtx.textContent = getLiveContextLabel();

    const verBtn = document.getElementById("versionBtn");
    if (verBtn) {
      verBtn.textContent = `${STATE.stage === "finale" ? "00:00:00" : "23:59:59"} · ${CFG.APP_VERSION}`;
    }

    document.title = STATE.stage === "finale" ? "00:00:00 · 2027" : "23:59:59";
  }

  function applyTheme() {
    const p = STATE.isStranger
      ? { accent: "#fb7185", name: "Незнакомец", theme: "stranger", bgEffect: "snow", gender: "m", headerLabel: "ДОСТУП ОГРАНИЧЕН" }
      : getActiveProfile();

    const root = document.documentElement.style;
    root.setProperty("--accent", p.accent || "#38bdf8");
    root.setProperty("--accent-soft", hexToRgba(p.accent, 0.16));
    root.setProperty("--accent-glow", hexToRgba(p.accent, 0.36));

    const total = Math.max(1, getStages(p).length);
    let warmth = 0.06;
    if (STATE.stage === "gatekeeper") warmth = 0.04;
    else if (STATE.stage === "intro") warmth = 0.06;
    else if (STATE.stage === "finale") warmth = 0.34;
    else if (typeof STATE.stage === "number") {
      warmth = 0.08 + (STATE.stage / total) * 0.2;
    }
    root.setProperty("--warmth", warmth.toFixed(2));

    const cls = document.body.classList;
    Array.from(cls).forEach(c => { if (c.startsWith("theme-")) cls.remove(c); });
    cls.add(`theme-${p.theme || p.key || "dima"}`);
    cls.toggle("is-finale", STATE.stage === "finale");

    BG.setMode(p.bgEffect || "snow");

    const agentEl = document.getElementById("headerAgent");
    if (agentEl) {
      agentEl.textContent = STATE.isStranger
        ? "ДОСТУП ОГРАНИЧЕН"
        : (p.headerLabel || `Для ${p.name}`);
    }

    const selfBtn = document.getElementById("helpSelfBtn");
    if (selfBtn) {
      selfBtn.textContent = p.gender === "f" ? "Я сама справлюсь!" : "Я сам справлюсь!";
    }

    updateHeaderAndProgress();
  }

  function getEggHintForProfile(eggMeta) {
    const p = STATE.isStranger ? null : getActiveProfile();
    if (!p) return eggMeta.hint;
    if (p.eggHints && p.eggHints[eggMeta.id]) return p.eggHints[eggMeta.id];

    const stages = getStages(p);
    if (eggMeta.id === "uv") {
      const hasFrost = stages.some(s => s.type === "frost");
      return hasFrost
        ? "Сотри иней в правом нижнем углу стекла на Этапе 2."
        : "Посвети УФ-фонариком в правый нижний угол бланка на Этапе 2.";
    }
    if (eggMeta.id === "radio") {
      const hasTv = stages.some(s => s.type === "tv");
      return hasTv
        ? "Переключи новогодний ТВ-пульт на секретный 99-й канал на Этапе 5."
        : "Поймай и удержи скрытую призрачную волну 99.9 MHz на Этапе 5.";
    }
    return eggMeta.hint;
  }

  function unlockEgg(id) {
    if (STATE.isStranger || STATE.foundEggs.includes(id)) return;
    STATE.foundEggs.push(id);
    saveProgress();
    updateHeaderAndProgress();
    const meta = CFG.EGG_META.find(e => e.id === id);
    SFX.egg();
    haptic("success");
    showToast(`🥚 Пасхалка ${STATE.foundEggs.length}/6: ${meta ? meta.title : id}!`);

    if (STATE.foundEggs.length >= 6) {
      setTimeout(() => {
        SFX.fanfare();
        BG.burst();
        BG.burst();
        showToast("🏆 ВСЕ 6 ПАСХАЛОК СОБРАНЫ! GOLDEN EDITION ОТКРЫТ!");
        if (STATE.stage === "finale" && APP.STAGES) APP.STAGES.renderFinale();
      }, 600);
    }
  }

  function openEggsModal() {
    const title = document.querySelector("#eggsModal .modal-title");
    if (title) title.textContent = `🥚 Коллекция пасхалок (${STATE.foundEggs.length}/6)`;
    const list = document.getElementById("eggsList");
    if (!list) return;
    list.innerHTML = CFG.EGG_META.map(e => {
      const ok = STATE.foundEggs.includes(e.id);
      const hint = getEggHintForProfile(e);
      return `
        <div style="padding:10px 12px;border-radius:14px;border:1px solid ${ok ? "rgba(251,191,36,0.55)" : "var(--border)"};background:${ok ? "rgba(251,191,36,0.1)" : "rgba(30,41,59,0.55)"};">
          <div style="font-size:13.5px;font-weight:700;color:${ok ? "#fde68a" : "#e2e8f0"};">
            ${e.icon} ${e.title} ${ok ? "✓" : ""}
          </div>
          <div style="font-size:12px;color:var(--muted);margin-top:3px;">${escapeHtml(hint)}</div>
        </div>
      `;
    }).join("");
    openModal("eggsModal");
  }

  function openDiagModal() {
    const p = STATE.isStranger ? null : getActiveProfile();
    const info = {
      title: STATE.stage === "finale" ? "00:00:00" : "23:59:59",
      version: CFG.APP_VERSION,
      environment: STATE.tgUser.inTelegram ? "Telegram Mini App" : "Browser",
      telegramId: STATE.tgUser.id || "n/a",
      activeProfile: p ? `${p.name} (${p.key})` : "STRANGER",
      stage: STATE.stage,
      eggs: `${STATE.foundEggs.length}/6`,
      devPreview: CFG.DEV_BROWSER_PREVIEW
    };
    const pre = document.getElementById("diagPre");
    if (pre) pre.textContent = JSON.stringify(info, null, 2);
    openModal("diagModal");
  }

  function clearIdleHelp() {
    clearTimeout(idleTimer);
    const btn = document.getElementById("champagneBtn");
    if (btn) btn.classList.remove("show");
  }

  function armIdleHelp(text, onAuto) {
    clearIdleHelp();
    idleHelpConfig = { text, onAuto };
    idleTimer = setTimeout(() => {
      const btn = document.getElementById("champagneBtn");
      if (btn) btn.classList.add("show");
    }, 35000);
  }

  function showChampagneButtonNow() {
    const btn = document.getElementById("champagneBtn");
    if (btn) btn.classList.add("show");
  }

  function openChampagneHelp() {
    const p = STATE.isStranger ? null : getActiveProfile();
    const txt = document.getElementById("helpText");
    if (txt) txt.textContent = idleHelpConfig.text || "Всё просто - следуй подсказке на экране!";
    const selfBtn = document.getElementById("helpSelfBtn");
    if (selfBtn) {
      selfBtn.textContent = (p && p.gender === "f") ? "Я сама справлюсь!" : "Я сам справлюсь!";
    }
    openModal("helpModal");
  }

  function closeChampagneHelp() {
    closeModal("helpModal");
    clearIdleHelp();
  }

  /* =========================================================================
     6. МАРШРУТИЗАТОР И КАТСЦЕНА 23:59:59 -> 00:00:00
  ========================================================================= */
  function setActiveRaf(id) {
    activeStageRaf = id;
  }

  function registerStageCleanup(fn) {
    if (typeof fn === "function") stageCleanups.push(fn);
  }

  function stopStageLoops() {
    if (activeStageRaf) {
      cancelAnimationFrame(activeStageRaf);
      activeStageRaf = null;
    }
    stageCleanups.forEach(fn => { try { fn(); } catch (e) {} });
    stageCleanups = [];
    SFX.stopRadio();
  }

  function appendArchiveReturnButton() {
    if (!STATE.completed || STATE.stage === "finale" || STATE.stage === "gatekeeper") return;
    const root = document.getElementById("stageRoot");
    if (!root) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-ghost btn-sm archive-return-btn";
    btn.textContent = "↩️ Вернуться в финал 00:00:00";
    btn.addEventListener("click", () => {
      SFX.click();
      haptic("light");
      goStage("finale");
    });
    root.appendChild(btn);
  }

  function goStage(stage) {
    stopStageLoops();
    clearIdleHelp();
    STATE.stage = stage;

    if (stage === "finale") {
      STATE.completed = true;
      STATE.elapsedSeconds = Math.max(
        STATE.elapsedSeconds,
        Math.floor((Date.now() - STATE.startTime) / 1000)
      );
    }

    saveProgress();
    applyTheme();
    if (APP.DEV && STATE.isAdmin) APP.DEV.updateActive();

    if (APP.STAGES) APP.STAGES.render(stage);
    appendArchiveReturnButton();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goNextStage() {
    const total = getStages().length;
    if (typeof STATE.stage === "number") {
      if (STATE.stage < total) goStage(STATE.stage + 1);
      else goStage("finale");
    } else if (STATE.stage === "intro") {
      goStage(1);
    }
  }

  function playMidnightCutscene(onDone) {
    const p = getActiveProfile();
    const ov = document.getElementById("midnightOverlay");
    const cl = document.getElementById("mcClock");
    const sub = document.getElementById("mcSub");
    if (!ov || !cl || !sub) { onDone(); return; }

    cl.textContent = "23:59:59";
    cl.className = "mc-clock glitch";
    sub.textContent = p.cutsceneStart || "ПЕРЕКЛЮЧАЕМ НА 2027...";
    sub.className = "mc-sub";
    ov.classList.remove("flash");
    ov.classList.add("active");

    SFX.glitch();
    haptic("heavy");

    setTimeout(() => {
      cl.textContent = "00:00:00";
      cl.className = "mc-clock zero";
      sub.textContent = p.cutsceneZero || "✨ С НОВЫМ 2027 ГОДОМ! ✨";
      sub.className = "mc-sub zero";
      ov.classList.add("flash");
      SFX.midnightBell();
      SFX.fanfare();
      haptic("success");
      BG.burst();
      setTimeout(() => BG.burst(), 220);
      setTimeout(() => BG.burst(), 460);
    }, 520);

    setTimeout(() => {
      ov.classList.remove("active", "flash");
      onDone();
    }, 1700);
  }

  /* =========================================================================
     7. ГЕНЕРАТОР PNG-ОТКРЫТКИ (1080x1480) - 5 УНИКАЛЬНЫХ ДИЗАЙНОВ
  ========================================================================= */
  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawFourPointStar(ctx, x, y, sz, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - sz);
    ctx.lineTo(x + sz * 0.28, y - sz * 0.28);
    ctx.lineTo(x + sz, y);
    ctx.lineTo(x + sz * 0.28, y + sz * 0.28);
    ctx.lineTo(x, y + sz);
    ctx.lineTo(x - sz * 0.28, y + sz * 0.28);
    ctx.lineTo(x - sz, y);
    ctx.lineTo(x - sz * 0.28, y - sz * 0.28);
    ctx.closePath();
    ctx.fill();
  }

  function generatePngCard() {
    const p = getActiveProfile();
    const isGolden = STATE.foundEggs.length >= 6;
    const W = 1080;
    const H = 1480;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");

    // 1. Индивидуальный фон
    const grad = ctx.createLinearGradient(0, 0, W, H);
    if (isGolden) {
      grad.addColorStop(0, "#1c1506");
      grad.addColorStop(0.5, "#0f172a");
      grad.addColorStop(1, "#1e1304");
    } else if (p.key === "lada") {
      grad.addColorStop(0, "#1c0b20");
      grad.addColorStop(0.5, "#161128");
      grad.addColorStop(1, "#220e1e");
    } else if (p.key === "lera") {
      grad.addColorStop(0, "#171124");
      grad.addColorStop(0.5, "#111626");
      grad.addColorStop(1, "#1f160a");
    } else if (p.key === "vadik") {
      grad.addColorStop(0, "#050b18");
      grad.addColorStop(0.5, "#0d172c");
      grad.addColorStop(1, "#060b16");
    } else if (p.key === "lesha") {
      grad.addColorStop(0, "#071412");
      grad.addColorStop(0.5, "#0d1b24");
      grad.addColorStop(1, "#07120f");
    } else {
      grad.addColorStop(0, "#070d1c");
      grad.addColorStop(0.5, "#0f172a");
      grad.addColorStop(1, "#050a14");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 2. Индивидуальные декоративные элементы каждого профиля
    if (p.key === "dima") {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.085)";
      ctx.lineWidth = 1;
      for (let x = 54; x < W; x += 54) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 54; y < H; y += 54) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.save();
      ctx.translate(W - 180, 190);
      ctx.rotate(0.14);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 3;
      ctx.strokeRect(-118, -22, 236, 44);
      ctx.fillStyle = "rgba(56, 189, 248, 0.65)";
      ctx.font = "bold 20px monospace";
      ctx.textAlign = "center";
      ctx.fillText("ПРОТОТИП 2027", 0, 7);
      ctx.restore();
    } else if (p.key === "lesha") {
      ctx.strokeStyle = "rgba(52, 211, 153, 0.14)";
      ctx.lineWidth = 2;
      ctx.strokeRect(58, 58, W - 116, H - 116);
      ctx.save();
      ctx.translate(W - 195, 195);
      ctx.rotate(-0.14);
      ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
      ctx.lineWidth = 4;
      ctx.strokeRect(-130, -25, 260, 50);
      ctx.fillStyle = "rgba(52, 211, 153, 0.72)";
      ctx.font = "bold 19px monospace";
      ctx.textAlign = "center";
      ctx.fillText("УТВЕРЖДЕНО · 2027", 0, 7);
      ctx.restore();
    } else if (p.key === "vadik") {
      const stripeColors = ["#38bdf8", "#1d4ed8", "#ef4444"];
      stripeColors.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(42 + i * ((W - 84) / 3), 42, (W - 84) / 3, 12);
      });
      ctx.strokeStyle = "rgba(59, 130, 246, 0.2)";
      ctx.lineWidth = 2;
      for (let i = 0; i <= 18; i++) {
        const x = 90 + i * 50;
        ctx.beginPath();
        ctx.moveTo(x, 66);
        ctx.lineTo(x, i % 3 === 0 ? 84 : 76);
        ctx.stroke();
      }
    } else if (p.key === "lada") {
      ctx.strokeStyle = "rgba(251, 191, 36, 0.4)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(64, 64);
      ctx.quadraticCurveTo(W / 2, 126, W - 64, 64);
      ctx.stroke();

      const bulbCols = ["#fbbf24", "#fb7185", "#fde68a", "#f472b6"];
      for (let i = 1; i <= 11; i++) {
        const t = i / 12;
        const bx = (1 - t) * (1 - t) * 64 + 2 * (1 - t) * t * (W / 2) + t * t * (W - 64);
        const by = (1 - t) * (1 - t) * 64 + 2 * (1 - t) * t * 126 + t * t * 64;
        const col = bulbCols[i % bulbCols.length];
        ctx.fillStyle = hexToRgba(col, 0.28);
        ctx.beginPath(); ctx.arc(bx, by + 6, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(bx, by + 6, 7, 0, Math.PI * 2); ctx.fill();
      }
    } else if (p.key === "lera") {
      ctx.fillStyle = "rgba(251, 191, 36, 0.2)";
      for (let y = 90; y < H - 80; y += 42) {
        ctx.fillRect(14, y, 14, 20);
        ctx.fillRect(W - 28, y, 14, 20);
      }
      [[150, 170, 18], [930, 180, 22], [135, 330, 12], [940, 320, 14]].forEach(([sx, sy, ss]) => {
        drawFourPointStar(ctx, sx, sy, ss, "rgba(251, 191, 36, 0.55)");
      });
    }

    // 3. Лёгкие искры/снег
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = isGolden
        ? "rgba(251, 191, 36, 0.34)"
        : hexToRgba(p.accent || "#e2e8f0", 0.2);
      ctx.beginPath();
      ctx.arc(Math.random() * W, Math.random() * H, 1.5 + Math.random() * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Внешняя рамка
    ctx.strokeStyle = isGolden ? "#fbbf24" : (p.accent || "#38bdf8");
    ctx.lineWidth = isGolden ? 8 : 5;
    if (p.key === "lada" || p.key === "lera") {
      drawRoundRect(ctx, 42, 42, W - 84, H - 84, 34);
      ctx.stroke();
    } else {
      ctx.strokeRect(42, 42, W - 84, H - 84);
    }

    ctx.textAlign = "center";

    // Верхний бейдж
    ctx.fillStyle = isGolden ? "#fbbf24" : (p.accent || "#38bdf8");
    ctx.font = "bold 26px monospace";
    ctx.fillText(p.pngBadge || `${p.name.toUpperCase()} // 2027`, W / 2, p.key === "lada" ? 148 : 124);

    // Часы 00:00:00
    ctx.fillStyle = isGolden ? "#fde68a" : "#ffffff";
    ctx.font = "bold 116px monospace";
    ctx.fillText("00:00:00", W / 2, p.key === "lada" ? 268 : 254);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 22px monospace";
    ctx.fillText(
      isGolden ? "★ GOLDEN EDITION · 6/6 ПАСХАЛОК ★" : "23:59:59 → 00:00:00 · НОВЫЙ ГОД 2027",
      W / 2,
      p.key === "lada" ? 320 : 308
    );

    // Заголовок поздравления
    const fTitle = p.finaleTitle || "С Новым 2027 годом!";
    ctx.fillStyle = "#ffffff";
    ctx.font = fTitle.length > 32
      ? "bold 40px sans-serif"
      : (fTitle.length > 24 ? "bold 46px sans-serif" : "bold 52px sans-serif");
    ctx.fillText(fTitle, W / 2, 396);

    // Автоподбор шрифта для 3 абзацев + подпись автора
    function buildLines(paragraphs, fontSize, maxWidth) {
      ctx.font = `${fontSize}px sans-serif`;
      return (paragraphs || []).map(par => {
        const words = String(par || "").split(" ");
        const lines = [];
        let line = "";
        for (let i = 0; i < words.length; i++) {
          const test = line ? `${line} ${words[i]}` : words[i];
          if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = words[i];
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        return lines;
      });
    }

    const startY = 452;
    const signReserve = 52;
    const bonusY = 1044;
    const maxTextH = bonusY - startY - signReserve - 24;

    let chosenSize = 27;
    let lineStep = 38;
    let paraGap = 18;
    let layout = [];

    for (let size = 29; size >= 18; size--) {
      const step = Math.round(size * 1.38);
      const gap = Math.round(size * 0.62);
      const blocks = buildLines(p.finaleParagraphs, size, 890);
      const totalLines = blocks.reduce((a, b) => a + b.length, 0);
      const totalH = totalLines * step + Math.max(0, blocks.length - 1) * gap;
      chosenSize = size;
      lineStep = step;
      paraGap = gap;
      layout = blocks;
      if (totalH <= maxTextH) break;
    }

    const renderedH = layout.reduce((a, b) => a + b.length, 0) * lineStep
      + Math.max(0, layout.length - 1) * paraGap;
    let cursorY = startY + Math.max(0, Math.floor((maxTextH - renderedH) / 2));

    ctx.font = `${chosenSize}px sans-serif`;
    ctx.fillStyle = "#dbe4f0";
    layout.forEach((lines, idx) => {
      lines.forEach(ln => {
        ctx.fillText(ln, W / 2, cursorY);
        cursorY += lineStep;
      });
      if (idx < layout.length - 1) cursorY += paraGap;
    });

    if (p.authorSignature) {
      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 26px monospace";
      ctx.fillText(`- ${p.authorSignature}`, W / 2, Math.min(bonusY - 26, cursorY + 18));
    }

    // Блок выбранного бонуса
    ctx.fillStyle = "rgba(251, 191, 36, 0.13)";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 96, bonusY, W - 192, 148, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 24px monospace";
    ctx.fillText("ВЫБРАННЫЙ БОНУС НА 2027 ГОД", W / 2, bonusY + 46);

    const chosenPerk = STATE.selectedPerk || (p.perks && p.perks[0]) || "Удача x2";
    ctx.fillStyle = "#ffffff";
    ctx.font = chosenPerk.length > 42
      ? "bold 23px sans-serif"
      : (chosenPerk.length > 32 ? "bold 28px sans-serif" : "bold 32px sans-serif");
    ctx.fillText(chosenPerk, W / 2, bonusY + 104);

    // Статистика
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 25px monospace";
    ctx.fillText(
      `ВРЕМЯ: ${formatDuration(STATE.elapsedSeconds)}   •   ПАСХАЛКИ: ${STATE.foundEggs.length}/6`,
      W / 2,
      1264
    );

    if (isGolden) {
      ctx.save();
      ctx.translate(W / 2, 1356);
      ctx.rotate(-0.035);
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 4;
      ctx.strokeRect(-290, -34, 580, 68);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 29px monospace";
      ctx.fillText("★ 100% СИНХРОНИЗАЦИЯ ★", 0, 10);
      ctx.restore();
    } else {
      ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
      ctx.font = "22px monospace";
      ctx.fillText("00:00:00 · С НОВЫМ 2027 ГОДОМ", W / 2, 1365);
    }

    const filename = `ny2027_${p.key}${isGolden ? "_golden" : ""}.png`;
    const dataUrl = c.toDataURL("image/png");
    const imgEl = document.getElementById("pngPreviewImg");
    if (imgEl) imgEl.src = dataUrl;

    function triggerDownload() {
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast("🖼️ Открытка скачана!");
    }

    const dlBtn = document.getElementById("pngDownloadBtn");
    const shBtn = document.getElementById("pngShareBtn");
    if (dlBtn) dlBtn.onclick = triggerDownload;
    if (shBtn) {
      shBtn.onclick = async () => {
        try {
          const blob = await new Promise(res => c.toBlob(res, "image/png"));
          if (blob && typeof File !== "undefined" && navigator.share) {
            const file = new File([blob], filename, { type: "image/png" });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
              await navigator.share({
                files: [file],
                title: p.finaleTitle || "С Новым 2027 годом!",
                text: `00:00:00! Мой бонус на 2027: ${chosenPerk}`
              });
              showToast("📤 Открытка отправлена!");
              return;
            }
          }
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
        triggerDownload();
      };
    }

    openModal("pngModal");
  }

  /* =========================================================================
     8. ИДЕНТИФИКАЦИЯ, ГЛОБАЛЬНЫЕ СОБЫТИЯ И ЗАПУСК
  ========================================================================= */
  function switchPersona(key, forcedStage) {
    if (key === "stranger") {
      STATE.isStranger = true;
      if (APP.DEV && STATE.isAdmin) APP.DEV.render();
      goStage("gatekeeper");
      return;
    }
    const keys = Object.keys(APP.PROFILES);
    STATE.isStranger = false;
    STATE.activeKey = APP.PROFILES[key] ? key : keys[0];
    loadProgress(STATE.activeKey);
    if (APP.DEV && STATE.isAdmin) APP.DEV.render();
    goStage(forcedStage || (STATE.completed ? "finale" : "intro"));
  }

  function detectTelegramUser() {
    const tg = getTg();
    if (tg) {
      try {
        tg.ready();
        tg.expand();
        if (typeof tg.setHeaderColor === "function") tg.setHeaderColor("#070b14");
        if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor("#070b14");
        if (typeof tg.disableVerticalSwipes === "function" && (!tg.isVersionAtLeast || tg.isVersionAtLeast("7.7"))) {
          tg.disableVerticalSwipes();
        }
        if (typeof tg.enableClosingConfirmation === "function" && (!tg.isVersionAtLeast || tg.isVersionAtLeast("6.2"))) {
          tg.enableClosingConfirmation();
        }
      } catch (e) {}

      if (tg.initDataUnsafe && tg.initDataUnsafe.user) {
        const u = tg.initDataUnsafe.user;
        return {
          inTelegram: true,
          id: u.id ? String(u.id) : "",
          username: u.username ? String(u.username).replace(/^@/, "").toLowerCase() : "",
          firstName: u.first_name || ""
        };
      }
    }
    return { inTelegram: false, id: "", username: "", firstName: "" };
  }

  function bootIdentity() {
    STATE.tgUser = detectTelegramUser();
    const params = new URLSearchParams(window.location.search || "");
    const cfgParam = (params.get("config") || "").toLowerCase().trim();

    const isRealAdmin = STATE.tgUser.inTelegram && STATE.tgUser.id === CFG.ADMIN_ID;
    const allowDev = isRealAdmin || (!STATE.tgUser.inTelegram && CFG.DEV_BROWSER_PREVIEW);
    STATE.isAdmin = allowDev;

    if (allowDev && APP.DEV) APP.DEV.init();

    if (cfgParam && APP.PROFILES[cfgParam]) {
      switchPersona(cfgParam);
      return;
    }

    if (STATE.tgUser.inTelegram) {
      if (isRealAdmin) {
        switchPersona("dima", "intro");
        return;
      }
      const match = Object.values(APP.PROFILES).find(p =>
        (p.telegramId && p.telegramId === STATE.tgUser.id) ||
        (p.username && STATE.tgUser.username && p.username.toLowerCase() === STATE.tgUser.username)
      );
      if (match) {
        switchPersona(match.key);
        return;
      }
      STATE.isStranger = true;
      goStage("gatekeeper");
      return;
    }

    if (CFG.DEV_BROWSER_PREVIEW) {
      switchPersona("dima", "intro");
    } else {
      STATE.isStranger = true;
      goStage("gatekeeper");
    }
  }

  function bindGlobalEvents() {
    const soundBtn = document.getElementById("soundBtn");
    if (soundBtn) {
      soundBtn.addEventListener("click", () => {
        const m = SFX.toggleMute();
        soundBtn.textContent = m ? "🔇" : "🔊";
        if (!m) SFX.click();
      });
    }

    const eggsBtn = document.getElementById("eggsBtn");
    if (eggsBtn) {
      eggsBtn.addEventListener("click", () => {
        SFX.click();
        openEggsModal();
      });
    }

    document.querySelectorAll("[data-close]").forEach(btn => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });

    document.querySelectorAll(".modal-backdrop").forEach(m => {
      m.addEventListener("click", e => { if (e.target === m) m.classList.remove("open"); });
    });

    const chBtn = document.getElementById("champagneBtn");
    if (chBtn) {
      chBtn.addEventListener("click", () => {
        SFX.click();
        openChampagneHelp();
      });
    }

    const helpAuto = document.getElementById("helpAutoBtn");
    if (helpAuto) {
      helpAuto.addEventListener("click", () => {
        if (typeof idleHelpConfig.onAuto === "function") idleHelpConfig.onAuto();
      });
    }

    document.addEventListener("visibilitychange", () => { if (document.hidden) SFX.suspend(); });
    window.addEventListener("pagehide", () => SFX.suspend());

    // Пасхалка #5: 3 тапа по версии в футере
    let verTaps = 0;
    const verBtn = document.getElementById("versionBtn");
    if (verBtn) {
      verBtn.addEventListener("click", () => {
        SFX.click();
        verTaps++;
        if (verTaps >= 3) {
          verTaps = 0;
          unlockEgg("diag");
          openDiagModal();
        }
      });
    }

    // Пасхалка #6: 7 салютов по тапу на тёмный фон в Финале
    document.addEventListener("pointerdown", e => {
      if (STATE.stage !== "finale") return;
      if (e.target.closest(".card, .top-header, #devBarWrap, .modal-backdrop, button")) return;
      SFX.unlock();
      SFX.firework();
      haptic("light");
      BG.burst(e.clientX, e.clientY);
      STATE.fireworksTapped++;
      if (STATE.fireworksTapped === 7) unlockEgg("fireworks");
    });
  }

  function boot() {
    try {
      BG.init();
      bindGlobalEvents();

      const tg = getTg();
      if (tg && (!tg.initDataUnsafe || !tg.initDataUnsafe.user) && /Telegram/i.test(navigator.userAgent || "")) {
        setTimeout(bootIdentity, 180);
      } else {
        bootIdentity();
      }
    } catch (err) {
      const root = document.getElementById("stageRoot");
      if (root) {
        root.innerHTML = `<section class="card"><h3>Ошибка запуска</h3><p style="color:#fda4af;">${escapeHtml(err && err.message ? err.message : String(err))}</p></section>`;
      }
    }
  }

  // Публичный API ядра
  APP.STATE = STATE;
  APP.SafeStorage = SafeStorage;
  APP.SFX = SFX;
  APP.BG = BG;
  APP.haptic = haptic;
  APP.getActiveProfile = getActiveProfile;
  APP.getStages = getStages;
  APP.loadProgress = loadProgress;
  APP.saveProgress = saveProgress;
  APP.resetProgress = resetProgress;
  APP.escapeHtml = escapeHtml;
  APP.hexToRgba = hexToRgba;
  APP.formatDuration = formatDuration;
  APP.normalizeCmd = normalizeCmd;
  APP.showToast = showToast;
  APP.openModal = openModal;
  APP.closeModal = closeModal;
  APP.applyTheme = applyTheme;
  APP.updateHeaderAndProgress = updateHeaderAndProgress;
  APP.unlockEgg = unlockEgg;
  APP.armIdleHelp = armIdleHelp;
  APP.clearIdleHelp = clearIdleHelp;
  APP.showChampagneButtonNow = showChampagneButtonNow;
  APP.closeChampagneHelp = closeChampagneHelp;
  APP.setActiveRaf = setActiveRaf;
  APP.registerStageCleanup = registerStageCleanup;
  APP.stopStageLoops = stopStageLoops;
  APP.goStage = goStage;
  APP.goNextStage = goNextStage;
  APP.playMidnightCutscene = playMidnightCutscene;
  APP.generatePngCard = generatePngCard;
  APP.switchPersona = switchPersona;

  // Гарантированный запуск после выполнения всех defer-скриптов
  if (document.readyState === "complete") {
    boot();
  } else {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  }
})();
