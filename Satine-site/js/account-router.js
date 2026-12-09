// Lab 6: React-маршрути кабінету (#/profile, #/favorites, #/weather ...)
(function () {
  'use strict';

  var ROUTES = {
    'sec-contacts': '/profile',
    'sec-addresses': '/addresses',
    'sec-favorites': '/favorites',
    'sec-password': '/password',
    'sec-orders': '/orders',
    'sec-weather': '/weather'
  };
  var DEFAULT_PATH = '/profile';

  document.addEventListener('DOMContentLoaded', function () {
    if (!window.React || !window.ReactDOM || !window.SatineRouter) return;

    var R = window.SatineRouter;
    var h = React.createElement;
    var sidebar = document.querySelector('.account-sidebar');
    var oldNav = sidebar && sidebar.querySelector('.account-nav');
    var panel = document.querySelector('.account-panel-box');
    if (!oldNav || !panel) return;

    var items = Array.prototype.map.call(oldNav.querySelectorAll('.account-nav-btn'), function (btn) {
      var section = document.getElementById(btn.getAttribute('data-section'));
      return {
        path: ROUTES[btn.getAttribute('data-section')],
        label: btn.querySelector('.acc-nav-label').textContent,
        iconHtml: btn.querySelector('.acc-nav-icon').innerHTML,
        section: section
      };
    }).filter(function (item) { return item.path && item.section; });

    // секції ховаємо в stash, активну показує маршрут
    var stash = document.createElement('div');
    stash.hidden = true;
    stash.className = 'account-route-stash';
    document.body.appendChild(stash);
    items.forEach(function (item) {
      item.section.classList.remove('is-active');
      stash.appendChild(item.section);
    });

    var navHost = document.createElement('div');
    oldNav.replaceWith(navHost);
    var viewHost = document.createElement('div');
    viewHost.className = 'account-route-view';
    panel.appendChild(viewHost);

    function AccountNav() {
      return h('nav', { className: 'account-nav', role: 'tablist', 'aria-label': 'Рубрики особистого кабінету' },
        items.map(function (item) {
          return h(R.NavLink, {
            key: item.path,
            to: item.path,
            role: 'tab',
            className: function (active) { return 'account-nav-btn' + (active ? ' is-active' : ''); },
            activeAttrs: function (active) { return { 'aria-selected': String(active) }; }
          },
          h('span', { className: 'acc-nav-icon', 'aria-hidden': 'true', dangerouslySetInnerHTML: { __html: item.iconHtml } }),
          h('span', { className: 'acc-nav-label' }, item.label));
        }));
    }

    function SectionView(props) {
      return h(R.DomNodes, { nodes: props.nodes, stash: stash, activeClass: 'is-active' });
    }

    var sectionNodes = {};
    items.forEach(function (item) { sectionNodes[item.path] = [item.section]; });

    function AccountApp() {
      return h(R.HashRouter, null,
        ReactDOM.createPortal(h(AccountNav), navHost),
        ReactDOM.createPortal(
          h(R.Routes, null,
            items.map(function (item) {
              return h(R.Route, { key: item.path, path: item.path, element: h(SectionView, { nodes: sectionNodes[item.path] }) });
            }).concat(h(R.Route, { key: '*', path: '*', element: h(R.Navigate, { to: DEFAULT_PATH }) }))
          ),
          viewHost
        )
      );
    }

    var rootNode = document.createElement('div');
    document.body.appendChild(rootNode);
    ReactDOM.createRoot(rootNode).render(h(AccountApp));
  });
})();
