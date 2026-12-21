"use strict";

(function () {
  const APP = (window.NY2027 = window.NY2027 || {});

  let toggleBound = false;

  function init() {
    const wrap = document.getElementById("devBarWrap");
    if (!wrap) return;
    wrap.classList.add("visible");

    if (!toggleBound) {
      toggleBound = true;
      const tBtn = document.getElementById("devToggleBtn");
      if (tBtn) {
        tBtn.addEventListener("click", () => {
          const body = document.getElementById("devBody");
          if (!body) return;
          const collapsed = body.classList.toggle("collapsed");
          tBtn.textContent = collapsed ? "Развернуть" : "Свернуть";
        });
      }
    }

    render();
  }

  function render() {
    const pRow = document.getElementById("devPersonaRow");
    const sRow = document.getElementById("devStageRow");
    if (!pRow || !sRow) return;

    const personas = [
      ...Object.values(APP.PROFILES).map(p => ({ key: p.key, label: p.name })),
      { key: "stranger", label: "🚫 Незнакомец" }
    ];

    pRow.innerHTML = personas
      .map(x => `<button type="button" class="dev-btn" data-persona="${x.key}">${APP.escapeHtml(x.label)}</button>`)
      .join("");

    pRow.querySelectorAll("button").forEach(b => {
      b.addEventListener("click", () => APP.switchPersona(b.dataset.persona));
    });

    const total = Math.max(1, APP.getStages().length);
    const stages = [{ s: "intro", l: "Интро" }];
    for (let i = 1; i <= total; i++) {
      stages.push({ s: i, l: String(i) });
    }
    stages.push(
      { s: "finale", l: "Финал" },
      { s: "100", l: "🏆 100%" },
      { s: "reset", l: "🔄 Сброс" }
    );

    sRow.innerHTML = stages
      .map(x => {
        const extra = x.s === "100" ? "gold" : (x.s === "reset" ? "danger" : "");
        return `<button type="button" class="dev-btn ${extra}" data-jump="${x.s}">${x.l}</button>`;
      })
      .join("");

    sRow.querySelectorAll("button").forEach(b => {
      b.addEventListener("click", () => {
        const v = b.dataset.jump;
        if (APP.STATE.isStranger) APP.switchPersona("dima");

        if (v === "reset") {
          APP.resetProgress(APP.STATE.activeKey);
          APP.showToast("🔄 Прогресс профиля сброшен");
          APP.goStage("intro");
        } else if (v === "100") {
          APP.STATE.foundEggs = APP.CONFIG.EGG_META.map(e => e.id);
          APP.STATE.completed = true;
          APP.saveProgress();
          APP.goStage("finale");
        } else {
          APP.goStage(v === "intro" || v === "finale" ? v : Number(v));
        }
      });
    });

    updateActive();
  }

  function updateActive() {
    document.querySelectorAll("#devPersonaRow button").forEach(b => {
      const active = APP.STATE.isStranger
        ? b.dataset.persona === "stranger"
        : b.dataset.persona === APP.STATE.activeKey;
      b.classList.toggle("active", active);
    });

    document.querySelectorAll("#devStageRow button").forEach(b => {
      b.classList.toggle("active", String(APP.STATE.stage) === b.dataset.jump);
    });
  }

  APP.DEV = { init, render, updateActive };
})();