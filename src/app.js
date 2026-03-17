import { fetchDesigns, getDesignImages, searchUnsplashPhotos } from "./api.js";
import { onRouteChange, navigate } from "./router.js";
import {
  addRecent,
  clearFavorites,
  getFavoritesSet,
  incrementView,
  setTheme,
  toggleFavorite,
} from "./state.js";
import {
  badge,
  confirmDialog,
  designCard,
  difficultyTone,
  emptyState,
  escapeHtml,
  favoritesCount,
  formatDate,
  getUniqueValues,
  handTone,
  pickRelated,
  renderActiveNav,
  renderSkeletonCards,
  renderSpinner,
  toast,
  unsplashPhotoCard,
} from "./ui.js";

const appEl = document.getElementById("app");
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

const uiState = {
  designs: null,
  designsError: null,
  gallery: {
    query: "",
    handSide: "all",
    difficulty: "all",
    style: "all",
    occasion: "all",
    timeRange: "all",
    sort: "newest",
    pageSize: 12,
    page: 1,
  },
  unsplash: {
    query: "mehndi hand design",
    page: 1,
    perPage: 12,
    items: [],
    totalPages: 0,
    loading: false,
    error: "",
  },
};

function setFallbackImages(design) {
  // keep UI stable before Unsplash resolves
  const fb =
    "https://placehold.co/900x675/png?text=Loading+Mehendi+Image";
  design._imgSmall = design._imgSmall || fb;
  design._imgRegular = design._imgRegular || fb;
  design._galleryRegular = design._galleryRegular || [fb, fb, fb];
}

function setHtml(html) {
  if (!appEl) return;
  appEl.innerHTML = html;
}

function ensureHash() {
  if (!window.location.hash) window.location.hash = "#home";
}

function normalizeDesign(design) {
  const d = {
    ...design,
    handSide: String(design.handSide || "").toLowerCase(),
    difficulty: String(design.difficulty || "").toLowerCase(),
    style: String(design.style || ""),
  };
  setFallbackImages(d);
  return d;
}

async function ensureDesignsLoaded() {
  if (uiState.designs || uiState.designsError) return;
  try {
    const designs = await fetchDesigns();
    uiState.designs = designs.map(normalizeDesign);
  } catch (e) {
    uiState.designsError = e;
  }
}

function openMobileMenu() {
  document.getElementById("mobileMenu")?.classList.remove("hidden");
  document.getElementById("mobileMenuBackdrop")?.classList.remove("hidden");
}
function closeMobileMenu() {
  document.getElementById("mobileMenu")?.classList.add("hidden");
  document.getElementById("mobileMenuBackdrop")?.classList.add("hidden");
}

function wireGlobalUi() {
  const themeBtn = document.getElementById("themeToggle");
  const themeIcon = document.getElementById("themeIcon");
  themeBtn?.addEventListener("click", () => {
    const isDark = document.documentElement.classList.contains("dark");
    if (isDark) document.documentElement.classList.remove("dark");
    else document.documentElement.classList.add("dark");
    const theme = document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";
    setTheme(theme);
    if (themeIcon) themeIcon.textContent = theme === "dark" ? "🌙" : "☀️";
    toast(`Theme set to ${theme}`, "info");
  });

  // Set icon correctly on first load.
  if (themeIcon) {
    themeIcon.textContent = document.documentElement.classList.contains("dark")
      ? "🌙"
      : "☀️";
  }

  const menuBtn = document.getElementById("mobileMenuBtn");
  const menuClose = document.getElementById("mobileMenuClose");
  const menuBackdrop = document.getElementById("mobileMenuBackdrop");
  menuBtn?.addEventListener("click", openMobileMenu);
  menuClose?.addEventListener("click", closeMobileMenu);
  menuBackdrop?.addEventListener("click", closeMobileMenu);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMobileMenu();
  });

  // Close menu on nav click
  document.addEventListener("click", (e) => {
    const a = e.target?.closest?.("a[href^='#']");
    if (!a) return;
    closeMobileMenu();
  });

  // Favorites toggle (event delegation)
  document.addEventListener("click", async (e) => {
    const btn = e.target?.closest?.(".fav-btn");
    if (!btn) return;
    const id = btn.getAttribute("data-fav-id");
    if (!id) return;
    const { isFav } = toggleFavorite(id);
    btn.setAttribute(
      "aria-label",
      isFav ? "Remove from favorites" : "Add to favorites"
    );
    btn.setAttribute("title", isFav ? "Remove favorite" : "Add favorite");
    btn.querySelector("span")?.replaceChildren(document.createTextNode(isFav ? "♥" : "♡"));
    toast(isFav ? "Added to favorites" : "Removed from favorites", isFav ? "success" : "info");

    // If we're on favorites view, re-render to keep it accurate.
    const hash = window.location.hash || "";
    if (hash.startsWith("#favorites")) await renderFavorites();
  });
}

function pill(label, value) {
  return `<span class="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
    <span class="text-slate-500 dark:text-slate-400">${escapeHtml(label)}</span>
    <span>${escapeHtml(value)}</span>
  </span>`;
}

function viewHeader(title, subtitle, rightHtml = "") {
  return `
    <div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">${escapeHtml(title)}</h1>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">${escapeHtml(
          subtitle
        )}</p>
      </div>
      ${rightHtml ? `<div class="shrink-0">${rightHtml}</div>` : ""}
    </div>
  `;
}

function renderUnsplashSearchView() {
  const s = uiState.unsplash;
  const hasMore = s.totalPages ? s.page < s.totalPages : true;

  setHtml(`
    ${viewHeader(
      "Unsplash images",
      "Search mehendi/henna hand design photos and load more without refreshing."
    )}

    <div class="grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 md:grid-cols-12">
      <div class="md:col-span-9">
        <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Search</label>
        <input
          id="unsplashQuery"
          value="${escapeHtml(s.query)}"
          placeholder="e.g., floral mehndi front hand"
          class="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none ring-rose-500/20 focus:ring-4 dark:border-slate-800 dark:bg-slate-950"
        />
      </div>
      <div class="md:col-span-3 md:flex md:items-end">
        <button
          id="unsplashSearchBtn"
          class="mt-6 w-full rounded-2xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white hover:bg-rose-500 md:mt-0"
        >
          Search
        </button>
      </div>
      <div class="md:col-span-12">
        <div class="text-xs text-slate-600 dark:text-slate-400">
          Tip: Try “arabic mehndi back hand”, “bridal henna hands”, “minimal mehndi fingers”.
        </div>
      </div>
    </div>

    <div class="mt-6">
      ${
        s.error
          ? emptyState(
              "Could not load images",
              s.error,
              `<button id="unsplashRetryBtn" class="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">Retry</button>`
            )
          : s.loading && s.items.length === 0
            ? renderSpinner("Fetching images…")
            : s.items.length === 0
              ? emptyState(
                  "No images yet",
                  "Search to fetch images from Unsplash.",
                  `<button id="unsplashStartBtn" class="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">Search now</button>`
                )
              : `
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  ${s.items.map((p) => unsplashPhotoCard(p)).join("")}
                </div>
              `
      }
    </div>

    ${
      s.items.length
        ? `
      <div class="mt-8 flex items-center justify-between gap-3">
        <div class="text-sm text-slate-600 dark:text-slate-400">
          Page <span class="font-semibold text-slate-900 dark:text-slate-100">${s.page}</span>
          ${s.totalPages ? `of ${s.totalPages}` : ""}
        </div>
        ${
          hasMore
            ? `<button id="unsplashLoadMoreBtn" class="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">
                ${s.loading ? "Loading…" : "Load more"}
              </button>`
            : `<div class="text-sm font-semibold text-slate-600 dark:text-slate-400">End of results</div>`
        }
      </div>
      `
        : ""
    }
  `);

  const input = document.getElementById("unsplashQuery");
  const searchBtn = document.getElementById("unsplashSearchBtn");
  const loadMoreBtn = document.getElementById("unsplashLoadMoreBtn");

  const doSearch = async ({ reset } = { reset: true }) => {
    const q = (input?.value || "").trim();
    if (!q) {
      toast("Please enter a search term", "info");
      return;
    }
    if (reset) {
      uiState.unsplash.items = [];
      uiState.unsplash.page = 1;
      uiState.unsplash.totalPages = 0;
    }
    uiState.unsplash.query = q;
    await fetchUnsplashPage();
  };

  searchBtn?.addEventListener("click", () => doSearch({ reset: true }));
  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") doSearch({ reset: true });
  });

  loadMoreBtn?.addEventListener("click", async () => {
    if (uiState.unsplash.loading) return;
    uiState.unsplash.page += 1;
    await fetchUnsplashPage({ append: true });
  });

  document.getElementById("unsplashRetryBtn")?.addEventListener("click", async () => {
    await fetchUnsplashPage({ append: uiState.unsplash.items.length > 0 });
  });
  document.getElementById("unsplashStartBtn")?.addEventListener("click", () => doSearch({ reset: true }));
}

async function fetchUnsplashPage({ append = false } = {}) {
  const s = uiState.unsplash;
  const q = String(s.query || "").trim();
  if (!q) return;

  s.loading = true;
  s.error = "";
  renderUnsplashSearchView();

  try {
    const payload = await searchUnsplashPhotos(q, s.page, s.perPage);
    const results = payload.results || [];
    s.totalPages = payload.totalPages || 0;
    s.items = append ? [...s.items, ...results] : results;

    if (s.items.length === 0) {
      toast("No images found for that search", "info");
    }
  } catch (e) {
    s.error =
      e?.message ||
      "Something went wrong while contacting Unsplash. Please try again.";
  } finally {
    s.loading = false;
    renderUnsplashSearchView();
  }
}

function homeStats(designs) {
  const total = designs.length;
  const front = designs.filter((d) => d.handSide === "front").length;
  const back = designs.filter((d) => d.handSide === "back").length;
  return `
    <div class="mt-6 flex flex-wrap gap-2">
      ${pill("Total", String(total))}
      ${pill("Front hand", String(front))}
      ${pill("Back hand", String(back))}
      ${pill("Favorites", String(favoritesCount()))}
    </div>
  `;
}

function topSectionCard(title, subtitle, href, tone = "slate") {
  const toneMap = {
    slate:
      "from-slate-900 to-slate-700 dark:from-white dark:to-slate-200 dark:text-slate-900",
    rose: "from-rose-600 to-fuchsia-600 text-white",
    emerald: "from-emerald-600 to-teal-600 text-white",
    sky: "from-sky-600 to-indigo-600 text-white",
  };
  return `
    <a href="${href}" class="group rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-soft dark:border-slate-800 dark:bg-slate-950">
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="text-sm font-semibold">${escapeHtml(title)}</div>
          <div class="mt-1 text-sm text-slate-600 dark:text-slate-400">${escapeHtml(
            subtitle
          )}</div>
        </div>
        <div class="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br ${
          toneMap[tone] || toneMap.slate
        } shadow-sm">
          <span class="text-white dark:text-inherit" aria-hidden="true">↗</span>
        </div>
      </div>
      <div class="mt-4 text-sm font-semibold text-slate-900 group-hover:underline dark:text-slate-100">
        Open
      </div>
    </a>
  `;
}

function computeTrending(designs, limit = 8) {
  return [...designs]
    .sort((a, b) => (b.views + b.likes) - (a.views + a.likes))
    .slice(0, limit);
}

function computeNew(designs, limit = 8) {
  return [...designs]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
}

function galleryControls(designs) {
  const styles = ["all", ...getUniqueValues(designs, "style")];
  const occasions = ["all", ...getUniqueValues(designs, "occasion")];

  return `
    <div class="grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950 md:grid-cols-12">
      <div class="md:col-span-4">
        <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Search</label>
        <input
          id="q"
          value="${escapeHtml(uiState.gallery.query)}"
          placeholder="Search title or tags…"
          class="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none ring-rose-500/20 focus:ring-4 dark:border-slate-800 dark:bg-slate-950"
        />
      </div>

      <div class="md:col-span-2">
        <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Hand side</label>
        <select id="handSide" class="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950">
          ${["all", "front", "back"]
            .map(
              (v) =>
                `<option value="${v}" ${
                  uiState.gallery.handSide === v ? "selected" : ""
                }>${v === "all" ? "All" : v[0].toUpperCase() + v.slice(1)}</option>`
            )
            .join("")}
        </select>
      </div>

      <div class="md:col-span-2">
        <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Difficulty</label>
        <select id="difficulty" class="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950">
          ${["all", "easy", "medium", "hard"]
            .map(
              (v) =>
                `<option value="${v}" ${
                  uiState.gallery.difficulty === v ? "selected" : ""
                }>${v === "all" ? "All" : v[0].toUpperCase() + v.slice(1)}</option>`
            )
            .join("")}
        </select>
      </div>

      <div class="md:col-span-2">
        <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Style</label>
        <select id="style" class="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950">
          ${styles
            .map(
              (v) =>
                `<option value="${escapeHtml(v)}" ${
                  uiState.gallery.style === v ? "selected" : ""
                }>${v === "all" ? "All" : escapeHtml(v)}</option>`
            )
            .join("")}
        </select>
      </div>

      <div class="md:col-span-2">
        <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Occasion</label>
        <select id="occasion" class="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950">
          ${occasions
            .map(
              (v) =>
                `<option value="${escapeHtml(v)}" ${
                  uiState.gallery.occasion === v ? "selected" : ""
                }>${v === "all" ? "All" : escapeHtml(v)}</option>`
            )
            .join("")}
        </select>
      </div>

      <div class="md:col-span-3">
        <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Time</label>
        <select id="timeRange" class="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950">
          ${[
            ["all", "All"],
            ["lt20", "< 20 min"],
            ["20to40", "20–40 min"],
            ["40plus", "40+ min"],
          ]
            .map(
              ([v, label]) =>
                `<option value="${v}" ${
                  uiState.gallery.timeRange === v ? "selected" : ""
                }>${label}</option>`
            )
            .join("")}
        </select>
      </div>

      <div class="md:col-span-3">
        <label class="text-xs font-semibold text-slate-600 dark:text-slate-400">Sort</label>
        <select id="sort" class="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950">
          ${[
            ["newest", "Newest"],
            ["mostViewed", "Most viewed"],
            ["mostLiked", "Most liked"],
            ["timeAsc", "Time (low → high)"],
          ]
            .map(
              ([v, label]) =>
                `<option value="${v}" ${
                  uiState.gallery.sort === v ? "selected" : ""
                }>${label}</option>`
            )
            .join("")}
        </select>
      </div>

      <div class="md:col-span-6">
        <div class="mt-5 flex flex-wrap items-center gap-2 md:mt-0 md:justify-end">
          <button
            id="resetFilters"
            class="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Reset
          </button>
          <a
            href="#favorites"
            class="rounded-2xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
          >
            View favorites (${favoritesCount()})
          </a>
        </div>
      </div>
    </div>
  `;
}

function applyGalleryFilters(designs) {
  const s = uiState.gallery;
  const q = s.query.trim().toLowerCase();

  let out = designs;

  if (q) {
    out = out.filter((d) => {
      const title = String(d.title || "").toLowerCase();
      const tags = (d.tags || []).map((t) => String(t).toLowerCase()).join(" ");
      return title.includes(q) || tags.includes(q);
    });
  }
  if (s.handSide !== "all") out = out.filter((d) => d.handSide === s.handSide);
  if (s.difficulty !== "all") out = out.filter((d) => d.difficulty === s.difficulty);
  if (s.style !== "all") out = out.filter((d) => String(d.style) === String(s.style));
  if (s.occasion !== "all") {
    out = out.filter((d) => (d.occasion || []).map(String).includes(String(s.occasion)));
  }
  if (s.timeRange !== "all") {
    out = out.filter((d) => {
      const t = Number(d.timeMinutes || 0);
      if (s.timeRange === "lt20") return t < 20;
      if (s.timeRange === "20to40") return t >= 20 && t <= 40;
      if (s.timeRange === "40plus") return t > 40;
      return true;
    });
  }

  out = sortDesigns(out, s.sort);
  return out;
}

function sortDesigns(designs, sortKey) {
  const arr = [...designs];
  if (sortKey === "newest") {
    arr.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else if (sortKey === "mostViewed") {
    arr.sort((a, b) => (b.views || 0) - (a.views || 0));
  } else if (sortKey === "mostLiked") {
    arr.sort((a, b) => (b.likes || 0) - (a.likes || 0));
  } else if (sortKey === "timeAsc") {
    arr.sort((a, b) => (a.timeMinutes || 0) - (b.timeMinutes || 0));
  }
  return arr;
}

function renderHome() {
  const designs = uiState.designs || [];
  const trending = computeTrending(designs, 8);
  const newest = computeNew(designs, 8);

  setHtml(`
    <section class="relative overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div class="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-rose-500/20 to-fuchsia-600/20 blur-2xl"></div>
      <div class="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-gradient-to-br from-sky-500/20 to-indigo-600/20 blur-2xl"></div>
      <div class="relative">
        <div class="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-200">
          Hand mehendi designs only
          <span class="h-1.5 w-1.5 rounded-full bg-rose-500" aria-hidden="true"></span>
          Front & Back
        </div>
        <h1 class="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Find your next <span class="bg-gradient-to-r from-rose-600 to-fuchsia-600 bg-clip-text text-transparent">mehendi</span> inspiration.
        </h1>
        <p class="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Browse a curated gallery of hand mehendi designs with fast search, smart filters, and a clean detail view.
          Save favorites for quick access anytime.
        </p>

        <div class="mt-6 flex flex-col gap-2 sm:flex-row">
          <a href="#designs" class="inline-flex items-center justify-center rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">
            Explore designs
          </a>
          <a href="#designs" class="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900">
            Trending picks
          </a>
        </div>

        ${homeStats(designs)}
      </div>
    </section>

    <section class="mt-8">
      ${viewHeader(
        "Quick links",
        "Jump into the experience with curated entry points."
      )}
      <div class="grid gap-4 md:grid-cols-3">
        ${topSectionCard("Browse all designs", "Search + filter front/back hand designs.", "#designs", "rose")}
        ${topSectionCard("Your favorites", "Keep a personal list of saved designs.", "#favorites", "emerald")}
        ${topSectionCard("About this app", "What it is and how the data works.", "#about", "sky")}
      </div>
    </section>

    <section class="mt-10">
      ${viewHeader("Trending", "Most viewed + liked designs right now.")}
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        ${trending.map((d) => designCard(d)).join("")}
      </div>
    </section>

    <section class="mt-10">
      ${viewHeader("New arrivals", "Fresh additions sorted by date.")}
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        ${newest.map((d) => designCard(d)).join("")}
      </div>
    </section>
  `);

  hydrateDesignImages([...trending, ...newest]);
}

async function hydrateOneDesignImages(design) {
  try {
    const imgs = await getDesignImages(design);
    const [main, g1, g2, g3] = imgs;
    design._imgSmall = main.small;
    design._imgRegular = main.regular;
    design._galleryRegular = [g1.regular, g2.regular, g3.regular];

    // Update any visible card image
    const imgEl = document.querySelector(
      `img[data-design-img="card"][data-design-id="${CSS.escape(String(design.id))}"]`
    );
    if (imgEl && imgEl.getAttribute("src") !== design._imgSmall) {
      imgEl.setAttribute("src", design._imgSmall);
    }
  } catch {
    // fallback already set; do nothing
  }
}

function hydrateDesignImages(designs) {
  // Fire-and-forget with small concurrency
  const uniq = new Map();
  designs.forEach((d) => uniq.set(String(d.id), d));
  const list = Array.from(uniq.values());

  const concurrency = 4;
  let i = 0;
  const runNext = async () => {
    if (i >= list.length) return;
    const d = list[i++];
    await hydrateOneDesignImages(d);
    return runNext();
  };
  for (let k = 0; k < Math.min(concurrency, list.length); k++) runNext();
}

function wireGalleryHandlers() {
  const s = uiState.gallery;
  const q = document.getElementById("q");
  const handSide = document.getElementById("handSide");
  const difficulty = document.getElementById("difficulty");
  const style = document.getElementById("style");
  const occasion = document.getElementById("occasion");
  const timeRange = document.getElementById("timeRange");
  const sort = document.getElementById("sort");
  const reset = document.getElementById("resetFilters");
  const loadMore = document.getElementById("loadMore");

  let qTimer = null;
  q?.addEventListener("input", () => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => {
      s.query = q.value || "";
      s.page = 1;
      renderDesigns();
    }, 180);
  });
  handSide?.addEventListener("change", () => {
    s.handSide = handSide.value;
    s.page = 1;
    renderDesigns();
  });
  difficulty?.addEventListener("change", () => {
    s.difficulty = difficulty.value;
    s.page = 1;
    renderDesigns();
  });
  style?.addEventListener("change", () => {
    s.style = style.value;
    s.page = 1;
    renderDesigns();
  });
  occasion?.addEventListener("change", () => {
    s.occasion = occasion.value;
    s.page = 1;
    renderDesigns();
  });
  timeRange?.addEventListener("change", () => {
    s.timeRange = timeRange.value;
    s.page = 1;
    renderDesigns();
  });
  sort?.addEventListener("change", () => {
    s.sort = sort.value;
    s.page = 1;
    renderDesigns();
  });
  reset?.addEventListener("click", () => {
    uiState.gallery = {
      ...uiState.gallery,
      query: "",
      handSide: "all",
      difficulty: "all",
      style: "all",
      occasion: "all",
      timeRange: "all",
      sort: "newest",
      page: 1,
    };
    renderDesigns();
    toast("Filters reset", "info");
  });
  loadMore?.addEventListener("click", () => {
    uiState.gallery.page += 1;
    renderDesigns({ preserveScroll: true });
  });
}

function renderDesigns({ preserveScroll = false } = {}) {
  const designs = uiState.designs || [];
  const filtered = applyGalleryFilters(designs);
  const s = uiState.gallery;
  const total = filtered.length;
  const visible = filtered.slice(0, s.page * s.pageSize);
  const hasMore = visible.length < total;

  const scrollY = window.scrollY;

  setHtml(`
    ${viewHeader(
      "All designs",
      "Search and filter hand mehendi designs (front & back).",
      `<span class="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">${total.toLocaleString()} results</span>`
    )}

    ${galleryControls(designs)}

    <div class="mt-6">
      ${
        total === 0
          ? emptyState(
              "No designs found",
              "Try changing filters or clearing your search.",
              `<button id="clearSearch" class="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">Clear search</button>`
            )
          : `
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              ${visible.map((d) => designCard(d)).join("")}
            </div>
          `
      }
    </div>

    ${
      total > 0
        ? `
      <div class="mt-8 flex items-center justify-between gap-3">
        <div class="text-sm text-slate-600 dark:text-slate-400">
          Showing <span class="font-semibold text-slate-900 dark:text-slate-100">${visible.length}</span> of ${total}
        </div>
        ${
          hasMore
            ? `<button id="loadMore" class="rounded-2xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white hover:bg-rose-500">Load more</button>`
            : `<div class="text-sm font-semibold text-slate-600 dark:text-slate-400">End of results</div>`
        }
      </div>
      `
        : ""
    }
  `);

  document.getElementById("clearSearch")?.addEventListener("click", () => {
    uiState.gallery.query = "";
    uiState.gallery.page = 1;
    renderDesigns();
  });

  wireGalleryHandlers();

  // hydrate only visible results for performance
  if (visible.length) hydrateDesignImages(visible);

  if (preserveScroll) window.scrollTo({ top: scrollY });
}

async function renderDesignDetails(id) {
  setHtml(viewHeader("Design", "Loading design details…") + renderSkeletonCards(4));

  await ensureDesignsLoaded();
  const designs = uiState.designs || [];
  const design = designs.find((d) => String(d.id) === String(id));
  if (!design) {
    setHtml(
      emptyState(
        "Design not found",
        "The design you’re looking for does not exist.",
        `<a href="#designs" class="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">Back to designs</a>`
      )
    );
    return;
  }

  incrementView(design.id);
  addRecent(design.id, 12);
  const related = pickRelated(designs, design, 8);

  // Always use Unsplash (cached), not JSON images
  const imgs = await getDesignImages(design);
  const [main, g1, g2, g3] = imgs;
  design._imgRegular = main.regular;
  design._galleryRegular = [g1.regular, g2.regular, g3.regular];
  const gallery = [design._imgRegular, ...design._galleryRegular];

  const metaBadges = `
    <div class="flex flex-wrap gap-2">
      ${badge(design.handSide, handTone(design.handSide))}
      ${badge(design.difficulty, difficultyTone(design.difficulty))}
      ${badge(design.style, "slate")}
      ${badge(`${design.timeMinutes} min`, "slate")}
      ${badge(`Added ${formatDate(design.createdAt)}`, "slate")}
    </div>
  `;

  const occasions = (design.occasion || []).map((o) => badge(o, "slate")).join("");
  const tags = (design.tags || []).map((t) => badge(t, "slate")).join("");

  setHtml(`
    <div class="mb-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <a href="#designs" class="text-sm font-semibold text-rose-600 hover:underline">← Back to designs</a>
          <h1 class="mt-2 text-2xl font-semibold tracking-tight">${escapeHtml(design.title)}</h1>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">${escapeHtml(
            design.description
          )}</p>
        </div>
        <div class="flex items-center gap-2">
          <button
            id="shareBtn"
            class="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Copy link
          </button>
          <button
            class="fav-btn rounded-2xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
            data-fav-id="${escapeHtml(design.id)}"
          >
            ${getFavoritesSet().has(String(design.id)) ? "Remove favorite" : "Add to favorites"}
          </button>
        </div>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-12">
      <section class="lg:col-span-7">
        <div class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div class="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-900">
            <img id="heroImg" src="${escapeHtml(gallery[0])}" alt="${escapeHtml(
              design.title
            )}" class="h-full w-full object-cover" />
          </div>
          <div class="p-4">
            <div class="text-sm font-semibold">Gallery</div>
            <div class="mt-3 flex gap-2 overflow-auto pb-1">
              ${gallery
                .slice(0, 4)
                .map(
                  (src, idx) => `
                    <button
                      class="thumb-btn relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow dark:border-slate-800 dark:bg-slate-950"
                      data-src="${escapeHtml(src)}"
                      aria-label="Open image ${idx + 1}"
                    >
                      <img src="${escapeHtml(src)}" alt="" class="h-20 w-28 object-cover" loading="lazy" />
                    </button>
                  `
                )
                .join("")}
            </div>
          </div>
        </div>
      </section>

      <aside class="lg:col-span-5">
        <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div class="text-sm font-semibold">Details</div>
          <div class="mt-3">${metaBadges}</div>

          <div class="mt-5 grid gap-4">
            <div>
              <div class="text-xs font-semibold text-slate-600 dark:text-slate-400">Occasions</div>
              <div class="mt-2 flex flex-wrap gap-2">${occasions || badge("—", "slate")}</div>
            </div>
            <div>
              <div class="text-xs font-semibold text-slate-600 dark:text-slate-400">Tags</div>
              <div class="mt-2 flex flex-wrap gap-2">${tags || badge("—", "slate")}</div>
            </div>
          </div>
        </div>
      </aside>
    </div>

    <section class="mt-10">
      ${viewHeader("Related designs", "Similar style/tags you might like.")}
      ${
        related.length === 0
          ? emptyState("No related designs", "Try browsing the full gallery.", `<a href="#designs" class="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">Browse designs</a>`)
          : `<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">${related
              .map((d) => designCard(d))
              .join("")}</div>`
      }
    </section>
  `);

  if (related.length) hydrateDesignImages(related);

  document.querySelectorAll(".thumb-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const src = btn.getAttribute("data-src");
      const hero = document.getElementById("heroImg");
      if (src && hero) hero.setAttribute("src", src);
    });
  });

  document.getElementById("shareBtn")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Link copied to clipboard", "success");
    } catch {
      toast("Could not copy link", "danger");
    }
  });
}

async function renderFavorites() {
  await ensureDesignsLoaded();
  const designs = uiState.designs || [];
  const favs = getFavoritesSet();
  const items = designs.filter((d) => favs.has(String(d.id)));

  setHtml(`
    ${viewHeader(
      "Favorites",
      "Your saved hand mehendi designs (stored locally).",
      items.length
        ? `<button id="removeAllFavs" class="rounded-2xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500">Remove all</button>`
        : ""
    )}

    ${
      items.length === 0
        ? emptyState(
            "No favorites yet",
            "Save designs you like and they’ll appear here.",
            `<a href="#designs" class="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">Browse designs</a>`
          )
        : `
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            ${items.map((d) => designCard(d)).join("")}
          </div>
        `
    }
  `);

  if (items.length) hydrateDesignImages(items);

  document.getElementById("removeAllFavs")?.addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: "Remove all favorites?",
      message: "This will clear your favorites list from this browser.",
      okText: "Remove all",
    });
    if (!ok) return;
    clearFavorites();
    toast("Favorites cleared", "success");
    renderFavorites();
  });
}

function renderAbout() {
  setHtml(`
    ${viewHeader("About", "What this demo app is, and how it works.")}

    <div class="grid gap-6 lg:grid-cols-12">
      <section class="lg:col-span-7">
        <div class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <h2 class="text-lg font-semibold">Mehendi Design Showcase</h2>
          <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            This is a static Single Page Application built with <span class="font-semibold text-slate-900 dark:text-slate-100">HTML</span>,
            <span class="font-semibold text-slate-900 dark:text-slate-100">Tailwind CSS</span>, and
            <span class="font-semibold text-slate-900 dark:text-slate-100">Vanilla JavaScript</span>.
            It showcases <span class="font-semibold text-slate-900 dark:text-slate-100">hand mehendi designs only</span> (front & back hand),
            with fast search, filters, sorting, and a detail view.
          </p>

          <div class="mt-5 grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-900/40 dark:text-slate-200">
            <div><span class="font-semibold">Data</span>: Loaded from <code class="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">data/designs.json</code></div>
            <div><span class="font-semibold">Favorites</span>: Saved in <code class="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">localStorage</code></div>
            <div><span class="font-semibold">Routing</span>: Hash-based URLs like <code class="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">#design?id=...</code></div>
            <div><span class="font-semibold">Theme</span>: Dark mode toggled and stored locally</div>
          </div>
        </div>
      </section>

      <aside class="lg:col-span-5">
        <div class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div class="text-sm font-semibold">Credits & Notes</div>
          <ul class="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <li>• Uses placeholder images; replace URLs with real assets anytime.</li>
            <li>• View counts are incremented locally to stay static-host friendly.</li>
            <li>• No frameworks used; everything is vanilla JS + Tailwind.</li>
          </ul>
          <div class="mt-5">
            <a href="#designs" class="inline-flex w-full items-center justify-center rounded-2xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-500">Browse designs</a>
          </div>
        </div>
      </aside>
    </div>
  `);
}

async function renderRoute({ path, params }) {
  renderActiveNav(path);

  if (path === "home") {
    await ensureDesignsLoaded();
    if (uiState.designsError) {
      setHtml(
        emptyState(
          "Could not load designs",
          "Please ensure the app is served via a local server (fetch needs http/https).",
          `<a href="#home" class="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">Retry</a>`
        )
      );
      return;
    }
    renderHome();
    return;
  }

  if (path === "designs") {
    setHtml(viewHeader("All designs", "Loading designs…") + renderSkeletonCards(12));
    await ensureDesignsLoaded();
    if (uiState.designsError) {
      setHtml(
        emptyState(
          "Could not load designs",
          "Please ensure the app is served via a local server (fetch needs http/https).",
          `<a href="#designs" class="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100">Retry</a>`
        )
      );
      return;
    }
    renderDesigns();
    return;
  }

  if (path === "design") {
    const id = params.get("id");
    if (!id) {
      navigate("#designs");
      return;
    }
    await renderDesignDetails(id);
    return;
  }

  if (path === "favorites") {
    setHtml(viewHeader("Favorites", "Loading favorites…") + renderSkeletonCards(8));
    await renderFavorites();
    return;
  }

  if (path === "about") {
    renderAbout();
    return;
  }

  if (path === "images") {
    renderUnsplashSearchView();
    // Auto-fetch first time so the page isn't empty
    if (uiState.unsplash.items.length === 0 && !uiState.unsplash.loading) {
      await fetchUnsplashPage({ append: false });
    }
    return;
  }

  // fallback
  navigate("#home");
}

ensureHash();
wireGlobalUi();
onRouteChange(renderRoute);
