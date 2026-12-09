/* SATINÉ — Skin Weather (лаб. 4): React-віджет у кабінеті */
(function () {
  'use strict';
  if (!window.React || !window.ReactDOM) return;

  const { useState, useEffect, useRef, createElement: h } = React;

  const OWM_API_KEY = '85fbb44f633e9b0581cbf8d6b5c4fbba';
  const OWM_BASE = 'https://api.openweathermap.org';
  const REQUEST_TIMEOUT_MS = 8000;

  const CITIES = ['Kyiv', 'Lviv', 'Odesa', 'Dnipro', 'Kharkiv'];
  const DAY_NAMES = ['НД', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];

  function httpError(status) {
    const err = new Error('HTTP_' + status);
    err.status = status;
    return err;
  }

  async function getJson(url, signal) {
    const res = await fetch(url, { signal: signal });
    if (!res.ok) throw httpError(res.status);
    return res.json();
  }

  // прогноз приходить кроками по 3 год (час UTC), збираємо по днях за місцевим часом міста
  function groupDailyForecast(list, tzOffsetSec) {
    const byDay = {};
    const order = [];

    list.forEach(function (item) {
      const local = new Date((item.dt + (tzOffsetSec || 0)) * 1000);
      const date = local.toISOString().slice(0, 10);
      const hour = local.getUTCHours();
      const w = item.weather && item.weather[0] ? item.weather[0] : { description: '', icon: '01d' };
      let day = byDay[date];

      if (!day) {
        day = byDay[date] = {
          date: date,
          label: DAY_NAMES[local.getUTCDay()],
          min: item.main.temp_min,
          max: item.main.temp_max,
          desc: w.description,
          icon: w.icon.replace('n', 'd'),
          hourGap: Math.abs(hour - 12)
        };
        order.push(date);
        return;
      }

      day.min = Math.min(day.min, item.main.temp_min);
      day.max = Math.max(day.max, item.main.temp_max);
      // іконка та опис — ближче до полудня
      if (Math.abs(hour - 12) < day.hourGap) {
        day.hourGap = Math.abs(hour - 12);
        day.desc = w.description;
        day.icon = w.icon.replace('n', 'd');
      }
    });

    return order.slice(0, 5).map(function (date) { return byDay[date]; });
  }

  async function fetchWeather(city, signal) {
    const geo = await getJson(
      OWM_BASE + '/geo/1.0/direct?q=' + encodeURIComponent(city) +
        '&limit=1&appid=' + OWM_API_KEY,
      signal
    );
    if (!Array.isArray(geo) || geo.length === 0) {
      const err = new Error('NOT_FOUND');
      err.code = 'NOT_FOUND';
      throw err;
    }

    const place = geo[0];
    const fc = await getJson(
      OWM_BASE + '/data/2.5/forecast?lat=' + place.lat + '&lon=' + place.lon +
        '&units=metric&lang=uk&appid=' + OWM_API_KEY,
      signal
    );
    if (!fc || !Array.isArray(fc.list) || fc.list.length === 0) {
      throw new Error('EMPTY_FORECAST');
    }

    const first = fc.list[0];
    return {
      current: {
        cityName: (place.local_names && place.local_names.uk) || place.name,
        country: place.country || '',
        temp: first.main.temp,
        feelsLike: first.main.feels_like,
        humidity: first.main.humidity,
        windKmh: Math.round((first.wind && first.wind.speed ? first.wind.speed : 0) * 3.6),
        description: first.weather && first.weather[0] ? first.weather[0].description : ''
      },
      days: groupDailyForecast(fc.list, fc.city && fc.city.timezone)
    };
  }

  function describeError(err, timedOut) {
    if (timedOut) {
      return { title: 'Час очікування вичерпано', message: 'Сервіс погоди не відповів за ' + REQUEST_TIMEOUT_MS / 1000 + ' с. Перевірте з’єднання і спробуйте ще раз.' };
    }
    if (err.code === 'NOT_FOUND') {
      return { title: 'Місто не знайдено', message: 'Перевірте назву міста латиницею (наприклад, Kyiv або Lviv).' };
    }
    if (err.status === 401) {
      return { title: 'Недійсний API-ключ', message: 'OpenWeatherMap не прийняв ключ. Перевірте OWM_API_KEY у js/skin-weather.js.' };
    }
    if (err.status === 429) {
      return { title: 'Забагато запитів', message: 'Ліміт запитів до OpenWeatherMap вичерпано, спробуйте за хвилину.' };
    }
    if (err.status) {
      return { title: 'Помилка сервісу погоди', message: 'OpenWeatherMap повернув помилку ' + err.status + '. Спробуйте пізніше.' };
    }
    return { title: 'Немає зв’язку з сервісом погоди', message: 'Не вдалося отримати дані. Перевірте Інтернет і спробуйте ще раз.' };
  }

  function buildSkincareTips(weather) {
    const tips = [];

    if (weather.temp <= 5) {
      tips.push({ tag: 'Холод', text: 'Низька температура може посилювати сухість шкіри — обирайте м’яке очищення та живильні текстури для захисту бар’єра.' });
    } else if (weather.temp >= 25) {
      tips.push({ tag: 'Спека', text: 'У теплу погоду комфортніші легкі текстури, делікатне очищення та обов’язковий сонцезахист удень.' });
    } else {
      tips.push({ tag: 'Баланс', text: 'Помірна температура сприятлива для базового зволоження та підтримки природного захисного бар’єра шкіри.' });
    }

    if (weather.humidity < 40) {
      tips.push({ tag: 'Сухе повітря', text: 'Знижена вологість сприяє втраті вологи — додайте зволожувальні засоби та підтримуйте комфорт шкіри.' });
    } else if (weather.humidity > 75) {
      tips.push({ tag: 'Вологість', text: 'Висока вологість повітря — багатьом шкірам комфортніші неважкі текстури без перевантаження.' });
    }

    if (weather.windKmh >= 20) {
      tips.push({ tag: 'Вітер', text: 'Помітний вітер може викликати подразнення та сухість — зробіть акцент на делікатному догляді та захисті бар’єра.' });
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
        h('p', { className: 'sw-kicker' }, 'LIVE SKIN WEATHER'),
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
      h('img', {
        className: 'sw-day-icon',
        src: 'https://openweathermap.org/img/wn/' + day.icon + '.png',
        alt: day.desc,
        width: 44,
        height: 44
      }),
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

    const controllerRef = useRef(null);

    async function loadWeather(city) {
      const query = (city || '').trim();
      if (!query) {
        setError({ title: 'Порожній запит', message: 'Введіть назву міста для отримання прогнозу.' });
        return;
      }

      // новий запит скасовує попередній
      if (controllerRef.current) controllerRef.current.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      let timedOut = false;
      const timer = window.setTimeout(function () {
        timedOut = true;
        controller.abort();
      }, REQUEST_TIMEOUT_MS);

      setLoading(true);
      setError(null);

      try {
        const data = await fetchWeather(query, controller.signal);
        setWeather(data.current);
        setDays(data.days);
        setActiveCity(query);
        setCityInput(query);
      } catch (err) {
        if (err.name === 'AbortError' && !timedOut) return;
        setWeather(null);
        setDays([]);
        setActiveCity(query);
        setError(describeError(err, timedOut));
      } finally {
        window.clearTimeout(timer);
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setLoading(false);
        }
      }
    }

    useEffect(function () {
      loadWeather('Kyiv');
      return function () {
        if (controllerRef.current) controllerRef.current.abort();
      };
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
      h('p', { className: 'account-section-desc' }, 'Прогноз погоди на 5 днів від OpenWeatherMap та підказки з догляду SATINÉ.'),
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
    if (root) {
      ReactDOM.createRoot(root).render(h(SkinWeatherWidget, null));
    }
  });
})();
