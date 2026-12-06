/* VEXO — оформление заказа (Tribute / демо) */
(() => {
  "use strict";

  const API_URL = "https://vexo-rust.vercel.app/api/order";
  const PRODUCTS_API = "https://vexo-rust.vercel.app/api/tribute-products";
  const PLANS = {
    1: { name: "1 день", access: "1 день", price: "150 ₽" },
    7: { name: "7 дней", access: "7 дней", price: "350 ₽" },
    30: { name: "30 дней", access: "30 дней", price: "560 ₽" },
    0: { name: "Lifetime", access: "бессрочно", price: "950 ₽" },
  };

  const $ = (id) => document.getElementById(id);
  const form = $("orderForm");
  const payBtn = $("payBtn");
  const codeInput = $("demoCode");
  const demoBox = $("demoBox");
  const tributeBox = $("tributeBox");
  const payPanel = $("payPanel");
  const payStatus = $("payStatus");
  const keyResult = $("keyResult");
  const steps = [...document.querySelectorAll(".step")];
  const yearEl = $("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  let busy = false;
  let tributeLinks = null; // plan -> {webLink, link, name}
  let mode = "demo";

  /* ---------- код демо-режима ---------- */
  const params = new URLSearchParams(location.search);
  const planFromUrl = params.get("plan");
  if (planFromUrl !== null) {
    const radio = form.querySelector(`input[name="plan"][value="${planFromUrl}"]`);
    if (radio) radio.checked = true;
  }
  const codeFromUrl = params.get("code");
  if (codeFromUrl) {
    try {
      sessionStorage.setItem("vexo-demo-code", codeFromUrl);
    } catch (e) {
      /* ignore */
    }
    codeInput.value = codeFromUrl;
  } else {
    try {
      const saved = sessionStorage.getItem("vexo-demo-code");
      if (saved) codeInput.value = saved;
    } catch (e) {
      /* ignore */
    }
  }

  /* ---------- сводка ---------- */
  function selectedPlan() {
    const checked = form.querySelector('input[name="plan"]:checked');
    return checked ? Number(checked.value) : 30;
  }

  function updateSummary() {
    const plan = PLANS[selectedPlan()];
    $("sumPlan").textContent = plan.name;
    $("sumAccess").textContent = plan.access;
    $("sumTotal").textContent = plan.price;
  }

  form.querySelectorAll('input[name="plan"]').forEach((input) =>
    input.addEventListener("change", updateSummary)
  );
  updateSummary();

  /* ---------- Tribute ---------- */
  async function loadTribute() {
    try {
      const r = await fetch(PRODUCTS_API, { cache: "no-store" });
      const data = await r.json();
      if (!data || !data.configured || !Array.isArray(data.products)) return;

      const map = {};
      for (const p of data.products) {
        if (PLANS[p.plan] && !map[p.plan]) map[p.plan] = p;
      }
      if (!Object.keys(map).length) return;

      tributeLinks = map;
      mode = "tribute";
      if (tributeBox) tributeBox.hidden = false;
      if (demoBox) demoBox.hidden = true;
      payBtn.textContent = "Оплатить в Telegram";
      const note = $("summaryNote");
      if (note) note.textContent = "После оплаты ключ придёт в Telegram от @VexoKeysBot.";

      if (data.bot) {
        const botUrl = "https://t.me/" + String(data.bot).replace(/^@/, "");
        for (const id of ["botLink", "botLink2"]) {
          const a = $(id);
          if (a) {
            a.href = botUrl;
            a.textContent = "@" + String(data.bot).replace(/^@/, "");
          }
        }
        if (note) note.textContent = "После оплаты ключ придёт в Telegram от @" + String(data.bot).replace(/^@/, "") + ".";
      }
    } catch (e) {
      /* остаёмся в демо-режиме */
    }
  }
  loadTribute();

  /* ---------- шаги ---------- */
  function setStep(n) {
    steps.forEach((el) => {
      const num = Number(el.dataset.step);
      el.classList.toggle("is-active", num === n);
      el.classList.toggle("is-done", num < n);
    });
  }

  /* ---------- состояние оплаты ---------- */
  function setPayPanel(text) {
    payPanel.hidden = false;
    payStatus.textContent = text;
  }

  function showError(text) {
    payPanel.hidden = false;
    payPanel.classList.add("is-error");
    payPanel.querySelector(".pay-spinner").hidden = true;
    payStatus.textContent = text;
  }

  function resetPayPanel() {
    payPanel.classList.remove("is-error");
    payPanel.querySelector(".pay-spinner").hidden = false;
  }

  async function submitOrder() {
    if (busy) return;
    if (mode === "tribute") return submitTribute();

    const code = codeInput.value.trim();
    if (!code) {
      codeInput.focus();
      codeInput.classList.add("is-shake");
      setTimeout(() => codeInput.classList.remove("is-shake"), 600);
      return;
    }

    busy = true;
    payBtn.disabled = true;
    keyResult.hidden = true;
    resetPayPanel();
    setStep(2);
    setPayPanel("Создаём счёт…");

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: selectedPlan(), code }),
      });

      let data = null;
      try {
        data = await res.json();
      } catch (e) {
        data = null;
      }

      if (!res.ok || !data || !data.ok) {
        const err = data && data.error;
        if (err === "bad_code") showError("Неверный код демо-режима.");
        else if (err === "demo_disabled") showError("Демо-режим отключён на сервере.");
        else if (err === "rate_limited") showError("Слишком много попыток. Попробуй позже.");
        else if (err === "plan") showError("Не удалось определить тариф. Обнови страницу.");
        else showError("Не удалось создать заказ. Попробуй ещё раз.");
        setStep(1);
        return;
      }

      try {
        sessionStorage.setItem("vexo-demo-code", code);
      } catch (e) {
        /* ignore */
      }

      await wait(700);
      setPayPanel("Оплата подтверждена…");
      await wait(700);
      setPayPanel("Выдаём ключ…");
      await wait(600);

      payPanel.hidden = true;
      showResult(data);
      setStep(3);
    } catch (e) {
      showError("Нет связи с сервером. Проверь интернет и попробуй снова.");
      setStep(1);
    } finally {
      busy = false;
      payBtn.disabled = false;
    }
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function submitTribute() {
    const plan = selectedPlan();
    const product = tributeLinks && tributeLinks[plan];
    if (!product) {
      showError("Этот тариф временно недоступен. Напиши в Telegram — поможем.");
      return;
    }

    const url = product.webLink || product.link;
    let opened = null;
    try {
      opened = window.open(url, "_blank");
      if (opened) opened.opener = null;
    } catch (e) {
      opened = null;
    }
    if (!opened) {
      location.href = url;
      return;
    }

    setStep(2);
    payPanel.hidden = false;
    payPanel.classList.remove("is-error");
    const spinner = payPanel.querySelector(".pay-spinner");
    if (spinner) spinner.hidden = true;
    payStatus.textContent =
      "Оплата открыта в новой вкладке. После оплаты бот @VexoKeysBot пришлёт ключ — вставь его в кабинет.";
  }

  function showResult(data) {
    $("newKey").textContent = data.key;
    $("orderId").textContent = "заказ " + data.orderId;
    $("resPlan").textContent = data.planLabel;
    $("resExpires").textContent = data.expiresAt
      ? new Date(data.expiresAt * 1000).toLocaleString("ru-RU", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "бессрочно";

    $("openAccount").href = "account.html?key=" + encodeURIComponent(data.key);
    try {
      localStorage.setItem("vexo-key", data.key);
    } catch (e) {
      /* ignore */
    }

    keyResult.hidden = false;
    keyResult.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitOrder();
  });

  $("copyBtn").addEventListener("click", async () => {
    const key = $("newKey").textContent;
    try {
      await navigator.clipboard.writeText(key);
      const btn = $("copyBtn");
      btn.textContent = "Скопировано";
      setTimeout(() => (btn.textContent = "Скопировать"), 1600);
    } catch (e) {
      const range = document.createRange();
      range.selectNodeContents($("newKey"));
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
  });
})();
