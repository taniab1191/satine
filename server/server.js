// SATINÉ — локальний сервер (лаб. 5): Express + SQLite (див. db.js)
'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');

const PORT = process.env.PORT || 3000;
const SITE_DIR = path.join(__dirname, '..', 'Satine-site');
const COOKIE_NAME = 'satine_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach(function (part) {
    const idx = part.indexOf('=');
    if (idx < 0) return;
    const key = part.slice(0, idx).trim();
    try {
      out[key] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch (e) {
      out[key] = part.slice(idx + 1).trim();
    }
  });
  return out;
}

const SCRYPT_KEYLEN = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return salt + ':' + hash;
}

const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
const DUMMY_HASH = crypto.randomBytes(SCRYPT_KEYLEN).toString('hex');

function verifyScrypt(password, salt, hashHex) {
  if (!salt || !/^[0-9a-f]+$/i.test(hashHex || '')) return false;
  const stored = Buffer.from(hashHex, 'hex');
  const attempt = crypto.scryptSync(password, salt, stored.length || SCRYPT_KEYLEN);
  return attempt.length === stored.length && crypto.timingSafeEqual(attempt, stored);
}

// для старих паролів у відкритому вигляді
function safeEqualStrings(a, b) {
  const da = crypto.createHash('sha256').update(String(a)).digest();
  const db = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(da, db);
}

// legacy = true -> після входу переписуємо в salt:hash
function checkPassword(password, user) {
  if (typeof user.passwordHash === 'string' && user.passwordHash.includes(':')) {
    const parts = user.passwordHash.split(':');
    return { ok: verifyScrypt(password, parts[0], parts[1]), legacy: false };
  }
  if (user.salt && user.hash) {
    // старий формат: окремі salt і hash
    return { ok: verifyScrypt(password, user.salt, user.hash), legacy: true };
  }
  if (typeof user.password === 'string') {
    return { ok: safeEqualStrings(password, user.password), legacy: true };
  }
  return { ok: false, legacy: false };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digitsOf = (s) => String(s || '').replace(/\D/g, '');

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone, createdAt: user.createdAt };
}

function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.createSession(token, userId, Date.now() + SESSION_TTL_MS);
  res.cookie(COOKIE_NAME, token, { httpOnly: true, sameSite: 'lax', maxAge: SESSION_TTL_MS, path: '/' });
}

function currentUser(req) {
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (!token) return null;
  const session = db.getSession(token);
  if (!session || session.expires < Date.now()) return null;
  return db.findUserById(session.userId);
}

function destroySession(req, res) {
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (token) db.deleteSession(token);
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

function kyivHour() {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/Kyiv' }).format(new Date()));
}

function timeOfDay(req) {
  // ?time=night і т.д. — щоб потестити без очікування
  const forced = String(req.query.time || '');
  if (['morning', 'day', 'evening', 'night'].includes(forced)) return forced;
  const h = kyivHour();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 18) return 'day';
  if (h >= 18 && h < 23) return 'evening';
  return 'night';
}

const GREETINGS = {
  morning: { hello: 'Доброго ранку', tip: 'Ранковий ритуал: очищення, тонер та легкий зволожувальний крем.' },
  day: { hello: 'Доброго дня', tip: 'Вдень не забувайте про SPF і зволоження шкіри.' },
  evening: { hello: 'Доброго вечора', tip: 'Вечірній догляд: ретельне очищення та живильна маска.' },
  night: { hello: 'Доброї ночі', tip: 'Нічний режим: шкіра відновлюється — саме час для нічної маски.' }
};

function renderGreeting(req, user) {
  const period = timeOfDay(req);
  const g = GREETINGS[period];
  const who = user ? ', ' + escapeHtml(user.name) : '';
  const action = user
    ? '<a class="ssr-link" href="account.html">Перейти до кабінету</a>'
    : '<a class="ssr-link" href="auth.html#register">Зареєструйтеся</a>, щоб отримати персональні поради.';
  return (
    '<section class="ssr-greeting ssr-' + period + '" aria-live="polite">' +
    '<div class="container">' +
    '<p class="ssr-greeting-title">' + g.hello + who + '!</p>' +
    '<p class="ssr-greeting-text">' + g.tip + ' ' + action + '</p>' +
    '</div></section>'
  );
}

function renderAccountSummary(user) {
  const since = new Date(user.createdAt).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' });
  return (
    '<div class="client-summary-box">' +
    '<p class="client-summary-line"><strong>Клієнт:</strong> ' + escapeHtml(user.name) + '</p>' +
    '<p class="client-summary-line"><strong>Телефон:</strong> ' + escapeHtml(user.phone) + '</p>' +
    '<p class="client-summary-line"><strong>Email:</strong> ' + escapeHtml(user.email) + '</p>' +
    '<p class="client-summary-line"><strong>З нами з:</strong> ' + escapeHtml(since) + '</p>' +
    '</div>'
  );
}

function sendPage(res, file, transform) {
  fs.readFile(path.join(SITE_DIR, file), 'utf8', function (err, html) {
    if (err) return res.status(404).send('Not found');
    html = html.replace('</head>', '  <link rel="stylesheet" href="/css/server.css" />\n</head>');
    res.set('Cache-Control', 'no-store');
    res.type('html').send(transform(html));
  });
}

const app = express();

app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));

app.post('/api/register', function (req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');

  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Вкажіть коректний Email.' });
  if (name.length < 2 || name.length > 40) return res.status(400).json({ error: 'Введіть ім’я (2–40 символів).' });
  const d = digitsOf(phone);
  if (d.length < 10 || d.length > 13) return res.status(400).json({ error: 'Вкажіть коректний номер телефону.' });
  if (password.length < 8) return res.status(400).json({ error: 'Пароль має містити щонайменше 8 символів.' });

  if (db.findUserByEmail(email)) return res.status(409).json({ error: 'Користувач з таким Email вже існує.' });
  if (db.findUserByPhone(d)) return res.status(409).json({ error: 'Цей номер телефону вже зареєстровано.' });

  const user = { id: crypto.randomUUID(), email, name, phone, passwordHash: hashPassword(password), createdAt: new Date().toISOString() };
  try {
    db.insertUser(user);
  } catch (e) {
    // UNIQUE(email) — якщо дві реєстрації одночасно
    return res.status(409).json({ error: 'Користувач з таким Email вже існує.' });
  }
  createSession(res, user.id);
  res.status(201).json({ ok: true, user: publicUser(user) });
});

app.post('/api/login', function (req, res) {
  const contact = String(req.body.contact || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!contact || !password) return res.status(400).json({ error: 'Введіть контакт і пароль.' });

  const d = digitsOf(contact);
  const user = db.findUserByEmail(contact) ||
    (!contact.includes('@') && d.length >= 10 ? db.findUserByPhone(d) : null);
  // scrypt рахуємо завжди, щоб по часу відповіді не було видно чи є такий акаунт
  const check = user ? checkPassword(password, user) : { ok: verifyScrypt(password, DUMMY_SALT, DUMMY_HASH) && false };
  if (!check.ok) return res.status(401).json({ error: 'Невірний логін або пароль.' });

  if (check.legacy) db.setPasswordHash(user.id, hashPassword(password));

  createSession(res, user.id);
  res.json({ ok: true, user: publicUser(user) });
});

app.post('/api/logout', function (req, res) {
  destroySession(req, res);
  if (req.is('json')) return res.json({ ok: true });
  res.redirect(303, '/auth.html');
});

app.get('/api/me', function (req, res) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Не авторизовано.' });
  res.json({ user: publicUser(user) });
});

app.get(['/', '/index.html'], function (req, res) {
  const user = currentUser(req);
  sendPage(res, 'index.html', (html) => html.replace('<!--SSR:greeting-->', () => renderGreeting(req, user)));
});

app.get('/account.html', function (req, res) {
  const user = currentUser(req);
  if (!user) return res.redirect(302, '/auth.html#login');
  sendPage(res, 'account.html', (html) =>
    html
      .replace(/<!--SSR:account-start-->[\s\S]*?<!--SSR:account-end-->/, () => renderAccountSummary(user))
      .replace('<!--SSR:logout-->',
        '<form class="ssr-logout-form" action="/api/logout" method="post">' +
        '<button type="submit" class="ssr-btn">Вийти з акаунту</button></form>'));
});

app.use(express.static(SITE_DIR));

app.listen(PORT, function () {
  console.log('SATINÉ server: http://localhost:' + PORT);
  console.log('SQLite database: ' + db.DB_FILE);
});
