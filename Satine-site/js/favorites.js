// «Обрані»: ♡ на картках і сторінках товарів; localStorage + /api/favorites коли увійшли
(function () {
  'use strict';

  var FAV_KEY = 'satine_favorites';
  var SYNCED_KEY = 'satine_favorites_synced'; // список у localStorage взято з акаунту

  function rootPrefix() {
    var el = document.currentScript;
    var src = el ? el.getAttribute('src') || '' : '';
    var idx = src.indexOf('js/');
    return idx >= 0 ? src.slice(0, idx) : '';
  }
  var ROOT = rootPrefix();
  var HAS_SERVER = window.location.protocol.indexOf('http') === 0 && !!window.fetch;
  var serverOn = false; // true якщо GET /api/favorites дав 200

  function plain(f) {
    return { url: f.url, title: f.title, price: f.price || '', img: f.img || '' };
  }

  function api(method, body) {
    return fetch('/api/favorites', {
      method: method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (res) {
      if (!res.ok) {
        var err = new Error('HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      return res.json();
    });
  }

  function saveFromServer(body) {
    if (body && Array.isArray(body.favorites)) {
      writeFavs(body.favorites.map(plain));
      syncButtons();
      renderAccount();
    }
  }

  function sendToServer(action, product) {
    if (!serverOn) return;
    var payload = plain(product);
    payload.action = action;
    api('POST', payload).then(saveFromServer).catch(function () {});
  }

  // локальні обрані доливаємо на сервер, далі беремо список з сервера
  function syncWithServer() {
    if (!HAS_SERVER) return;
    api('GET')
      .then(function (body) {
        serverOn = true;
        var remote = body.favorites || [];
        var missing = readFavs().filter(function (f) {
          return !remote.some(function (r) { return r.url === f.url; });
        });
        return missing.reduce(function (chain, f) {
          return chain.then(function () {
            var payload = plain(f);
            payload.action = 'add';
            return api('POST', payload).catch(function () { return null; });
          });
        }, Promise.resolve(null)).then(function (last) {
          saveFromServer(last || body);
          try { localStorage.setItem(SYNCED_KEY, '1'); } catch (e) { /* без сховища */ }
        });
      })
      .catch(function (err) {
        // після виходу з акаунту не лишаємо його обрані в браузері
        if (err.status !== 401) return;
        try {
          if (!localStorage.getItem(SYNCED_KEY)) return;
          localStorage.removeItem(SYNCED_KEY);
        } catch (e) { return; }
        writeFavs([]);
        syncButtons();
        renderAccount();
      });
  }

  function readFavs() {
    try {
      var list = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Array.isArray(list) ? list.filter(function (f) { return f && f.url && f.title; }) : [];
    } catch (e) {
      return [];
    }
  }

  function writeFavs(list) {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(list));
    } catch (e) { /* Ігноруємо помилки сховища */ }
  }

  function clean(path) {
    return String(path || '').replace(/^(\.\.\/)+/, '');
  }

  function isFav(url) {
    return readFavs().some(function (f) { return f.url === url; });
  }

  function productFromCard(card) {
    var link = card.querySelector('.product-title a, .product-img-box');
    var title = card.querySelector('.product-title');
    var price = card.querySelector('.product-price');
    var img = card.querySelector('.product-img');
    return {
      url: clean(link && link.getAttribute('href')),
      title: title ? title.textContent.trim() : '',
      price: price ? price.textContent.trim() : '',
      img: clean(img && img.getAttribute('src'))
    };
  }

  function productFromPage() {
    var title = document.querySelector('.product-detail-title');
    var price = document.querySelector('.product-detail-price');
    var img = document.querySelector('.product-detail-img');
    return {
      url: 'products/' + window.location.pathname.split('/').pop(),
      title: title ? title.textContent.trim() : '',
      price: price ? price.textContent.trim() : '',
      img: clean(img && img.getAttribute('src'))
    };
  }

  function paintButton(btn, active) {
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.textContent = active ? '♥' : '♡';
    btn.title = active ? 'Прибрати з обраних' : 'Додати в обрані';
  }

  function makeButton(product) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fav-toggle-btn';
    btn.setAttribute('aria-label', 'Обрані: ' + product.title);
    btn.dataset.favUrl = product.url;
    btn._product = product;
    paintButton(btn, isFav(product.url));
    return btn;
  }

  function toggle(product) {
    var list = readFavs();
    var exists = list.some(function (f) { return f.url === product.url; });
    list = exists
      ? list.filter(function (f) { return f.url !== product.url; })
      : list.concat([plain(product)]);
    writeFavs(list);
    syncButtons();
    renderAccount();
    sendToServer(exists ? 'remove' : 'add', product);
  }

  function syncButtons() {
    document.querySelectorAll('.fav-toggle-btn').forEach(function (btn) {
      paintButton(btn, isFav(btn.dataset.favUrl));
    });
  }

  function renderAccount() {
    var grid = document.querySelector('#sec-favorites .favorites-grid');
    if (!grid) return;
    var list = readFavs();
    grid.innerHTML = '';

    if (!list.length) {
      var empty = document.createElement('p');
      empty.className = 'fav-empty';
      empty.innerHTML = 'Список обраних порожній. Натисніть ♡ на товарі в <a href="' + ROOT + 'catalog/products.html">каталозі</a>.';
      grid.appendChild(empty);
      return;
    }

    list.forEach(function (f) {
      var card = document.createElement('div');
      card.className = 'fav-card';
      card.innerHTML =
        '<a class="fav-img-wrap"><img class="fav-img" alt="" /></a>' +
        '<h3 class="fav-title"><a></a></h3>' +
        '<p class="fav-price"></p>' +
        '<div class="fav-actions">' +
        '<button type="button" class="account-btn account-btn-sm account-btn-primary fav-cart-btn">В кошик</button>' +
        '<button type="button" class="account-btn account-btn-sm account-btn-outline fav-remove-btn">Видалити</button>' +
        '</div>';
      card.querySelector('.fav-img-wrap').href = ROOT + f.url;
      card.querySelector('.fav-img').src = ROOT + f.img;
      card.querySelector('.fav-img').alt = f.title + ' SATINÉ';
      card.querySelector('.fav-title a').href = ROOT + f.url;
      card.querySelector('.fav-title a').textContent = f.title;
      card.querySelector('.fav-price').textContent = f.price;
      card.querySelector('.fav-remove-btn').dataset.favUrl = f.url;
      grid.appendChild(card);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.product-card').forEach(function (card) {
      var product = productFromCard(card);
      if (!product.url || card.querySelector('.fav-toggle-btn')) return;
      card.appendChild(makeButton(product));
    });

    var buyRow = document.querySelector('.product-purchase-row');
    if (buyRow && document.querySelector('.product-detail-title')) {
      var btn = makeButton(productFromPage());
      btn.classList.add('fav-toggle-detail');
      buyRow.appendChild(btn);
    }

    renderAccount();
    syncWithServer();
  });

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.fav-toggle-btn');
    if (btn) {
      e.preventDefault();
      toggle(btn._product);
      return;
    }
    var remove = e.target.closest('.fav-remove-btn');
    if (remove && remove.dataset.favUrl) {
      var url = remove.dataset.favUrl;
      var item = readFavs().filter(function (f) { return f.url === url; })[0];
      writeFavs(readFavs().filter(function (f) { return f.url !== url; }));
      renderAccount();
      syncButtons();
      if (item) sendToServer('remove', item);
    }
  });

  window.addEventListener('storage', function (e) {
    if (e.key === FAV_KEY) {
      syncButtons();
      renderAccount();
    }
  });
})();
