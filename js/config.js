"use strict";

window.NY2027 = window.NY2027 || {};
window.NY2027.PROFILES = window.NY2027.PROFILES || {};

window.NY2027.CONFIG = {
  APP_VERSION: "v5.7",
  ADMIN_ID: "197939543",

  // Перед релизом 31 декабря поменяй на false - тогда в обычном браузере
  // посторонние увидят экран доступа, а внутри Telegram ты всё равно останешься админом.
  DEV_BROWSER_PREVIEW: false,

  STORAGE_PREFIX: "ny2359_prog_v56_",

  EGG_META: [
    {
      id: "clock",
      icon: "⏰",
      title: "Взломщик секунд",
      hint: "Нажми 5 раз подряд на застывшие часы 23:59:59 на старте."
    },
    {
      id: "uv",
      icon: "🔍",
      title: "Секрет в углу",
      hint: "Проверь правый нижний угол на втором этапе (фонариком или стирая иней)."
    },
    {
      id: "radio",
      icon: "📡",
      title: "Скрытый эфир",
      hint: "Поймай секретную волну 99.9 MHz или включи 99-й канал."
    },
    {
      id: "hacker",
      icon: "🔑",
      title: "Тайное слово",
      hint: "Введи секретную команду (coffee, matrix, sudo, olivier или личную) на этапе с паролем."
    },
    {
      id: "diag",
      icon: "🧪",
      title: "Любопытный кликер",
      hint: "Нажми 3 раза на версию «23:59:59 · v5.7» в самом низу."
    },
    {
      id: "fireworks",
      icon: "🎆",
      title: "Пиротехник 2027",
      hint: "Запусти 7 салютов тапами по ночному фону в Финале."
    }
  ]
};
