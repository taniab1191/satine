(function () {
  'use strict';

  function setStatus(el, message, isError) {
    if (!el) return;
    el.textContent = message;
    el.classList.remove('is-error', 'is-success');
    if (message) {
      el.classList.add(isError ? 'is-error' : 'is-success');
    }
  }

  function ensureFormStatus(form) {
    if (!form) return null;
    let statusEl = form.querySelector('.account-status-msg');
    if (!statusEl) {
      statusEl = document.createElement('p');
      statusEl.className = 'account-status-msg';
      statusEl.setAttribute('role', 'status');
      statusEl.setAttribute('aria-live', 'polite');
      form.appendChild(statusEl);
    }
    return statusEl;
  }

  function readUser() {
    try {
      return JSON.parse(localStorage.getItem('satine_user') || 'null');
    } catch (e) {
      return null;
    }
  }

  function saveUser(user) {
    try {
      localStorage.setItem('satine_user', JSON.stringify(user));
    } catch (e) { /* сховище недоступне */ }
  }

  function showClientName(name) {
    const line = document.querySelector('.client-summary-line');
    if (line && name) {
      line.innerHTML = '<strong>Клієнт:</strong> ';
      line.appendChild(document.createTextNode(name));
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    // 1. Перемикання 5 рубрик акаунту (подія click)
    const navButtons = document.querySelectorAll('.account-nav-btn');
    const sections = document.querySelectorAll('.account-section');

    navButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const targetId = btn.getAttribute('data-section');

        navButtons.forEach(function (b) {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });

        sections.forEach(function (sec) {
          sec.classList.toggle('is-active', sec.id === targetId);
        });
      });
    });

    // 2. Показати / приховати пароль у розділі "Зміна пароля" (подія click)
    const eyeButtons = document.querySelectorAll('.acc-eye-btn');
    eyeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const input = document.getElementById(btn.getAttribute('data-target'));
        if (!input) return;
        const nextType = input.type === 'password' ? 'text' : 'password';
        input.type = nextType;
        btn.setAttribute('aria-pressed', String(nextType === 'text'));
      });
    });

    // 3. Видалення картки з "Обрані" (подія click)
    const removeButtons = document.querySelectorAll('.fav-remove-btn');
    removeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const card = btn.closest('.fav-card');
        if (card) {
          card.remove();
        }
      });
    });

    // 4. Валідація форми контактної інформації (#sec-contacts)
    const contactForm = document.querySelector('#sec-contacts form');
    const firstNameInput = document.getElementById('acc-firstname');
    const phoneInput = document.getElementById('acc-phone');
    const emailInput = document.getElementById('acc-email');

    const lastNameInput = document.getElementById('acc-lastname');

    if (contactForm && firstNameInput && phoneInput && emailInput) {
      const contactStatus = ensureFormStatus(contactForm);

      // дані з реєстрації (auth.html)
      const user = readUser();
      if (user && user.name) {
        const parts = user.name.split(/\s+/);
        firstNameInput.value = parts[0];
        if (lastNameInput) lastNameInput.value = parts.slice(1).join(' ');
        if (user.phone) phoneInput.value = user.phone;
        if (user.email) emailInput.value = user.email;
        showClientName(user.name);
      }

      emailInput.addEventListener('blur', function () {
        const val = emailInput.value.trim();
        const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
        setStatus(
          contactStatus,
          ok ? '' : 'Введіть коректний Email.',
          true
        );
      });

      phoneInput.addEventListener('blur', function () {
        const digits = phoneInput.value.replace(/\D/g, '');
        const ok = digits.length >= 10 && digits.length <= 13;
        setStatus(
          contactStatus,
          ok ? '' : 'Введіть коректний номер телефону.',
          true
        );
      });

      contactForm.addEventListener('submit', function (e) {
        e.preventDefault();

        if (firstNameInput.value.trim().length < 2) {
          setStatus(contactStatus, 'Ім’я має містити щонайменше 2 символи.', true);
          return;
        }

        const digits = phoneInput.value.replace(/\D/g, '');
        if (digits.length < 10 || digits.length > 13) {
          setStatus(contactStatus, 'Некоректний номер телефону.', true);
          return;
        }

        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailInput.value.trim());
        if (!emailOk) {
          setStatus(contactStatus, 'Некоректний Email.', true);
          return;
        }

        const fullName = (firstNameInput.value.trim() + ' ' +
          (lastNameInput ? lastNameInput.value.trim() : '')).trim();
        saveUser({ name: fullName, phone: phoneInput.value.trim(), email: emailInput.value.trim() });
        showClientName(fullName);
        setStatus(contactStatus, 'Контактні дані оновлено.', false);
      });
    }

    // 5. Валідація форми зміни пароля (#sec-password)
    const pwdForm = document.querySelector('#sec-password form');
    const pwdCurrent = document.getElementById('pwd-current');
    const pwdNew = document.getElementById('pwd-new');
    const pwdConfirm = document.getElementById('pwd-confirm');

    if (pwdForm && pwdCurrent && pwdNew && pwdConfirm) {
      const pwdStatus = ensureFormStatus(pwdForm);

      pwdNew.addEventListener('blur', function () {
        if (pwdNew.value && pwdNew.value.length < 8) {
          setStatus(pwdStatus, 'Новий пароль має містити щонайменше 8 символів.', true);
        } else {
          setStatus(pwdStatus, '', false);
        }
      });

      pwdForm.addEventListener('submit', function (e) {
        e.preventDefault();

        if (!pwdCurrent.value) {
          setStatus(pwdStatus, 'Введіть поточний пароль.', true);
          return;
        }

        if (pwdNew.value.length < 8) {
          setStatus(pwdStatus, 'Новий пароль має містити щонайменше 8 символів.', true);
          return;
        }

        if (pwdNew.value !== pwdConfirm.value) {
          setStatus(pwdStatus, 'Новий пароль і підтвердження не збігаються.', true);
          return;
        }

        pwdForm.reset();
        setStatus(pwdStatus, 'Пароль успішно оновлено.', false);
      });
    }
  });
})();