(function () {
  'use strict';

  function setStatus(el, message, type) {
    if (!el) return;
    el.textContent = message;
    el.classList.remove('is-error', 'is-success');
    if (type) {
      el.classList.add(type);
    }
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function validateContact(input, statusEl) {
    if (!input) return false;
    const raw = input.value.trim();
    const digits = raw.replace(/\D/g, '');

    if (!raw) {
      setStatus(statusEl, 'Введіть Email або номер телефону.', 'is-error');
      return false;
    }

    if (!EMAIL_RE.test(raw) && (digits.length < 10 || digits.length > 13)) {
      setStatus(statusEl, 'Вкажіть коректний Email або номер телефону.', 'is-error');
      return false;
    }

    setStatus(statusEl, '', null);
    return true;
  }

  function validateEmail(input, statusEl) {
    if (!input) return false;
    if (!EMAIL_RE.test(input.value.trim())) {
      setStatus(statusEl, 'Вкажіть коректний Email.', 'is-error');
      return false;
    }
    setStatus(statusEl, '', null);
    return true;
  }

  function validatePhone(input, statusEl) {
    if (!input) return false;
    const digits = input.value.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      setStatus(statusEl, 'Вкажіть коректний номер телефону.', 'is-error');
      return false;
    }
    setStatus(statusEl, '', null);
    return true;
  }

  function validatePassword(input, statusEl, minLen) {
    if (!input) return false;
    const min = minLen || 6;
    const val = input.value;

    if (!val) {
      setStatus(statusEl, 'Введіть пароль.', 'is-error');
      return false;
    }

    if (val.length < min) {
      setStatus(statusEl, 'Пароль має містити щонайменше ' + min + ' символів.', 'is-error');
      return false;
    }

    setStatus(statusEl, '', null);
    return true;
  }

  // через сервер (http) форми йдуть на /api, як файл — лише перевірка в браузері
  const HAS_SERVER = window.location.protocol.indexOf('http') === 0;

  function postJson(url, data) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(data)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) throw new Error(body.error || 'Помилка сервера.');
        return body;
      });
    });
  }

  function rememberUser(user) {
    try {
      localStorage.setItem('satine_user', JSON.stringify({ name: user.name, email: user.email, phone: user.phone }));
      // обрані попереднього акаунту не мають потрапити в новий
      if (localStorage.getItem('satine_favorites_synced')) {
        localStorage.removeItem('satine_favorites');
        localStorage.removeItem('satine_favorites_synced');
      }
    } catch (e) { /* сховище недоступне */ }
  }

  document.addEventListener('DOMContentLoaded', function () {
    // 1. Показати / приховати пароль по кліку на іконку "ока"
    const eyeButtons = document.querySelectorAll('.auth-eye-btn');
    eyeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const inputId = btn.getAttribute('data-target');
        const input = document.getElementById(inputId);
        if (!input) return;

        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.setAttribute('aria-pressed', String(isHidden));

        const openIcon = btn.querySelector('.eye-open');
        const closedIcon = btn.querySelector('.eye-closed');
        if (openIcon && closedIcon) {
          openIcon.style.display = isHidden ? 'none' : 'block';
          closedIcon.style.display = isHidden ? 'block' : 'none';
        }
      });
    });

    // 2. Кругла кнопка повернення на головну з перемиканням кольорів
    const backBtn = document.getElementById('back-home-btn');
    if (backBtn) {
      backBtn.addEventListener('click', function (e) {
        e.preventDefault();
        backBtn.classList.toggle('is-toggled');
        const targetUrl = backBtn.getAttribute('href');
        window.setTimeout(function () {
          window.location.href = targetUrl;
        }, 140);
      });
    }

    // 3. Перемикання вкладок "Увійти" / "Реєстрація"
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const panelLogin = document.getElementById('login');
    const panelRegister = document.getElementById('register');

    function setMode(mode) {
      const isRegister = mode === 'register';
      if (tabRegister) tabRegister.classList.toggle('auth-tab-active', isRegister);
      if (tabLogin) tabLogin.classList.toggle('auth-tab-active', !isRegister);
      if (panelRegister) panelRegister.classList.toggle('auth-panel-active', isRegister);
      if (panelLogin) panelLogin.classList.toggle('auth-panel-active', !isRegister);
    }

    if (tabLogin) {
      tabLogin.addEventListener('click', function (e) {
        e.preventDefault();
        setMode('login');
      });
    }

    if (tabRegister) {
      tabRegister.addEventListener('click', function (e) {
        e.preventDefault();
        setMode('register');
      });
    }

    if (window.location.hash === '#register') {
      setMode('register');
    }

    // 4. Перевірка форми входу при втраті фокусу (blur) та відправці (submit)
    const loginForm = document.querySelector('#login form');
    const loginContact = document.getElementById('login-contact');
    const loginPassword = document.getElementById('login-password');

    if (loginForm && loginContact && loginPassword) {
      const loginStatus = document.createElement('p');
      loginStatus.className = 'auth-status';
      loginStatus.setAttribute('role', 'status');
      loginStatus.setAttribute('aria-live', 'polite');
      loginForm.appendChild(loginStatus);

      loginContact.addEventListener('blur', function () {
        validateContact(loginContact, loginStatus);
      });

      loginPassword.addEventListener('blur', function () {
        validatePassword(loginPassword, loginStatus, 6);
      });

      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const okContact = validateContact(loginContact, loginStatus);
        const okPass = okContact ? validatePassword(loginPassword, loginStatus, 6) : false;

        if (!okContact || !okPass) return;

        if (!HAS_SERVER) {
          setStatus(loginStatus, 'Дані перевірено. Переходимо до акаунту...', 'is-success');
          window.setTimeout(function () {
            window.location.href = 'account.html';
          }, 350);
          return;
        }

        setStatus(loginStatus, 'Перевіряємо дані...', null);
        postJson('/api/login', { contact: loginContact.value.trim(), password: loginPassword.value })
          .then(function (body) {
            rememberUser(body.user);
            setStatus(loginStatus, 'Вхід виконано. Переходимо до акаунту...', 'is-success');
            window.location.href = 'account.html';
          })
          .catch(function (err) {
            setStatus(loginStatus, err.message, 'is-error');
          });
      });
    }

    // 5. Перевірка форми реєстрації при втраті фокусу (blur) та відправці (submit)
    const regForm = document.querySelector('#register form');
    const regEmail = document.getElementById('reg-email');
    const regName = document.getElementById('reg-name');
    const regPhone = document.getElementById('reg-phone');
    const regPassword = document.getElementById('reg-password');

    if (regForm && regEmail && regName && regPhone && regPassword) {
      const regStatus = document.createElement('p');
      regStatus.className = 'auth-status';
      regStatus.setAttribute('role', 'status');
      regStatus.setAttribute('aria-live', 'polite');
      regForm.appendChild(regStatus);

      regEmail.addEventListener('blur', function () {
        validateEmail(regEmail, regStatus);
      });

      regPhone.addEventListener('blur', function () {
        validatePhone(regPhone, regStatus);
      });

      regPassword.addEventListener('blur', function () {
        validatePassword(regPassword, regStatus, 8);
      });

      regForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!validateEmail(regEmail, regStatus)) return;

        const nameLen = regName.value.trim().length;
        if (nameLen < 2 || nameLen > 40) {
          setStatus(regStatus, 'Введіть ім’я (2–40 символів).', 'is-error');
          return;
        }

        if (!validatePhone(regPhone, regStatus)) return;

        const okPass = validatePassword(regPassword, regStatus, 8);
        if (!okPass) return;

        if (!HAS_SERVER) {
          rememberUser({ name: regName.value.trim(), email: regEmail.value.trim(), phone: regPhone.value.trim() });
          regForm.reset();
          setStatus(regStatus, 'Реєстрацію виконано успішно. Тепер можна увійти.', 'is-success');
          return;
        }

        setStatus(regStatus, 'Створюємо акаунт...', null);
        postJson('/api/register', {
          email: regEmail.value.trim(),
          name: regName.value.trim(),
          phone: regPhone.value.trim(),
          password: regPassword.value
        })
          .then(function (body) {
            rememberUser(body.user);
            setStatus(regStatus, 'Реєстрацію виконано успішно. Переходимо до акаунту...', 'is-success');
            window.location.href = 'account.html';
          })
          .catch(function (err) {
            setStatus(regStatus, err.message, 'is-error');
          });
      });
    }
  });
})();

