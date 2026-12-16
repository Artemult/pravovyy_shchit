/* Перевірка форм і відправка запису на прийом в API (/api/appointments).
   Форма: <form data-validate data-api="/api/appointments">; обов'язкові поля мають data-req. */
document.addEventListener("DOMContentLoaded", function () {
  function message(i) {
    if (i.type === "checkbox") return i.checked ? "" : "Потрібна згода на обробку даних.";
    var v = i.value.trim();
    if (!v) return "Заповніть це поле.";
    if (i.type === "tel" && !/^\+?[0-9()\s-]{10,}$/.test(v)) return "Вкажіть телефон у форматі +380XXXXXXXXX.";
    return "";
  }
  function errEl(i) {
    var l = i.closest("label");
    return (l && l.querySelector(".err")) || (l && l.nextElementSibling && l.nextElementSibling.classList.contains("err") ? l.nextElementSibling : null);
  }
  function show(i) {
    var m = message(i), er = errEl(i);
    if (er) er.textContent = m;
    i.setAttribute("aria-invalid", m ? "true" : "false");
    return !m;
  }
  document.querySelectorAll("form[data-validate]").forEach(function (f) {
    f.setAttribute("novalidate", "");
    var ok = f.querySelector(".ok"), btn = f.querySelector("[type=submit]");
    function status(text, bad) { if (!ok) return; ok.textContent = text; ok.classList.toggle("bad", !!bad); ok.setAttribute("tabindex", "-1"); if (text) ok.focus(); }
    f.querySelectorAll("[data-req]").forEach(function (i) {
      i.addEventListener("input", function () { if (i.getAttribute("aria-invalid") === "true") show(i); });
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var valid = true, first = null;
      f.querySelectorAll("[data-req]").forEach(function (i) { if (!show(i)) { valid = false; first = first || i; } });
      if (!valid) { status(""); first.focus(); return; }
      function done() { f.reset(); status("Дякуємо! Запит прийнято, ми зателефонуємо вам найближчим часом."); }
      if (!f.dataset.api) return done();
      var d = {}; new FormData(f).forEach(function (v, k) { d[k] = typeof v === "string" ? v.trim() : v; });
      d.consent = !!(f.querySelector("[name=consent]") || {}).checked;
      if (btn) btn.disabled = true;
      fetch(f.dataset.api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ""); done(); }); })
        .catch(function (err) { status(err instanceof TypeError || !err.message ? "Не вдалося надіслати запит. Спробуйте пізніше або зателефонуйте нам." : err.message, true); })
        .then(function () { if (btn) btn.disabled = false; });
    });
  });
});
