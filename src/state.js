const LS_KEYS = {
  theme: "mds_theme",
  favorites: "mds_favorites",
  recent: "mds_recent",
  views: "mds_views",
};

export function getTheme() {
  const t = localStorage.getItem(LS_KEYS.theme);
  return t === "dark" || t === "light" ? t : null;
}

export function setTheme(theme) {
  localStorage.setItem(LS_KEYS.theme, theme);
}

export function getFavoritesSet() {
  try {
    const raw = localStorage.getItem(LS_KEYS.favorites);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set((Array.isArray(arr) ? arr : []).map(String));
  } catch {
    return new Set();
  }
}

export function saveFavoritesSet(set) {
  localStorage.setItem(LS_KEYS.favorites, JSON.stringify(Array.from(set)));
}

export function isFavorite(id) {
  return getFavoritesSet().has(String(id));
}

export function toggleFavorite(id) {
  const set = getFavoritesSet();
  const key = String(id);
  if (set.has(key)) {
    set.delete(key);
    saveFavoritesSet(set);
    return { isFav: false };
  }
  set.add(key);
  saveFavoritesSet(set);
  return { isFav: true };
}

export function clearFavorites() {
  saveFavoritesSet(new Set());
}

export function getRecentList(limit = 10) {
  try {
    const raw = localStorage.getItem(LS_KEYS.recent);
    const arr = raw ? JSON.parse(raw) : [];
    const clean = (Array.isArray(arr) ? arr : []).map(String);
    return clean.slice(0, limit);
  } catch {
    return [];
  }
}

export function addRecent(id, limit = 10) {
  const key = String(id);
  const current = getRecentList(100);
  const next = [key, ...current.filter((x) => x !== key)].slice(0, limit);
  localStorage.setItem(LS_KEYS.recent, JSON.stringify(next));
  return next;
}

export function getLocalViewsMap() {
  try {
    const raw = localStorage.getItem(LS_KEYS.views);
    const obj = raw ? JSON.parse(raw) : {};
    if (!obj || typeof obj !== "object") return {};
    return obj;
  } catch {
    return {};
  }
}

export function incrementView(id) {
  const key = String(id);
  const map = getLocalViewsMap();
  map[key] = (Number(map[key]) || 0) + 1;
  localStorage.setItem(LS_KEYS.views, JSON.stringify(map));
  return map[key];
}

export function getEffectiveViews(design) {
  const map = getLocalViewsMap();
  const extra = Number(map[String(design.id)]) || 0;
  return (Number(design.views) || 0) + extra;
}
