/* VEXO — оформление заказа через Telegram Stars */
(() => {
  "use strict";

  const BOT = "VEXO266bot";
  const PLANS = {
    1: { name: "1 день", access: "1 день", price: "150 ₽", stars: 136 },
    7: { name: "7 дней", access: "7 дней", price: "350 ₽", stars: 317 },
    30: { name: "30 дней", access: "30 дней", price: "560 ₽", stars: 507 },
    0: { name: "Lifetime", access: "бессрочно", price: "950 ₽", stars: 860 },
  };

  const $ = (id) => document.getElementById(id);
  const form = $("orderForm");
  const payBtn = $("payBtn");
  const payPanel = $("payPanel");
  const payStatus = $("payStatus");
  const starsPrice = $("starsPrice");
  const steps = [...document.querySelectorAll(".step")];
  const yearEl = $("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const params = new URLSearchParams(location.search);
  const planFromUrl = params.get("plan");
  if (planFromUrl !== null) {
    const radio = form.querySelector(`input[name="plan"][value="${planFromUrl}"]`);
    if (radio) radio.checked = true;
  }

  function selectedPlan() {
    const checked = form.querySelector('input[name="plan"]:checked');
    return checked ? Number(checked.value) : 30;
  }

  function updateSummary() {
    const plan = PLANS[selectedPlan()];
    $("sumPlan").textContent = plan.name;
    $("sumAccess").textContent = plan.access;
    $("sumTotal").textContent = `${plan.price} / ${plan.stars} ⭐`;
    if (starsPrice) starsPrice.textContent = `${plan.stars} ⭐`;
  }

  form.querySelectorAll('input[name="plan"]').forEach((input) =>
    input.addEventListener("change", updateSummary)
  );
  updateSummary();

  function setStep(n) {
    steps.forEach((el) => {
      const num = Number(el.dataset.step);
      el.classList.toggle("is-active", num === n);
      el.classList.toggle("is-done", num < n);
    });
  }

  function showPay(text) {
    payPanel.hidden = false;
    payPanel.classList.remove("is-error");
    const spinner = payPanel.querySelector(".pay-spinner");
    if (spinner) spinner.hidden = true;
    payStatus.textContent = text;
    setStep(2);
  }

  function showError(text) {
    payPanel.hidden = false;
    payPanel.classList.add("is-error");
    const spinner = payPanel.querySelector(".pay-spinner");
    if (spinner) spinner.hidden = true;
    payStatus.textContent = text;
    setStep(1);
  }

  function submitOrder() {
    const plan = selectedPlan();
    const url = `https://t.me/${BOT}?start=buy_${plan}`;

    let opened = null;
    try {
      opened = window.open(url, "_blank");
      if (opened) opened.opener = null;
    } catch (e) {
      opened = null;
    }

    if (!opened) {
      showPay(
        "Открываю Telegram… Если ничего не произошло — нажми кнопку ещё раз или открой @" +
          BOT +
          " вручную."
      );
      setTimeout(() => {
        location.href = url;
      }, 600);
      return;
    }

    showPay(
      `Счёт на ${PLANS[plan].stars} ⭐ открыт в Telegram. После оплаты ключ придёт в этот же чат от @${BOT}.`
    );
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitOrder();
  });
})();
