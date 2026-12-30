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

  function formatRichText(s) {
    return APP.escapeHtml(s).replace(/~~([^~]+)~~/g, "<del>$1</del>");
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
        <p class="stage-desc">Это личное новогоднее поздравление для конкретных людей. Если у тебя есть резервный код - введи его ниже.</p>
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
     2. ИНТРО (23:59:59 БЕЗ ДУБЛЯ + ПАСХАЛКА #1)
  ========================================================================= */
  function renderIntro() {
    const p = APP.getActiveProfile();
    let clockTaps = 0;
    const root = document.getElementById("stageRoot");
    const extraTitle = (p.introTitle && p.introTitle !== "23:59:59")
      ? `<h1 class="stage-title">${APP.escapeHtml(p.introTitle)}</h1>`
      : "";

    root.innerHTML = `
      <section class="card" style="text-align:center;">
        <div class="badge">${APP.escapeHtml(p.introBadge || "31 ДЕКАБРЯ · ВРЕМЯ ЗАВИСЛО")}</div>
        <div class="clock-box" id="introClockBox" title="Попробуй нажать несколько раз...">
          <div class="clock-digits glitch">23:59:59</div>
          <div class="clock-sub">${APP.escapeHtml(p.introClockSub || "КУРАНТЫ НА ПАУЗЕ · ЖДЁМ ЗАПУСКА")}</div>
        </div>
        ${extraTitle}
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
     3. СОРТИРОВЩИК 2026 / 2027 (ДИМА)
  ========================================================================= */
  function renderSorter(cfg, num, total) {
    const p = APP.getActiveProfile();
    const cards = Array.isArray(cfg.cards) ? cfg.cards : [];
    const leftLbl = cfg.leftLabel || "🗑️ В 2026";
    const rightLbl = cfg.rightLabel || "✨ В 2027";
    let idx = 0;
    let stubbornHits = 0;
    let busy = false;

    APP.armIdleHelp(
      cfg.helpText || "Раскладывай карточки: лишнее - влево (в утиль 2026), хорошее - вправо (берём в 2027). Упрямую карточку придётся смахнуть несколько раз!",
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
      busy = false;
      countEl.textContent = `${idx}/${cards.length}`;
      if (idx >= cards.length) {
        APP.SFX.sonar();
        APP.haptic("success");
        arena.innerHTML = `<div style="text-align:center;color:#6ee7b7;font-weight:700;font-size:15px;">${APP.escapeHtml(cfg.doneText || "✓ Всё разложено по полкам - лишнее осталось в 2026-м!")}</div>`;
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
      if (busy || idx >= cards.length) return;
      APP.SFX.unlock();
      const item = cards[idx];
      const cardEl = document.getElementById("activeSortCard");

      if (item.target && dir !== item.target) {
        APP.SFX.err();
        APP.haptic("warning");
        noteEl.className = "stage-note";
        noteEl.textContent = item.wrongMsg || (item.target === "left"
          ? "Эй, это точно не надо тащить в 2027-й! Смахивай влево!"
          : "Зачем выкидывать хорошее? Это забираем в 2027-й - вправо!");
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
      setTimeout(drawCard, 270);
    }

    document.getElementById("sortLeftBtn").addEventListener("click", () => handleChoice("left"));
    document.getElementById("sortRightBtn").addEventListener("click", () => handleChoice("right"));
    drawCard();
  }

  /* =========================================================================
     4. СТОЛ ПЕЧАТЕЙ / РАПОРТЫ (ЛЁША)
  ========================================================================= */
  function renderStamps(cfg, num, total) {
    const p = APP.getActiveProfile();
    const cards = Array.isArray(cfg.cards) ? cfg.cards : [];
    let idx = 0;
    let stubbornHits = 0;
    let busy = false;

    APP.armIdleHelp(
      cfg.helpText || "Ставь печать на каждый документ: лишнее - «ОТКЛОНИТЬ», нужное семье - «В 2027». Упрямый рапорт придётся отклонить несколько раз!",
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
          ? "Такое в 2027-й не подписываем - жми «ОТКЛОНИТЬ»!"
          : "Это точно нужно в новом году - жми «В 2027»!");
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
     5. ТАНКОВЫЙ ПРИЦЕЛ 2027 (ВАДИМ)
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
     6. АНТИСТРЕСС-ПУЗЫРИ И ГИРЛЯНДА (ЛАДА)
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
        noteEl.textContent = it.popNote || "Минус один повод для загонов - плюс один огонёк на гирлянде!";
        updateGarland();
      });
    });

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });
  }

  /* =========================================================================
     7. МОНТАЖНЫЙ СТОЛ 2026 (ЛЕРА)
  ========================================================================= */
  function renderFilm(cfg, num, total) {
    const p = APP.getActiveProfile();
    const cards = Array.isArray(cfg.cards) ? cfg.cards : [];
    let idx = 0;
    let stubbornHits = 0;
    let busy = false;

    APP.armIdleHelp(
      cfg.helpText || "Смахивай лишние сцены 2026-го в сторону или жми кнопку «Вырезать сцену». Последняя сцена упрямая - дожимай её несколько раз!",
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
      busy = false;
      countEl.textContent = `${idx}/${cards.length}`;
      if (idx >= cards.length) {
        APP.SFX.sonar();
        APP.haptic("success");
        arena.innerHTML = `<div style="text-align:center;color:#fde68a;font-weight:700;font-size:15px;">${APP.escapeHtml(cfg.doneText || "✓ Черновой монтаж готов - всё лишнее осталось на полу монтажной!")}</div>`;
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
      if (busy || idx >= cards.length) return;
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

      busy = true;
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
      setTimeout(drawFrame, 270);
    }

    document.getElementById("filmCutBtn").addEventListener("click", () => cutScene("right"));
    drawFrame();
  }

  /* =========================================================================
     8. СОТРИ ИНЕЙ СО СТЕКЛА (ДИМА, ЛАДА, ЛЕРА) + ПАСХАЛКА #2
  ========================================================================= */
  function renderFrost(cfg, num, total) {
    let clueFound = false;
    let isDown = false;
    let lastPt = null;
    let lastSfx = 0;
    const centerCells = new Set();
    const cornerCells = new Set();

    APP.armIdleHelp(
      cfg.helpText || "Просто потри пальцем (или мышкой) центр заиндевевшего стекла, чтобы увидеть подсказку. А в правом нижнем углу спрятана пасхалка!",
      () => {
        APP.closeChampagneHelp();
        const cv = document.getElementById("frostCanvas");
        if (cv) {
          const fctx = cv.getContext("2d");
          if (fctx) fctx.clearRect(0, 0, cv.width, cv.height);
        }
        revealClue();
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "ЗИМНЕЕ СТЕКЛО"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Сотри иней со стекла")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "Протри пальцем заиндевевшее окно, чтобы прочитать скрытую подсказку.")}</p>

        <div class="frost-pad" id="frostPad">
          <div class="frost-under">
            <div class="frost-doc">${APP.escapeHtml(cfg.docText)}</div>
            <div class="frost-clue">✦ ${APP.escapeHtml(cfg.clue)} ✦</div>
            <div class="frost-secret">🥚 ${APP.escapeHtml(cfg.secretNote)}</div>
          </div>
          <canvas class="frost-canvas" id="frostCanvas"></canvas>
        </div>

        <div id="frostStatus" style="min-height:20px;text-align:center;font-family:var(--font-mono);font-size:12px;color:var(--muted);margin-bottom:10px;">
          ${APP.escapeHtml(cfg.promptText || "Потри пальцем центр стекла...")}
        </div>
        <button type="button" class="btn btn-primary" id="frostNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Дальше →")}</button>
      </section>
    `;

    const pad = document.getElementById("frostPad");
    const cv = document.getElementById("frostCanvas");
    const statusEl = document.getElementById("frostStatus");
    const nextBtn = document.getElementById("frostNextBtn");
    const fctx = cv ? cv.getContext("2d") : null;

    function paintFrost() {
      if (!cv || !fctx || !pad) return;
      const rect = pad.getBoundingClientRect();
      const cw = Math.max(260, Math.floor(rect.width));
      const ch = Math.max(220, Math.floor(rect.height));
      cv.width = cw;
      cv.height = ch;

      fctx.globalCompositeOperation = "source-over";
      const g = fctx.createLinearGradient(0, 0, cw, ch);
      g.addColorStop(0, "rgba(205, 232, 250, 0.96)");
      g.addColorStop(0.5, "rgba(180, 214, 240, 0.95)");
      g.addColorStop(1, "rgba(195, 224, 246, 0.96)");
      fctx.fillStyle = g;
      fctx.fillRect(0, 0, cw, ch);

      for (let i = 0; i < 190; i++) {
        fctx.fillStyle = i % 2 === 0 ? "rgba(255, 255, 255, 0.42)" : "rgba(148, 197, 238, 0.35)";
        fctx.beginPath();
        fctx.arc(Math.random() * cw, Math.random() * ch, 1.5 + Math.random() * 5, 0, Math.PI * 2);
        fctx.fill();
      }
      fctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      fctx.lineWidth = 1.2;
      for (let i = 0; i < 24; i++) {
        const sx = Math.random() * cw;
        const sy = Math.random() * ch;
        const len = 14 + Math.random() * 24;
        const ang = Math.random() * Math.PI * 2;
        fctx.beginPath();
        fctx.moveTo(sx, sy);
        fctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        fctx.stroke();
      }

      fctx.fillStyle = "rgba(15, 23, 42, 0.65)";
      fctx.font = "bold 14px monospace";
      fctx.textAlign = "center";
      fctx.fillText(cfg.frostOverlayText || "❄️ ПРОТРИ ИНЕЙ ПАЛЬЦЕМ ❄️", cw / 2, ch / 2 + 5);
    }

    function revealClue() {
      if (clueFound) return;
      clueFound = true;
      APP.SFX.sonar();
      APP.haptic("success");
      statusEl.innerHTML = `<span style="color:#6ee7b7;">✓ Проявлено: ${APP.escapeHtml(cfg.clue)}</span>`;
      nextBtn.disabled = false;
    }

    function wipeAt(clientX, clientY) {
      if (!cv || !fctx) return;
      const rect = cv.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
      const sx = (x / rect.width) * cv.width;
      const sy = (y / rect.height) * cv.height;

      fctx.globalCompositeOperation = "destination-out";
      fctx.lineCap = "round";
      fctx.lineJoin = "round";
      fctx.lineWidth = 54;
      fctx.strokeStyle = "rgba(0,0,0,1)";
      fctx.fillStyle = "rgba(0,0,0,1)";

      if (lastPt) {
        fctx.beginPath();
        fctx.moveTo(lastPt.x, lastPt.y);
        fctx.lineTo(sx, sy);
        fctx.stroke();
      } else {
        fctx.beginPath();
        fctx.arc(sx, sy, 27, 0, Math.PI * 2);
        fctx.fill();
      }
      lastPt = { x: sx, y: sy };

      const now = performance.now();
      if (now - lastSfx > 95) {
        lastSfx = now;
        APP.SFX.frost();
      }

      const nx = x / rect.width;
      const ny = y / rect.height;
      const cell = `${Math.floor(nx * 10)}_${Math.floor(ny * 8)}`;

      if (nx > 0.16 && nx < 0.84 && ny > 0.36 && ny < 0.82) {
        centerCells.add(cell);
        if (centerCells.size >= 5) revealClue();
      }
      if (nx > 0.64 && ny > 0.72) {
        cornerCells.add(cell);
        if (cornerCells.size >= 2) APP.unlockEgg("uv");
      }
    }

    paintFrost();

    cv.addEventListener("pointerdown", e => {
      APP.SFX.unlock();
      isDown = true;
      lastPt = null;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      wipeAt(e.clientX, e.clientY);
    });

    cv.addEventListener("pointermove", e => {
      if (isDown) wipeAt(e.clientX, e.clientY);
    });

    function endWipe() { isDown = false; lastPt = null; }
    cv.addEventListener("pointerup", endWipe);
    cv.addEventListener("pointercancel", endWipe);

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });
  }

  /* =========================================================================
     9. ПУЛЬТ ТУМБЛЕРОВ «ТИХИЙ РЕЖИМ» (ЛЁША)
  ========================================================================= */
  function renderSwitches(cfg, num, total) {
    const list = Array.isArray(cfg.switches) ? cfg.switches : [];
    const values = list.map(sw => Boolean(sw.initial));
    const hits = list.map(() => 0);
    let unlocked = false;

    APP.armIdleHelp(
      cfg.helpText || "Переключи тумблеры так, чтобы всё лишнее было ВЫКЛ, а всё нужное семье - ВКЛ. Один назойливый тумблер придётся вырубить несколько раз!",
      () => {
        APP.closeChampagneHelp();
        list.forEach((sw, i) => {
          values[i] = Boolean(sw.target);
          hits[i] = 99;
        });
        syncUI();
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "ПУЛЬТ УПРАВЛЕНИЯ"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="switch-list" id="switchList">
          ${list.map((sw, i) => `
            <div class="switch-row" id="swRow${i}" data-sw="${i}">
              <div class="switch-info">
                <div class="switch-label">${APP.escapeHtml(sw.label)}</div>
                <div class="switch-sub" id="swSub${i}"></div>
              </div>
              <button type="button" class="toggle-pill" id="swBtn${i}" aria-label="${APP.escapeHtml(sw.label)}"></button>
            </div>
          `).join("")}
        </div>

        <div class="stage-note" id="swNote"></div>
        <button type="button" class="btn btn-primary" id="swNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Пульт настроен →")}</button>
      </section>
    `;

    const noteEl = document.getElementById("swNote");
    const nextBtn = document.getElementById("swNextBtn");

    function syncUI() {
      let okCount = 0;
      list.forEach((sw, i) => {
        const val = values[i];
        const isReady = val === Boolean(sw.target);
        if (isReady) okCount++;

        const row = document.getElementById(`swRow${i}`);
        const sub = document.getElementById(`swSub${i}`);
        const btn = document.getElementById(`swBtn${i}`);
        if (row) row.classList.toggle("ready", isReady);
        if (sub) sub.textContent = val ? (sw.subOn || "ВКЛ") : (sw.subOff || "ВЫКЛ");
        if (btn) {
          btn.classList.remove("on", "danger-on");
          if (val) btn.classList.add(sw.target ? "on" : "danger-on");
        }
      });

      const allReady = okCount === list.length;
      if (allReady && !unlocked) {
        unlocked = true;
        APP.SFX.sonar();
        APP.haptic("success");
        noteEl.className = "stage-note ok";
        noteEl.textContent = cfg.doneNote || "✓ Всё лишнее вырублено! Включаем нормальный режим 2027.";
      }
      nextBtn.disabled = !allReady;
    }

    list.forEach((sw, i) => {
      const btn = document.getElementById(`swBtn${i}`);
      if (!btn) return;
      btn.addEventListener("click", () => {
        APP.SFX.unlock();
        const nextVal = !values[i];

        if (
          Array.isArray(sw.stubbornReactions) &&
          nextVal === Boolean(sw.target) &&
          hits[i] < sw.stubbornReactions.length
        ) {
          const msg = sw.stubbornReactions[hits[i]];
          hits[i]++;
          values[i] = nextVal;
          syncUI();
          APP.SFX.toggle(nextVal);

          setTimeout(() => {
            values[i] = !nextVal;
            syncUI();
            APP.SFX.err();
            APP.haptic("warning");
            noteEl.className = "stage-note";
            noteEl.textContent = msg;
            triggerShake(document.getElementById(`swRow${i}`));
          }, 260);
          return;
        }

        values[i] = nextVal;
        APP.SFX.toggle(nextVal);
        APP.haptic("light");
        if (nextVal === Boolean(sw.target) && sw.okNote) {
          noteEl.className = "stage-note ok";
          noteEl.textContent = sw.okNote;
        }
        syncUI();
      });
    });

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });

    syncUI();
  }

  /* =========================================================================
     10. КОНСТРУКТОР ИДЕАЛЬНОГО ВЕЧЕРА (ЛАДА)
  ========================================================================= */
  function renderBuilder(cfg, num, total) {
    const ingredients = Array.isArray(cfg.ingredients) ? cfg.ingredients : [];
    const needCount = Number(cfg.slotsCount) || 4;
    const picked = [];

    APP.armIdleHelp(
      cfg.helpText || `Выбери ${needCount} приятных ингредиента для идеального вечера в 2027-м - лишние загоны сразу отскочат!`,
      () => {
        APP.closeChampagneHelp();
        ingredients.forEach((ing, i) => {
          if (ing.good && picked.length < needCount && !picked.includes(i)) picked.push(i);
        });
        syncBuilder();
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "КОНСТРУКТОР УЮТА"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="formula-box">
          <div style="font-family:var(--font-mono);font-size:11px;color:#fde68a;text-align:center;" id="formulaHead">
            ФОРМУЛА 2027 (0/${needCount})
          </div>
          <div class="formula-slots" id="formulaSlots"></div>
        </div>

        <div class="ing-grid" id="ingGrid">
          ${ingredients.map((ing, i) => `
            <button type="button" class="ing-chip" data-ing="${i}">${APP.escapeHtml(ing.label)}</button>
          `).join("")}
        </div>

        <div class="stage-note" id="builderNote"></div>
        <button type="button" class="btn btn-primary" id="builderNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Формула готова →")}</button>
      </section>
    `;

    const headEl = document.getElementById("formulaHead");
    const slotsEl = document.getElementById("formulaSlots");
    const noteEl = document.getElementById("builderNote");
    const nextBtn = document.getElementById("builderNextBtn");

    function syncBuilder() {
      headEl.textContent = `${cfg.formulaLabel || "ФОРМУЛА 2027"} (${picked.length}/${needCount})`;
      let html = "";
      for (let i = 0; i < needCount; i++) {
        if (i < picked.length) {
          const ing = ingredients[picked[i]];
          html += `<div class="formula-slot filled">${APP.escapeHtml(ing.shortLabel || ing.label)}</div>`;
        } else {
          html += `<div class="formula-slot">Слот #${i + 1}</div>`;
        }
      }
      slotsEl.innerHTML = html;

      document.querySelectorAll("#ingGrid .ing-chip").forEach(btn => {
        btn.classList.toggle("picked", picked.includes(Number(btn.dataset.ing)));
      });

      if (picked.length >= needCount) {
        nextBtn.disabled = false;
      }
    }

    document.querySelectorAll("#ingGrid .ing-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        APP.SFX.unlock();
        const i = Number(btn.dataset.ing);
        if (picked.includes(i) || picked.length >= needCount) return;
        const ing = ingredients[i];

        if (!ing.good) {
          APP.SFX.err();
          APP.haptic("warning");
          noteEl.className = "stage-note";
          noteEl.textContent = ing.reply || "Не-не, такое в идеальный вечер не кладём!";
          triggerShake(btn);
          return;
        }

        picked.push(i);
        APP.SFX.pop();
        APP.haptic("light");
        noteEl.className = "stage-note ok";
        noteEl.textContent = ing.reply || "Отличный выбор!";

        const rect = btn.getBoundingClientRect();
        APP.BG.paperBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, "#fbbf24");

        syncBuilder();
        if (picked.length >= needCount) {
          APP.SFX.sonar();
          APP.haptic("success");
        }
      });
    });

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });

    syncBuilder();
  }

  /* =========================================================================
     11. НОВОГОДНИЙ ТВ-ПУЛЬТ (ЛАДА И ЛЕРА) + ПАСХАЛКА #3
  ========================================================================= */
  function renderTv(cfg, num, total) {
    const channels = Array.isArray(cfg.channels) ? cfg.channels : [];
    const secretCh = Number(cfg.secretChannel) || 99;
    const hintCh = secretCh - 1;
    const watched = new Set();
    let currentCh = channels.length ? Number(channels[0].num) : 1;

    APP.armIdleHelp(
      cfg.helpText || `Пощёлкай все три главных канала (${channels.map(c => c.num).join(", ")}), чтобы узнать пароль. А на канале ${secretCh} спрятана пасхалка!`,
      () => {
        APP.closeChampagneHelp();
        channels.forEach(c => watched.add(Number(c.num)));
        if (channels.length) tune(Number(channels[channels.length - 1].num), false);
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "НОВОГОДНИЙ ЭФИР"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Новогодний ТВ-пульт")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "Попереключай каналы пультом, чтобы посмотреть выпуски на 2027 год и узнать пароль.")}</p>

        <div class="tv-frame">
          <div class="tv-screen" id="tvScreen">
            <div class="tv-ch-badge" id="tvChBadge">CH 01</div>
            <div class="tv-title" id="tvTitle">Настройка...</div>
            <div class="tv-text" id="tvText">...</div>
          </div>
        </div>

        <div class="tv-remote">
          <div class="tv-preset-row" id="tvPresets">
            ${channels.map(c => `
              <button type="button" class="tv-ch-btn" data-ch="${c.num}">CH ${String(c.num).padStart(2, "0")}</button>
            `).join("")}
            <button type="button" class="tv-ch-btn secret" data-ch="${hintCh}">CH ${hintCh}</button>
          </div>
          <div class="tv-manual-row">
            <button type="button" class="step-btn" id="tvMinus">-</button>
            <input type="number" class="cyber-input" id="tvInput" min="1" max="99" placeholder="Канал 01-99..." style="text-align:center;" />
            <button type="button" class="btn btn-ghost btn-sm" id="tvGoBtn" style="width:auto;padding:10px 13px;">ОК</button>
            <button type="button" class="step-btn" id="tvPlus">+</button>
          </div>
        </div>

        <button type="button" class="btn btn-primary" id="tvNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Перейти к паролю →")}</button>
      </section>
    `;

    const screen = document.getElementById("tvScreen");
    const badgeEl = document.getElementById("tvChBadge");
    const titleEl = document.getElementById("tvTitle");
    const textEl = document.getElementById("tvText");
    const inputEl = document.getElementById("tvInput");
    const nextBtn = document.getElementById("tvNextBtn");

    function tune(chNum, withSound) {
      const n = Math.max(1, Math.min(99, Math.round(Number(chNum) || 1)));
      currentCh = n;
      if (inputEl) inputEl.value = String(n);

      if (withSound) {
        APP.SFX.unlock();
        APP.SFX.tvZap();
        APP.haptic("light");
      }

      if (screen) {
        screen.classList.remove("zapping");
        void screen.offsetWidth;
        screen.classList.add("zapping");
      }

      const mainCh = channels.find(c => Number(c.num) === n);
      if (n === secretCh) {
        badgeEl.textContent = `🥚 CH ${secretCh} · СЕКРЕТНЫЙ ЭФИР`;
        titleEl.textContent = cfg.secretTitle || "Тайная трансляция 2027";
        textEl.textContent = cfg.secretText || "Секретный канал найден!";
        APP.unlockEgg("radio");
      } else if (mainCh) {
        badgeEl.textContent = `📺 CH ${String(n).padStart(2, "0")} · В ЭФИРЕ`;
        titleEl.textContent = mainCh.title;
        textEl.textContent = mainCh.text;
        if (!watched.has(n)) {
          watched.add(n);
          if (withSound) { APP.SFX.sonar(); APP.haptic("success"); }
        }
      } else if (n === hintCh) {
        badgeEl.textContent = `📡 CH ${hintCh} · ПОМЕХИ`;
        titleEl.textContent = "Сплошной новогодний снег...";
        textEl.textContent = cfg.hintChText || "Ничего не ловит... хотя кажется, на самом следующем канале (+) кто-то шепчет!";
      } else {
        badgeEl.textContent = `📡 CH ${String(n).padStart(2, "0")} · НЕТ СИГНАЛА`;
        titleEl.textContent = "Праздничная профилактика";
        textEl.textContent = cfg.idleText || "Здесь пока крутят «Иронию судьбы» по сотому кругу. Попробуй кнопки каналов ниже!";
      }

      document.querySelectorAll("#tvPresets .tv-ch-btn").forEach(b => {
        const bNum = Number(b.dataset.ch);
        b.classList.toggle("active", bNum === n);
        b.classList.toggle("found", watched.has(bNum));
      });

      const lastMain = channels.length ? Number(channels[channels.length - 1].num) : 0;
      if (watched.has(lastMain)) nextBtn.disabled = false;
    }

    document.querySelectorAll("#tvPresets .tv-ch-btn").forEach(b => {
      b.addEventListener("click", () => tune(Number(b.dataset.ch), true));
    });
    document.getElementById("tvMinus").addEventListener("click", () => tune(currentCh - 1, true));
    document.getElementById("tvPlus").addEventListener("click", () => tune(currentCh + 1, true));
    document.getElementById("tvGoBtn").addEventListener("click", () => tune(inputEl.value, true));
    inputEl.addEventListener("keydown", e => { if (e.key === "Enter") tune(inputEl.value, true); });
    nextBtn.addEventListener("click", () => { APP.SFX.click(); APP.goNextStage(); });

    tune(currentCh, false);
  }

  /* =========================================================================
     12. ВЫБОР ФИЛЬМА ЗА 15 СЕКУНД (ДИМА) - АВТОВЫБОР ПО ТАЙМЕРУ
  ========================================================================= */
  function renderMovie(cfg, num, total) {
    const options = Array.isArray(cfg.options) ? cfg.options : [];
    const totalSec = Number(cfg.seconds) || 15;
    let left = totalSec;
    let tries = 0;
    let solved = false;

    APP.armIdleHelp(
      cfg.helpText || "Попробуй выбрать пару вариантов (или просто дождись конца таймера) - и идеальный вариант на вечер найдётся сам!",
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

    function lockWinner(winIdx, message) {
      if (solved) return;
      solved = true;
      clearInterval(intervalId);
      const btns = document.querySelectorAll("#movieGrid .movie-opt");
      btns.forEach((b, idx) => {
        if (idx === winIdx) b.classList.add("winner");
        else b.classList.add("tried");
      });
      noteEl.className = "stage-note ok";
      noteEl.textContent = message;
      APP.SFX.sonar();
      APP.haptic("success");
      nextBtn.disabled = false;
    }

    const intervalId = setInterval(() => {
      if (solved) return;
      left = Math.max(0, left - 0.2);
      if (timerTxt) timerTxt.textContent = `${left.toFixed(1)}с`;
      if (timerFill) timerFill.style.width = `${(left / totalSec) * 100}%`;

      if (left <= 0) {
        const winIdx = Math.max(0, options.findIndex(o => o.isWinner));
        lockWinner(
          winIdx,
          cfg.timeoutAutoReply || "⏰ Время вышло, ужин почти остыл! Ладно, я подскажу - включаем проверенную классику, безотказный вариант."
        );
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
          lockWinner(i, opt.reply);
          return;
        }

        tries++;
        APP.SFX.click();
        APP.haptic("light");
        btn.classList.add("tried");
        noteEl.className = "stage-note";
        noteEl.textContent = opt.isWinner
          ? (opt.earlyReply || "Подожди, по традиции сначала надо отвергнуть хотя бы один другой вариант!")
          : opt.reply;
      });
    });

    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });
  }

  /* =========================================================================
     13. МИНИ-ДИАЛОГ ОТ ПЕРВОГО ЛИЦА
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
              <div>${formatRichText(m)}</div>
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
          rep.innerHTML = `<div class="chat-sender">${APP.escapeHtml(sender)}</div><div>${formatRichText(choice.reply)}</div>`;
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
     14. ЗОЛОТОЙ ГАЧАПОН-АВТОМАТ НА CANVAS С 2D-ФИЗИКОЙ (ЛЕРА)
  ========================================================================= */
  function renderGacha(cfg, num, total) {
    const capsules = Array.isArray(cfg.capsules) ? cfg.capsules : [];
    let opened = 0;
    let phase = "idle"; // "idle" | "spinning" | "dropping" | "opening"
    let phaseTime = 0;
    let crankBase = 0;
    let crankAngle = 0;
    let flapAngle = 0;
    let flapVel = 0;
    let cardShownForTurn = false;
    let stopped = false;

    const W = 320;
    const H = 292;
    const gx = 160;
    const gy = 95;
    const gr = 77;
    const cx = 114;
    const cy = 222;
    const chuteX = 168;
    const chuteY = 188;
    const chuteW = 74;
    const chuteH = 68;
    const chuteFloorY = chuteY + chuteH - 22;

    const palette = [
      ["#fbbf24", "#fef3c7"],
      ["#fb7185", "#ffe4e6"],
      ["#38bdf8", "#e0f2fe"],
      ["#c084fc", "#f3e8ff"],
      ["#34d399", "#d1fae5"],
      ["#f59e0b", "#fffbeb"]
    ];

    const totalBalls = Math.max(6, capsules.length + 3);
    const balls = [];
    for (let i = 0; i < totalBalls; i++) {
      const col = palette[i % palette.length];
      const row = Math.floor(i / 3);
      const colIdx = i % 3;
      balls.push({
        x: gx - 34 + colIdx * 34 + (row % 2 === 0 ? 0 : 12),
        y: gy + 36 - row * 34,
        vx: 0,
        vy: 0,
        r: 17,
        rot: (i * 0.9) % (Math.PI * 2),
        vr: 0,
        topCol: col[0],
        botCol: col[1],
        prizeIdx: i < capsules.length ? i : -1,
        inGlobe: true
      });
    }

    let dropBall = null;
    const sparkles = [];

    APP.registerStageCleanup(() => {
      stopped = true;
    });

    APP.armIdleHelp(
      cfg.helpText || "Нажми на золотую ручку автомата (или кнопку ниже) 3 раза, чтобы вытащить все капсулы на 2027 год!",
      () => { APP.closeChampagneHelp(); APP.goNextStage(); }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge gold">${APP.escapeHtml(badgeText(cfg, num, total, "ГАЧАПОН 2027"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title)}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc)}</p>

        <div class="gacha-wrap">
          <canvas class="gacha-canvas" id="gachaCanvas"></canvas>
          <button type="button" class="btn btn-gold btn-sm" id="gachaSpinBtn">
            🎰 Повернуть ручку (0/${capsules.length})
          </button>
        </div>

        <div class="gacha-loot" id="gachaLoot"></div>
        <button type="button" class="btn btn-primary" id="gachaNextBtn" disabled>${APP.escapeHtml(cfg.nextBtn || "Продолжить →")}</button>
      </section>
    `;

    const cv = document.getElementById("gachaCanvas");
    const ctx = cv ? cv.getContext("2d") : null;
    const spinBtn = document.getElementById("gachaSpinBtn");
    const lootBox = document.getElementById("gachaLoot");
    const nextBtn = document.getElementById("gachaNextBtn");

    if (cv && ctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function rr(x, y, w, h, r) {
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

    function spawnSparkles(x, y, count) {
      const cols = ["#fde68a", "#fbbf24", "#ffffff", "#fb7185", "#38bdf8"];
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = 45 + Math.random() * 115;
        sparkles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          life: 1,
          size: 2 + Math.random() * 2.5,
          color: cols[i % cols.length]
        });
      }
    }

    function drawCapsule(x, y, r, rot, topCol, botCol, alpha, split) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(x, y);
      ctx.rotate(rot);

      const sep = split || 0;

      // Верхняя цветная половинка
      ctx.save();
      ctx.translate(-sep * 0.35, -sep);
      ctx.rotate(-sep * 0.025);
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.arc(0, 0, r, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Блик на верхней половинке
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, Math.PI * 1.18, Math.PI * 1.48);
      ctx.stroke();
      ctx.restore();

      // Нижняя светлая половинка
      ctx.save();
      ctx.translate(sep * 0.35, sep);
      ctx.rotate(sep * 0.025);
      ctx.fillStyle = botCol;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Ободок стыка (пока капсула целая)
      if (sep < 2) {
        ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-r + 1, 0);
        ctx.lineTo(r - 1, 0);
        ctx.stroke();
      }

      ctx.restore();
    }

    function appendLootCard(cap) {
      const item = document.createElement("div");
      item.className = "gacha-item";
      item.innerHTML = `
        <div style="font-family:var(--font-mono);font-size:11px;font-weight:700;color:#fde68a;margin-bottom:3px;">
          ${APP.escapeHtml(cap.icon || "✨")} ${APP.escapeHtml(cap.title)}
        </div>
        <div style="color:#f1f5f9;">${APP.escapeHtml(cap.text)}</div>
      `;
      lootBox.appendChild(item);
    }

    function updateButtons() {
      const done = opened >= capsules.length;
      const busy = phase !== "idle";
      spinBtn.disabled = done || busy;
      if (done && !busy) {
        spinBtn.textContent = "✨ Все капсулы 2027 получены!";
        nextBtn.disabled = false;
      } else if (busy) {
        spinBtn.textContent = "⚙️ Автомат работает...";
      } else {
        spinBtn.textContent = `🎰 Повернуть ручку (${opened}/${capsules.length})`;
      }
    }

    function spinOnce() {
      if (phase !== "idle" || opened >= capsules.length) return;
      APP.SFX.unlock();
      APP.SFX.crank();
      APP.haptic("medium");

      phase = "spinning";
      phaseTime = 0;
      crankBase = crankAngle;
      cardShownForTurn = false;
      dropBall = null;

      // Стартовый мягкий импульс шарам внутри купола
      balls.forEach(b => {
        if (!b.inGlobe) return;
        b.vx += (Math.random() - 0.5) * 180;
        b.vy -= 140 + Math.random() * 110;
        b.vr += (Math.random() - 0.5) * 8;
      });

      updateButtons();
    }

    function stepPhysics(dt) {
      phaseTime += dt;

      // 1. Вращение ручки и вихрь в куполе
      if (phase === "spinning") {
        const dur = 0.82;
        const t = Math.min(1, phaseTime / dur);
        // Плавное ускорение и замедление (easeInOutCubic)
        const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        crankAngle = crankBase + ease * Math.PI * 2;

        const swirlPower = Math.sin(t * Math.PI) * 920;
        balls.forEach(b => {
          if (!b.inGlobe) return;
          const dx = b.x - gx;
          const dy = b.y - gy;
          const d = Math.hypot(dx, dy) || 1;
          b.vx += (-dy / d) * swirlPower * dt;
          b.vy += ((dx / d) * swirlPower - 260 * Math.sin(t * Math.PI)) * dt;
          b.vr += 6 * Math.sin(t * Math.PI) * dt;
        });

        if (t >= 1) {
          crankAngle = crankBase + Math.PI * 2;
          const prizeBall = balls.find(b => b.inGlobe && b.prizeIdx === opened)
            || balls.find(b => b.inGlobe);
          const cap = capsules[opened] || { icon: "🎁", title: "2027", text: "" };

          if (prizeBall) prizeBall.inGlobe = false;

          dropBall = {
            x: chuteX + chuteW / 2,
            y: chuteY - 14,
            vy: 90,
            r: 19,
            rot: prizeBall ? prizeBall.rot : 0,
            vr: 5.5,
            topCol: prizeBall ? prizeBall.topCol : "#fbbf24",
            botCol: prizeBall ? prizeBall.botCol : "#fef3c7",
            icon: cap.icon || "🎁",
            bounces: 0
          };

          phase = "dropping";
          phaseTime = 0;
          APP.SFX.gacha();
          APP.haptic("light");
        }
      }

      // 2. Падение и реалистичный отскок капсулы в лотке
      if (phase === "dropping" && dropBall) {
        dropBall.vy += 1050 * dt;
        dropBall.y += dropBall.vy * dt;
        dropBall.rot += dropBall.vr * dt;

        // Шторка лотка отклоняется при проходе капсулы
        if (dropBall.y > chuteY - 6 && dropBall.y < chuteY + 34 && dropBall.vy > 0) {
          flapVel += (0.85 - flapAngle) * 28 * dt;
        }

        if (dropBall.y >= chuteFloorY) {
          dropBall.y = chuteFloorY;
          if (Math.abs(dropBall.vy) > 95 && dropBall.bounces < 2) {
            dropBall.vy = -dropBall.vy * 0.42;
            dropBall.vr *= 0.5;
            dropBall.bounces++;
            APP.SFX.click();
          } else {
            dropBall.vy = 0;
            dropBall.vr = 0;
            phase = "opening";
            phaseTime = 0;
          }
        }
      }

      // 3. Плавное раскрытие капсулы на две половинки
      if (phase === "opening" && dropBall) {
        // Мягко выравниваем и слегка приподнимаем капсулу к центру лотка
        dropBall.y += (chuteY + chuteH / 2 + 2 - dropBall.y) * Math.min(1, dt * 8);
        dropBall.rot *= Math.max(0, 1 - dt * 10);

        if (phaseTime >= 0.24 && !cardShownForTurn) {
          cardShownForTurn = true;
          APP.SFX.pop();
          APP.haptic("success");
          spawnSparkles(dropBall.x, dropBall.y, 18);
          if (capsules[opened]) appendLootCard(capsules[opened]);
        }

        if (phaseTime >= 0.92) {
          opened++;
          dropBall = null;
          phase = "idle";
          phaseTime = 0;
          updateButtons();
        }
      }

      // Пружина шторки лотка
      flapVel += (0 - flapAngle) * 42 * dt;
      flapVel *= Math.pow(0.06, dt);
      flapAngle += flapVel * dt;

      // Физика всех шаров внутри купола (всегда активна - никаких телепортаций)
      const activeBalls = balls.filter(b => b.inGlobe);
      activeBalls.forEach(b => {
        b.vy += 680 * dt;
        b.vx *= Math.pow(0.45, dt);
        b.vy *= Math.pow(0.65, dt);
        b.vr *= Math.pow(0.25, dt);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
      });

      // Итеративное разрешение столкновений (устойчивая стопка без дрожания)
      for (let iter = 0; iter < 3; iter++) {
        for (let i = 0; i < activeBalls.length; i++) {
          const b1 = activeBalls[i];

          // Стенка стеклянного купола
          const dx = b1.x - gx;
          const dy = b1.y - gy;
          const dist = Math.hypot(dx, dy) || 0.001;
          const maxR = gr - b1.r - 3;
          if (dist > maxR) {
            const nx = dx / dist;
            const ny = dy / dist;
            b1.x = gx + nx * maxR;
            b1.y = gy + ny * maxR;
            const vn = b1.vx * nx + b1.vy * ny;
            if (vn > 0) {
              b1.vx -= (1.42) * vn * nx;
              b1.vy -= (1.42) * vn * ny;
              b1.vr += (b1.vx * ny - b1.vy * nx) * 0.015;
            }
          }

          // Плоское донышко купола (у горлышка)
          const floorY = gy + gr - 10;
          if (b1.y + b1.r > floorY) {
            b1.y = floorY - b1.r;
            if (b1.vy > 0) b1.vy = -b1.vy * 0.35;
            b1.vx *= 0.92;
          }

          // Столкновение шаров между собой
          for (let j = i + 1; j < activeBalls.length; j++) {
            const b2 = activeBalls[j];
            const cdx = b2.x - b1.x;
            const cdy = b2.y - b1.y;
            const cdist = Math.hypot(cdx, cdy) || 0.001;
            const minDist = b1.r + b2.r + 0.5;
            if (cdist < minDist) {
              const nx = cdx / cdist;
              const ny = cdy / cdist;
              const overlap = (minDist - cdist) * 0.5;
              b1.x -= nx * overlap;
              b1.y -= ny * overlap;
              b2.x += nx * overlap;
              b2.y += ny * overlap;

              const rvx = b2.vx - b1.vx;
              const rvy = b2.vy - b1.vy;
              const vn = rvx * nx + rvy * ny;
              if (vn < 0) {
                const imp = -1.32 * vn * 0.5;
                b1.vx -= imp * nx;
                b1.vy -= imp * ny;
                b2.vx += imp * nx;
                b2.vy += imp * ny;
              }
            }
          }
        }
      }

      // Искры раскрытия
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 240 * dt;
        s.life -= dt * 1.45;
        if (s.life <= 0) sparkles.splice(i, 1);
      }
    }

    function drawScene() {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);

      // Мягкое фоновое свечение за автоматом
      const bgGlow = ctx.createRadialGradient(gx, 130, 12, gx, 135, 145);
      bgGlow.addColorStop(0, "rgba(251, 191, 36, 0.16)");
      bgGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, W, H);

      // 1. Стеклянный купол (задник)
      const globeBg = ctx.createRadialGradient(gx - 22, gy - 26, 8, gx, gy, gr);
      globeBg.addColorStop(0, "rgba(255, 255, 255, 0.16)");
      globeBg.addColorStop(0.65, "rgba(30, 22, 46, 0.72)");
      globeBg.addColorStop(1, "rgba(12, 8, 22, 0.92)");
      ctx.fillStyle = globeBg;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();

      // 2. Капсулы внутри купола (с клиппингом по стеклу)
      ctx.save();
      ctx.beginPath();
      ctx.arc(gx, gy, gr - 2, 0, Math.PI * 2);
      ctx.clip();
      balls.forEach(b => {
        if (b.inGlobe) drawCapsule(b.x, b.y, b.r, b.rot, b.topCol, b.botCol, 1, 0);
      });
      ctx.restore();

      // 3. Обод и стеклянный блик купола
      ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(gx, gy, gr - 11, Math.PI * 1.12, Math.PI * 1.38);
      ctx.stroke();

      // Верхняя крышечка автомата
      const capGrad = ctx.createLinearGradient(gx - 42, 10, gx + 42, 26);
      capGrad.addColorStop(0, "#f59e0b");
      capGrad.addColorStop(0.5, "#fde68a");
      capGrad.addColorStop(1, "#b45309");
      ctx.fillStyle = capGrad;
      rr(gx - 38, 12, 76, 15, 8);
      ctx.fill();

      // 4. Корпус автомата (нижняя база)
      const bodyGrad = ctx.createLinearGradient(60, 160, 60, 278);
      bodyGrad.addColorStop(0, "#35264c");
      bodyGrad.addColorStop(1, "#181026");
      ctx.fillStyle = bodyGrad;
      rr(60, 162, 200, 114, 22);
      ctx.fill();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Золотой воротничок между куполом и базой
      ctx.fillStyle = capGrad;
      rr(96, 156, 128, 15, 7);
      ctx.fill();

      // 5. Механическая вращающаяся ручка (слева)
      ctx.save();
      ctx.translate(cx, cy);

      // Подложка ручки
      ctx.fillStyle = "#0e0918";
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Поворот самой ручки
      ctx.rotate(crankAngle);
      const knobGrad = ctx.createRadialGradient(-6, -6, 4, 0, 0, 26);
      knobGrad.addColorStop(0, "#fde68a");
      knobGrad.addColorStop(0.6, "#f59e0b");
      knobGrad.addColorStop(1, "#92400e");
      ctx.fillStyle = knobGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.fill();

      // Поперечина-рычаг
      ctx.fillStyle = "#fffbeb";
      rr(-26, -6.5, 52, 13, 6.5);
      ctx.fill();
      ctx.strokeStyle = "rgba(120, 53, 15, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Точка-ориентир, чтобы чётко видеть вращение
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.arc(16, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 6. Лоток выдачи (справа)
      ctx.save();
      rr(chuteX, chuteY, chuteW, chuteH, 14);
      ctx.fillStyle = "#080510";
      ctx.fill();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.clip();

      if (!dropBall) {
        ctx.fillStyle = "rgba(148, 163, 184, 0.48)";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.fillText(opened >= capsules.length ? "ПУСТО ✓" : "ЛОТОК", chuteX + chuteW / 2, chuteY + 38);
      } else if (phase === "dropping") {
        drawCapsule(dropBall.x, dropBall.y, dropBall.r, dropBall.rot, dropBall.topCol, dropBall.botCol, 1, 0);
      } else if (phase === "opening") {
        const openT = Math.max(0, (phaseTime - 0.2) / 0.55);
        const split = Math.min(26, openT * 26);
        const capAlpha = Math.max(0, 1 - openT * 1.15);

        // Золотое свечение при раскрытии
        if (openT > 0) {
          const glow = ctx.createRadialGradient(dropBall.x, dropBall.y, 2, dropBall.x, dropBall.y, 34);
          glow.addColorStop(0, `rgba(253, 230, 138, ${Math.max(0, 0.8 - openT * 0.5)})`);
          glow.addColorStop(1, "rgba(251, 191, 36, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(dropBall.x, dropBall.y, 34, 0, Math.PI * 2);
          ctx.fill();

          // Вылетающая иконка приза
          ctx.save();
          const iconScale = Math.min(1.15, 0.4 + openT * 1.1);
          ctx.translate(dropBall.x, dropBall.y + 8);
          ctx.scale(iconScale, iconScale);
          ctx.font = "24px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(dropBall.icon, 0, 0);
          ctx.restore();
        }

        if (capAlpha > 0.02) {
          drawCapsule(dropBall.x, dropBall.y, dropBall.r, dropBall.rot, dropBall.topCol, dropBall.botCol, capAlpha, split);
        }
      }

      // Верхняя подвижная шторка лотка
      const flapH = Math.max(4, 22 * Math.cos(Math.min(1.3, flapAngle)));
      ctx.fillStyle = "rgba(148, 163, 184, 0.16)";
      ctx.fillRect(chuteX, chuteY, chuteW, flapH);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(chuteX, chuteY + flapH);
      ctx.lineTo(chuteX + chuteW, chuteY + flapH);
      ctx.stroke();

      ctx.restore();

      // 7. Золотые искры поверх лотка
      sparkles.forEach(s => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    let lastTs = 0;
    function frame(ts) {
      if (stopped) return;
      const dt = lastTs ? Math.min(0.033, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      stepPhysics(dt);
      drawScene();
      APP.setActiveRaf(requestAnimationFrame(frame));
    }

    if (cv) cv.addEventListener("click", spinOnce);
    spinBtn.addEventListener("click", spinOnce);
    nextBtn.addEventListener("click", () => {
      APP.SFX.click();
      APP.goNextStage();
    });

    updateButtons();
    APP.setActiveRaf(requestAnimationFrame(frame));
  }

  /* =========================================================================
     15. УФ-СКАНЕР (ЛЁША, ВАДИМ) + ПАСХАЛКА #2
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
     16. КАЛИБРОВКА (ВОЛНА ИЛИ ТАХОМЕТР BMW)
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
        const cx = cw / 2;
        const cy = ch - 18;
        const r = Math.min(cw * 0.38, ch - 30);

        octx.lineWidth = 10;
        octx.lineCap = "round";
        octx.strokeStyle = "rgba(148,163,184,0.2)";
        octx.beginPath();
        octx.arc(cx, cy, r, Math.PI, Math.PI * 2);
        octx.stroke();

        octx.strokeStyle = "rgba(52, 211, 153, 0.55)";
        octx.beginPath();
        octx.arc(cx, cy, r, Math.PI * 1.68, Math.PI * 1.88);
        octx.stroke();

        octx.strokeStyle = "rgba(251, 113, 133, 0.5)";
        octx.beginPath();
        octx.arc(cx, cy, r, Math.PI * 1.9, Math.PI * 2);
        octx.stroke();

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
     17. РАДИОПЕРЕХВАТ (БЕЗ ТОЧЕК + УДЕРЖАНИЕ ЧАСТОТЫ 0.85 СЕК + ПАСХАЛКА #3)
  ========================================================================= */
  function renderRadio(cfg, num, total) {
    const p = APP.getActiveProfile();
    const signals = Array.isArray(cfg.signals) ? cfg.signals : [];
    const foundSet = new Set();
    const LOCK_MS = 850;
    let ghostFound = false;
    let curFreq = 95.0;
    let lockingKey = null;
    let lockStartTs = 0;

    APP.armIdleHelp(
      cfg.helpText || `В эфире спрятано ${signals.length} основных сигнала (${signals.map(s => `${s.freq} MHz`).join(", ")}) и секретная волна 99.9 MHz. Задержись на чистом сигнале на секунду!`,
      () => {
        APP.closeChampagneHelp();
        signals.forEach((_, i) => foundSet.add(i));
        cancelLock();
        updateLog();
        const btn = document.getElementById("radioNextBtn");
        if (btn) btn.disabled = false;
      }
    );

    const root = document.getElementById("stageRoot");
    root.innerHTML = `
      <section class="card">
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, "РАДИОЭФИР"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Поймай сигналы 2027")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "В диапазоне спрятано несколько сигналов. Крути настройку, следи за индикатором приёма и задержись на чистой частоте, чтобы зафиксировать эфир.")}</p>

        <div class="radio-display">
          <div class="radio-freq" id="radioFreqTxt">95.0 MHz</div>
          <div style="font-family:var(--font-mono);font-size:11px;color:var(--muted);margin-top:4px;" id="radioHintTxt">СКАНИРОВАНИЕ ЭФИРА...</div>
          <div class="radio-meter-track"><div class="radio-meter-fill" id="radioMeter"></div></div>
          <div class="radio-lock-track" id="radioLockTrack"><div class="radio-lock-fill" id="radioLockFill"></div></div>
        </div>

        <div class="radio-controls">
          <button type="button" class="step-btn" id="freqMinus">-.1</button>
          <div class="radio-slider-wrap">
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
    const lockTrack = document.getElementById("radioLockTrack");
    const lockFill = document.getElementById("radioLockFill");
    const slider = document.getElementById("radioSlider");
    const logEl = document.getElementById("radioLog");
    const nextBtn = document.getElementById("radioNextBtn");

    function cancelLock() {
      lockingKey = null;
      lockStartTs = 0;
      if (lockTrack) lockTrack.classList.remove("active");
      if (lockFill) lockFill.style.width = "0%";
    }

    function updateLog() {
      let html = signals.map((s, idx) => {
        const ok = foundSet.has(idx);
        return `
          <div class="radio-item ${ok ? "found" : ""}">
            <div style="font-family:var(--font-mono);font-size:10.5px;color:${ok ? "#6ee7b7" : "var(--muted)"};margin-bottom:3px;">
              ${ok ? `✓ ${s.freq.toFixed(1)} MHz · ${APP.escapeHtml(s.title)}` : `СИГНАЛ #${idx + 1} · НЕ ПОЙМАН`}
            </div>
            <div>${ok ? APP.escapeHtml(s.text) : "Найди волну по шкале приёма и удержи секунду..."}</div>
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

      if (foundSet.has(signals.length - 1)) nextBtn.disabled = false;
    }

    const lockInterval = setInterval(() => {
      if (!lockingKey) return;
      const elapsed = performance.now() - lockStartTs;
      const pct = Math.min(100, (elapsed / LOCK_MS) * 100);
      if (lockFill) lockFill.style.width = `${pct}%`;

      if (elapsed >= LOCK_MS) {
        const confirmed = lockingKey;
        cancelLock();

        if (confirmed === "ghost") {
          ghostFound = true;
          hintTxt.textContent = "🥚 ПОЙМАНА ПРИЗРАЧНАЯ ВОЛНА 99.9 MHz!";
          APP.unlockEgg("radio");
          updateLog();
        } else if (confirmed.startsWith("sig_")) {
          const hitIdx = Number(confirmed.slice(4));
          if (!foundSet.has(hitIdx)) {
            foundSet.add(hitIdx);
            hintTxt.textContent = `✓ СИГНАЛ ПОЙМАН: ${signals[hitIdx].title.toUpperCase()}`;
            APP.SFX.sonar();
            APP.haptic("success");
            updateLog();
          }
        }
      }
    }, 40);
    APP.registerStageCleanup(() => clearInterval(lockInterval));

    function applyFreq(valInt, withSound) {
      curFreq = Math.max(88.0, Math.min(108.0, valInt / 10));
      slider.value = Math.round(curFreq * 10);
      freqTxt.textContent = `${curFreq.toFixed(1)} MHz`;

      let bestDist = 99;
      let hitIdx = -1;
      signals.forEach((s, idx) => {
        const d = Math.abs(curFreq - s.freq);
        if (d < bestDist) bestDist = d;
        if (d <= 0.25) hitIdx = idx;
      });

      const ghostDist = Math.abs(curFreq - 99.9);
      const clarity = Math.max(0, 1 - Math.min(bestDist, ghostDist) / 2.8);
      meter.style.width = `${Math.round(clarity * 100)}%`;
      meter.style.background = (hitIdx >= 0 || ghostDist <= 0.18) ? "#34d399" : (p.accent || "#38bdf8");

      if (withSound) {
        APP.SFX.unlock();
        if (hitIdx >= 0 || ghostDist <= 0.18) {
          APP.SFX.stopRadio();
        } else {
          APP.SFX.setRadioNoise(Math.max(0.05, 1 - clarity * 0.92));
        }
      }

      if (ghostDist <= 0.18) {
        if (ghostFound) {
          cancelLock();
          hintTxt.textContent = "🥚 ПРИЗРАЧНАЯ ВОЛНА 99.9 MHz ПОЙМАНА!";
        } else {
          if (lockingKey !== "ghost") {
            lockingKey = "ghost";
            lockStartTs = performance.now();
            lockTrack.classList.add("active");
            if (withSound) APP.haptic("light");
          }
          hintTxt.textContent = "ЧТО-ТО ПРОБИВАЕТСЯ... УДЕРЖИВАЙ!";
        }
      } else if (hitIdx >= 0) {
        const key = `sig_${hitIdx}`;
        if (foundSet.has(hitIdx)) {
          cancelLock();
          hintTxt.textContent = `✓ СИГНАЛ ПОЙМАН: ${signals[hitIdx].title.toUpperCase()}`;
        } else {
          if (lockingKey !== key) {
            lockingKey = key;
            lockStartTs = performance.now();
            lockTrack.classList.add("active");
            if (withSound) APP.haptic("light");
          }
          hintTxt.textContent = "УДЕРЖИВАЙ ЧАСТОТУ ДЛЯ ЗАХВАТА...";
        }
      } else {
        cancelLock();
        if (clarity > 0.55) {
          hintTxt.textContent = "ОЧЕНЬ БЛИЗКО К СИГНАЛУ...";
        } else if (clarity > 0.25) {
          hintTxt.textContent = "ПОЙМАН ОТГОЛОСОК ВОЛНЫ...";
        } else {
          hintTxt.textContent = "БЕЛЫЙ ШУМ...";
        }
      }
    }

    slider.addEventListener("input", e => applyFreq(Number(e.target.value), true));
    document.getElementById("freqMinus").addEventListener("click", () => applyFreq(Math.round(curFreq * 10) - 1, true));
    document.getElementById("freqPlus").addEventListener("click", () => applyFreq(Math.round(curFreq * 10) + 1, true));
    nextBtn.addEventListener("click", () => {
      cancelLock();
      APP.SFX.stopRadio();
      APP.SFX.click();
      APP.goNextStage();
    });

    updateLog();
    applyFreq(950, false);
  }

  /* =========================================================================
     18. ТЕРМИНАЛ / УЮТНАЯ ШКАТУЛКА (3-СТУПЕНЧАТЫЕ ПОДСКАЗКИ + ПАСХАЛКА #4)
  ========================================================================= */
  function renderTerminal(cfg, num, total) {
    const isCozy = cfg.style === "cozy";
    const codeword = APP.normalizeCmd(cfg.codeword || "2027");
    const aliases = Array.isArray(cfg.aliases) ? cfg.aliases.map(a => APP.normalizeCmd(a)).filter(Boolean) : [];
    const customCmds = {};
    if (cfg.commands && typeof cfg.commands === "object") {
      Object.keys(cfg.commands).forEach(k => { customCmds[APP.normalizeCmd(k)] = cfg.commands[k]; });
    }

    const hints = (Array.isArray(cfg.hints) && cfg.hints.length >= 3)
      ? cfg.hints.slice(0, 3)
      : [
          cfg.hint || "Вспомни слово из главного эфира на прошлом этапе.",
          `Подсказка поточнее: слово состоит из ${String(cfg.codeword || "").length} букв и начинается на «${String(cfg.codeword || "").charAt(0).toUpperCase()}».`,
          `Прямой ответ: введи слово «${cfg.codeword}».`
        ];

    let hintStep = 0;
    let fails = 0;

    APP.armIdleHelp(
      cfg.helpText || `Можно нажать кнопку «Подсказка» под полем ввода (там 3 уровня до прямого ответа). А ещё здесь работают секретные слова: coffee, matrix, sudo, olivier!`,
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
        <div class="badge">${APP.escapeHtml(badgeText(cfg, num, total, isCozy ? "КОДОВЫЙ ЗАМОК" : "ТЕРМИНАЛ"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Кодовое слово")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "Введи пароль с прошлого этапа, чтобы перейти к запуску 2027 года.")}</p>

        <div class="${isCozy ? "cozy-term-box" : "term-box"}" id="termBox"></div>

        <div class="term-input-row">
          <input type="text" class="cyber-input" id="termInput" placeholder="${APP.escapeHtml(cfg.placeholder || (isCozy ? "Напиши кодовое слово..." : "Введи пароль или help..."))}" autocomplete="off" />
          <button type="button" class="btn btn-primary btn-sm" id="termSendBtn" style="width:auto;padding:0 16px;">${isCozy ? "Открыть" : "Ввод"}</button>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-ghost btn-sm" id="termHintBtn">💡 Подсказка (1/3)</button>
          <button type="button" class="btn btn-ghost btn-sm" id="termHelpBtn">${isCozy ? "✨ Секретные слова" : "⌨️ help"}</button>
        </div>
      </section>
    `;

    const box = document.getElementById("termBox");
    const input = document.getElementById("termInput");
    const hintBtn = document.getElementById("termHintBtn");

    function addLine(txt, cls) {
      const div = document.createElement("div");
      if (isCozy) {
        div.className = "cozy-line" + (cls ? ` ${cls}` : "");
      } else {
        div.className = "term-line" + (cls ? ` ${cls}` : "");
      }
      div.textContent = txt;
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
    }

    addLine(cfg.welcome || "23:59:59 // Введи пароль (или help):", isCozy ? "" : "sys");

    function execCommand() {
      APP.SFX.unlock();
      const raw = input.value.trim();
      if (!raw) return;
      const cmd = APP.normalizeCmd(raw);
      input.value = "";
      addLine(isCozy ? raw : `> ${raw}`, isCozy ? "user" : "");
      APP.SFX.keyBeep();

      if (cmd === codeword || aliases.includes(cmd)) {
        addLine(cfg.promptOk || "✓ ПРИНЯТО! Открываю финальный запуск 2027...", "gold");
        APP.SFX.sonar();
        APP.haptic("success");
        setTimeout(() => APP.goNextStage(), 750);
        return;
      }

      if (cmd === "help") {
        addLine(cfg.helpCmdText || "Секретные слова: coffee, matrix, sudo, olivier - попробуй любое! А для прохода введи пароль с прошлого этапа.", isCozy ? "" : "sys");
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
      addLine(`✕ «${raw}» не подошло. Глянь главный сигнал на прошлом этапе или жми «Подсказка».`, "err");
      if (fails >= 3) APP.showChampagneButtonNow();
    }

    document.getElementById("termSendBtn").addEventListener("click", execCommand);
    input.addEventListener("keydown", e => { if (e.key === "Enter") execCommand(); });

    hintBtn.addEventListener("click", () => {
      if (hintStep >= hints.length) return;
      APP.SFX.click();
      const lvl = hintStep + 1;
      const cls = lvl === 3 ? "gold" : (isCozy ? "" : "sys");
      addLine(`💡 Подсказка ${lvl}/3: ${hints[hintStep]}`, cls);
      hintStep++;
      if (hintStep >= hints.length) {
        hintBtn.textContent = "💡 Ответ открыт";
        hintBtn.disabled = true;
      } else {
        hintBtn.textContent = `💡 Подсказка (${hintStep + 1}/3)`;
      }
    });

    document.getElementById("termHelpBtn").addEventListener("click", () => {
      input.value = "help";
      execCommand();
    });
  }

  /* =========================================================================
     19. ФИНАЛЬНЫЙ РЕАКТОР (ENGINE START / ЁЛКА / КИНО-ХЛОПУШКА / ПРИНТЕР)
  ========================================================================= */
  function renderReactor(cfg, num, total) {
    const style = cfg.style || "default";
    const styleClassMap = {
      engine: "engine-start",
      tree: "tree",
      clapper: "clapper",
      printer: "printer"
    };
    const idleTextMap = {
      engine: "START",
      tree: "🎄",
      clapper: "🎬",
      printer: "🖨️"
    };
    const extraCls = styleClassMap[style] || "";
    const idleText = cfg.idleText || idleTextMap[style] || "0%";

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
        <div class="badge gold">${APP.escapeHtml(badgeText(cfg, num, total, "ФИНАЛЬНЫЙ ЗАПУСК"))}</div>
        <h2 class="stage-title">${APP.escapeHtml(cfg.title || "Переключаем на 2027")}</h2>
        <p class="stage-desc">${APP.escapeHtml(cfg.desc || "Удерживай кнопку пару секунд, чтобы перевести часы с 23:59:59 на 00:00:00!")}</p>

        <div class="reactor-zone">
          <button type="button" class="reactor-btn ${extraCls}" id="reactorBtn">
            <svg class="reactor-svg" viewBox="0 0 180 180">
              <circle cx="90" cy="90" r="82" fill="none" stroke="rgba(148,163,184,0.2)" stroke-width="8"></circle>
              <circle id="reactorArc" cx="90" cy="90" r="82" fill="none" stroke="var(--gold)" stroke-width="8" stroke-linecap="round" stroke-dasharray="515.22" stroke-dashoffset="515.22"></circle>
            </svg>
            <div class="reactor-pct" id="reactorPct">${APP.escapeHtml(idleText)}</div>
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

    function formatProgress(pct) {
      if (style === "clapper") {
        if (pct < 33) return "3...";
        if (pct < 66) return "2...";
        if (pct < 96) return "1...";
        return "МОТОР!";
      }
      if (style === "printer") {
        return `${Math.round(25 + pct * 1.85)}°C`;
      }
      return `${Math.floor(pct)}%`;
    }

    function step(ts) {
      if (!holding || done) return;
      const pct = Math.min(100, ((ts - startTs) / 2200) * 100);
      arc.style.strokeDashoffset = String(circ * (1 - pct / 100));
      pctEl.textContent = formatProgress(pct);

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
      pctEl.textContent = idleText;
    }

    btn.addEventListener("pointerdown", startHold);
    btn.addEventListener("pointerup", stopHold);
    btn.addEventListener("pointerleave", stopHold);
    btn.addEventListener("pointercancel", stopHold);
  }

  /* =========================================================================
     20. ФИНАЛ (00:00:00), БОНУСЫ, 100% КОНЦОВКА И АРХИВ
  ========================================================================= */
  /* Голосовое поздравление: один плеер на профиль, чтобы перерисовка финала не обрывала запись */
  let voice = null;

  function getVoicePlayer(key) {
    if (voice && voice.dataset.key === key) return voice;
    if (voice) voice.pause();
    voice = document.createElement("audio");
    voice.dataset.key = key;
    voice.controls = true;
    voice.preload = "metadata";
    voice.src = `${key}.mp3?v=1`;
    voice.addEventListener("error", () => APP.showToast("⚠️ Аудио не загрузилось"));
    return voice;
  }

  function downloadGift(fileName) {
    const url = new URL(fileName, window.location.href).href;
    const tg = window.Telegram && window.Telegram.WebApp;
    if (tg && tg.initData) {
      if (tg.isVersionAtLeast && tg.isVersionAtLeast("8.0") && tg.downloadFile) {
        tg.downloadFile({ url: url, file_name: fileName });
      } else {
        tg.openLink(url);
      }
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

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
          <div class="voice-box">
            <div class="voice-title">🎧 Поздравление для тебя</div>
            <div id="voiceSlot"></div>
          </div>
          ${p.giftFile ? `<button type="button" class="btn btn-ghost" id="giftBtn">🖨️ Скачать файл для 3D-печати</button>` : ""}
          ${APP.STATE.dialogueEcho ? `<div class="dialogue-echo">${formatRichText(APP.STATE.dialogueEcho)}</div>` : ""}
          ${p.authorSignature ? `<div class="author-sign">- ${APP.escapeHtml(p.authorSignature)}</div>` : ""}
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

    document.getElementById("voiceSlot").appendChild(getVoicePlayer(p.key));
    APP.registerStageCleanup(() => { if (voice) voice.pause(); });

    const giftBtn = document.getElementById("giftBtn");
    if (giftBtn) {
      giftBtn.addEventListener("click", () => {
        APP.SFX.click();
        APP.haptic("medium");
        downloadGift(p.giftFile);
      });
    }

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
      APP.showToast("🔄 Прогресс сброшен - погнали заново!");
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
    frost: renderFrost,
    switches: renderSwitches,
    builder: renderBuilder,
    tv: renderTv,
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
