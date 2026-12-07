/** Einfacher Hash-Router: #/pfad/:param → Ansicht. */

const routes = [];
let notFound = null;
let current = { cleanup: null };
let renderTarget = null;

export function route(pattern, view) {
  const keys = [];
  const regex = new RegExp(
    "^" +
      pattern.replace(/:(\w+)/g, (_, k) => {
        keys.push(k);
        return "([^/]+)";
      }) +
      "/?$"
  );
  routes.push({ regex, keys, view, pattern });
}

export function fallback(view) {
  notFound = view;
}

export function currentPath() {
  return (location.hash || "#/").slice(1).split("?")[0] || "/";
}

export function navigate(path, { replace = false } = {}) {
  const target = "#" + path;
  if (location.hash === target) {
    render();
  } else if (replace) {
    location.replace(target);
  } else {
    location.hash = target;
  }
}

let lastRenderedPath = null;

export async function render() {
  if (!renderTarget) return;
  if (typeof current.cleanup === "function") current.cleanup();
  current.cleanup = null;

  const path = currentPath();
  let match = null;
  for (const r of routes) {
    const m = path.match(r.regex);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      match = { view: r.view, params, pattern: r.pattern };
      break;
    }
  }
  const view = match ? match.view : notFound;
  document.dispatchEvent(new CustomEvent("route", { detail: { path } }));
  // Gestaffeltes Einblenden nur beim Seitenwechsel, nicht nach jedem Speichern
  renderTarget.classList.toggle("is-new-page", path !== lastRenderedPath);
  lastRenderedPath = path;
  renderTarget.classList.remove("view-enter");
  void renderTarget.offsetWidth;
  renderTarget.classList.add("view-enter");
  window.scrollTo(0, 0);
  current.cleanup = (await view(renderTarget, match ? match.params : {})) || null;
}

let listening = false;

export function start(target) {
  renderTarget = target;
  if (!listening) {
    window.addEventListener("hashchange", render);
    listening = true;
  }
  return render();
}
