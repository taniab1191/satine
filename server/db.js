// SQLite через вбудований node:sqlite (Node 22.13+), файл server/data/satine.db
'use strict';

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'satine.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_FILE);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id              TEXT PRIMARY KEY,
    email           TEXT NOT NULL UNIQUE,
    name            TEXT NOT NULL,
    phone           TEXT NOT NULL,
    phone_key       TEXT NOT NULL,
    password_hash   TEXT,            -- "salt:hash" (scrypt, hex)
    legacy_password TEXT,            -- старі формати, переписуються при вході
    legacy_salt     TEXT,
    legacy_hash     TEXT,
    created_at      TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_users_phone_key ON users(phone_key);

  CREATE TABLE IF NOT EXISTS sessions (
    token   TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id      TEXT PRIMARY KEY,
    product TEXT NOT NULL,
    name    TEXT NOT NULL,
    rating  INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text    TEXT NOT NULL,
    date    TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_reviews_product_date ON reviews(product, date DESC);

  CREATE TABLE IF NOT EXISTS favorites (
    user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    url      TEXT NOT NULL,            -- products/<slug>.html
    title    TEXT NOT NULL,
    price    TEXT NOT NULL DEFAULT '',
    img      TEXT NOT NULL DEFAULT '',
    added_at TEXT NOT NULL,
    PRIMARY KEY (user_id, url)
  );
`);

const phoneKey = (s) => String(s || '').replace(/\D/g, '').slice(-10);

function readJsonFile(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));
  } catch (e) {
    return fallback;
  }
}

// перший запуск: стартові відгуки з reviews.json + імпорт старих users/sessions.json
function seed() {
  if (db.prepare('SELECT COUNT(*) AS n FROM reviews').get().n === 0) {
    const insert = db.prepare('INSERT OR IGNORE INTO reviews (id, product, name, rating, text, date) VALUES (?, ?, ?, ?, ?, ?)');
    readJsonFile('reviews.json', []).forEach(function (r) {
      const rating = Number(r.rating);
      if (r.id && r.product && r.name && r.text && rating >= 1 && rating <= 5) {
        insert.run(String(r.id), r.product, r.name, rating, r.text, r.date || new Date().toISOString());
      }
    });
  }

  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
    const users = readJsonFile('users.json', []);
    const insert = db.prepare(`INSERT OR IGNORE INTO users
      (id, email, name, phone, phone_key, password_hash, legacy_password, legacy_salt, legacy_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    users.forEach(function (u) {
      if (!u || !u.id || !u.email) return;
      insert.run(String(u.id), String(u.email).toLowerCase(), u.name || '', u.phone || '', phoneKey(u.phone),
        u.passwordHash || null, u.password || null, u.salt || null, u.hash || null,
        u.createdAt || new Date().toISOString());
    });

    const sessions = readJsonFile('sessions.json', {});
    const insertSession = db.prepare('INSERT OR IGNORE INTO sessions (token, user_id, expires) VALUES (?, ?, ?)');
    const userExists = db.prepare('SELECT 1 FROM users WHERE id = ?');
    Object.keys(sessions).forEach(function (token) {
      const s = sessions[token];
      if (s && s.expires > Date.now() && userExists.get(String(s.userId))) {
        insertSession.run(token, String(s.userId), s.expires);
      }
    });
  }
}
seed();

function toUser(row) {
  if (!row) return null;
  const user = { id: row.id, email: row.email, name: row.name, phone: row.phone, createdAt: row.created_at };
  if (row.password_hash) user.passwordHash = row.password_hash;
  if (row.legacy_password != null) user.password = row.legacy_password;
  if (row.legacy_salt && row.legacy_hash) {
    user.salt = row.legacy_salt;
    user.hash = row.legacy_hash;
  }
  return user;
}

const q = {
  userById: db.prepare('SELECT * FROM users WHERE id = ?'),
  userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
  userByPhone: db.prepare('SELECT * FROM users WHERE phone_key = ? ORDER BY created_at LIMIT 1'),
  insertUser: db.prepare(`INSERT INTO users (id, email, name, phone, phone_key, password_hash, created_at)
                          VALUES (?, ?, ?, ?, ?, ?, ?)`),
  setHash: db.prepare(`UPDATE users SET password_hash = ?, legacy_password = NULL, legacy_salt = NULL, legacy_hash = NULL
                       WHERE id = ?`),
  deleteExpired: db.prepare('DELETE FROM sessions WHERE expires < ?'),
  insertSession: db.prepare('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)'),
  session: db.prepare('SELECT * FROM sessions WHERE token = ?'),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token = ?'),
  countReviews: db.prepare('SELECT COUNT(*) AS n FROM reviews WHERE product = ?'),
  pageReviews: db.prepare('SELECT * FROM reviews WHERE product = ? ORDER BY date DESC LIMIT ? OFFSET ?'),
  insertReview: db.prepare('INSERT INTO reviews (id, product, name, rating, text, date) VALUES (?, ?, ?, ?, ?, ?)'),
  ratingStats: db.prepare('SELECT product, COUNT(*) AS count, SUM(rating) AS sum FROM reviews GROUP BY product'),
  productRating: db.prepare('SELECT COUNT(*) AS count, SUM(rating) AS sum FROM reviews WHERE product = ?'),
  favorites: db.prepare('SELECT url, title, price, img, added_at FROM favorites WHERE user_id = ? ORDER BY added_at'),
  addFavorite: db.prepare(`INSERT OR IGNORE INTO favorites (user_id, url, title, price, img, added_at)
                           VALUES (?, ?, ?, ?, ?, ?)`),
  removeFavorite: db.prepare('DELETE FROM favorites WHERE user_id = ? AND url = ?')
};

module.exports = {
  DB_FILE,

  findUserById: (id) => toUser(q.userById.get(id)),
  findUserByEmail: (email) => toUser(q.userByEmail.get(String(email).toLowerCase())),
  findUserByPhone: (phone) => toUser(q.userByPhone.get(phoneKey(phone))),
  insertUser: (u) => q.insertUser.run(u.id, u.email, u.name, u.phone, phoneKey(u.phone), u.passwordHash, u.createdAt),
  setPasswordHash: (id, passwordHash) => q.setHash.run(passwordHash, id),

  createSession: function (token, userId, expires) {
    q.deleteExpired.run(Date.now());
    q.insertSession.run(token, userId, expires);
  },
  getSession: function (token) {
    const row = q.session.get(token);
    return row ? { userId: row.user_id, expires: row.expires } : null;
  },
  deleteSession: (token) => q.deleteSession.run(token),

  countReviews: (product) => q.countReviews.get(product).n,
  pageReviews: (product, limit, offset) => q.pageReviews.all(product, limit, offset),
  insertReview: (r) => q.insertReview.run(r.id, r.product, r.name, r.rating, r.text, r.date),
  ratingStats: function () {
    const stats = {};
    q.ratingStats.all().forEach(function (row) {
      stats[row.product] = { count: Number(row.count), sum: Number(row.sum) };
    });
    return stats;
  },
  productRating: function (product) {
    const row = q.productRating.get(product);
    return { count: Number(row.count), sum: Number(row.sum || 0) };
  },

  listFavorites: (userId) => q.favorites.all(userId).map(function (r) {
    return { url: r.url, title: r.title, price: r.price, img: r.img, addedAt: r.added_at };
  }),
  addFavorite: (userId, f) => q.addFavorite.run(userId, f.url, f.title, f.price, f.img, new Date().toISOString()),
  removeFavorite: (userId, url) => q.removeFavorite.run(userId, url)
};
