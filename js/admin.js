/* Адмін-панель: усі дані виводяться через textContent (без innerHTML). */
(function () {
  var $ = function (id) { return document.getElementById(id); }, T = sessionStorage.getItem("adm") || "", D = null;
  var ST = { "new": "Нова", confirmed: "Підтверджена", done: "Проведена", cancelled: "Скасована" };
  function el(t, x, c) { var e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; }
  function api(m, u, b) {
    return fetch("/api/admin/" + u, { method: m, headers: { Authorization: "Bearer " + T, "Content-Type": "application/json" }, body: b ? JSON.stringify(b) : undefined })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Помилка"); return j; }); });
  }
  function table(head, rows) {
    var t = el("table"), h = el("tr"); head.forEach(function (x) { h.appendChild(el("th", x)); }); t.appendChild(h);
    rows.forEach(function (r) { var tr = el("tr"); r.forEach(function (c) { var td = el("td"); td.append(c instanceof Node ? c : document.createTextNode(c)); tr.appendChild(td); }); t.appendChild(tr); });
    return t;
  }
  function btn(txt, fn) { var b = el("button", txt, "toggle-btn"); b.type = "button"; b.style.minHeight = "36px"; b.onclick = fn; return b; }
  function reload() { return api("GET", "data").then(function (d) { D = d; render(); $("login").hidden = true; $("app").hidden = false; $("msg").textContent = ""; }).catch(function (e) { $("msg").textContent = e.message; $("app").hidden = true; $("login").hidden = false; }); }
  function act(p) { return p.then(reload).catch(function (e) { $("msg").textContent = e.message; }); }
  function render() {
    var C = {}, L = {}; D.clients.forEach(function (c) { C[c.id] = c; }); D.lawyers.forEach(function (l) { L[l.id] = l; });
    var rows = D.appointments.slice().sort(function (a, b) { return (b.createdAt || "").localeCompare(a.createdAt || ""); }).map(function (a) {
      var c = C[a.clientId] || {}, s = el("select"); Object.keys(ST).forEach(function (k) { var o = el("option", ST[k]); o.value = k; if (k === a.status) o.selected = true; s.appendChild(o); });
      s.onchange = function () { act(api("PATCH", "appointments/" + a.id, { status: s.value })); };
      return [a.date ? a.date + " " + a.time : "Передзвонити", (c.fullName || "?") + ", " + (c.phone || ""), (L[a.lawyerId] || {}).fullName || "Будь-який", a.topic || "", s, btn("Видалити", function () { if (confirm("Видалити запис?")) act(api("DELETE", "appointments/" + a.id)); })];
    });
    $("appts").replaceChildren(table(["Коли", "Клієнт", "Адвокат", "Тема", "Статус", ""], rows));
    $("clients").replaceChildren(table(["Ім’я", "Телефон", "Записів", "Нотатки", ""], D.clients.map(function (c) {
      var n = el("textarea"); n.value = c.notes || ""; n.style.minHeight = "48px"; n.onchange = function () { act(api("PATCH", "clients/" + c.id, { notes: n.value })); };
      return [c.fullName, c.phone, String(D.appointments.filter(function (a) { return a.clientId === c.id; }).length), n, btn("Видалити з даними", function () { if (confirm("Видалити клієнта і всі його записи?")) act(api("DELETE", "clients/" + c.id)); })];
    })));
    $("llist").replaceChildren(table(["П.І.Б.", "Спеціалізація", "Стаж", "Свідоцтво", "Активний", ""], D.lawyers.map(function (l) {
      return [l.fullName, l.specialization, String(l.experienceYears), l.licenseNumber, btn(l.active ? "Так" : "Ні", function () { act(api("PUT", "lawyers/" + l.id, Object.assign({}, l, { active: !l.active }))); }), btn("Видалити", function () { if (confirm("Видалити адвоката?")) act(api("DELETE", "lawyers/" + l.id)); })];
    })));
  }
  $("login").onsubmit = function (e) { e.preventDefault(); T = $("token").value; sessionStorage.setItem("adm", T); $("token").value = ""; reload(); };
  $("out").onclick = function () { sessionStorage.removeItem("adm"); T = ""; $("app").hidden = true; $("login").hidden = false; };
  $("lform").onsubmit = function (e) { e.preventDefault(); var d = {}; new FormData(e.target).forEach(function (v, k) { d[k] = v; }); act(api("POST", "lawyers", d)).then(function () { e.target.reset(); }); };
  document.querySelectorAll("[data-tab]").forEach(function (b) { b.onclick = function () { document.querySelectorAll("[data-tab]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); $(x.dataset.tab).hidden = x !== b; }); }; });
  if (T) reload();
})();
