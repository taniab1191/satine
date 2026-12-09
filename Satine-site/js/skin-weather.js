/* SATINÉ — Skin Weather (лаб. 4): React-віджет у кабінеті */
(function () {
  'use strict';

  const { useState, useEffect, createElement: h } = React;

  const CITIES = ['Kyiv', 'Lviv', 'Odesa', 'Dnipro', 'Kharkiv'];
  const DAY_NAMES = ['НД', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];

  // поки що тестові дані замість OpenWeatherMap
  const MOCK = {
    kyiv: { name: 'Київ', temp: 3, feels: -1, humidity: 82, wind: 18, desc: 'хмарно',
      days: [[4, -1, '☁️', 'хмарно'], [2, -3, '🌨️', 'сніг'], [1, -4, '🌥️', 'мінлива хмарність'], [3, -2, '☁️', 'хмарно'], [5, 0, '🌧️', 'дощ']] },
    lviv: { name: 'Львів', temp: 2, feels: -2, humidity: 88, wind: 14, desc: 'туман',
      days: [[3, -2, '🌫️', 'туман'], [2, -3, '☁️', 'хмарно'], [4, -1, '🌧️', 'дощ'], [3, 0, '🌧️', 'дощ'], [1, -4, '🌨️', 'сніг']] },
    odesa: { name: 'Одеса', temp: 7, feels: 3, humidity: 74, wind: 26, desc: 'вітряно',
      days: [[8, 3, '🌥️', 'мінлива хмарність'], [7, 2, '💨', 'вітряно'], [9, 4, '☀️', 'ясно'], [8, 3, '☁️', 'хмарно'], [6, 1, '🌧️', 'дощ']] },
    dnipro: { name: 'Дніпро', temp: 1, feels: -4, humidity: 36, wind: 21, desc: 'ясно',
      days: [[2, -5, '☀️', 'ясно'], [0, -6, '☀️', 'ясно'], [1, -4, '🌥️', 'мінлива хмарність'], [3, -2, '☁️', 'хмарно'], [2, -3, '🌨️', 'сніг']] },
    kharkiv: { name: 'Харків', temp: -2, feels: -7, humidity: 79, wind: 16, desc: 'сніг',
      days: [[-1, -6, '🌨️', 'сніг'], [-2, -8, '☁️', 'хмарно'], [0, -5, '🌥️', 'мінлива хмарність'], [1, -4, '☁️', 'хмарно'], [-1, -6, '🌨️', 'сніг']] }
  };

  // заглушка запиту: та сама форма даних, що буде з API
  function fetchWeatherMock(city) {
    return new Promise(function (resolve, reject) {
      window.setTimeout(function () {
        const data = MOCK[city.trim().toLowerCase()];
        if (!data) {
          reject(new Error('NOT_FOUND'));
          return;
        }
        const today = new Date();
        resolve({
          current: {
            cityName: data.name,
            country: 'UA',
            temp: data.temp,
            feelsLike: data.feels,
            humidity: data.humidity,
            windKmh: data.wind,
            description: data.desc
          },
          days: data.days.map(function (d, i) {
            const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
            const iso = date.getFullYear() + '-' +
              String(date.getMonth() + 1).padStart(2, '0') + '-' +
              String(date.getDate()).padStart(2, '0');
            return { date: iso, label: DAY_NAMES[date.getDay()], max: d[0], min: d[1], icon: d[2], desc: d[3] };
          })
        });
      }, 700);
    });
  }

  function buildSkincareTips(weather) {
    const tips = [];

    if (weather.temp <= 5) {
      tips.push({ tag: 'Холод', text: 'Низька температура може посилювати сухість шкіри — обирайте м’яке очищення та живильні текстури.' });
    } else if (weather.temp >= 25) {
      tips.push({ tag: 'Спека', text: 'У теплу погоду комфортніші легкі текстури, делікатне очищення та сонцезахист удень.' });
    } else {
      tips.push({ tag: 'Баланс', text: 'Помірна температура сприятлива для базового зволоження та підтримки захисного бар’єра.' });
    }

    if (weather.humidity < 40) {
      tips.push({ tag: 'Сухе повітря', text: 'Знижена вологість сприяє втраті вологи — додайте зволожувальні засоби.' });
    } else if (weather.humidity > 75) {
      tips.push({ tag: 'Вологість', text: 'Висока вологість — багатьом шкірам комфортніші неважкі текстури.' });
    }

    if (weather.windKmh >= 20) {
      tips.push({ tag: 'Вітер', text: 'Помітний вітер може викликати подразнення — зробіть акцент на захисті бар’єра.' });
    }

    return tips.slice(0, 3);
  }

  function SearchBar(props) {
    return h(
      'form',
      { className: 'sw-search-form', onSubmit: props.onSubmit },
      h('label', { htmlFor: 'sw-city-input', className: 'account-label' }, 'Місто для прогнозу та догляду'),
      h(
        'div',
        { className: 'sw-search-row clearfix' },
        h('input', {
          id: 'sw-city-input',
          type: 'text',
          className: 'account-input sw-city-input',
          value: props.cityInput,
          onChange: function (e) { props.onCityChange(e.target.value); },
          placeholder: 'Наприклад, Kyiv, Lviv, Dnipro',
          disabled: props.loading,
          required: true
        }),
        h(
          'button',
          { type: 'submit', className: 'account-btn account-btn-primary sw-search-btn', disabled: props.loading },
          props.loading ? 'Завантаження...' : 'Оновити прогноз'
        )
      ),
      h(CityChips, { active: props.activeCity, loading: props.loading, onPick: props.onPick })
    );
  }

  function CityChips(props) {
    return h(
      'div',
      { className: 'sw-city-chips', role: 'group', 'aria-label': 'Швидкий вибір міста' },
      CITIES.map(function (city) {
        const active = props.active.toLowerCase() === city.toLowerCase();
        return h(
          'button',
          {
            key: city,
            type: 'button',
            className: 'sw-chip' + (active ? ' is-active' : ''),
            'aria-pressed': String(active),
            disabled: props.loading,
            onClick: function () { props.onPick(city); }
          },
          city
        );
      })
    );
  }

  function LoadingView() {
    return h(
      'div',
      { className: 'sw-state-box sw-loading-box', role: 'status', 'aria-live': 'polite' },
      h('div', { className: 'sw-loader', 'aria-hidden': 'true' }),
      h('p', { className: 'sw-state-text' }, 'Отримуємо дані погоди та формуємо підказки з догляду...')
    );
  }

  function ErrorView(props) {
    return h(
      'div',
      { className: 'sw-state-box sw-error-box', role: 'alert' },
      h('p', { className: 'sw-error-title' }, props.error.title),
      h('p', { className: 'sw-state-text' }, props.error.message),
      props.onRetry
        ? h('button', { type: 'button', className: 'account-btn account-btn-outline account-btn-sm', onClick: props.onRetry }, 'Спробувати ще раз')
        : null
    );
  }

  function CurrentWeatherCard(props) {
    const w = props.weather;
    return h(
      'div',
      { className: 'sw-current-card clearfix' },
      h(
        'div',
        { className: 'sw-current-main' },
        h('p', { className: 'sw-kicker' }, 'SKIN WEATHER'),
        h('h3', { className: 'sw-city-heading' }, w.cityName + (w.country ? ', ' + w.country : '')),
        h('p', { className: 'sw-temp-big' }, Math.round(w.temp) + '°C'),
        h('p', { className: 'sw-desc' }, w.description + ' · Відчувається як ' + Math.round(w.feelsLike) + '°C')
      ),
      h(
        'div',
        { className: 'sw-metrics-grid' },
        h(Metric, { label: 'Вологість', value: w.humidity + '%' }),
        h(Metric, { label: 'Вітер', value: w.windKmh + ' км/год' })
      )
    );
  }

  function Metric(props) {
    return h(
      'div',
      { className: 'sw-metric-item' },
      h('span', { className: 'sw-metric-label' }, props.label),
      h('strong', { className: 'sw-metric-val' }, props.value)
    );
  }

  function ForecastDayCard(props) {
    const day = props.day;
    return h(
      'article',
      { className: 'sw-day-card' },
      h('p', { className: 'sw-day-name' }, day.label),
      h('p', { className: 'sw-day-date' }, day.date.slice(5)),
      h('span', { className: 'sw-day-icon sw-day-emoji', role: 'img', 'aria-label': day.desc }, day.icon),
      h('p', { className: 'sw-day-temps' }, Math.round(day.max) + '° / ' + Math.round(day.min) + '°'),
      h('p', { className: 'sw-day-desc' }, day.desc)
    );
  }

  function ForecastGrid(props) {
    return h(
      'div',
      { className: 'sw-forecast-block' },
      h('h3', { className: 'account-subsection-title' }, 'Прогноз на кілька днів'),
      h(
        'div',
        { className: 'sw-forecast-list clearfix' },
        props.days.map(function (day) {
          return h(ForecastDayCard, { key: day.date, day: day });
        })
      )
    );
  }

  function SkincareAdvice(props) {
    return h(
      'div',
      { className: 'sw-advice-block' },
      h('h3', { className: 'account-subsection-title' }, 'Рекомендації з догляду SATINÉ'),
      h(
        'div',
        { className: 'sw-tips-list' },
        props.tips.map(function (tip) {
          return h(
            'div',
            { key: tip.tag, className: 'sw-tip-item' },
            h('span', { className: 'sw-tip-badge' }, tip.tag),
            h('p', { className: 'sw-tip-text' }, tip.text)
          );
        })
      ),
      h(
        'div',
        { className: 'sw-routine-cta clearfix' },
        h('span', { className: 'sw-routine-note' }, 'Загальні підказки щодо комфорту шкіри (не є медичною порадою).'),
        h('a', { href: 'catalog/products.html', className: 'account-btn account-btn-sm account-btn-primary' }, 'До каталогу засобів')
      )
    );
  }

  function SkinWeatherWidget() {
    const [cityInput, setCityInput] = useState('Kyiv');
    const [activeCity, setActiveCity] = useState('Kyiv');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [weather, setWeather] = useState(null);
    const [days, setDays] = useState([]);

    function loadWeather(city) {
      const query = (city || '').trim();
      if (!query) {
        setError({ title: 'Порожній запит', message: 'Введіть назву міста для отримання прогнозу.' });
        return;
      }

      setLoading(true);
      setError(null);

      fetchWeatherMock(query)
        .then(function (data) {
          setWeather(data.current);
          setDays(data.days);
          setActiveCity(query);
          setCityInput(query);
        })
        .catch(function () {
          setWeather(null);
          setDays([]);
          setError({
            title: 'Місто не знайдено',
            message: 'Поки що доступні тестові дані для: ' + CITIES.join(', ') + '.'
          });
        })
        .finally(function () {
          setLoading(false);
        });
    }

    useEffect(function () {
      loadWeather('Kyiv');
    }, []);

    function handleSubmit(e) {
      e.preventDefault();
      if (!loading) loadWeather(cityInput);
    }

    let content = null;
    if (loading) {
      content = h(LoadingView, null);
    } else if (error) {
      content = h(ErrorView, { error: error, onRetry: function () { loadWeather(activeCity); } });
    } else if (weather) {
      content = h(
        React.Fragment,
        null,
        h(CurrentWeatherCard, { weather: weather }),
        h(ForecastGrid, { days: days }),
        h(SkincareAdvice, { tips: buildSkincareTips(weather) })
      );
    }

    return h(
      'div',
      { className: 'sw-widget' },
      h('h2', { className: 'account-section-title' }, 'Skin Weather'),
      h('p', { className: 'account-section-desc' }, 'Прогноз погоди на кілька днів та підказки з догляду SATINÉ.'),
      h('p', { className: 'sw-demo-note' }, 'Демо-режим: показано тестові дані, підключення до OpenWeatherMap буде додано далі.'),
      h(SearchBar, {
        cityInput: cityInput,
        activeCity: activeCity,
        loading: loading,
        onCityChange: setCityInput,
        onSubmit: handleSubmit,
        onPick: loadWeather
      }),
      content
    );
  }

  document.addEventListener('DOMContentLoaded', function () {
    const root = document.getElementById('skin-weather-root');
    if (root && window.React && window.ReactDOM) {
      ReactDOM.createRoot(root).render(h(SkinWeatherWidget, null));
    }
  });
})();
