/* SATINÉ — OpenAPI 3.0 специфікація REST API (Lab 5–6). Swagger UI: /api/docs */
'use strict';

const errorSchema = (example) => ({
  type: 'object',
  properties: { error: { type: 'string', example: example } }
});

const jsonError = (description, example) => ({
  description,
  content: { 'application/json': { schema: errorSchema(example) } }
});

const productParam = {
  name: 'product',
  in: 'query',
  required: true,
  description: 'Slug товару — ім’я файлу в `products/` без `.html`',
  schema: { type: 'string', example: 'face.cream' }
};

const pageParam = {
  name: 'page',
  in: 'query',
  description: 'Номер сторінки (з 1)',
  schema: { type: 'integer', minimum: 1, default: 1 }
};

const limitParam = {
  name: 'limit',
  in: 'query',
  description: 'Відгуків на сторінку (1–50)',
  schema: { type: 'integer', minimum: 1, maximum: 50, default: 3 }
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'SATINÉ REST API',
    version: '1.0.0',
    description:
      'API локального сервера SATINÉ: авторизація (Lab 5), відгуки та «Обрані» (Lab 6).\n\n' +
      'Сесія зберігається в HttpOnly-cookie `satine_sid`. Щоб викликати захищені ендпоінти зі Swagger UI, ' +
      'спершу виконайте `POST /api/login` або `POST /api/register` на цій же сторінці — браузер збереже cookie.'
  },
  servers: [{ url: '/', description: 'Цей сервер' }],
  tags: [
    { name: 'Auth', description: 'Реєстрація, вхід, вихід, поточний користувач' },
    { name: 'Reviews', description: 'Відгуки про товари (SQLite)' },
    { name: 'Favorites', description: '«Обрані» користувача (потрібна сесія)' }
  ],
  components: {
    securitySchemes: {
      sessionCookie: { type: 'apiKey', in: 'cookie', name: 'satine_sid' }
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid', example: '9237e255-2eaa-47e4-ae79-76e64d645bfa' },
          name: { type: 'string', example: 'Таня' },
          email: { type: 'string', format: 'email', example: 'tania@example.com' },
          phone: { type: 'string', example: '0951112233' },
          createdAt: { type: 'string', format: 'date-time', example: '2026-12-08T18:27:13.067Z' }
        }
      },
      Review: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'r4' },
          name: { type: 'string', example: 'Софія' },
          rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
          text: { type: 'string', example: 'Добре лягає під макіяж, не скочується.' },
          date: { type: 'string', format: 'date-time', example: '2026-12-01T14:30:00.000Z' }
        }
      },
      Rating: {
        type: 'object',
        properties: {
          average: { type: 'number', example: 4.8, description: 'Середня оцінка, округлена до 0.1 (0 — відгуків немає)' },
          count: { type: 'integer', example: 4 }
        }
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 3 },
          total: { type: 'integer', example: 4 },
          pages: { type: 'integer', example: 2 },
          hasMore: { type: 'boolean', example: true }
        }
      },
      Favorite: {
        type: 'object',
        properties: {
          url: { type: 'string', example: 'products/tan.html' },
          title: { type: 'string', example: 'Tanning Cream' },
          price: { type: 'string', example: '800 UAH' },
          img: { type: 'string', example: 'img/tanning cream.jpg' },
          addedAt: { type: 'string', format: 'date-time', example: '2026-12-08T18:43:35.767Z' }
        }
      }
    }
  },
  paths: {
    '/api/register': {
      post: {
        tags: ['Auth'],
        summary: 'Реєстрація',
        description: 'Створює користувача (пароль — scrypt `salt:hash`) і встановлює cookie `satine_sid`.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'name', 'phone', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'tania@example.com' },
                  name: { type: 'string', minLength: 2, maxLength: 40, example: 'Таня' },
                  phone: { type: 'string', description: '10–13 цифр', example: '0951112233' },
                  password: { type: 'string', minLength: 8, example: 'password123' }
                }
              }
            }
          }
        },
        responses: {
          201: {
            description: 'Користувача створено; у відповіді `Set-Cookie: satine_sid=...`',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { ok: { type: 'boolean', example: true }, user: { $ref: '#/components/schemas/User' } } }
              }
            }
          },
          400: jsonError('Помилка валідації', 'Пароль має містити щонайменше 8 символів.'),
          409: jsonError('Email або телефон уже зареєстровано', 'Користувач з таким Email вже існує.')
        }
      }
    },
    '/api/login': {
      post: {
        tags: ['Auth'],
        summary: 'Вхід за email або телефоном',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['contact', 'password'],
                properties: {
                  contact: { type: 'string', description: 'Email або номер телефону', example: 'tania@example.com' },
                  password: { type: 'string', example: 'password123' }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Успішний вхід; у відповіді `Set-Cookie: satine_sid=...`',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { ok: { type: 'boolean', example: true }, user: { $ref: '#/components/schemas/User' } } }
              }
            }
          },
          400: jsonError('Порожні поля', 'Введіть контакт і пароль.'),
          401: jsonError('Невірні дані', 'Невірний логін або пароль.')
        }
      }
    },
    '/api/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Вихід',
        description: 'Видаляє сесію. JSON-запит отримує `{ ok: true }`, звичайна HTML-форма — redirect 303 на `/auth.html`.',
        requestBody: { content: { 'application/json': { schema: { type: 'object', example: {} } } } },
        responses: {
          200: {
            description: 'Сесію завершено (JSON-запит)',
            content: { 'application/json': { schema: { type: 'object', properties: { ok: { type: 'boolean', example: true } } } } }
          },
          303: { description: 'Redirect на `/auth.html` (запит з HTML-форми)' }
        }
      }
    },
    '/api/me': {
      get: {
        tags: ['Auth'],
        summary: 'Поточний користувач',
        security: [{ sessionCookie: [] }],
        responses: {
          200: {
            description: 'Користувач з активною сесією',
            content: { 'application/json': { schema: { type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } } } }
          },
          401: jsonError('Немає сесії', 'Не авторизовано.')
        }
      }
    },
    '/api/reviews': {
      get: {
        tags: ['Reviews'],
        summary: 'Відгуки товару (JSON) з пагінацією та рейтингом',
        parameters: [productParam, pageParam, limitParam],
        responses: {
          200: {
            description: 'Сторінка відгуків (нові спочатку)',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    product: { type: 'string', example: 'face.cream' },
                    reviews: { type: 'array', items: { $ref: '#/components/schemas/Review' } },
                    pagination: { $ref: '#/components/schemas/Pagination' },
                    rating: { $ref: '#/components/schemas/Rating' }
                  }
                }
              }
            }
          },
          400: jsonError('Невідомий товар', 'Невідомий продукт.')
        }
      },
      post: {
        tags: ['Reviews'],
        summary: 'Додати відгук',
        description:
          'JSON-запит (`Content-Type: application/json` або `Accept: application/json`) отримує JSON. ' +
          'Звичайна HTML-форма (`application/x-www-form-urlencoded`) отримує redirect 303 назад на сторінку товару ' +
          '(`?added=1#reviews` або `?error=name|rating|text#reviews`).',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['product', 'name', 'rating', 'text'],
                properties: {
                  product: { type: 'string', example: 'face.cream' },
                  name: { type: 'string', minLength: 2, maxLength: 40, example: 'Таня' },
                  rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
                  text: { type: 'string', minLength: 5, maxLength: 500, example: 'Чудовий крем, шкіра зволожена весь день.' }
                }
              }
            },
            'application/x-www-form-urlencoded': {
              schema: {
                type: 'object',
                required: ['product', 'name', 'rating', 'text'],
                properties: {
                  product: { type: 'string' },
                  name: { type: 'string' },
                  rating: { type: 'integer' },
                  text: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          201: {
            description: 'Відгук збережено (JSON-запит)',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    review: { allOf: [{ $ref: '#/components/schemas/Review' }, { type: 'object', properties: { product: { type: 'string', example: 'face.cream' } } }] },
                    rating: { $ref: '#/components/schemas/Rating' },
                    html: { type: 'string', description: 'Готовий `<li>` для вставки в список', example: '<li class="ssr-review" data-review-id="...">...</li>' }
                  }
                }
              }
            }
          },
          303: { description: 'Redirect на сторінку товару (запит з HTML-форми)' },
          400: {
            description: 'Помилка валідації або невідомий товар (JSON-запит)',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    error: { type: 'string', example: 'Вкажіть ім’я (2–40 символів).' },
                    field: { type: 'string', enum: ['name', 'rating', 'text'], example: 'name' }
                  }
                }
              }
            }
          }
        }
      }
    },
    '/api/reviews/fragment': {
      get: {
        tags: ['Reviews'],
        summary: 'HTML-фрагмент відгуків для «Показати ще»',
        description: 'Повертає лише елементи `<li>` (не повну сторінку). Метадані — у заголовках відповіді.',
        parameters: [productParam, pageParam, limitParam],
        responses: {
          200: {
            description: 'Елементи списку відгуків',
            headers: {
              'X-Total-Count': { schema: { type: 'integer' }, description: 'Усього відгуків товару' },
              'X-Page': { schema: { type: 'integer' }, description: 'Повернута сторінка' },
              'X-Has-More': { schema: { type: 'boolean' }, description: 'Чи є наступна сторінка' },
              'X-Rating-Average': { schema: { type: 'number' }, description: 'Середня оцінка' }
            },
            content: {
              'text/html': {
                schema: { type: 'string' },
                example: '<li class="ssr-review" data-review-id="r1"><p class="ssr-review-head"><strong>Ірина</strong> <span class="ssr-stars" aria-label="Оцінка 5 з 5">★★★★★</span> <time datetime="2026-11-02T10:15:00.000Z">02.11.2026</time></p><p class="ssr-review-text">Легкий крем, швидко вбирається.</p></li>'
              }
            }
          },
          400: { description: 'Невідомий товар (порожнє тіло)', content: { 'text/html': { schema: { type: 'string', example: '' } } } }
        }
      }
    },
    '/api/favorites': {
      get: {
        tags: ['Favorites'],
        summary: '«Обрані» поточного користувача',
        security: [{ sessionCookie: [] }],
        responses: {
          200: {
            description: 'Список обраних товарів',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { favorites: { type: 'array', items: { $ref: '#/components/schemas/Favorite' } } } }
              }
            }
          },
          401: jsonError('Немає сесії', 'Не авторизовано.')
        }
      },
      post: {
        tags: ['Favorites'],
        summary: 'Додати, прибрати або перемкнути товар в «Обраних»',
        security: [{ sessionCookie: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['url'],
                properties: {
                  action: { type: 'string', enum: ['add', 'remove', 'toggle'], default: 'toggle' },
                  url: { type: 'string', description: 'Шлях `products/<slug>.html` існуючого товару', example: 'products/tan.html' },
                  title: { type: 'string', maxLength: 80, example: 'Tanning Cream' },
                  price: { type: 'string', maxLength: 20, example: '800 UAH' },
                  img: { type: 'string', description: 'Шлях `img/...`', example: 'img/tanning cream.jpg' }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Оновлений стан',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    url: { type: 'string', example: 'products/tan.html' },
                    active: { type: 'boolean', example: true, description: 'Чи товар тепер в «Обраних»' },
                    favorites: { type: 'array', items: { $ref: '#/components/schemas/Favorite' } }
                  }
                }
              }
            }
          },
          400: jsonError('Невідомий товар або дія', 'Невідомий товар.'),
          401: jsonError('Немає сесії', 'Не авторизовано.')
        }
      }
    }
  }
};
