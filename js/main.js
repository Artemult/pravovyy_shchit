document.addEventListener("DOMContentLoaded", function () {
  /* 1. Кнопка показує / приховує інформаційний блок.
     <button data-toggle="id" data-open-text="…" data-close-text="…"> керує елементом з цим id */
  document.querySelectorAll("[data-toggle]").forEach(function (btn) {
    var box = document.getElementById(btn.dataset.toggle);
    if (!box) return;
    var openText = btn.dataset.openText || btn.textContent;
    var closeText = btn.dataset.closeText || btn.textContent;
    btn.setAttribute("aria-controls", box.id);
    function set(open) {
      box.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? closeText : openText;
    }
    set(!box.hidden);
    btn.addEventListener("click", function () { set(box.hidden); });
  });

  /* 2. Мобільне меню: відкриття / закриття */
  var burger = document.querySelector(".burger");
  var nav = document.querySelector(".nav");
  if (burger && nav) {
    function setMenu(open) {
      nav.classList.toggle("open", open);
      burger.setAttribute("aria-expanded", String(open));
    }
    burger.addEventListener("click", function () { setMenu(!nav.classList.contains("open")); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); burger.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (nav.classList.contains("open") && !nav.contains(e.target) && !burger.contains(e.target)) setMenu(false);
    });
    window.addEventListener("resize", function () { if (window.innerWidth > 900) setMenu(false); });
  }

  /* Фільтри карток і пошук */
  document.querySelectorAll("[data-filter]").forEach(function (g) {
    var items = document.querySelectorAll(g.dataset.filter);
    g.querySelectorAll(".chip").forEach(function (c) {
      c.addEventListener("click", function () {
        g.querySelectorAll(".chip").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        c.setAttribute("aria-pressed", "true");
        var k = c.dataset.cat;
        items.forEach(function (i) {
          var t = (i.dataset.cat || "").split(" ");
          i.classList.toggle("hide", !(k === "all" || t.indexOf(k) > -1));
        });
      });
    });
  });
  var q = document.querySelector("[data-search]");
  if (q) q.addEventListener("input", function () {
    var v = q.value.toLowerCase();
    document.querySelectorAll(q.dataset.search).forEach(function (i) {
      i.classList.toggle("hide", i.textContent.toLowerCase().indexOf(v) < 0);
    });
  });
});
