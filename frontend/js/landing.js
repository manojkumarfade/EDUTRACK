function initNavbar() {
  const navbar = document.querySelector(".navbar");
  if (!navbar) return;
  const update = () => navbar.classList.toggle("scrolled", window.scrollY > 80);
  update();
  window.addEventListener("scroll", update, { passive: true });
}

function initScrollReveal() {
  const elements = document.querySelectorAll(".reveal");
  if (!elements.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  elements.forEach((element) => observer.observe(element));
}

function initStatsCounter() {
  const stats = document.querySelectorAll("[data-counter]");
  if (!stats.length) return;

  const animate = (element) => {
    const target = Number(element.dataset.target || 0);
    const suffix = element.dataset.suffix || "";
    const duration = 1500;
    const start = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const value = Math.floor(target * progress);
      element.textContent = `${value.toLocaleString()}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animate(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.35 }
  );

  stats.forEach((stat) => observer.observe(stat));
}

function initFAQ() {
  document.querySelectorAll(".faq-question").forEach((button) => {
    button.addEventListener("click", () => {
      const item = button.closest(".faq-item");
      const answer = item?.querySelector(".faq-answer");
      if (!answer) return;
      const isOpen = item.classList.toggle("open");
      answer.style.maxHeight = isOpen ? `${answer.scrollHeight}px` : "0px";
      button.setAttribute("aria-expanded", String(isOpen));
    });
  });
}

function initPricingToggle() {
  const buttons = document.querySelectorAll("[data-price-mode]");
  const prices = document.querySelectorAll(".price-amount");
  if (!buttons.length || !prices.length) return;

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.priceMode;
      buttons.forEach((item) => item.classList.toggle("active", item === button));
      prices.forEach((price) => {
        price.textContent = price.dataset[mode] || price.textContent;
      });
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initNavbar();
  initScrollReveal();
  initStatsCounter();
  initFAQ();
  initPricingToggle();
});

