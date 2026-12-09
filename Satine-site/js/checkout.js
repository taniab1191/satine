(function () {
  'use strict';

  var STORAGE_KEY = 'satine_cart_v2';
  var GIFT_KEY = 'satine_gift_v2';

  // Зберігаємо лише хеш промокоду, а не сам код
  var PROMO_HASH = 'ycthm2zli0';
  function hashCode(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  function readCart() {
    try {
      var items = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(items) ? items.filter(function (item) {
        return item && item.title && Number(item.price) > 0 && Number(item.qty) > 0;
      }) : [];
    } catch (error) {
      return [];
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var deliverySelect = document.getElementById('chk-delivery');
    var deliveryValEl = document.getElementById('sum-delivery');
    var productsValEl = document.getElementById('sum-products');
    var totalValEl = document.getElementById('sum-total');
    var promoInput = document.getElementById('chk-promo');
    var promoBtn = document.getElementById('apply-promo-btn');
    var form = document.getElementById('checkout-form');
    var successOverlay = document.getElementById('order-success-overlay');
    var statusEl = document.getElementById('checkout-status');
    var itemsEl = document.getElementById('checkout-items');
    var items = readCart();
    var discount = 0;
    var productTotal = items.reduce(function (sum, item) {
      return sum + (Number(item.price) || 0) * (Number(item.qty) || 0);
    }, 0);

    function formatMoney(value) {
      return Math.round(value * 100) / 100 + ' UAH';
    }

    function renderItems() {
      if (!itemsEl) return;
      itemsEl.innerHTML = '';
      items.forEach(function (item) {
        var row = document.createElement('div');
        row.className = 'summary-item clearfix';
        var image = document.createElement('img');
        image.className = 'summary-thumb';
        image.src = item.img || '';
        image.alt = item.title;
        var info = document.createElement('div');
        info.className = 'summary-item-info';
        var title = document.createElement('p');
        title.className = 'summary-item-name';
        title.textContent = item.title;
        var quantity = document.createElement('p');
        quantity.className = 'summary-item-meta';
        quantity.textContent = 'Кількість: ' + item.qty + ' шт.';
        var price = document.createElement('p');
        price.className = 'summary-item-price';
        price.textContent = formatMoney((Number(item.price) || 0) * (Number(item.qty) || 0));
        info.appendChild(title);
        info.appendChild(quantity);
        info.appendChild(price);
        row.appendChild(image);
        row.appendChild(info);
        itemsEl.appendChild(row);
      });
    }

    function recalculate() {
      var selected = deliverySelect && deliverySelect.options.length
        ? deliverySelect.options[deliverySelect.selectedIndex] : null;
      var deliveryCost = selected ? Number(selected.getAttribute('data-cost')) || 0 : 0;
      var total = Math.max(0, productTotal - discount + deliveryCost);
      if (productsValEl) productsValEl.textContent = formatMoney(productTotal - discount);
      if (deliveryValEl) deliveryValEl.textContent = formatMoney(deliveryCost);
      if (totalValEl) totalValEl.textContent = formatMoney(total);
    }

    renderItems();
    var gifts = { 'face-cream': 'Face Cream', 'intensive-gel': 'Intensive Gel Cleanser' };
    var gift = gifts[localStorage.getItem(GIFT_KEY)];
    if (gift && items.length && itemsEl) {
      var giftLine = document.createElement('p');
      giftLine.className = 'summary-item-meta';
      giftLine.textContent = 'Подарунок: тестер ' + gift;
      itemsEl.appendChild(giftLine);
    }
    if (productsValEl) productsValEl.textContent = formatMoney(productTotal);
    if (!items.length && statusEl) statusEl.textContent = 'Кошик порожній. Додайте товари перед оформленням.';
    if (deliverySelect) deliverySelect.addEventListener('change', recalculate);

    if (promoBtn && promoInput) {
      promoBtn.addEventListener('click', function () {
        var ok = hashCode(promoInput.value.trim().toUpperCase()) === PROMO_HASH;
        discount = ok ? productTotal * 0.1 : 0;
        if (statusEl) statusEl.textContent = ok
          ? 'Промокод застосовано (знижка 10%).'
          : 'Промокод недійсний.';
        recalculate();
      });
    }

    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!items.length) {
          if (statusEl) statusEl.textContent = 'Кошик порожній. Додайте товари перед оформленням.';
          return;
        }
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(GIFT_KEY);
        items = [];
        window.dispatchEvent(new Event('storage'));
        if (successOverlay) {
          successOverlay.hidden = false;
          document.body.style.overflow = 'hidden';
        } else if (statusEl) {
          statusEl.textContent = 'Дякуємо! Ваше замовлення прийнято в обробку.';
        }
      });
    }
    recalculate();
  });
})();
