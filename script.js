document.addEventListener("DOMContentLoaded", () => {
  const root = document.documentElement;
  const header = document.querySelector(".site-header");

  /* 1. Theme (light / dark) — saved, falls back to system preference */
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
  };
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  let theme = store.get("theme") || (systemDark ? "dark" : "light");

  const themeBtn = document.createElement("button");
  themeBtn.type = "button";
  themeBtn.className = "icon-btn theme-toggle";

  const applyTheme = () => {
    root.setAttribute("data-theme", theme);
    themeBtn.textContent = theme === "dark" ? "\u2600" : "\u263E";
    themeBtn.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
  };
  themeBtn.addEventListener("click", () => {
    theme = theme === "dark" ? "light" : "dark";
    store.set("theme", theme);
    applyTheme();
  });
  applyTheme();

  const wrapper = document.querySelector(".nav-wrapper");
  const menuToggle = document.querySelector(".menu-toggle");
  if (wrapper) wrapper.insertBefore(themeBtn, menuToggle || null);

  /* 2. Skip link + main landmark target (no HTML edits needed) */
  const main = document.querySelector("main");
  if (main) {
    main.id = main.id || "main-content";
    const skip = document.createElement("a");
    skip.className = "skip-link";
    skip.href = `#${main.id}`;
    skip.textContent = "Skip to content";
    document.body.prepend(skip);
  }

  /* 3. Mobile navigation (closes on link click, Escape, or desktop resize) */
  const navLinks = document.querySelector(".nav-links");
  if (menuToggle && navLinks) {
    const setMenu = (open) => {
      navLinks.classList.toggle("open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
    };
    menuToggle.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));
    navLinks.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
    window.matchMedia("(min-width: 769px)").addEventListener("change", () => setMenu(false));
  }

  /* 4. Mark the current page in the nav automatically */
  const current = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach((a) => {
    const isCurrent = a.getAttribute("href") === current;
    a.classList.toggle("active", isCurrent);
    if (isCurrent) a.setAttribute("aria-current", "page");
  });

  /* 5. Footer year */
  const year = document.getElementById("currentYear");
  if (year) year.textContent = new Date().getFullYear();

  /* 6. Header shadow + scroll-to-top */
  const topBtn = document.getElementById("scrollTopBtn");
  const onScroll = () => {
    if (header) header.classList.toggle("scrolled", window.scrollY > 8);
    if (topBtn) topBtn.classList.toggle("visible", window.scrollY > 300);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (topBtn) topBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  /* 7. Project filter */
  const filterButtons = document.querySelectorAll(".filter-btn");
  const cards = document.querySelectorAll(".project-card");
  filterButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.classList.contains("active")));
    btn.addEventListener("click", () => {
      filterButtons.forEach((b) => {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      });
      const f = btn.dataset.filter;
      cards.forEach((c) => c.classList.toggle("is-hidden", f !== "all" && c.dataset.category !== f));
    });
  });

  /* 8. Contact form */
  const form = document.getElementById("contactForm");
  const msgInput = document.getElementById("message");
  const counter = document.getElementById("charCount");
  const feedback = document.getElementById("formFeedback");

  const updateCount = () => {
    if (msgInput && counter) counter.textContent = `${msgInput.value.length} / ${msgInput.maxLength > 0 ? msgInput.maxLength : 500}`;
  };
  if (msgInput) msgInput.addEventListener("input", updateCount);

  if (form && feedback) {
    const say = (text, type = "") => { feedback.textContent = text; feedback.className = `form-feedback ${type}`.trim(); };
    const fields = [form.name, form.email, form.message];
    fields.forEach((f) => f.addEventListener("input", () => f.removeAttribute("aria-invalid")));

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = form.name.value.trim();
      const email = form.email.value.trim();
      const message = form.message.value.trim();

      fields.forEach((f) => f.removeAttribute("aria-invalid"));
      const bad = (field, text) => { field.setAttribute("aria-invalid", "true"); field.focus(); say(text, "error"); };

      if (!name) return bad(form.name, "Enter your name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(form.email, "Enter a valid email address, like you@example.com.");
      if (!message) return bad(form.message, "Write a message before sending.");

      const btn = form.querySelector('button[type="submit"]');
      const apiUrl = form.dataset.apiUrl || "http://localhost:5000/api/contact";
      btn.disabled = true;
      btn.textContent = "Sending...";
      say("Sending your message. This can take up to a minute if the server was idle.");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);

      try {
        const res = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, message }),
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          say(data.error || "The message could not be sent. Try again in a moment.", "error");
        } else {
          say("Message sent. You will get a reply by email.", "success");
          form.reset();
          updateCount();
        }
      } catch (err) {
        say(
          err.name === "AbortError"
            ? "The server took too long to respond. Try again, or email me directly."
            : "Cannot reach the server. Check your connection, or email me directly.",
          "error"
        );
      } finally {
        clearTimeout(timer);
        btn.disabled = false;
        btn.textContent = "Send message";
      }
    });
  }
});