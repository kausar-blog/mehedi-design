export function parseHash() {
  const raw = window.location.hash || "#home";
  const trimmed = raw.startsWith("#") ? raw.slice(1) : raw;
  const [pathPart, queryPart] = trimmed.split("?");
  const path = (pathPart || "home").trim() || "home";
  const params = new URLSearchParams(queryPart || "");
  return { path, params, raw };
}

export function navigate(hash) {
  window.location.hash = hash.startsWith("#") ? hash : `#${hash}`;
}

export function onRouteChange(handler) {
  const fn = () => handler(parseHash());
  window.addEventListener("hashchange", fn);
  window.addEventListener("DOMContentLoaded", fn);
  return () => {
    window.removeEventListener("hashchange", fn);
    window.removeEventListener("DOMContentLoaded", fn);
  };
}
