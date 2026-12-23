/* Shared classroom site helpers (multi-page). */
(function () {
  function boot(modeClass, fnName) {
    if (!document.body.classList.contains(modeClass)) return;
    function tryRender() {
      if (typeof window[fnName] === "function") window[fnName]();
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", tryRender);
    } else {
      tryRender();
    }
    window.addEventListener("load", tryRender);
  }

  boot("mode-story", "renderStory");
  boot("mode-findings", "renderFindings");
  boot("mode-triage", "renderTriage");
  boot("mode-story", "renderFigures");
  boot("mode-findings", "renderFigures");
  boot("mode-triage", "renderFigures");

  const footer = document.getElementById("site-footer");
  if (footer && !footer.childElementCount) {
    fetch("../partials/footer.html", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error(String(res.status));
        return res.text();
      })
      .then(function (html) {
        footer.innerHTML = html;
        if (window.VizI18n) window.VizI18n.apply(footer);
      })
      .catch(function () {});
  }

  document.addEventListener("viz:lang", function () {
    if (typeof window.renderFigures === "function") window.renderFigures();
  });

  document.querySelectorAll("a.cta, a.act").forEach(function (a) {
    a.addEventListener("keydown", function (e) {
      if (e.key === " ") {
        e.preventDefault();
        a.click();
      }
    });
  });
})();
