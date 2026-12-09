(function () {
  'use strict';

  // координати <area> задані для картинки 1024x559, а вона тягнеться через object-fit: cover
  function resizeShelfMap() {
    const img = document.getElementById('shelf-img');
    const map = document.getElementById('satine-shelf-map');
    if (!img || !map) return;

    const origW = 1024;
    const origH = 559;
    const boxW = img.clientWidth;
    const boxH = img.clientHeight;

    const scale = Math.max(boxW / origW, boxH / origH);
    const offsetX = (boxW - origW * scale) / 2;
    const offsetY = (boxH - origH * scale) / 2;

    const areas = map.getElementsByTagName('area');
    for (const area of areas) {
      if (!area.dataset.origCoords) {
        area.dataset.origCoords = area.coords;
      }
      const orig = area.dataset.origCoords.split(',').map(Number);
      area.coords = [
        Math.round(orig[0] * scale + offsetX),
        Math.round(orig[1] * scale + offsetY),
        Math.round(orig[2] * scale + offsetX),
        Math.round(orig[3] * scale + offsetY)
      ].join(',');
    }
  }

  function copyText(text, done) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const tmp = document.createElement('input');
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand('copy');
    document.body.removeChild(tmp);
    done();
  }

  document.addEventListener('DOMContentLoaded', function () {
    // email і телефон у футері копіюються по кліку
    document.querySelectorAll('.copy-contact-link').forEach(function (link) {
      link.addEventListener('click', function (event) {
        const value = link.getAttribute('data-copy') ||
          link.textContent.replace(/^Email:\s*/i, '').trim();
        if (!value) return;
        event.preventDefault();

        const statusEl = link.parentElement
          ? link.parentElement.querySelector('.copy-contact-status')
          : null;

        copyText(value, function () {
          if (!statusEl) return;
          statusEl.textContent = ' — скопійовано!';
          window.setTimeout(function () {
            statusEl.textContent = '';
          }, 2000);
        });
      });
    });
  });

  window.addEventListener('load', resizeShelfMap);
  window.addEventListener('resize', resizeShelfMap);
})();
