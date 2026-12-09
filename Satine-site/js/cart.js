// Кошик: товари з localStorage, лічильник і порожній стан
(function () {
  'use strict';

  var STORAGE_KEY = 'satine_cart_v2';
  var GIFT_KEY = 'satine_gift_v2';

  // чистимо старі ключі, через них у кошику був «зайвий» гель
  try {
    localStorage.removeItem('satine_cart_items');
    localStorage.removeItem('satine_gift');
  } catch (e) { /* Ігноруємо помилки сховища */ }

  function isValidItem(item) {
    return item && typeof item.title === 'string' && item.title &&
      Number(item.price) > 0 && Number(item.qty) > 0;
  }

  function readCart() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(isValidItem) : [];
    } catch (e) {
      return [];
    }
  }

  function writeCart(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      /* Ігноруємо помилки сховища */
    }
  }

  function updateHeaderBadge(items) {
    var cartLink = document.querySelector('a[href$="cart.html"].icon-btn');
    if (!cartLink) return;

    var badge = cartLink.querySelector('.cart-count-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'cart-count-badge';
      badge.setAttribute('aria-hidden', 'true');
      cartLink.appendChild(badge);
    }

    var totalQty = items.reduce(function (sum, item) {
      return sum + (Number(item.qty) || 0);
    }, 0);

    badge.textContent = totalQty > 99 ? '99+' : String(totalQty);
    badge.classList.toggle('is-empty', totalQty === 0);
  }

  // Повернення кнопкою «Назад»: перечитуємо кошик
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) window.location.reload();
  });

  document.addEventListener('DOMContentLoaded', function () {
    var filledView = document.getElementById('cart-filled-view');
    var emptyView = document.getElementById('cart-empty-view');
    var listContainer = document.getElementById('cart-items-list');
    var templateRow = document.getElementById('cart-item-template');
    var totalEl = document.getElementById('cart-item-subtotal');

    if (!listContainer || !templateRow) return;

    var items = readCart();

    function showEmptyState() {
      writeCart([]);
      updateHeaderBadge([]);
      if (filledView) filledView.hidden = true;
      if (emptyView) emptyView.hidden = false;
      if (totalEl) totalEl.textContent = '0 UAH';
    }

    function getTotalSum() {
      return items.reduce(function (sum, item) {
        var price = Number(item.price) || 0;
        var qty = Number(item.qty) || 0;
        return sum + price * qty;
      }, 0);
    }

    function updateTotals() {
      var totalQty = items.reduce(function (sum, item) {
        return sum + (Number(item.qty) || 0);
      }, 0);

      if (items.length === 0 || totalQty <= 0) {
        items = [];
        showEmptyState();
        return;
      }

      if (filledView) filledView.hidden = false;
      if (emptyView) emptyView.hidden = true;

      if (totalEl) {
        totalEl.textContent = getTotalSum() + ' UAH';
      }

      writeCart(items);
      updateHeaderBadge(items);
    }

    function renderItems() {
      listContainer.innerHTML = '';

      if (items.length === 0) {
        showEmptyState();
        return;
      }

      items.forEach(function (item, index) {
        var row = templateRow.content.firstElementChild.cloneNode(true);

        var titleLink = row.querySelector('.cart-item-title a');
        var thumbLink = row.querySelector('.cart-item-thumb');
        var imgEl = row.querySelector('.cart-item-img');
        var qtyEl = row.querySelector('.cart-qty-value');
        var rowPriceEl = row.querySelector('.cart-item-price');
        var minusBtn = row.querySelector('.cart-qty-minus');
        var plusBtn = row.querySelector('.cart-qty-plus');
        var removeBtn = row.querySelector('.cart-remove-pill');

        var qty = Math.max(1, Number(item.qty) || 1);
        item.qty = qty;
        var unitPrice = Number(item.price) || 0;
        var title = item.title || 'Продукт SATINÉ';

        if (titleLink) {
          titleLink.textContent = title;
          if (item.url) titleLink.setAttribute('href', item.url);
        }
        if (thumbLink && item.url) {
          thumbLink.setAttribute('href', item.url);
        }
        if (imgEl) {
          if (item.img) imgEl.setAttribute('src', item.img);
          imgEl.setAttribute('alt', title);
        }
        if (qtyEl) {
          qtyEl.textContent = String(qty);
        }
        if (rowPriceEl) {
          rowPriceEl.textContent = unitPrice * qty + ' UAH';
        }

        if (minusBtn) {
          minusBtn.addEventListener('click', function () {
            items[index].qty -= 1;
            if (items[index].qty <= 0) {
              items.splice(index, 1);
              renderItems();
            } else {
              if (qtyEl) qtyEl.textContent = String(items[index].qty);
              if (rowPriceEl) rowPriceEl.textContent = unitPrice * items[index].qty + ' UAH';
              updateTotals();
            }
          });
        }

        if (plusBtn) {
          plusBtn.addEventListener('click', function () {
            items[index].qty += 1;
            if (qtyEl) qtyEl.textContent = String(items[index].qty);
            if (rowPriceEl) rowPriceEl.textContent = unitPrice * items[index].qty + ' UAH';
            updateTotals();
          });
        }

        if (removeBtn) {
          removeBtn.addEventListener('click', function () {
            items.splice(index, 1);
            renderItems();
          });
        }

        listContainer.appendChild(row);
      });

      updateTotals();
    }

    var GIFTS = {
      'face-cream': { title: 'Face Cream', img: 'img/try cream.jpg' },
      'intensive-gel': { title: 'Intensive Gel Cleanser', img: 'img/try gel.jpg' }
    };
    var giftSelect = document.getElementById('gift-tester-select');
    var giftThumb = document.getElementById('gift-thumb');
    function showGift() {
      var gift = GIFTS[giftSelect.value];
      if (!giftThumb) return;
      giftThumb.hidden = !gift;
      var giftImg = document.getElementById('gift-img');
      if (gift && giftImg) {
        giftImg.setAttribute('src', gift.img);
        giftImg.setAttribute('alt', 'Тестер ' + gift.title);
      }
    }
    if (giftSelect) {
      var savedGift = '';
      try { savedGift = localStorage.getItem(GIFT_KEY) || ''; } catch (e) { /* без сховища */ }
      giftSelect.value = GIFTS[savedGift] ? savedGift : '';
      showGift();
      giftSelect.addEventListener('change', function () {
        try { localStorage.setItem(GIFT_KEY, giftSelect.value); } catch (e) { /* без сховища */ }
        showGift();
      });
    }

    renderItems();
  });
})();