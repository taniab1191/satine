// Lab 6: React-маршрути категорій каталогу (#/all, #/face, #/body, #/hair)
(function () {
  'use strict';

  var CATEGORIES = [
    { path: '/all', key: 'all', label: 'Усі' },
    { path: '/face', key: 'face', label: 'Обличчя' },
    { path: '/body', key: 'body', label: 'Тіло' },
    { path: '/hair', key: 'hair', label: 'Волосся' }
  ];

  document.addEventListener('DOMContentLoaded', function () {
    if (!window.React || !window.ReactDOM || !window.SatineRouter) return;

    var R = window.SatineRouter;
    var h = React.createElement;
    var grid = document.querySelector('.catalog-grid');
    var crumbs = document.querySelector('.breadcrumbs');
    if (!grid) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll('.product-card'));
    var byCategory = { all: cards };
    CATEGORIES.forEach(function (c) {
      if (c.key !== 'all') {
        byCategory[c.key] = cards.filter(function (card) { return card.dataset.category === c.key; });
      }
    });

    var stash = document.createElement('div');
    stash.hidden = true;
    stash.className = 'catalog-route-stash';
    document.body.appendChild(stash);
    cards.forEach(function (card) { stash.appendChild(card); });

    var host = document.createElement('div');
    host.className = 'catalog-router';
    grid.replaceWith(host);

    var crumbHost = null;
    if (crumbs) {
      crumbHost = document.createElement('span');
      crumbs.appendChild(crumbHost);
    }

    function CategoryTabs() {
      return h('nav', { className: 'catalog-tabs', 'aria-label': 'Категорії товарів' },
        CATEGORIES.map(function (c) {
          return h(R.NavLink, {
            key: c.path,
            to: c.path,
            className: function (active) { return 'catalog-tab' + (active ? ' is-active' : ''); }
          }, c.label, h('span', { className: 'catalog-tab-count' }, byCategory[c.key].length));
        }));
    }

    function CategoryView(props) {
      React.useEffect(function () {
        document.title = 'SATINÉ — ' + (props.category.key === 'all' ? 'Каталог' : props.category.label);
      }, [props.category]);
      return h(React.Fragment, null,
        crumbHost ? ReactDOM.createPortal(
          props.category.key === 'all' ? null : h('span', { className: 'crumb-current' }, props.category.label),
          crumbHost
        ) : null,
        h(R.DomNodes, {
          as: 'section',
          nodes: byCategory[props.category.key],
          stash: stash,
          attrs: { className: 'catalog-grid', 'aria-label': 'Список продуктів: ' + props.category.label }
        })
      );
    }

    function CatalogApp() {
      return h(R.HashRouter, null,
        h(CategoryTabs),
        h(R.Routes, null,
          CATEGORIES.map(function (c) {
            return h(R.Route, { key: c.path, path: c.path, element: h(CategoryView, { category: c }) });
          }).concat(h(R.Route, { key: '*', path: '*', element: h(R.Navigate, { to: '/all' }) }))
        )
      );
    }

    ReactDOM.createRoot(host).render(h(CatalogApp));
  });
})();
