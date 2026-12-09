// Lab 6: «Показати ще» і відправка відгуку через fetch
(function () {
  'use strict';

  function reviewsWord(n) {
    var d10 = n % 10, d100 = n % 100;
    if (d10 === 1 && d100 !== 11) return 'відгук';
    if (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) return 'відгуки';
    return 'відгуків';
  }

  function stars(n) {
    return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  }

  function setStatus(el, text, type) {
    el.textContent = text;
    el.className = 'ssr-form-status' + (type ? ' is-' + type : '');
    el.hidden = !text;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var section = document.getElementById('reviews');
    if (!section || !window.fetch) return;

    var product = section.dataset.product;
    var limit = Number(section.dataset.limit) || 3;
    var page = Number(section.dataset.page) || 1;
    var pages = Number(section.dataset.pages) || 1;
    var list = section.querySelector('.ssr-review-list');
    var nav = section.querySelector('.ssr-pages');
    var title = section.querySelector('.ssr-reviews-title');
    var form = section.querySelector('.ssr-review-form');

    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'ssr-btn ssr-more-btn';
    more.textContent = 'Показати ще відгуки';
    list.insertAdjacentElement('afterend', more);

    function updateMore(hasMore) {
      more.hidden = !hasMore;
    }

    // відкрили ?page=2 і далі — лишаємо звичайні посилання, щоб можна було повернутись на 1-шу
    if (page > 1) {
      updateMore(false);
    } else {
      if (nav) nav.hidden = true;
      updateMore(page < pages);
    }

    function updateRating(rating) {
      if (title) title.textContent = 'Відгуки (' + rating.count + ')';
      section.dataset.total = rating.count;

      var summary = document.querySelector('.product-rating-summary');
      if (!summary) return;
      var label = rating.count
        ? 'Рейтинг ' + rating.average + ' з 5, ' + rating.count + ' ' + reviewsWord(rating.count)
        : 'Ще немає відгуків';
      summary.setAttribute('aria-label', label);
      var starsEl = summary.querySelector('.ssr-stars');
      var textEl = summary.querySelector('.product-rating-text');
      if (starsEl) starsEl.textContent = stars(Math.round(rating.average));
      if (textEl) {
        textEl.textContent = rating.count
          ? rating.average.toFixed(1) + ' · ' + rating.count + ' ' + reviewsWord(rating.count)
          : 'Ще немає відгуків — залиште перший';
      }
    }

    function loadPage(n, replace) {
      more.disabled = true;
      var url = '/api/reviews/fragment?product=' + encodeURIComponent(product) +
        '&page=' + n + '&limit=' + limit;
      return fetch(url, { credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          var hasMore = res.headers.get('X-Has-More') === 'true';
          return res.text().then(function (html) {
            if (replace) {
              list.innerHTML = '';
              if (nav) nav.hidden = true;
            }
            list.insertAdjacentHTML('beforeend', html);
            page = n;
            updateMore(hasMore);
          });
        })
        .catch(function () {
          more.textContent = 'Не вдалося завантажити. Спробувати ще раз';
        })
        .then(function () {
          more.disabled = false;
        });
    }

    more.addEventListener('click', function () {
      more.textContent = 'Показати ще відгуки';
      loadPage(page + 1, false);
    });

    if (!form) return;
    var status = form.querySelector('.ssr-form-status');
    if (!status) {
      status = document.createElement('p');
      status.setAttribute('role', 'status');
      form.insertBefore(status, form.querySelector('.ssr-label'));
    }
    setStatus(status, status.textContent, status.classList.contains('is-error') ? 'error' : (status.textContent ? 'success' : ''));

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var submit = form.querySelector('[type="submit"]');
      var checked = form.querySelector('input[name="rating"]:checked');
      var data = {
        product: product,
        name: form.elements.name.value.trim(),
        rating: checked ? Number(checked.value) : 0,
        text: form.elements.text.value.trim()
      };

      submit.disabled = true;
      setStatus(status, 'Надсилаємо...', '');
      fetch('/api/reviews', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data)
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (body) {
            if (!res.ok) throw new Error(body.error || 'Не вдалося надіслати відгук.');
            return body;
          });
        })
        .then(function (body) {
          setStatus(status, 'Дякуємо! Відгук додано.', 'success');
          form.elements.text.value = '';
          updateRating(body.rating);
          // новий відгук буде першим, тому просто перезавантажуємо 1 сторінку
          return loadPage(1, true);
        })
        .catch(function (err) {
          setStatus(status, err.message, 'error');
        })
        .then(function () {
          submit.disabled = false;
        });
    });
  });
})();
