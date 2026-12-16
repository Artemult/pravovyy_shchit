'use strict';
/* Сайт + REST API + JSON-база (data/*.json). Без залежностей, Node 18+.
   Запуск: ADMIN_TOKEN="довгий-секрет" node server.js */
const http = require('http'), fs = require('fs/promises'), path = require('path'), crypto = require('crypto');
const ROOT = __dirname, DATA = path.join(ROOT, 'data');
const PORT = process.env.PORT || 3000, TOKEN = process.env.ADMIN_TOKEN || '';
const TYPES = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2','.txt':'text/plain','.xml':'application/xml'};
const PUBLIC_DIRS = ['css','js','fonts','images','services'];
const PUBLIC_FILES = /^\/(index|about|services|cases|blog|contacts|err404|admin)\.html$|^\/(favicon\.ico|robots\.txt|sitemap\.xml)$/;
const SLOTS = ['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00'];
const STATUSES = ['new','confirmed','done','cancelled'];
class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }

/* ---- JSON-база: послідовні атомарні записи ---- */
let queue = Promise.resolve();
const file = n => path.join(DATA, n + '.json');
const read = async n => JSON.parse(await fs.readFile(file(n), 'utf8'));
function mutate(n, fn) {
  const job = queue.then(async () => {
    const d = await read(n), r = await fn(d);
    await fs.writeFile(file(n) + '.tmp', JSON.stringify(d, null, 2));
    await fs.rename(file(n) + '.tmp', file(n));
    return r;
  });
  queue = job.catch(() => {});
  return job;
}

/* ---- Допоміжне ---- */
const send = (res, s, o) => { res.writeHead(s, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(o)); };
const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
async function body(req) {
  let size = 0, chunks = [];
  for await (const c of req) { size += c.length; if (size > 10000) throw new HttpError(413, 'Запит завеликий.'); chunks.push(c); }
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { throw new HttpError(400, 'Некоректний JSON.'); }
}
const hits = new Map();
function limited(ip) {
  const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 600000);
  a.push(now); hits.set(ip, a); return a.length > 5;
}
function isAdmin(req) {
  if (!TOKEN) throw new HttpError(503, 'Адмінка вимкнена: не задано ADMIN_TOKEN.');
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  const h = s => crypto.createHash('sha256').update(s).digest();
  if (!m || !crypto.timingSafeEqual(h(m[1]), h(TOKEN))) throw new HttpError(401, 'Невірний токен.');
}
const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };

/* ---- Публічне API ---- */
async function createAppointment(b) {
  if (str(b.website, 50)) return {id: 'ok'}; /* honeypot для ботів */
  const name = str(b.name, 100), digits = str(b.phone, 30).replace(/\D/g, '');
  const phone = digits.length === 10 && digits[0] === '0' ? '38' + digits : digits;
  if (name.length < 2) throw new HttpError(400, 'Вкажіть ім’я.');
  if (!/^\d{11,13}$/.test(phone)) throw new HttpError(400, 'Вкажіть телефон у форматі +380XXXXXXXXX.');
  if (b.consent !== true) throw new HttpError(400, 'Потрібна згода на обробку даних.');
  const date = str(b.date, 10), time = str(b.time, 5);
  if (!!date !== !!time) throw new HttpError(400, 'Оберіть і дату, і час.');
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today() || isNaN(Date.parse(date)))) throw new HttpError(400, 'Некоректна дата.');
  if (time && !SLOTS.includes(time)) throw new HttpError(400, 'Некоректний час.');
  const lawyerId = str(b.lawyerId, 60);
  if (lawyerId && !(await read('lawyers')).some(l => l.id === lawyerId && l.active)) throw new HttpError(400, 'Адвоката не знайдено.');
  const now = new Date().toISOString();
  const client = await mutate('clients', c => {
    let x = c.find(k => k.phone === '+' + phone);
    if (!x) { x = {id: crypto.randomUUID(), fullName: name, phone: '+' + phone, createdAt: now, consentAt: now, notes: ''}; c.push(x); }
    return x;
  });
  return mutate('appointments', a => {
    if (date && lawyerId && a.some(p => p.lawyerId === lawyerId && p.date === date && p.time === time && p.status !== 'cancelled'))
      throw new HttpError(409, 'Цей час у адвоката вже зайнятий. Оберіть інший.');
    const p = {id: crypto.randomUUID(), clientId: client.id, lawyerId, date, time, topic: str(b.msg, 1000), status: 'new', createdAt: now};
    a.push(p); return {id: p.id};
  });
}

/* ---- Адмін-API ---- */
function lawyerFields(b) {
  const l = {fullName: str(b.fullName, 120), specialization: str(b.specialization, 200), experienceYears: Math.max(0, Math.min(80, parseInt(b.experienceYears, 10) || 0)),
    licenseNumber: str(b.licenseNumber, 60), eraUrl: str(b.eraUrl, 300), photo: str(b.photo, 200) || 'images/team/lawyer-kovalenko.webp', active: b.active !== false};
  if (!l.fullName || !l.specialization) throw new HttpError(400, 'Потрібні П.І.Б. і спеціалізація.');
  if (l.eraUrl && !/^https:\/\//.test(l.eraUrl)) throw new HttpError(400, 'Посилання на ЄРАУ має починатися з https://');
  if (!/^images\/[\w\/.-]+$/.test(l.photo) || l.photo.includes('..')) throw new HttpError(400, 'Некоректний шлях до фото.');
  return l;
}
async function admin(req, res, url) {
  isAdmin(req);
  const m = req.method, p = url.pathname.replace('/api/admin/', '').split('/'), [col, id] = p;
  if (m === 'GET' && col === 'data') return send(res, 200, {appointments: await read('appointments'), clients: await read('clients'), lawyers: await read('lawyers')});
  const b = m === 'GET' || m === 'DELETE' ? {} : await body(req);
  const find = (d) => { const x = d.find(i => i.id === id); if (!x) throw new HttpError(404, 'Не знайдено.'); return x; };
  if (col === 'appointments' && id) {
    if (m === 'PATCH') return send(res, 200, await mutate('appointments', d => { if (!STATUSES.includes(b.status)) throw new HttpError(400, 'Невірний статус.'); const x = find(d); x.status = b.status; return x; }));
    if (m === 'DELETE') return send(res, 200, await mutate('appointments', d => { d.splice(d.indexOf(find(d)), 1); return {ok: true}; }));
  }
  if (col === 'clients' && id) {
    if (m === 'PATCH') return send(res, 200, await mutate('clients', d => { const x = find(d); x.notes = str(b.notes, 2000); return x; }));
    if (m === 'DELETE') { /* видалення клієнта разом з його записами (запит на видалення даних) */
      await mutate('clients', d => { d.splice(d.indexOf(find(d)), 1); });
      await mutate('appointments', d => { for (let i = d.length - 1; i >= 0; i--) if (d[i].clientId === id) d.splice(i, 1); });
      return send(res, 200, {ok: true});
    }
  }
  if (col === 'lawyers') {
    if (m === 'POST' && !id) return send(res, 201, await mutate('lawyers', d => { const l = {id: crypto.randomUUID(), ...lawyerFields(b)}; d.push(l); return l; }));
    if (m === 'PUT' && id) return send(res, 200, await mutate('lawyers', d => { const x = find(d); Object.assign(x, lawyerFields(b)); return x; }));
    if (m === 'DELETE' && id) return send(res, 200, await mutate('lawyers', d => { d.splice(d.indexOf(find(d)), 1); return {ok: true}; }));
  }
  throw new HttpError(404, 'Невідомий маршрут.');
}

/* ---- Статика (лише дозволені файли; data/ і server.js недоступні) ---- */
async function serve(res, pathname, status = 200) {
  let p; try { p = decodeURIComponent(pathname); } catch { p = ''; }
  if (p === '/') p = '/index.html';
  const ok = !p.includes('..') && !p.includes('\0') && (PUBLIC_FILES.test(p) || (PUBLIC_DIRS.includes(p.split('/')[1]) && TYPES[path.extname(p)]));
  const f = ok ? path.join(ROOT, p) : null;
  try {
    if (!f) throw 0;
    const buf = await fs.readFile(f);
    res.writeHead(status, {'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream'}); res.end(buf);
  } catch {
    if (status === 404) { res.writeHead(404); return res.end('Not found'); }
    return serve(res, '/err404.html', 404);
  }
}

http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-src https://www.google.com; form-action 'self'");
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/lawyers' && req.method === 'GET')
      return send(res, 200, (await read('lawyers')).filter(l => l.active).map(({id, fullName, specialization, experienceYears, licenseNumber, eraUrl, photo}) => ({id, fullName, specialization, experienceYears, licenseNumber, eraUrl, photo})));
    if (url.pathname === '/api/appointments' && req.method === 'POST') {
      if (limited(req.socket.remoteAddress)) throw new HttpError(429, 'Забагато запитів. Спробуйте пізніше.');
      return send(res, 201, await createAppointment(await body(req)));
    }
    if (url.pathname.startsWith('/api/admin/')) return await admin(req, res, url);
    if (url.pathname.startsWith('/api/')) throw new HttpError(404, 'Невідомий маршрут.');
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Метод не дозволено.');
    return serve(res, url.pathname);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, {error: e.message});
    console.error(e); send(res, 500, {error: 'Помилка сервера.'});
  }
}).listen(PORT, () => console.log('http://localhost:' + PORT + (TOKEN ? '' : '  (адмінка вимкнена: задайте ADMIN_TOKEN)')));
