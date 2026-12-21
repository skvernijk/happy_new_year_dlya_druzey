"use strict";

(function () {
  const APP = (window.NY2027 = window.NY2027 || {});

  /* =========================================================================
     ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
  ========================================================================= */
  function badgeText(cfg, num, total, fallback) {
    if (cfg.badge) return cfg.badge;
    return `ЭТАП ${num}/${total} · ${fallback}`;
  }

  function bindSwipeCard(el, onSwipe) {
    if (!el) return;
    let startX = 0;
    let dx = 0;
    let dragging = false;

    el.addEventListener("pointerdown", e => {
      dragging = true;
      startX = e.clientX;
      dx = 0;
      el.classList.add("dragging");
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    });

    el.addEventListener("pointermove", e => {
      if (!dragging) return;
      dx = e.clientX - startX;
      el.style.transform = `translateX(${dx}px) rotate(${dx * 0.055}deg)`;
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      el.classList.remove("dragging");
      if (Math.abs(dx) > 68) {
        onSwipe(dx > 0 ? "right" : "left");
      } else {
        el.style.transform = "";
      }
    }

    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
  }

  function triggerShake(el) {
    if (!el) return;
    el.style.transform = "";
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }

  /* =========================================================================
     1. GATEKEEPER (ЭКРАН ДЛЯ НЕЗНАКОМЦЕВ)
  ========================================================================= */
  function renderGatekeeper() {
    const root = document.getElementById("stageRoot");
    const idStr = APP.STATE.tgUser.id
      ? `ID: ${APP.STATE.tgUser.id}`
      : "ID не передан (браузер)";

    root.innerHTML = `
      <section class="card" style="text-align:center;">
        <div class="badge" style="color:#fda4af;border-color:rgba(251,113,133,0.45);background:rgba(251,113,133,0.12);">🔒 СИГНАЛ НЕ ОПОЗНАН</div>
        <div class="radar-wrap"><canvas id="radarCanvas" width="170" height="170"></canvas></div>
        <h2 class="stage-title">Доступ ограничен</h2>
        <p class="stage-desc">Это личное новогоднее поздравление для конкретных людей. Если у тебя есть резервный код — введи его ниже.</p>
        <div style="font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-bottom:12px;">${APP.escapeHtml(idStr)}</div>
        <div class="term-input-row">
          <input type="text" class="cyber-input" id="gateCodeInput" placeholder="Резервный код..." autocomplete="off" />
          <button type="button" class="btn btn-primary btn-sm" id="gateCodeBtn" style="width:auto;padding:0 16px;">Войти</button>
        </div>
        <div id="gateErr" style="min-height:18px;font-size:12px;color:#fda4af;font-weight:600;"></div>
      </section>
    `;

    const cv = document.getElementById("radarCanvas");
    const rctx = cv ? cv.getContext("2d") : null;
    let ang = 0;

    function drawRadar() {
      if (!rctx) return;
      rctx.clearRect(0, 0, 170, 170);
      rctx.strokeStyle = "rgba(251, 113, 133, 0.25)";
      [28, 54, 80].forEach(r => {
        rctx.beginPath();
        rctx.arc(85, 85, r, 0, Math.PI * 2);
        rctx.stroke();
      });
      rctx.save();
      rctx.translate(85, 85);
      rctx.rotate(ang);
      const g = rctx.createLinearGradient(0, 0, 80, 0);
      g.addColorStop(0, "rgba(251, 113, 133, 0.55)");
      g.addColorStop(1, "rgba(251, 113, 133, 0)");
      rctx.fillStyle = g;
      rctx.beginPath();
      rctx.moveTo(0, 0);
      rctx.arc(0, 0, 80, -0.35, 0.05);
      rctx.closePath();
      rctx.fill();
      rctx.restore();
      ang += 0.035;
      APP.setActiveRaf(requestAnimationFrame(drawRadar));
    }
    drawRadar();

    function tryCode() {
      const raw = (document.getElementById("gateCodeInput").value || "").trim().toUpperCase();
      const err = document.getElementById("gateErr");
      if (!raw) return;

      if (raw === APP.CONFIG.ADMIN_ID) {
        APP.STATE.isAdmin = true;
        APP.STATE.isStranger = false;
        if (APP.DEV) APP.DEV.init();
        APP.switchPersona("dima", "intro");
        APP.showToast("🛠️ Режим разработчика активирован!");
        return;
      }

      const found = Object.values(APP.PROFILES).find(
        p => String(p.fallbackCode || "").toUpperCase() === raw
      );
      if (found) {
        APP.STATE.isStranger = false;
        APP.STATE.activeKey = found.key;
        APP.loadProgress(found.key);
        APP.SFX.sonar();
        APP.haptic("success");
        APP.showToast(`✓ Добро пожаловать, ${found.name}!`);
        APP.goStage(APP.STATE.completed ? "finale" : "intro");
      } else {
        APP.SFX.err();
        APP.haptic("error");
        err.textContent = "Код не найден.";
      }
    }

    document.getElementById("gateCodeBtn").addEventListener("click", tryCode);
    document.getElementById("gateCodeInput").addEventListener("keydown", e => {
      if (e.key === "Enter") tryCode();
    });
  }

  /* =========================================================================
     2. ИНТРО (23:59:59 + ПАСХАЛКА #1)
  ========================================================================= */
  function renderIntro() {
    const p = APP.getActiveProfile();
    let clockTaps = 0;
    const root = document.getElementById("stageRoot");

    root.innerHTML = `
      <section class="card" style="text-align:center;">
        <div class="badge">${APP.escapeHtml(p.introBadge || "31 ДЕКАБРЯ · ВРЕМЯ ЗАВИСЛО")}</div>
        <div class="clock-box" id="introClockBox" title="Попробуй нажать несколько раз...">
          <div class="clock-digits glitch">23:59:59</div>
          <div class="clock-sub">${APP.escapeHtml(p.introClockSub || "КУРАНТЫ НА ПАУЗЕ · ЖДЁМ ЗАПУСКА")}</div>
        </div>
        <h1 class="stage-title">${APP.escapeHtml(p.introTitle || "23:59:59")}</h1>
        <p class="stage-desc">${APP.escapeHtml(p.introSubtitle)}</p>
        <button type="button" class="btn btn-primary" id="startQuestBtn">
          ${APP.escapeHtml(p.introBtn || "🚀 Запустить 2027 год")}
        </button>
      </section>
    `;

    document.getElementById("introClockBox").addEventListener("click", () => {
      APP.SFX.unlock();
      APP.SFX.glitch();
      APP.haptic("light");
      clockTaps++;
      if (clockTaps === 5) {
        APP.unlockEgg("clock");
      } else if (clockTaps < 5 && !APP.STATE.foundEggs.includes("clock")) {
        APP.showToast(`⏰ Сбой секунд... (${clockTaps}/5)`);
      }
    });

    document.getElementById("startQuestBtn").addEventListener("click", () => {
      APP.SFX.unlock();
      APP.SFX.sonar();
      APP.haptic("medium");
      APP.STATE.startTime = Date.now();
      APP.goStage(1);
    });
  }

  /* =========================================================================
     3. УНИКАЛЬНЫЙ ЭТАП: СОРТИРОВЩИК 2026 / 2027 (ДИМА)
  ========================================================================= */
  function renderSorter(cfg, num, total) {
    const p = APP.getActiveProfile();
    const cards = Array.isArray(cfg.cards) ? cfg.cards : [];
    const leftLbl = cfg.leftLabel || "🗑️ В 2026";
    const rightLbl = cfg.rightLabel || "✨ В 2027";
    let idx = 0;
    let stubbornHits = 0;

    APP.armIdleHelp(
      cfg.helpText || "Раскладывай карточки: лишнее — влево (в утиль 2026), хорошее — вправо (берём в 2027). Упрямую карточку придётся смахнуть несколько раз!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "СОРТИРОВЩИК"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="deck-arena" id="sorterArena"></div>
        <div class="stage-note" id="sorterNote"></div>

        <div class="btn-row2">
          <button type="button" class="btn btn-danger btn-sm" id="sortLeftBtn">${APP.escapeHtml(leftLbl)}</button>
          <button type="button" class="btn btn-success btn-sm" id="sortRightBtn">${APP.escapeHtml(rightLbl)}</button>
        </div>

        <div class="deck-footer">
          <span>РАЗОБРАНО: <strong id="sorterCount">0/${cards.length}</strong></span>
          <span>◀ 2026 · 2027 ▶</span>
        </div>
      </section>
    `;

    const arena = document.getElementById("sorterArena");
    const noteEl = document.getElementById("sorterNote");
    const countEl = document.getElementById("sorterCount");

    function drawCard() {
      countEl.textContent = `${idx}/${cards.length}`;
      if (idx >= cards.length) {
        APP.SFX.sonar();
        APP.haptic("success");
        arena.innerHTML = `<div style="text-align:center;color:#6ee7b7;font-weight:700;font-size:15px;">${APP.escapeHtml(cfg.doneText || "✓ Всё разложено по полкам — лишнее осталось в 2026-м!")}</div>`;
        setTimeout(() => APP.goNextStage(), 850);
        return;
      }

      const item = cards[idx];
      const isStubborn = Array.isArray(item.stubbornReactions) && item.stubbornReactions.length > 0;
      stubbornHits = 0;

      arena.innerHTML = `
        <div class="deck-card ${isStubborn ? "stubborn" : ""}" id="activeSortCard">
          <div class="deck-meta">${isStubborn ? "🔥 УПРЯМАЯ КАРТОЧКА" : `КАРТОЧКА ${idx + 1} ИЗ ${cards.length}`}</div>
          <div class="deck-text">${APP.escapeHtml(item.text)}</div>
          <div class="deck-meta">Свайп влево/вправо или кнопки ниже</div>
        </div>
      `;

      bindSwipeCard(document.getElementById("activeSortCard"), dir => handleChoice(dir));
    }

    function handleChoice(dir) {
      if (idx >= cards.length) return;
      APP.SFX.unlock();
      const item = cards[idx];
      const cardEl = document.getElementById("activeSortCard");

      if (item.target && dir !== item.target) {
        APP.SFX.err();
        APP.haptic("warning");
        noteEl.className = "stage-note";
        noteEl.textContent = item.wrongMsg || (item.target === "left"
          ? "Эй, это точно не надо тащить в 2027-й! Смахивай влево!"
          : "Зачем выкидывать хорошее? Это забираем в 2027-й — вправо!");
        triggerShake(cardEl);
        return;
      }

      if (Array.isArray(item.stubbornReactions) && stubbornHits < item.stubbornReactions.length) {
        noteEl.className = "stage-note";
        noteEl.textContent = item.stubbornReactions[stubbornHits];
        stubbornHits++;
        APP.SFX.err();
        APP.haptic("warning");
        triggerShake(cardEl);
        return;
      }

      noteEl.className = "stage-note ok";
      noteEl.textContent = item.okMsg || "";
      if (dir === "left") APP.SFX.shred();
      else APP.SFX.lockTick();
      APP.haptic("medium");

      if (cardEl) {
        const rect = cardEl.getBoundingClientRect();
        APP.BG.paperBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, dir === "right" ? "#34d399" : p.accent);
        cardEl.classList.add(dir === "right" ? "fly-right" : "fly-left");
      }

      idx++;
      setTimeout(drawCard, 260);
    }

    document.getElementById("sortLeftBtn").addEventListener("click", () => handleChoice("left"));
    document.getElementById("sortRightBtn").addEventListener("click", () => handleChoice("right"));
    drawCard();
  }

  /* =========================================================================
     4. УНИКАЛЬНЫЙ ЭТАП: СТОЛ ПЕЧАТЕЙ / РАПОРТЫ (ЛЁША)
  ========================================================================= */
  function renderStamps(cfg, num, total) {
    const p = APP.getActiveProfile();
    const cards = Array.isArray(cfg.cards) ? cfg.cards : [];
    let idx = 0;
    let stubbornHits = 0;
    let busy = false;

    APP.armIdleHelp(
      cfg.helpText || "Ставь печать на каждый документ: лишнее — «ОТКЛОНИТЬ», нужное семье — «В 2027». Упрямый рапорт придётся отклонить несколько раз!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "СТОЛ ПЕЧАТЕЙ"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="deck-arena" id="stampArena"></div>
        <div class="stage-note" id="stampNote"></div>

        <div class="btn-row2">
          <button type="button" class="btn btn-danger btn-sm" id="stampRejectBtn">${APP.escapeHtml(cfg.rejectLabel || "❌ ОТКЛОНИТЬ")}</button>
          <button type="button" class="btn btn-success btn-sm" id="stampApproveBtn">${APP.escapeHtml(cfg.approveLabel || "✅ В 2027")}</button>
        </div>

        <div class="deck-footer">
          <span>ДОКУМЕНТОВ: <strong id="stampCount">0/${cards.length}</strong></span>
          <span>РЕЗОЛЮЦИЯ</span>
        </div>
      </section>
    `;

    const arena = document.getElementById("stampArena");
    const noteEl = document.getElementById("stampNote");
    const countEl = document.getElementById("stampCount");

    function drawDoc() {
      countEl.textContent = `${idx}/${cards.length}`;
      busy = false;
      if (idx >= cards.length) {
        APP.SFX.sonar();
        APP.haptic("success");
        arena.innerHTML = `<div style="text-align:center;color:#6ee7b7;font-weight:700;font-size:15px;">${APP.escapeHtml(cfg.doneText || "✓ Все лишние рапорты списаны в утиль!")}</div>`;
        setTimeout(() => APP.goNextStage(), 850);
        return;
      }

      const item = cards[idx];
      const isStubborn = Array.isArray(item.stubbornReactions) && item.stubbornReactions.length > 0;
      stubbornHits = 0;

      arena.innerHTML = `
        <div class="dossier-card ${isStubborn ? "stubborn" : ""}" id="activeDocCard">
          <div class="dossier-head">
            <span>${APP.escapeHtml(item.docNo || `ДОКУМЕНТ №0${idx + 1}`)}</span>
            <span>${APP.escapeHtml(item.tag || (isStubborn ? "СРОЧНО!" : "2026 → 2027"))}</span>
          </div>
          <div class="deck-text" style="text-align:left;font-size:15.5px;">${APP.escapeHtml(item.text)}</div>
          <div class="deck-meta" style="text-align:right;">ПОДПИСЬ: ЛЁША</div>
          <div class="stamp-mark" id="stampMark"></div>
        </div>
      `;
    }

    function applyStamp(action) {
      if (busy || idx >= cards.length) return;
      APP.SFX.unlock();
      const item = cards[idx];
      const cardEl = document.getElementById("activeDocCard");
      const markEl = document.getElementById("stampMark");

      if (item.target && action !== item.target) {
        APP.SFX.err();
        APP.haptic("warning");
        noteEl.className = "stage-note";
        noteEl.textContent = item.wrongMsg || (item.target === "reject"
          ? "Такое в 2027-й не подписываем — жми «ОТКЛОНИТЬ»!"
          : "Это точно нужно в новом году — жми «В 2027»!");
        triggerShake(cardEl);
        return;
      }

      if (Array.isArray(item.stubbornReactions) && stubbornHits < item.stubbornReactions.length) {
        noteEl.className = "stage-note";
        noteEl.textContent = item.stubbornReactions[stubbornHits];
        stubbornHits++;
        APP.SFX.err();
        APP.haptic("warning");
        triggerShake(cardEl);
        return;
      }

      busy = true;
      APP.SFX.stamp();
      APP.haptic("heavy");
      noteEl.className = "stage-note ok";
      noteEl.textContent = item.okMsg || "";

      if (markEl) {
        markEl.textContent = action === "reject" ? "СПИСАНО" : "ОДОБРЕНО";
        markEl.className = `stamp-mark ${action === "reject" ? "reject" : "approve"} slam`;
      }
      if (cardEl) {
        const rect = cardEl.getBoundingClientRect();
        APP.BG.paperBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, action === "approve" ? "#34d399" : p.accent);
      }

      idx++;
      setTimeout(drawDoc, 460);
    }

    document.getElementById("stampRejectBtn").addEventListener("click", () => applyStamp("reject"));
    document.getElementById("stampApproveBtn").addEventListener("click", () => applyStamp("approve"));
    drawDoc();
  }

  /* =========================================================================
     5. УНИКАЛЬНЫЙ ЭТАП: ТАНКОВЫЙ ПРИЦЕЛ 2027 (ВАДИМ)
  ========================================================================= */
  function renderTank(cfg, num, total) {
    const p = APP.getActiveProfile();
    const targets = Array.isArray(cfg.targets) ? cfg.targets : [];
    let idx = 0;
    let stubbornHits = 0;
    let busy = false;

    APP.armIdleHelp(
      cfg.helpText || "Жми «ОГОНЬ» (или прямо по цели в прицеле), чтобы выбить все раздражители 2026-го. Последнюю цель с рикошетами нужно добить несколько раз!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "ОГНЕВОЙ РУБЕЖ"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="tank-scope" id="tankScope">
          <div class="tank-hud">
            <span id="tankHudLeft">ЦЕЛЬ 1/${targets.length}</span>
            <span id="tankHudRight">БРОНЕБОЙНЫЙ · ГОТОВ</span>
          </div>
          <div class="tank-crosshair-h"></div>
          <div class="tank-crosshair-v"></div>
          <div class="tank-ring"></div>
          <div class="tank-target" id="tankTarget"></div>
        </div>

        <div class="stage-note" id="tankNote"></div>
        <button type="button" class="btn btn-primary" id="tankFireBtn">${APP.escapeHtml(cfg.fireBtn || "💥 ОГОНЬ!")}</button>
      </section>
    `;

    const targetEl = document.getElementById("tankTarget");
    const noteEl = document.getElementById("tankNote");
    const hudLeft = document.getElementById("tankHudLeft");
    const hudRight = document.getElementById("tankHudRight");

    function drawTarget() {
      busy = false;
      if (idx >= targets.length) {
        hudLeft.textContent = "СЕКТОР ЧИСТ";
        hudRight.textContent = "ВСЕ ЦЕЛИ УНИЧТОЖЕНЫ";
        targetEl.className = "tank-target";
        targetEl.style.borderColor = "#34d399";
        targetEl.innerHTML = `<div style="color:#6ee7b7;font-weight:700;font-size:15px;">${APP.escapeHtml(cfg.doneText || "✓ Все цели 2026-го отправлены в ангар!")}</div>`;
        APP.SFX.sonar();
        APP.haptic("success");
        setTimeout(() => APP.goNextStage(), 880);
        return;
      }

      const item = targets[idx];
      const isStubborn = Array.isArray(item.stubbornReactions) && item.stubbornReactions.length > 0;
      stubbornHits = 0;

      hudLeft.textContent = `ЦЕЛЬ ${idx + 1}/${targets.length} · ${item.dist || "320м"}`;
      hudRight.textContent = isStubborn ? "⚠️ ТОЛСТАЯ БРОНЯ" : "ЗАХВАТ ЦЕЛИ";
      targetEl.className = "tank-target";
      targetEl.style.borderColor = isStubborn ? "rgba(251, 191, 36, 0.85)" : "rgba(251, 113, 133, 0.65)";
      targetEl.innerHTML = `
        <div class="deck-meta" style="margin-bottom:4px;color:#93c5fd;">${APP.escapeHtml(item.label || "ОБЪЕКТ 2026")}</div>
        <div class="deck-text" style="font-size:15.5px;">${APP.escapeHtml(item.text)}</div>
      `;
    }

    function fire() {
      if (busy || idx >= targets.length) return;
      APP.SFX.unlock();
      const item = targets[idx];

      if (Array.isArray(item.stubbornReactions) && stubbornHits < item.stubbornReactions.length) {
        APP.SFX.ricochet();
        APP.haptic("warning");
        noteEl.className = "stage-note";
        noteEl.textContent = item.stubbornReactions[stubbornHits];
        stubbornHits++;
        targetEl.classList.remove("ricochet");
        void targetEl.offsetWidth;
        targetEl.classList.add("ricochet");
        return;
      }

      busy = true;
      APP.SFX.cannon();
      APP.haptic("heavy");
      noteEl.className = "stage-note ok";
      noteEl.textContent = item.okMsg || "🎯 ЕСТЬ ПРОБИТИЕ! В ангар!";
      targetEl.classList.add("destroyed");

      const rect = targetEl.getBoundingClientRect();
      APP.BG.paperBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, p.accent);

      idx++;
      setTimeout(drawTarget, 380);
    }

    document.getElementById("tankFireBtn").addEventListener("click", fire);
    document.getElementById("tankScope").addEventListener("click", fire);
    drawTarget();
  }

  /* =========================================================================
     6. УНИКАЛЬНЫЙ ЭТАП: АНТИСТРЕСС-ПУЗЫРИ И ГИРЛЯНДА (ЛАДА)
  ========================================================================= */
  function renderBubbles(cfg, num, total) {
    const items = Array.isArray(cfg.items) ? cfg.items : [];
    const popped = items.map(() => false);
    const hits = items.map(() => 0);

    APP.armIdleHelp(
      cfg.helpText || "Нажимай на пузыри с лишними мыслями 2026-го, чтобы зажечь всю гирлянду. Самый упрямый пузырь нужно лопнуть несколько раз!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "ОСТАВЛЯЕМ В 2026"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="garland-row" id="garlandRow">
          ${items.map((_, i) => `<span class="garland-bulb" id="bulb${i}"></span>`).join("")}
        </div>

        <div class="bubbles-grid" id="bubblesGrid">
          ${items.map((it, i) => {
            const isStubborn = Array.isArray(it.stubbornReactions) && it.stubbornReactions.length > 0;
            return `<button type="button" class="bubble-btn ${isStubborn ? "stubborn" : ""}" data-bidx="${i}">${APP.escapeHtml(it.text)}</button>`;
          }).join("")}
        </div>

        <div class="stage-note" id="bubbleNote"></div>
        <button type="button" class="btn btn-primary" id="bubbleNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Дальше, к теплу →")}</button>
      </section>
    `;

    const noteEl = document.getElementById("bubbleNote");
    const nextBtn = document.getElementById("bubbleNextBtn");

    function updateGarland() {
      const litCount = popped.filter(Boolean).length;
      items.forEach((_, i) => {
        const bulb = document.getElementById(`bulb${i}`);
        if (bulb) bulb.classList.toggle("lit", i < litCount);
      });
      if (litCount >= items.length) {
        APP.SFX.sonar();
        APP.haptic("success");
        nextBtn.disabled = false;
      }
    }

    document.querySelectorAll("#bubblesGrid .bubble-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        APP.SFX.unlock();
        const i = Number(btn.dataset.bidx);
        if (popped[i]) return;
        const it = items[i];

        if (Array.isArray(it.stubbornReactions) && hits[i] < it.stubbornReactions.length) {
          noteEl.className = "stage-note";
          noteEl.textContent = it.stubbornReactions[hits[i]];
          hits[i]++;
          APP.SFX.err();
          APP.haptic("warning");
          triggerShake(btn);
          return;
        }

        popped[i] = true;
        APP.SFX.pop();
        APP.haptic("medium");
        btn.classList.add("popped");
        btn.textContent = `✨ ${it.poppedLabel || "Отпущено"}`;

        const rect = btn.getBoundingClientRect();
        APP.BG.paperBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, "#fbbf24");

        noteEl.className = "stage-note ok";
        noteEl.textContent = it.popNote || "Минус один повод для загонов — плюс один огонёк на гирлянде!";
        updateGarland();
      });
    });

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });
  }

  /* =========================================================================
     7. УНИКАЛЬНЫЙ ЭТАП: МОНТАЖНЫЙ СТОЛ 2026 (ЛЕРА)
  ========================================================================= */
  function renderFilm(cfg, num, total) {
    const p = APP.getActiveProfile();
    const cards = Array.isArray(cfg.cards) ? cfg.cards : [];
    let idx = 0;
    let stubbornHits = 0;

    APP.armIdleHelp(
      cfg.helpText || "Смахивай лишние сцены 2026-го в сторону или жми кнопку «Вырезать сцену». Последняя сцена упрямая — дожимай её несколько раз!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "МОНТАЖ 2026"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="deck-arena" id="filmArena"></div>
        <div class="stage-note" id="filmNote"></div>
        <button type="button" class="btn btn-primary btn-sm" id="filmCutBtn">${APP.escapeHtml(cfg.cutBtn || "✂️ Вырезать из финала")}</button>

        <div class="deck-footer">
          <span>ВЫРЕЗАНО СЦЕН: <strong id="filmCount">0/${cards.length}</strong></span>
          <span>СВАЙП ◀ ▶</span>
        </div>
      </section>
    `;

    const arena = document.getElementById("filmArena");
    const noteEl = document.getElementById("filmNote");
    const countEl = document.getElementById("filmCount");

    function drawFrame() {
      countEl.textContent = `${idx}/${cards.length}`;
      if (idx >= cards.length) {
        APP.SFX.sonar();
        APP.haptic("success");
        arena.innerHTML = `<div style="text-align:center;color:#fde68a;font-weight:700;font-size:15px;">${APP.escapeHtml(cfg.doneText || "✓ Черновой монтаж готов — всё лишнее осталось на полу монтажной!")}</div>`;
        setTimeout(() => APP.goNextStage(), 850);
        return;
      }

      const item = cards[idx];
      const isStubborn = Array.isArray(item.stubbornReactions) && item.stubbornReactions.length > 0;
      stubbornHits = 0;

      arena.innerHTML = `
        <div class="film-card ${isStubborn ? "stubborn" : ""}" id="activeFilmCard">
          <div class="deck-meta">${APP.escapeHtml(item.scene || `СЦЕНА #0${idx + 1}`)}</div>
          <div class="deck-text">${APP.escapeHtml(item.text)}</div>
          <div class="deck-meta">${isStubborn ? "⚠️ НЕ ХОЧЕТ УХОДИТЬ ИЗ КАДРА" : "Смахни в сторону или вырежи"}</div>
        </div>
      `;

      bindSwipeCard(document.getElementById("activeFilmCard"), dir => cutScene(dir));
    }

    function cutScene(dir) {
      if (idx >= cards.length) return;
      APP.SFX.unlock();
      const item = cards[idx];
      const cardEl = document.getElementById("activeFilmCard");

      if (Array.isArray(item.stubbornReactions) && stubbornHits < item.stubbornReactions.length) {
        noteEl.className = "stage-note";
        noteEl.textContent = item.stubbornReactions[stubbornHits];
        stubbornHits++;
        APP.SFX.err();
        APP.haptic("warning");
        triggerShake(cardEl);
        return;
      }

      APP.SFX.shred();
      APP.haptic("medium");
      noteEl.className = "stage-note ok";
      noteEl.textContent = item.okMsg || "";

      if (cardEl) {
        const rect = cardEl.getBoundingClientRect();
        APP.BG.paperBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, p.accent);
        cardEl.classList.add(dir === "right" ? "fly-right" : "fly-left");
      }

      idx++;
      setTimeout(drawFrame, 260);
    }

    document.getElementById("filmCutBtn").addEventListener("click", () => cutScene("right"));
    drawFrame();
  }

  /* =========================================================================
     8. УНИКАЛЬНЫЙ ЭТАП: ВЫБОР ФИЛЬМА ЗА 10 СЕКУНД (ДИМА)
  ========================================================================= */
  function renderMovie(cfg, num, total) {
    const options = Array.isArray(cfg.options) ? cfg.options : [];
    const totalSec = Number(cfg.seconds) || 10;
    let left = totalSec;
    let tries = 0;
    let solved = false;

    APP.armIdleHelp(
      cfg.helpText || "Попробуй выбрать пару вариантов — когда ужин уже почти остыл, откроется единственно верное решение!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "ВЕЧЕРНИЙ КВЕСТ"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:11px;color:var(--muted);margin-bottom:5px;">
          <span>ДО ОСТЫВАНИЯ УЖИНА:</span>
          <span id="movieTimerTxt">${totalSec}.0с</span>
        </div>
        <div class="movie-timer-track"><div class="movie-timer-fill" id="movieTimerFill"></div></div>

        <div class="movie-grid" id="movieGrid">
          ${options.map((o, i) => `
            <button type="button" class="movie-opt" data-midx="${i}">${APP.escapeHtml(o.label)}</button>
          `).join("")}
        </div>

        <div class="stage-note" id="movieNote"></div>
        <button type="button" class="btn btn-primary" id="movieNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Продолжить →")}</button>
      </section>
    `;

    const timerTxt = document.getElementById("movieTimerTxt");
    const timerFill = document.getElementById("movieTimerFill");
    const noteEl = document.getElementById("movieNote");
    const nextBtn = document.getElementById("movieNextBtn");

    const intervalId = setInterval(() => {
      if (solved) return;
      left = Math.max(0, left - 0.2);
      if (timerTxt) timerTxt.textContent = `${left.toFixed(1)}с`;
      if (timerFill) timerFill.style.width = `${(left / totalSec) * 100}%`;
      if (left <= 0) {
        left = totalSec;
        if (noteEl && !noteEl.textContent) {
          noteEl.className = "stage-note";
          noteEl.textContent = cfg.timeoutNote || "⏰ 10 секунд вышли, ужин подогрели заново — классика! Пробуй выбрать вариант.";
        }
      }
    }, 200);
    APP.registerStageCleanup(() => clearInterval(intervalId));

    document.querySelectorAll("#movieGrid .movie-opt").forEach(btn => {
      btn.addEventListener("click", () => {
        if (solved) return;
        APP.SFX.unlock();
        const i = Number(btn.dataset.midx);
        const opt = options[i];

        if (opt.isWinner && (tries >= 1 || options.length <= 2)) {
          solved = true;
          clearInterval(intervalId);
          btn.classList.add("winner");
          noteEl.className = "stage-note ok";
          noteEl.textContent = opt.reply;
          APP.SFX.sonar();
          APP.haptic("success");
          nextBtn.disabled = false;
          return;
        }

        tries++;
        APP.SFX.click();
        APP.haptic("light");
        btn.classList.add("tried");
        noteEl.className = "stage-note";
        noteEl.textContent = opt.isWinner
          ? (opt.earlyReply || "Подожди, сначала надо хотя бы один раз поспорить над жанрами — традиция!")
          : opt.reply;
      });
    });

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });
  }

  /* =========================================================================
     9. УНИКАЛЬНЫЙ ЭТАП: МИНИ-ДИАЛОГ ОТ ПЕРВОГО ЛИЦА
  ========================================================================= */
  function renderDialogue(cfg, num, total) {
    const sender = cfg.sender || "Автор";
    const opening = Array.isArray(cfg.opening) ? cfg.opening : [];
    const choices = Array.isArray(cfg.choices) ? cfg.choices : [];
    let answered = false;

    APP.armIdleHelp(
      cfg.helpText || "Просто выбери любой ответ, который тебе сейчас ближе!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "ЛИЧНЫЙ ЧАТ"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        ${cfg.desc ? `<p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>` : ""}

        <div class="chat-thread" id="chatThread">
          ${opening.map(m => `
            <div class="chat-msg from-author">
              <div class="chat-sender">${APP.escapeHtml(sender)}</div>
              <div>${APP.escapeHtml(m)}</div>
            </div>
          `).join("")}
        </div>

        <div class="chat-choices" id="chatChoices">
          ${choices.map((c, i) => `
            <button type="button" class="chat-choice-btn" data-cidx="${i}">${APP.escapeHtml(c.label)}</button>
          `).join("")}
        </div>

        <button type="button" class="btn btn-primary" id="chatNextBtn" style="display:none;">
          ${APP.escapeHtml(cfg.nextBtn || "Дальше →")}
        </button>
      </section>
    `;

    const thread = document.getElementById("chatThread");
    const choicesBox = document.getElementById("chatChoices");
    const nextBtn = document.getElementById("chatNextBtn");

    document.querySelectorAll("#chatChoices .chat-choice-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (answered) return;
        answered = true;
        APP.SFX.unlock();
        APP.SFX.click();
        APP.haptic("selection");

        const choice = choices[Number(btn.dataset.cidx)];
        choicesBox.style.display = "none";

        const userMsg = document.createElement("div");
        userMsg.className = "chat-msg from-user";
        userMsg.textContent = choice.label;
        thread.appendChild(userMsg);

        if (choice.echo) {
          APP.STATE.dialogueEcho = choice.echo;
          APP.saveProgress();
        }

        setTimeout(() => {
          APP.SFX.sonar();
          APP.haptic("light");
          const rep = document.createElement("div");
          rep.className = "chat-msg from-author";
          rep.innerHTML = `<div class="chat-sender">${APP.escapeHtml(sender)}</div><div>${APP.escapeHtml(choice.reply)}</div>`;
          thread.appendChild(rep);
          nextBtn.style.display = "inline-flex";
        }, 380);
      });
    });

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });
  }

  /* =========================================================================
     10. УНИКАЛЬНЫЙ ЭТАП: ЗОЛОТОЙ ГАЧАПОН 2027 (ЛЕРА)
  ========================================================================= */
  function renderGacha(cfg, num, total) {
    const capsules = Array.isArray(cfg.capsules) ? cfg.capsules : [];
    let opened = 0;

    APP.armIdleHelp(
      cfg.helpText || "Нажми кнопку 3 раза, чтобы вытащить все три новогодние капсулы на 2027 год!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge gold">${APP.escapeHtml(badgeText(cfg, num, total, "ГАЧАПОН 2027"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="gacha-box">
          <div class="gacha-dome" id="gachaDome">
            ${capsules.map((c, i) => `<div class="gacha-orb" id="gOrb${i}">${APP.escapeHtml(c.icon || "🎁")}</div>`).join("")}
          </div>
          <button type="button" class="btn btn-gold btn-sm" id="gachaSpinBtn">
            ${APP.escapeHtml(cfg.spinBtn || "🎰 Крутить ручку (0/3)")}
          </button>
        </div>

        <div class="gacha-loot" id="gachaLoot"></div>
        <button type="button" class="btn btn-primary" id="gachaNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Продолжить →")}</button>
      </section>
    `;

    const spinBtn = document.getElementById("gachaSpinBtn");
    const lootBox = document.getElementById("gachaLoot");
    const nextBtn = document.getElementById("gachaNextBtn");

    function updateSpinLabel() {
      if (opened >= capsules.length) {
        spinBtn.disabled = true;
        spinBtn.textContent = "✨ Все капсулы 2027 открыты!";
        nextBtn.disabled = false;
      } else {
        spinBtn.textContent = `🎰 Крутить ручку (${opened}/${capsules.length})`;
      }
    }

    spinBtn.addEventListener("click", () => {
      if (opened >= capsules.length) return;
      APP.SFX.unlock();
      APP.SFX.gacha();
      APP.haptic("medium");

      const idx = opened;
      const cap = capsules[idx];
      const orb = document.getElementById(`gOrb${idx}`);
      if (orb) {
        orb.classList.add("spinning");
        setTimeout(() => { orb.classList.remove("spinning"); orb.classList.add("opened"); }, 320);
      }

      const item = document.createElement("div");
      item.className = "gacha-item";
      item.innerHTML = `
        <div style="font-family:var(--font-mono);font-size:11px;font-weight:700;color:#fde68a;margin-bottom:3px;">
          ${APP.escapeHtml(cap.icon || "✨")} ${APP.escapeHtml(cap.title)}
        </div>
        <div style="color:#f1f5f9;">${APP.escapeHtml(cap.text)}</div>
      `;
      lootBox.appendChild(item);

      const rect = spinBtn.getBoundingClientRect();
      APP.BG.paperBurst(rect.left + rect.width / 2, rect.top, "#fbbf24");

      opened++;
      updateSpinLabel();
    });

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });

    updateSpinLabel();
  }

  /* =========================================================================
     11. УФ-СКАНЕР (С ФИКСОМ ПОД iOS + ПАСХАЛКА #2)
  ========================================================================= */
  function renderUv(cfg, num, total) {
    let clueFound = false;
    let isDown = false;

    APP.armIdleHelp(
      cfg.helpText || "Поводи пальцем (или мышкой) по тёмному бланку в центре, чтобы проявить частоту. А в правом нижнем углу спрятана пасхалка!",
      () => {
        APP.closeChampagneHelp();
        clueFound = true;
        const btn = document.getElementById("uvNextBtn");
        if (btn) btn.disabled = false;
        APP.goNextStage();
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "УФ-СКАНЕР"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Прояви скрытую частоту")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "Поводи УФ-фонариком по бланку, чтобы прочитать скрытую надпись.")}</p>

        <div class="uv-pad" id="uvPad">
          <div class="uv-base">${APP.escapeHtml(cfg.docText)}</div>
          <div class="uv-beacon" id="uvBeacon">
            <div class="uv-beacon-ring"></div>
            <div class="uv-beacon-txt">ВОДИ ПАЛЬЦЕМ</div>
          </div>
          <div class="uv-hidden-layer" id="uvLayer">
            <div class="uv-clue-box">✦ ${APP.escapeHtml(cfg.clue)} ✦</div>
            <div class="uv-secret-corner">🥚 ${APP.escapeHtml(cfg.secretNote)}</div>
          </div>
        </div>

        <div id="uvStatus" style="min-height:20px;text-align:center;font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-bottom:10px;">
          ${APP.escapeHtml(cfg.promptText || "Наведи луч на центр бланка...")}
        </div>
        <button type="button" class="btn btn-primary" id="uvNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Дальше →")}</button>
      </section>
    `;

    const pad = document.getElementById("uvPad");
    const layer = document.getElementById("uvLayer");
    const beacon = document.getElementById("uvBeacon");
    const statusEl = document.getElementById("uvStatus");
    const nextBtn = document.getElementById("uvNextBtn");

    function updateLight(clientX, clientY, isTouch) {
      if (beacon && !beacon.classList.contains("hidden")) beacon.classList.add("hidden");
      const rect = pad.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const rawY = clientY - rect.top - (isTouch ? 36 : 0);
      const y = Math.max(0, Math.min(rect.height, rawY));
      layer.style.setProperty("--ux", `${x}px`);
      layer.style.setProperty("--uy", `${y}px`);

      if (!clueFound && y > rect.height * 0.4 && y < rect.height * 0.86 && x > rect.width * 0.14 && x < rect.width * 0.86) {
        clueFound = true;
        APP.SFX.sonar();
        APP.haptic("success");
        statusEl.innerHTML = `<span style="color:#6ee7b7;">✓ Проявлено: ${APP.escapeHtml(cfg.clue)}</span>`;
        nextBtn.disabled = false;
      }

      if (x > rect.width * 0.64 && y > rect.height * 0.7) {
        APP.unlockEgg("uv");
      }
    }

    pad.addEventListener("pointerdown", e => {
      APP.SFX.unlock();
      isDown = true;
      try { pad.setPointerCapture(e.pointerId); } catch (err) {}
      updateLight(e.clientX, e.clientY, e.pointerType === "touch");
    });

    pad.addEventListener("pointermove", e => {
      if (isDown || e.pointerType === "mouse") {
        updateLight(e.clientX, e.clientY, e.pointerType === "touch");
      }
    });

    function releaseLight() { isDown = false; }
    pad.addEventListener("pointerup", releaseLight);
    pad.addEventListener("pointercancel", releaseLight);

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });
  }

  /* =========================================================================
     12. КАЛИБРОВКА (ВОЛНА ИЛИ ТАХОМЕТР BMW)
  ========================================================================= */
  function renderCalibration(cfg, num, total) {
    const p = APP.getActiveProfile();
    const cal = Array.isArray(cfg.sliders) ? cfg.sliders : [];
    const vals = cal.map(c => Number(c.initial) || 25);
    const prevOk = cal.map(() => false);
    const isTach = cfg.mode === "tach";
    let locked = false;
    let firstRun = true;

    APP.armIdleHelp(
      cfg.helpText || `Выставь ползунки примерно в целевые зоны: ${cal.map(c => `${c.label} ≈ ${c.target}%`).join(", ")}.`,
      () => {
        APP.closeChampagneHelp();
        cal.forEach((c, i) => {
          vals[i] = c.target;
          const el = document.getElementById(`calRange${i}`);
          if (el) el.value = c.target;
        });
        checkLock();
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, isTach ? "ПРИБОРНАЯ ПАНЕЛЬ" : "КАЛИБРОВКА"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="osc-wrap"><canvas id="oscCanvas"></canvas></div>

        <div id="calSliders">
          ${cal.map((c, i) => `
            <div class="slider-row">
              <div class="slider-head">
                <span>${APP.escapeHtml(c.label)}</span>
                <span class="slider-val" id="calVal${i}">${vals[i]}%</span>
              </div>
              <input type="range" class="cyber-range" id="calRange${i}" min="0" max="100" value="${vals[i]}" />
            </div>
          `).join("")}
        </div>

        <button type="button" class="btn btn-primary" id="calNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Зафиксировать →")}</button>
      </section>
    `;

    const nextBtn = document.getElementById("calNextBtn");

    function checkLock() {
      let okCount = 0;
      cal.forEach((c, i) => {
        const tol = Number(c.tolerance) || 10;
        const isOk = Math.abs(vals[i] - c.target) <= tol;
        if (isOk) okCount++;
        if (!firstRun && isOk && !prevOk[i]) {
          APP.SFX.lockTick();
          APP.haptic("light");
        }
        prevOk[i] = isOk;
        const vEl = document.getElementById(`calVal${i}`);
        if (vEl) {
          vEl.textContent = isOk ? `${vals[i]}% ✓` : `${vals[i]}%`;
          vEl.classList.toggle("ok", isOk);
        }
      });
      firstRun = false;
      const allOk = okCount === cal.length;
      if (allOk && !locked) {
        locked = true;
        APP.SFX.sonar();
        APP.haptic("success");
      }
      nextBtn.disabled = !allOk;
    }

    cal.forEach((c, i) => {
      document.getElementById(`calRange${i}`).addEventListener("input", e => {
        APP.SFX.unlock();
        vals[i] = Number(e.target.value);
        checkLock();
      });
    });

    const cv = document.getElementById("oscCanvas");
    const octx = cv ? cv.getContext("2d") : null;
    let phase = 0;

    function drawCanvas() {
      if (!cv || !octx) return;
      const rect = cv.parentElement.getBoundingClientRect();
      const cw = Math.max(200, Math.floor(rect.width));
      const ch = Math.max(110, Math.floor(rect.height));
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      octx.clearRect(0, 0, cw, ch);

      const err = cal.reduce((acc, c, i) => acc + Math.abs(vals[i] - c.target), 0) / (Math.max(1, cal.length) * 100);
      const aligned = cal.every((c, i) => Math.abs(vals[i] - c.target) <= (c.tolerance || 10));

      if (isTach) {
        // Тахометр BMW для Вадима
        const cx = cw / 2;
        const cy = ch - 18;
        const r = Math.min(cw * 0.38, ch - 30);
        const startA = Math.PI;
        const endA = Math.PI * 2;

        // Базовая дуга
        octx.lineWidth = 10;
        octx.lineCap = "round";
        octx.strokeStyle = "rgba(148,163,184,0.2)";
        octx.beginPath();
        octx.arc(cx, cy, r, startA, endA);
        octx.stroke();

        // Оптимальная зелёная зона
        octx.strokeStyle = "rgba(52, 211, 153, 0.55)";
        octx.beginPath();
        octx.arc(cx, cy, r, Math.PI * 1.68, Math.PI * 1.88);
        octx.stroke();

        // Красная зона
        octx.strokeStyle = "rgba(251, 113, 133, 0.5)";
        octx.beginPath();
        octx.arc(cx, cy, r, Math.PI * 1.9, Math.PI * 2);
        octx.stroke();

        // Стрелка
        const avg = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
        const jitter = aligned ? Math.sin(phase * 2) * 0.01 : Math.sin(phase * 5) * err * 0.14;
        const needleA = Math.PI + (avg / 100) * Math.PI + jitter;

        octx.strokeStyle = aligned ? "#34d399" : "#3b82f6";
        octx.lineWidth = 3.5;
        octx.beginPath();
        octx.moveTo(cx, cy);
        octx.lineTo(cx + Math.cos(needleA) * (r - 12), cy + Math.sin(needleA) * (r - 12));
        octx.stroke();

        octx.fillStyle = "#fff";
        octx.beginPath();
        octx.arc(cx, cy, 6, 0, Math.PI * 2);
        octx.fill();

        octx.textAlign = "center";
        octx.font = "bold 12px monospace";
        octx.fillStyle = aligned ? "#6ee7b7" : "#93c5fd";
        octx.fillText(aligned ? "CHECK ENGINE: OFF ✓" : `RPM: ${Math.round(800 + avg * 62)}`, cx, cy - r * 0.42);
      } else {
        // Живой осциллограф
        octx.strokeStyle = "rgba(148,163,184,0.12)";
        octx.lineWidth = 1;
        octx.beginPath();
        octx.moveTo(0, ch / 2);
        octx.lineTo(cw, ch / 2);
        octx.stroke();

        octx.save();
        octx.setLineDash([6, 6]);
        octx.strokeStyle = "rgba(52, 211, 153, 0.55)";
        octx.lineWidth = 2;
        octx.beginPath();
        for (let x = 0; x <= cw; x += 4) {
          const y = ch / 2 + Math.sin(x * 0.035 + phase) * (ch * 0.3);
          if (x === 0) octx.moveTo(x, y); else octx.lineTo(x, y);
        }
        octx.stroke();
        octx.restore();

        octx.strokeStyle = aligned ? "#34d399" : (p.accent || "#38bdf8");
        octx.lineWidth = 2.6;
        octx.beginPath();
        for (let x = 0; x <= cw; x += 4) {
          const y = ch / 2
            + Math.sin(x * (0.035 + err * 0.07) + phase * (1 + err * 1.4)) * (ch * (0.3 + err * 0.14))
            + Math.sin(x * 0.11) * err * 18;
          if (x === 0) octx.moveTo(x, y); else octx.lineTo(x, y);
        }
        octx.stroke();
      }

      phase += 0.06;
      APP.setActiveRaf(requestAnimationFrame(drawCanvas));
    }

    checkLock();
    drawCanvas();

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });
  }

  /* =========================================================================
     13. РАДИОПЕРЕХВАТ (ЗАСЕЧКИ + АВТОЗАТУХАНИЕ ШУМА + ПАСХАЛКА #3)
  ========================================================================= */
  function renderRadio(cfg, num, total) {
    const p = APP.getActiveProfile();
    const signals = Array.isArray(cfg.signals) ? cfg.signals : [];
    const foundSet = new Set();
    let ghostFound = false;
    let curFreq = 95.0;

    APP.armIdleHelp(
      cfg.helpText || `Поймай частоты: ${signals.map(s => `${s.freq} MHz`).join(", ")}. А на 99.9 MHz спрятана пасхалка!`,
      () => {
        APP.closeChampagneHelp();
        signals.forEach((_, i) => foundSet.add(i));
        updateLog();
        const btn = document.getElementById("radioNextBtn");
        if (btn) btn.disabled = false;
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "РАДИОЭФИР"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Поймай 3 сигнала 2027")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "Настрой волну по точкам на шкале, чтобы послушать эфиры и узнать кодовое слово.")}</p>

        <div class="radio-display">
          <div class="radio-freq" id="radioFreqTxt">95.0 MHz</div>
          <div style="font-family:var(--font-mono);font-size:11px;color:var(--muted);margin-top:4px;" id="radioHintTxt">ПОИСК НЕСУЩЕЙ...</div>
          <div class="radio-meter-track"><div class="radio-meter-fill" id="radioMeter"></div></div>
        </div>

        <div class="radio-controls">
          <button type="button" class="step-btn" id="freqMinus">−.1</button>
          <div class="radio-slider-wrap">
            <div class="radio-ticks" id="radioTicks">
              ${signals.map((s, idx) => {
                const pct = Math.max(0, Math.min(100, ((s.freq - 88.0) / 20.0) * 100));
                return `<span class="radio-tick" data-tick="${idx}" style="left:${pct.toFixed(2)}%;"></span>`;
              }).join("")}
            </div>
            <input type="range" class="cyber-range" id="radioSlider" min="880" max="1080" step="1" value="950" />
          </div>
          <button type="button" class="step-btn" id="freqPlus">+.1</button>
        </div>

        <div class="radio-log" id="radioLog"></div>
        <button type="button" class="btn btn-primary" id="radioNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Открыть терминал →")}</button>
      </section>
    `;

    const freqTxt = document.getElementById("radioFreqTxt");
    const hintTxt = document.getElementById("radioHintTxt");
    const meter = document.getElementById("radioMeter");
    const slider = document.getElementById("radioSlider");
    const logEl = document.getElementById("radioLog");
    const nextBtn = document.getElementById("radioNextBtn");

    function updateLog() {
      let html = signals.map((s, idx) => {
        const ok = foundSet.has(idx);
        return `
          <div class="radio-item ${ok ? "found" : ""}">
            <div style="font-family:var(--font-mono);font-size:10.5px;color:${ok ? "#6ee7b7" : "var(--muted)"};margin-bottom:3px;">
              ${ok ? `✓ ${s.freq.toFixed(1)} MHz · ${APP.escapeHtml(s.title)}` : `ЭФИР #${idx + 1} · НЕ ПОЙМАН`}
            </div>
            <div>${ok ? APP.escapeHtml(s.text) : "Наведи ползунок на точку на шкале..."}</div>
          </div>
        `;
      }).join("");

      if (ghostFound) {
        html += `
          <div class="radio-item ghost-found">
            <div style="font-family:var(--font-mono);font-size:10.5px;color:#fde68a;margin-bottom:3px;">🥚 ПРИЗРАЧНАЯ ВОЛНА · 99.9 MHz</div>
            <div>${APP.escapeHtml(cfg.ghostText)}</div>
          </div>
        `;
      }
      logEl.innerHTML = html;

      document.querySelectorAll("#radioTicks .radio-tick").forEach(tk => {
        tk.classList.toggle("hit", foundSet.has(Number(tk.dataset.tick)));
      });

      if (foundSet.has(signals.length - 1)) nextBtn.disabled = false;
    }

    function applyFreq(valInt, withSound) {
      curFreq = Math.max(88.0, Math.min(108.0, valInt / 10));
      slider.value = Math.round(curFreq * 10);
      freqTxt.textContent = `${curFreq.toFixed(1)} MHz`;

      let bestDist = 99;
      let hitIdx = -1;
      signals.forEach((s, idx) => {
        const d = Math.abs(curFreq - s.freq);
        if (d < bestDist) bestDist = d;
        if (d <= 0.21) hitIdx = idx;
      });

      const ghostDist = Math.abs(curFreq - 99.9);
      const clarity = Math.max(0, 1 - Math.min(bestDist, ghostDist) / 2.2);
      meter.style.width = `${Math.round(clarity * 100)}%`;
      meter.style.background = (hitIdx >= 0 || ghostDist <= 0.16) ? "#34d399" : (p.accent || "#38bdf8");

      if (withSound) {
        APP.SFX.unlock();
        if (hitIdx >= 0 || ghostDist <= 0.16) {
          APP.SFX.stopRadio();
        } else {
          APP.SFX.setRadioNoise(Math.max(0.05, 1 - clarity * 0.92));
        }
      }

      if (ghostDist <= 0.16) {
        hintTxt.textContent = "🥚 ПОЙМАНА ПРИЗРАЧНАЯ ВОЛНА 99.9 MHz!";
        if (!ghostFound) {
          ghostFound = true;
          APP.unlockEgg("radio");
          updateLog();
        }
      } else if (hitIdx >= 0) {
        hintTxt.textContent = `✓ СИГНАЛ ПОЙМАН: ${signals[hitIdx].title.toUpperCase()}`;
        if (!foundSet.has(hitIdx)) {
          foundSet.add(hitIdx);
          APP.SFX.sonar();
          APP.haptic("success");
          updateLog();
        }
      } else if (clarity > 0.45) {
        hintTxt.textContent = "БЛИЗКО К СИГНАЛУ...";
      } else {
        hintTxt.textContent = "БЕЛЫЙ ШУМ...";
      }
    }

    slider.addEventListener("input", e => applyFreq(Number(e.target.value), true));
    document.getElementById("freqMinus").addEventListener("click", () => applyFreq(Math.round(curFreq * 10) - 1, true));
    document.getElementById("freqPlus").addEventListener("click", () => applyFreq(Math.round(curFreq * 10) + 1, true));
    nextBtn.addEventListener("click", () => {
      APP.SFX.stopRadio();
      APP.SFX.click();
      APP.goNextStage();
    });

    updateLog();
    applyFreq(950, false);
  }

  /* =========================================================================
     14. ХРОНО-ТЕРМИНАЛ / ПУЛЬТ (ПАСХАЛКА #4)
  ========================================================================= */
  function renderTerminal(cfg, num, total) {
    const codeword = APP.normalizeCmd(cfg.codeword || "2027");
    const aliases = Array.isArray(cfg.aliases) ? cfg.aliases.map(a => APP.normalizeCmd(a)).filter(Boolean) : [];
    const customCmds = {};
    if (cfg.commands && typeof cfg.commands === "object") {
      Object.keys(cfg.commands).forEach(k => { customCmds[APP.normalizeCmd(k)] = cfg.commands[k]; });
    }
    let fails = 0;

    APP.armIdleHelp(
      cfg.helpText || `Подсказка к паролю: ${cfg.hint} (а ещё здесь работают секретные команды: coffee, matrix, sudo, olivier!)`,
      () => {
        APP.closeChampagneHelp();
        const inp = document.getElementById("termInput");
        if (inp) {
          inp.value = String(cfg.codeword || "2027");
          document.getElementById("termSendBtn").click();
        }
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "ТЕРМИНАЛ"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Кодовое слово")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "Введи пароль из главного радиоэфира, чтобы перейти к запуску 2027 года.")}</p>

        <div class="term-box" id="termBox"></div>

        <div class="term-input-row">
          <input type="text" class="cyber-input" id="termInput" placeholder="${APP.escapeHtml(cfg.placeholder || "Введи пароль или help...")}" autocomplete="off" />
          <button type="button" class="btn btn-primary btn-sm" id="termSendBtn" style="width:auto;padding:0 16px;">Ввод</button>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-ghost btn-sm" id="termHintBtn">💡 Подсказка</button>
          <button type="button" class="btn btn-ghost btn-sm" id="termHelpBtn">⌨️ help</button>
        </div>
      </section>
    `;

    const box = document.getElementById("termBox");
    const input = document.getElementById("termInput");

    function addLine(txt, cls) {
      const div = document.createElement("div");
      div.className = "term-line" + (cls ? ` ${cls}` : "");
      div.textContent = txt;
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
    }

    addLine(cfg.welcome || "23:59:59 // Введи пароль из радио (или help):", "sys");

    function execCommand() {
      APP.SFX.unlock();
      const raw = input.value.trim();
      if (!raw) return;
      const cmd = APP.normalizeCmd(raw);
      input.value = "";
      addLine(`> ${raw}`);
      APP.SFX.keyBeep();

      if (cmd === codeword || aliases.includes(cmd)) {
        addLine(cfg.promptOk || "✓ ПРИНЯТО! Открываю финальный запуск 2027...", "gold");
        APP.SFX.sonar();
        APP.haptic("success");
        setTimeout(() => APP.goNextStage(), 750);
        return;
      }

      if (cmd === "help") {
        addLine(cfg.helpCmdText || "Секретные команды: coffee, matrix, sudo, olivier — попробуй любую! А для прохода введи пароль из радио.", "sys");
        return;
      }

      if (customCmds[cmd]) {
        addLine(customCmds[cmd], "gold");
        if (cmd === "matrix") APP.BG.paperBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, "#34d399");
        APP.unlockEgg("hacker");
        return;
      }

      if (cmd === "coffee") {
        addLine("☕ Двойной горячий кофе без тревожности подан!", "gold");
        APP.unlockEgg("hacker");
        return;
      }
      if (cmd === "matrix") {
        addLine("🟩 Зелёный свет на весь 2027 год включён!", "gold");
        APP.BG.paperBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, "#34d399");
        APP.unlockEgg("hacker");
        return;
      }
      if (cmd === "sudo") {
        addLine("⚡ Хорошая попытка! Права админа на 2027 откроются на следующем шаге 😉", "gold");
        APP.unlockEgg("hacker");
        return;
      }
      if (cmd === "olivier") {
        addLine("🥗 Стратегический запас оливье подтверждён: хватит до 3 января!", "gold");
        APP.unlockEgg("hacker");
        return;
      }

      fails++;
      APP.SFX.err();
      APP.haptic("error");
      addLine(`✕ «${raw}» не подошло. Глянь главный сигнал в радио или жми «Подсказка».`, "err");
      if (fails >= 3) APP.showChampagneButtonNow();
    }

    document.getElementById("termSendBtn").addEventListener("click", execCommand);
    input.addEventListener("keydown", e => { if (e.key === "Enter") execCommand(); });
    document.getElementById("termHintBtn").addEventListener("click", () => {
      APP.SFX.click();
      addLine(`💡 Подсказка: ${cfg.hint}`, "sys");
    });
    document.getElementById("termHelpBtn").addEventListener("click", () => {
      input.value = "help";
      execCommand();
    });
  }

  /* =========================================================================
     15. ФИНАЛЬНЫЙ РЕАКТОР / ENGINE START
  ========================================================================= */
  function renderReactor(cfg, num, total) {
    const isEngine = cfg.style === "engine";

    APP.armIdleHelp(
      cfg.helpText || "Просто зажми круглую кнопку пальцем (или мышкой) и держи 2 секунды до 100%!",
      () => {
        APP.closeChampagneHelp();
        APP.playMidnightCutscene(() => APP.goStage("finale"));
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card" style="text-align:center;">
        <div class="badge gold">${APP.escapeHtml(badgeText(cfg, num, total, isEngine ? "ENGINE START" : "ФИНАЛЬНЫЙ ЗАПУСК"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Переключаем на 2027")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "Удерживай кнопку пару секунд, чтобы перевести часы с 23:59:59 на 00:00:00!")}</p>

        <div class="reactor-zone">
          <button type="button" class="reactor-btn ${isEngine ? "engine-start" : ""}" id="reactorBtn">
            <svg class="reactor-svg" viewBox="0 0 180 180">
              <circle cx="90" cy="90" r="82" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="8"></circle>
              <circle id="reactorArc" cx="90" cy="90" r="82" fill="none" stroke="var(--gold)" stroke-width="8" stroke-linecap="round" stroke-dasharray="515.22" stroke-dashoffset="515.22"></circle>
            </svg>
            <div class="reactor-pct" id="reactorPct">${isEngine ? "START" : "0%"}</div>
            <div class="reactor-lbl">${APP.escapeHtml(cfg.btnLabel || "УДЕРЖИВАЙ")}</div>
          </button>
          <div style="font-family:var(--font-mono);font-size:11px;color:var(--muted);">${APP.escapeHtml(cfg.holdHint || "УДЕРЖИВАЙ 2.2 СЕКУНДЫ")}</div>
        </div>
      </section>
    `;

    const btn = document.getElementById("reactorBtn");
    const arc = document.getElementById("reactorArc");
    const pctEl = document.getElementById("reactorPct");
    const circ = 515.22;
    let holding = false;
    let startTs = 0;
    let lastTick = 0;
    let done = false;

    function step(ts) {
      if (!holding || done) return;
      const pct = Math.min(100, ((ts - startTs) / 2200) * 100);
      arc.style.strokeDashoffset = String(circ * (1 - pct / 100));
      pctEl.textContent = `${Math.floor(pct)}%`;

      if (ts - lastTick > 180) {
        lastTick = ts;
        APP.SFX.reactorTick(pct);
        APP.haptic(pct > 70 ? "medium" : "light");
      }

      if (pct >= 100) {
        done = true;
        holding = false;
        APP.playMidnightCutscene(() => APP.goStage("finale"));
        return;
      }
      APP.setActiveRaf(requestAnimationFrame(step));
    }

    function startHold(e) {
      if (done) return;
      e.preventDefault();
      APP.SFX.unlock();
      holding = true;
      startTs = performance.now();
      lastTick = 0;
      btn.classList.add("holding");
      APP.setActiveRaf(requestAnimationFrame(step));
    }

    function stopHold() {
      if (done || !holding) return;
      holding = false;
      btn.classList.remove("holding");
      arc.style.strokeDashoffset = String(circ);
      pctEl.textContent = isEngine ? "START" : "0%";
    }

    btn.addEventListener("pointerdown", startHold);
    btn.addEventListener("pointerup", stopHold);
    btn.addEventListener("pointerleave", stopHold);
    btn.addEventListener("pointercancel", stopHold);
  }

  /* =========================================================================
     16. ФИНАЛ (00:00:00), БОНУСЫ, 100% КОНЦОВКА И АРХИВ
  ========================================================================= */
  function renderFinale() {
    const p = APP.getActiveProfile();
    const stages = APP.getStages(p);
    const perks = (Array.isArray(p.perks) && p.perks.length) ? p.perks : ["✨ Удача x2 на весь 2027"];

    if (!APP.STATE.selectedPerk || !perks.includes(APP.STATE.selectedPerk)) {
      APP.STATE.selectedPerk = perks[0];
      APP.saveProgress();
    }

    const isGolden = APP.STATE.foundEggs.length >= 6;
    const root = document.getElementById("stageRoot");

    root.innerHTML = `
      <section class="card ${isGolden ? "golden-card" : ""}" style="text-align:center;">
        <div class="badge ${isGolden ? "gold" : ""}">
          ${isGolden ? "🏆 GOLDEN EDITION · 6/6 ПАСХАЛОК" : "✨ 2027 ЗАПУЩЕН"}
        </div>

        <div class="clock-box" style="margin-top:4px;cursor:default;">
          <div class="clock-digits zero">00:00:00</div>
          <div class="clock-sub">ВРЕМЯ: ${APP.formatDuration(APP.STATE.elapsedSeconds)} · ПАСХАЛКИ: ${APP.STATE.foundEggs.length}/6</div>
        </div>

        <h1 class="stage-title">${APP.escapeHtml(p.finaleTitle)}</h1>

        <div class="finale-body">
          ${(p.finaleParagraphs || []).map(t => `<p>${APP.escapeHtml(t)}</p>`).join("")}
          ${APP.STATE.dialogueEcho ? `<div class="dialogue-echo">${APP.escapeHtml(APP.STATE.dialogueEcho)}</div>` : ""}
          ${p.authorSignature ? `<div class="author-sign">— ${APP.escapeHtml(p.authorSignature)}</div>` : ""}
        </div>

        ${isGolden ? `
          <div class="secret-box">
            <div style="font-family:var(--font-mono);font-size:12px;font-weight:800;color:#fde68a;margin-bottom:6px;">${APP.escapeHtml(p.secretTitle)}</div>
            <div style="font-size:13.5px;line-height:1.5;color:#fef3c7;">${APP.escapeHtml(p.secretText)}</div>
          </div>
        ` : `
          <div style="padding:10px 12px;border-radius:14px;border:1px dashed var(--border);font-size:12px;color:var(--muted);margin-bottom:14px;">
            🥚 Собрано пасхалок: <strong style="color:#fff;">${APP.STATE.foundEggs.length}/6</strong>. Собери все 6, чтобы открыть секретную Golden-концовку и золотую открытку!
          </div>
        `}

        <div style="text-align:left;font-family:var(--font-mono);font-size:11px;color:var(--muted);letter-spacing:0.05em;">ВЫБЕРИ СВОЙ БОНУС НА 2027 ГОД:</div>
        <div class="perk-list" id="perkList">
          ${perks.map(pk => `
            <button type="button" class="perk-btn ${pk === APP.STATE.selectedPerk ? "selected" : ""}" data-perk="${APP.escapeHtml(pk)}">
              ${APP.escapeHtml(pk)}
            </button>
          `).join("")}
        </div>

        <button type="button" class="btn btn-gold" id="makePngBtn">
          🖼️ ${isGolden ? "Собрать Золотую открытку (PNG)" : "Собрать открытку 2027 (PNG)"}
        </button>

        <p style="margin:12px 0 0;font-size:11.5px;color:var(--muted);">
          ✨ Нажимай на тёмный фон вокруг карточки, чтобы запускать салюты!
        </p>

        <div class="archive-bar">
          <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--muted);text-align:left;">АРХИВ ЭТАПОВ (ДОСОБРАТЬ ПАСХАЛКИ):</div>
          <div class="archive-pills">
            <button type="button" class="archive-pill" data-arch="intro">Интро</button>
            ${stages.slice(0, -1).map((st, idx) => `
              <button type="button" class="archive-pill" data-arch="${idx + 1}">${idx + 1}. ${APP.escapeHtml(st.shortLabel || st.title)}</button>
            `).join("")}
          </div>
        </div>
      </section>

      <div style="text-align:center;">
        <button type="button" class="btn btn-ghost btn-sm" id="replaySelfBtn" style="width:auto;padding:9px 14px;font-size:12px;color:var(--muted);">
          🔄 Пройти заново
        </button>
      </div>
    `;

    document.querySelectorAll("#perkList .perk-btn").forEach(b => {
      b.addEventListener("click", () => {
        APP.SFX.click();
        APP.haptic("selection");
        APP.STATE.selectedPerk = b.dataset.perk;
        APP.saveProgress();
        document.querySelectorAll("#perkList .perk-btn").forEach(x => x.classList.toggle("selected", x === b));
      });
    });

    document.querySelectorAll("[data-arch]").forEach(b => {
      b.addEventListener("click", () => {
        APP.SFX.click();
        const v = b.dataset.arch;
        APP.goStage(v === "intro" ? "intro" : Number(v));
      });
    });

    document.getElementById("makePngBtn").addEventListener("click", () => {
      APP.SFX.sonar();
      APP.haptic("medium");
      APP.generatePngCard();
    });

    document.getElementById("replaySelfBtn").addEventListener("click", () => {
      APP.resetProgress(APP.STATE.activeKey);
      APP.showToast("🔄 Прогресс сброшен — погнали заново!");
      APP.goStage("intro");
    });
  }

  /* =========================================================================
     ДИСПЕТЧЕР ЭТАПОВ
  ========================================================================= */
  const RENDERERS = {
    sorter: renderSorter,
    stamps: renderStamps,
    tank: renderTank,
    bubbles: renderBubbles,
    film: renderFilm,
    movie: renderMovie,
    dialogue: renderDialogue,
    gacha: renderGacha,
    uv: renderUv,
    calibration: renderCalibration,
    radio: renderRadio,
    terminal: renderTerminal,
    reactor: renderReactor
  };

  function render(stage) {
    if (stage === "gatekeeper") return renderGatekeeper();
    if (stage === "intro") return renderIntro();
    if (stage === "finale") return renderFinale();

    const p = APP.getActiveProfile();
    const stages = APP.getStages(p);
    const num = Number(stage);
    const cfg = stages[num - 1];

    if (!cfg) return renderFinale();

    const fn = RENDERERS[cfg.type];
    if (fn) {
      fn(cfg, num, stages.length);
    } else {
      APP.goNextStage();
    }
  }

  APP.STAGES = { render, renderFinale };
})();