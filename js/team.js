/* Підтягує адвокатів з /api/lawyers: картки на about.html та списки вибору адвоката у формах. */
(function () {
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }
  function card(l) {
    var a = el("article", "dcard team"), im = el("img"); im.src = l.photo; im.alt = ""; im.width = 300; im.height = 300; im.loading = "lazy";
    var p = el("p", "", l.specialization), s = el("p", "", "Стаж: " + l.experienceYears + " років"); s.style.fontSize = "14px";
    s.appendChild(document.createElement("br")); s.appendChild(document.createTextNode("Свідоцтво № " + l.licenseNumber));
    var link = el("a", "more", "Профіль в ЄРАУ →"); link.href = l.eraUrl || "https://erau.unba.org.ua"; link.target = "_blank"; link.rel = "noopener";
    a.append(im, el("h3", "", l.fullName), p, s, link); return a;
  }
  var d = document.querySelector("input[type=date]"); if (d) d.min = new Date().toISOString().slice(0, 10);
  fetch("/api/lawyers").then(function (r) { return r.ok ? r.json() : []; }).then(function (L) {
    document.querySelectorAll("select[name=lawyerId]").forEach(function (s) {
      L.forEach(function (l) { var o = el("option", "", l.fullName + " — " + l.specialization); o.value = l.id; s.appendChild(o); });
    });
    var t = document.getElementById("team"); if (t && L.length) t.replaceChildren.apply(t, L.map(card));
  }).catch(function () {});
})();
