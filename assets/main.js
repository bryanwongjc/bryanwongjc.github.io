// Progressive enhancement only: the page works fully without JavaScript.
(() => {
  const root = document.documentElement;

  // Theme toggle: light <-> dark, remembered per browser.
  const toggle = document.querySelector("[data-theme-toggle]");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const current = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      const next = current === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  // Copy-email buttons, with a screen-reader announcement.
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const value = btn.dataset.copy;
      const status = btn.nextElementSibling;
      try {
        await navigator.clipboard.writeText(value);
        btn.setAttribute("data-copied", "");
        if (status) status.textContent = "Email address copied";
        setTimeout(() => btn.removeAttribute("data-copied"), 2000);
      } catch (e) {
        window.location.href = "mailto:" + value;
      }
    });
  });

  // Keep the footer year current between rebuilds.
  const year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();
})();
