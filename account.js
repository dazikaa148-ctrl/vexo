/* VEXO — личный кабинет: проверка ключа + язык */
(() => {
  "use strict";

  /* ---------- язык ---------- */
  const META = {
    ru: {
      title: "VEXO — личный кабинет",
      desc: "Проверка и активация ключа VEXO: срок действия, тариф и статус доступа.",
    },
    en: {
      title: "VEXO — account",
      desc: "Check and activate your VEXO key: plan, expiry and access status.",
    },
  };

  const T = {
    ru: {
      checking: "Проверяем ключ…",
      active: "АКТИВЕН",
      expired: "ИСТЁК",
      lifetime: "Навсегда",
      leftDays: (n) => `${n} ${plural(n, "день", "дня", "дней")}`,
      leftHours: (n) => `${n} ${plural(n, "час", "часа", "часов")}`,
      expiredOn: "Срок действия истёк",
      errFormat: "Ключ не подходит по формату. Проверь, что скопировал его целиком.",
      errSignature: "Ключ недействителен. Проверь раскладку и символы или напиши в Telegram.",
      errEmpty: "Введи ключ.",
      errNetwork: "Не удалось проверить ключ. Проверь соединение и попробуй ещё раз.",
      errServer: "Сервис проверки временно недоступен. Попробуй позже или напиши в Telegram.",
      errRate: "Слишком много попыток. Подожди пару минут.",
      cached: "Ключ сохранён в этом браузере.",
    },
    en: {
      checking: "Checking key…",
      active: "ACTIVE",
      expired: "EXPIRED",
      lifetime: "Lifetime",
      leftDays: (n) => `${n} ${n === 1 ? "day" : "days"}`,
      leftHours: (n) => `${n} ${n === 1 ? "hour" : "hours"}`,
      expiredOn: "This key has expired",
      errFormat: "Wrong key format. Make sure you copied it fully.",
      errSignature: "Invalid key. Check the characters or message us on Telegram.",
      errEmpty: "Enter a key.",
      errNetwork: "Couldn't check the key. Check your connection and try again.",
      errServer: "The key service is temporarily unavailable. Try later or message us on Telegram.",
      errRate: "Too many attempts. Wait a couple of minutes.",
      cached: "Key saved in this browser.",
    },
  };

  const PLAN_DAYS = { 1: 1, 7: 7, 30: 30 };

  /* сервис проверки живёт на Vercel; абсолютный адрес нужен,
     чтобы кабинет работал и на зеркале GitHub Pages */
  const API_URL = "https://vexo-rust.vercel.app/api/verify";

  let lang = "ru";
  try {
    const saved = localStorage.getItem("vexo-lang");
    if (saved === "en" || saved === "ru") lang = saved;
  } catch (e) {
    /* ignore */
  }

  const $ = (id) => document.getElementById(id);
  const input = $("keyInput");
  const form = $("keyForm");
  const checkBtn = $("checkBtn");
  const statusBox = $("statusBox");
  const result = $("result");
  const resultChip = $("resultChip");
  const resultPlan = $("resultPlan");
  const resultExpires = $("resultExpires");
  const resultLeft = $("resultLeft");
  const resultBar = $("resultBar");
  const forgetBtn = $("forgetBtn");
  const yearEl = $("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  function applyLang(next) {
    lang = next === "en" ? "en" : "ru";
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-lang]").forEach((b) =>
      b.classList.toggle("active", b.dataset.lang === lang)
    );
    document.querySelectorAll("[data-ru][data-en]").forEach((el) => {
      const v = el.dataset[lang];
      if (v != null) el.textContent = v;
    });
    document.title = META[lang].title;
    const md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", META[lang].desc);
    try {
      localStorage.setItem("vexo-lang", lang);
    } catch (e) {
      /* ignore */
    }
    if (last) render(last);
  }

  document.querySelectorAll("[data-lang]").forEach((b) =>
    b.addEventListener("click", () => applyLang(b.dataset.lang))
  );

  /* ---------- утилиты ---------- */
  function plural(n, one, few, many) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }

  function normalize(raw) {
    let s = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!s.startsWith("VEXO")) s = "VEXO" + s;
    const body = s.slice(4, 28);
    const groups = [body.slice(0, 5), body.slice(5, 10), body.slice(10, 15), body.slice(15, 19), body.slice(19, 24)];
    return "VEXO-" + groups.filter(Boolean).join("-");
  }

  function showStatus(text, kind) {
    statusBox.hidden = false;
    statusBox.textContent = text;
    statusBox.className = "status-box" + (kind ? " is-" + kind : "");
  }

  function hideStatus() {
    statusBox.hidden = true;
    statusBox.textContent = "";
    statusBox.className = "status-box";
  }

  function fmtDate(epoch) {
    try {
      return new Date(epoch * 1000).toLocaleString(lang === "en" ? "en-GB" : "ru-RU", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (e) {
      return new Date(epoch * 1000).toISOString().slice(0, 16).replace("T", " ");
    }
  }

  /* ---------- отрисовка результата ---------- */
  let last = null;

  function render(data) {
    last = data;
    result.hidden = false;

    const expired = Boolean(data.expired);
    resultChip.textContent = expired ? T[lang].expired : T[lang].active;
    resultChip.className = "result-chip" + (expired ? " is-expired" : "");

    resultPlan.textContent = data.lifetime ? T[lang].lifetime : data.planLabel || "—";

    if (data.lifetime) {
      resultExpires.textContent = T[lang].lifetime;
      resultLeft.textContent = "∞";
      resultBar.style.width = "100%";
      return;
    }

    const exp = Number(data.expiresAt) || 0;
    const days = Number(data.daysLeft) || 0;
    const hours = Number(data.hoursLeft) || 0;

    resultExpires.textContent = exp ? fmtDate(exp) : "—";
    resultLeft.textContent = expired
      ? T[lang].expiredOn
      : days >= 1
      ? T[lang].leftDays(days)
      : T[lang].leftHours(Math.max(1, hours));

    const totalDays = PLAN_DAYS[Number(data.plan)] || 30;
    const pct = Math.max(0, Math.min(100, Math.round((days / totalDays) * 100)));
    resultBar.style.width = pct + "%";
    resultBar.parentElement.classList.toggle("is-low", pct <= 20);
  }

  /* ---------- проверка ---------- */
  async function checkKey(raw) {
    const key = normalize(raw);
    if (!raw || !raw.trim()) {
      showStatus(T[lang].errEmpty, "error");
      return;
    }
    input.value = key;
    hideStatus();
    showStatus(T[lang].checking, "loading");
    checkBtn.disabled = true;

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });

      let data = null;
      try {
        data = await res.json();
      } catch (e) {
        data = null;
      }

      if (!data) {
        showStatus(T[lang].errServer, "error");
        return;
      }

      if (res.ok || res.status === 410) {
        hideStatus();
        try {
          localStorage.setItem("vexo-key", key);
        } catch (e) {
          /* ignore */
        }
        render(data);
        return;
      }

      if (res.status === 400) showStatus(T[lang].errFormat, "error");
      else if (res.status === 401) showStatus(T[lang].errSignature, "error");
      else if (res.status === 429) showStatus(T[lang].errRate, "error");
      else showStatus(T[lang].errServer, "error");
      result.hidden = true;
    } catch (e) {
      showStatus(T[lang].errNetwork, "error");
    } finally {
      checkBtn.disabled = false;
    }
  }

  /* ---------- ввод: автоформат ---------- */
  input.addEventListener("input", () => {
    const pos = input.selectionStart;
    const before = input.value;
    const formatted = before.length > 4 ? normalize(before) : before.toUpperCase();
    if (formatted !== before) input.value = formatted;
    const delta = formatted.length - before.length;
    if (pos != null) input.setSelectionRange(pos + delta, pos + delta);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    checkKey(input.value);
  });

  forgetBtn.addEventListener("click", () => {
    try {
      localStorage.removeItem("vexo-key");
    } catch (e) {
      /* ignore */
    }
    input.value = "";
    result.hidden = true;
    last = null;
    hideStatus();
    input.focus();
  });

  /* ---------- старт ---------- */
  applyLang(lang);

  let savedKey = "";
  try {
    savedKey = localStorage.getItem("vexo-key") || "";
  } catch (e) {
    /* ignore */
  }

  /* ключ можно передать ссылкой: account.html?key=VEXO-... */
  const fromUrl = new URLSearchParams(location.search).get("key");
  if (fromUrl) {
    savedKey = fromUrl.trim();
    try {
      localStorage.setItem("vexo-key", savedKey);
    } catch (e) {
      /* ignore */
    }
    history.replaceState(null, "", location.pathname);
  }

  if (savedKey) {
    input.value = savedKey;
    checkKey(savedKey);
  }
})();
