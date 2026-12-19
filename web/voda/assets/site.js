/* Drobnosti bez závislostí: zvýraznění aktivní sekce v menu a stav odeslání formulářů. */
(function () {
  "use strict";
  var links = Array.prototype.slice.call(document.querySelectorAll('nav.menu a[href^="#"]'));
  if (links.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) {
          if (a.getAttribute("href") === "#" + en.target.id) a.setAttribute("aria-current", "page");
          else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    links.forEach(function (a) { var s = document.querySelector(a.getAttribute("href")); if (s) io.observe(s); });
  }

  /* porovnání dvou snímků: posuvník nastaví --x, CSS ořízne horní obrázek */
  Array.prototype.forEach.call(document.querySelectorAll(".porovnani"), function (box) {
    var r = box.querySelector('input[type="range"]');
    if (!r) return;
    var set = function () { box.style.setProperty("--x", r.value + "%"); };
    r.addEventListener("input", set); set();
  });

  Array.prototype.forEach.call(document.querySelectorAll("form.f"), function (form) {
    form.addEventListener("submit", function () {
      var b = form.querySelector('button[type="submit"]');
      if (b) { b.disabled = true; b.textContent = "Odesílám…"; }
    });
  });
})();
