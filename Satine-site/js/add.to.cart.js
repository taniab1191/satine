(function () {
  'use strict';

  const STORAGE_KEY = 'satine_cart_v2';

  // старі ключі кошика (див. cart.js)
  try {
    localStorage.removeItem('satine_cart_items');
    localStorage.removeItem('satine_gift');
  } catch (e) { /* Ігноруємо помилки сховища */ }

  function isValidItem(item) {
    return item && typeof item.title === 'string' && item.title &&
      Number(item.price) > 0 && Number(item.qty) > 0;
  }

  function getCartItems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(isValidItem) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCartItems(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      /* Ігноруємо помилки сховища */
    }
  }

  function parsePrice(text) {
    const digits = String(text || '').replace(/[^\d]/g, '');
    return Number(digits) || 0;
  }

  function resolveRootPrefix() {
    const scriptEl = document.currentScript;
    if (!scriptEl) return '';
    const src = scriptEl.getAttribute('src') || '';
    const idx = src.indexOf('js/');
    return idx >= 0 ? src.slice(0, idx) : '';
  }

  const ROOT_PREFIX = resolveRootPrefix();

  function getTotalCount(items) {
    return items.reduce(function (sum, item) {
      return sum + (Number(item.qty) || 0);
    }, 0);
  }

  function ensureBadge() {
    const cartLink = document.querySelector('a[href$="cart.html"].icon-btn');
    if (!cartLink) return null;

    let badge = cartLink.querySelector('.cart-count-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'cart-count-badge';
      badge.setAttribute('aria-hidden', 'true');
      cartLink.appendChild(badge);
    }
    return badge;
  }

  function updateCartBadge() {
    const badge = ensureBadge();
    if (!badge) return;

    const total = getTotalCount(getCartItems());
    badge.textContent = total > 99 ? '99+' : String(total);
    badge.classList.toggle('is-empty', total === 0);
  }

  function flashAddedButton(btn) {
    if (!btn) return;
    if (!btn.dataset.origText) {
      btn.dataset.origText = btn.textContent.trim();
    }
    btn.textContent = 'Додано ✓';
    btn.classList.add('is-added');

    window.clearTimeout(btn._cartFlashTimer);
    btn._cartFlashTimer = window.setTimeout(function () {
      btn.textContent = btn.dataset.origText;
      btn.classList.remove('is-added');
    }, 900);
  }

  document.addEventListener('DOMContentLoaded', function () {
    updateCartBadge();
  });
  window.addEventListener('pageshow', updateCartBadge);
  window.addEventListener('storage', updateCartBadge);

  document.addEventListener('click', function (event) {
    const btn = event.target.closest('.add-to-cart-btn, .product-buy-btn, .fav-cart-btn');
    if (!btn) return;

    event.preventDefault();

    let title = 'Продукт SATINÉ';
    let price = 0;
    let rawImg = '';
    let rawHref = '';

    const card = btn.closest('.product-card, .fav-card');
    if (card) {
      const titleEl = card.querySelector('.product-title a, .product-title, .fav-title');
      const priceEl = card.querySelector('.product-price, .fav-price');
      const imgEl = card.querySelector('.product-img, .fav-img');
      const linkEl = card.querySelector('.product-title a, .product-img-box, .fav-title a');

      title = titleEl ? titleEl.textContent.trim() : title;
      price = priceEl ? parsePrice(priceEl.textContent) : 0;
      rawImg = imgEl ? imgEl.getAttribute('src') || '' : '';
      rawHref = linkEl ? linkEl.getAttribute('href') || '' : '';
    } else {
      const detailTitle = document.querySelector('.product-detail-title');
      const detailPrice = document.querySelector('.product-detail-price');
      const detailImg = document.querySelector('.product-detail-img');

      title = detailTitle ? detailTitle.textContent.trim() : title;
      price = detailPrice ? parsePrice(detailPrice.textContent) : 0;
      rawImg = detailImg ? detailImg.getAttribute('src') || '' : '';
      rawHref = window.location.pathname.split('/').slice(-2).join('/');
    }

    const cleanImg = rawImg.replace(/^(\.\.\/)+/, '');
    const cleanHref = rawHref.replace(/^(\.\.\/)+/, '');

    const items = getCartItems();
    const existing = items.find(function (item) {
      return cleanHref && item.url ? item.url === cleanHref : item.title === title;
    });

    if (existing) {
      existing.qty = (Number(existing.qty) || 0) + 1;
      if (price > 0) existing.price = price;
      if (cleanImg) existing.img = cleanImg;
      if (cleanHref) existing.url = cleanHref;
    } else {
      items.push({
        id: cleanHref || title.toLowerCase().replace(/[^a-z0-9а-яіїєґ]+/gi, '-'),
        title: title,
        price: price,
        qty: 1,
        img: cleanImg,
        url: cleanHref
      });
    }

    saveCartItems(items);
    updateCartBadge();
    flashAddedButton(btn);
  });
})();