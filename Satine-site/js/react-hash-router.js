// Простий hash-роутер для React без збірки (API як у react-router)
(function () {
  'use strict';
  if (!window.React) return;

  var React = window.React;
  var h = React.createElement;
  var RouterContext = React.createContext({ path: '/', navigate: function () {} });

  function readPath() {
    var raw = window.location.hash.replace(/^#/, '');
    return raw.charAt(0) === '/' ? raw.split('?')[0] : '/';
  }

  function HashRouter(props) {
    var state = React.useState(readPath);
    var path = state[0];
    var setPath = state[1];

    React.useEffect(function () {
      function onHashChange() { setPath(readPath()); }
      window.addEventListener('hashchange', onHashChange);
      return function () { window.removeEventListener('hashchange', onHashChange); };
    }, []);

    var navigate = React.useCallback(function (to, options) {
      var hash = '#' + to;
      if (options && options.replace) {
        window.history.replaceState(window.history.state, '', hash);
        setPath(to);
      } else if (window.location.hash !== hash) {
        window.location.hash = hash;
      }
    }, []);

    return h(RouterContext.Provider, { value: { path: path, navigate: navigate } }, props.children);
  }

  function useRoute() {
    return React.useContext(RouterContext);
  }

  function Route() { return null; }

  // перший Route що підходить, "*" — будь-який
  function Routes(props) {
    var path = useRoute().path;
    var match = null;
    React.Children.forEach(props.children, function (child) {
      if (match || !child || !child.props) return;
      if (child.props.path === path || child.props.path === '*') match = child;
    });
    return match ? match.props.element : null;
  }

  function Navigate(props) {
    var navigate = useRoute().navigate;
    React.useEffect(function () {
      navigate(props.to, { replace: props.replace !== false });
    }, [props.to]);
    return null;
  }

  function NavLink(props) {
    var route = useRoute();
    var active = route.path === props.to;
    var className = typeof props.className === 'function' ? props.className(active) : props.className;
    var rest = {};
    Object.keys(props).forEach(function (k) {
      if (['to', 'className', 'children', 'activeAttrs'].indexOf(k) === -1) rest[k] = props[k];
    });
    rest.href = '#' + props.to;
    rest.className = className;
    if (active) rest['aria-current'] = 'page';
    if (props.activeAttrs) Object.assign(rest, props.activeAttrs(active));
    rest.onClick = function (e) {
      if (props.onClick) props.onClick(e);
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      route.navigate(props.to);
    };
    return h('a', rest, props.children);
  }

  // переносить готові DOM-вузли в React-контейнер (обробники подій лишаються)
  function DomNodes(props) {
    var ref = React.useRef(null);
    React.useLayoutEffect(function () {
      var container = ref.current;
      props.nodes.forEach(function (node) {
        container.appendChild(node);
        if (props.activeClass) node.classList.add(props.activeClass);
      });
      return function () {
        props.nodes.forEach(function (node) {
          if (props.activeClass) node.classList.remove(props.activeClass);
          props.stash.appendChild(node);
        });
      };
    }, [props.nodes]);
    return h(props.as || 'div', Object.assign({ ref: ref }, props.attrs || {}));
  }

  window.SatineRouter = {
    HashRouter: HashRouter,
    Routes: Routes,
    Route: Route,
    Navigate: Navigate,
    NavLink: NavLink,
    DomNodes: DomNodes,
    useRoute: useRoute
  };
})();
