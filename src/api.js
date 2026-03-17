import {
  UNSPLASH_ACCESS_KEY,
  UNSPLASH_CACHE_TTL_MS,
  UNSPLASH_PER_DESIGN,
} from "./config.js";

const DATA_URL = "./data/designs.json";
const UNSPLASH_URL = "https://api.unsplash.com/search/photos";

let cache = null;
const inFlight = new Map(); // key -> Promise

export async function fetchDesigns() {
  if (cache) return cache;
  const res = await fetch(DATA_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load designs (${res.status})`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Invalid designs.json format");
  cache = data;
  return data;
}

function normalizeHandSide(handSide) {
  const v = String(handSide || "").toLowerCase();
  if (v === "front") return "front hand";
  if (v === "back") return "back hand";
  return "hand";
}

export function buildUnsplashQuery(design) {
  const style = String(design?.style || "").toLowerCase();
  const hand = normalizeHandSide(design?.handSide);
  const tags = Array.isArray(design?.tags) ? design.tags : [];

  // Keep query very "on-topic" to avoid unrelated photos:
  // always include mehndi/henna/hand.
  const parts = [
    style && style !== "traditional" ? style : "",
    "mehndi",
    "henna",
    hand,
    "design",
    ...tags.slice(0, 4).map((t) => String(t).replaceAll("-", " ")),
  ].filter(Boolean);

  // Unsplash uses spaces fine; we’ll encode via URLSearchParams.
  return parts.join(" ");
}

export async function fetchMehendiImages(query, perPage = 10) {
  if (!UNSPLASH_ACCESS_KEY || UNSPLASH_ACCESS_KEY === "YOUR_ACCESS_KEY_HERE") {
    throw new Error("Unsplash Access Key is missing in src/config.js");
  }

  const url = new URL(UNSPLASH_URL);
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", String(perPage));
  url.searchParams.set("orientation", "landscape");
  url.searchParams.set("client_id", UNSPLASH_ACCESS_KEY);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Unsplash error (${res.status})`);
  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];

  return results
    .map((img) => ({
      id: img?.id,
      small: img?.urls?.small,
      regular: img?.urls?.regular,
    }))
    .filter((x) => x.small && x.regular);
}

function lsKeyForDesign(designId) {
  return `unsplash_images_${String(designId)}`;
}

function readCachedImages(designId) {
  try {
    const raw = localStorage.getItem(lsKeyForDesign(designId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const { ts, images } = parsed;
    if (!Array.isArray(images) || images.length === 0) return null;
    if (typeof ts !== "number") return null;
    if (Date.now() - ts > UNSPLASH_CACHE_TTL_MS) return null;
    return images;
  } catch {
    return null;
  }
}

function writeCachedImages(designId, images) {
  try {
    localStorage.setItem(
      lsKeyForDesign(designId),
      JSON.stringify({ ts: Date.now(), images })
    );
  } catch {
    // ignore storage quota issues
  }
}

function fallbackImages() {
  // Safe fallback that keeps UI stable if API fails.
  // (You can replace with local assets later.)
  const base =
    "https://placehold.co/900x675/png?text=Mehendi+Design+Image+Unavailable";
  return [
    { small: base, regular: base },
    { small: base, regular: base },
    { small: base, regular: base },
    { small: base, regular: base },
  ];
}

export async function getDesignImages(design) {
  const designId = String(design?.id ?? "");
  if (!designId) return fallbackImages();

  const cached = readCachedImages(designId);
  if (cached) return cached;

  const inflightKey = lsKeyForDesign(designId);
  if (inFlight.has(inflightKey)) return inFlight.get(inflightKey);

  const promise = (async () => {
    try {
      const query = buildUnsplashQuery(design);
      const hits = await fetchMehendiImages(
        query,
        Math.max(UNSPLASH_PER_DESIGN, 8)
      );
      const picked = hits.slice(0, UNSPLASH_PER_DESIGN);
      const images = picked.length >= UNSPLASH_PER_DESIGN ? picked : fallbackImages();
      writeCachedImages(designId, images);
      return images;
    } catch {
      const images = fallbackImages();
      writeCachedImages(designId, images);
      return images;
    } finally {
      inFlight.delete(inflightKey);
    }
  })();

  inFlight.set(inflightKey, promise);
  return promise;
}

// ---------------------------
// Generic Unsplash search API
// ---------------------------

function lsKeyForSearch(query, page, perPage) {
  const q = String(query || "").trim().toLowerCase();
  return `unsplash_search_${encodeURIComponent(q)}_${page}_${perPage}`;
}

function readCachedSearch(query, page, perPage) {
  try {
    const raw = localStorage.getItem(lsKeyForSearch(query, page, perPage));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const { ts, payload } = parsed;
    if (typeof ts !== "number") return null;
    if (Date.now() - ts > UNSPLASH_CACHE_TTL_MS) return null;
    if (!payload || typeof payload !== "object") return null;
    return payload;
  } catch {
    return null;
  }
}

function writeCachedSearch(query, page, perPage, payload) {
  try {
    localStorage.setItem(
      lsKeyForSearch(query, page, perPage),
      JSON.stringify({ ts: Date.now(), payload })
    );
  } catch {
    // ignore
  }
}

/**
 * Search Unsplash photos with pagination.
 * Uses `data.results` and returns a normalized payload.
 */
export async function searchUnsplashPhotos(query, page = 1, perPage = 12) {
  const q = String(query || "").trim();
  if (!q) {
    return { results: [], total: 0, totalPages: 0, page };
  }

  const cached = readCachedSearch(q, page, perPage);
  if (cached) return cached;

  const inflightKey = lsKeyForSearch(q, page, perPage);
  if (inFlight.has(inflightKey)) return inFlight.get(inflightKey);

  const promise = (async () => {
    if (!UNSPLASH_ACCESS_KEY || UNSPLASH_ACCESS_KEY === "YOUR_ACCESS_KEY_HERE") {
      throw new Error("Unsplash Access Key is missing in src/config.js");
    }

    const url = new URL(UNSPLASH_URL);
    url.searchParams.set("query", q);
    url.searchParams.set("page", String(page));
    url.searchParams.set("per_page", String(perPage));
    url.searchParams.set("orientation", "landscape");
    url.searchParams.set("client_id", UNSPLASH_ACCESS_KEY);

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`Unsplash error (${res.status})`);
    const data = await res.json();

    const results = Array.isArray(data?.results) ? data.results : [];
    const normalized = results
      .map((img) => ({
        id: img?.id,
        alt: img?.alt_description || img?.description || "Unsplash photo",
        small: img?.urls?.small,
        regular: img?.urls?.regular,
        authorName: img?.user?.name || "",
        authorUrl: img?.user?.links?.html || "",
      }))
      .filter((x) => x.id && x.small && x.regular);

    const payload = {
      results: normalized,
      total: Number(data?.total || 0),
      totalPages: Number(data?.total_pages || 0),
      page,
      perPage,
      query: q,
    };

    writeCachedSearch(q, page, perPage, payload);
    return payload;
  })();

  inFlight.set(inflightKey, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(inflightKey);
  }
}
