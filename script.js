/* =========================================================
   SAKURA — interactions
   ========================================================= */
(() => {
  "use strict";

  /* ---------- header ---------- */
  const nav = document.getElementById("nav");
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- reveal on scroll ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach((el, i) => {
      el.style.transitionDelay = `${Math.min(i % 4, 3) * 70}ms`;
      io.observe(el);
    });
  } else {
    revealEls.forEach((el) => el.classList.add("is-in"));
  }

  /* ---------- language ---------- */
  const META = {
    ru: {
      title: "SAKURA — приватный чит для Rust Devblog 240–282",
      desc: "Приватный чит для Rust Devblog 240–282. Silent Aimbot, ESP, Spoofer. Статус UNDETECTED. Windows 10/11, Intel & AMD.",
    },
    en: {
      title: "SAKURA — private cheat for Rust Devblog 240–282",
      desc: "Private Rust cheat for Devblog 240–282. Silent Aimbot, ESP, Spoofer. UNDETECTED. Windows 10/11, Intel & AMD.",
    },
  };

  const langButtons = document.querySelectorAll("[data-lang]");
  const translatable = document.querySelectorAll("[data-ru][data-en]");

  function setLang(lang) {
    const l = lang === "en" ? "en" : "ru";
    document.documentElement.lang = l;
    translatable.forEach((el) => {
      const value = el.dataset[l];
      if (value != null) el.textContent = value;
    });
    langButtons.forEach((b) => b.classList.toggle("active", b.dataset.lang === l));
    document.title = META[l].title;
    const md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", META[l].desc);
    try {
      localStorage.setItem("sakura-lang", l);
    } catch (e) {
      /* storage may be blocked — ignore */
    }
  }

  langButtons.forEach((btn) => {
    btn.addEventListener("click", () => setLang(btn.dataset.lang));
  });

  let saved = "ru";
  try {
    const stored = localStorage.getItem("sakura-lang");
    if (stored === "en" || stored === "ru") saved = stored;
  } catch (e) {
    /* ignore */
  }
  setLang(saved);

  /* ---------- hero video ---------- */
  const video = document.getElementById("heroVideo");
  if (video) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      video.removeAttribute("autoplay");
      video.pause();
    } else {
      const tryPlay = () => {
        const p = video.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            /* автоплей заблокирован — остаётся постер */
          });
        }
      };
      tryPlay();
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) video.pause();
        else tryPlay();
      });
    }

    /* лёгкий параллакс по скроллу */
    if (!reduce) {
      let raf = 0;
      window.addEventListener(
        "scroll",
        () => {
          if (raf) return;
          raf = requestAnimationFrame(() => {
            const y = Math.min(window.scrollY, window.innerHeight);
            video.style.transform = `scale(1.03) translateY(${y * 0.12}px)`;
            raf = 0;
          });
        },
        { passive: true }
      );
    }
  }

  /* ---------- year ---------- */
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- smooth anchor offset for fixed header ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const id = link.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 74;
      window.scrollTo({ top, behavior: "smooth" });
    });
  });
})();
