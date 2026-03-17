import { getEffectiveViews, getFavoritesSet, isFavorite } from "./state.js";

export function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function badge(label, tone = "slate") {
  const tones = {
    slate:
      "bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-200",
    rose: "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200",
    emerald:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200",
    sky: "bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-200",
  };
  return `<span class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
    tones[tone] || tones.slate
  }">${escapeHtml(label)}</span>`;
}

export function difficultyTone(d) {
  const v = String(d || "").toLowerCase();
  if (v === "easy") return "emerald";
  if (v === "medium") return "amber";
  if (v === "hard") return "rose";
  return "slate";
}

export function handTone(handSide) {
  const v = String(handSide || "").toLowerCase();
  if (v === "front") return "sky";
  if (v === "back") return "slate";
  return "slate";
}

export function toast(message, type = "info", timeoutMs = 2400) {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const palette = {
    info: "border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100",
    success:
      "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-100",
    danger:
      "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-100",
  };

  const el = document.createElement("div");
  el.className =
    "pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 shadow-soft transition " +
    (palette[type] || palette.info);
  el.innerHTML = `
    <div class="text-sm font-medium">${escapeHtml(message)}</div>
    <button class="ml-2 rounded-xl px-2 py-1 text-sm font-semibold text-slate-700 hover:bg-black/5 dark:text-slate-200 dark:hover:bg-white/10" aria-label="Dismiss toast">✕</button>
  `;
  const closeBtn = el.querySelector("button");
  const remove = () => {
    el.style.opacity = "0";
    el.style.transform = "translateY(6px)";
    setTimeout(() => el.remove(), 220);
  };
  closeBtn?.addEventListener("click", remove);
  container.appendChild(el);

  requestAnimationFrame(() => {
    el.style.opacity = "1";
    el.style.transform = "translateY(0)";
  });
  if (timeoutMs > 0) setTimeout(remove, timeoutMs);
}

export function renderSkeletonCards(count = 8) {
  const items = Array.from({ length: count }).map(
    () => `
    <div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div class="aspect-[4/3] w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900"></div>
      <div class="mt-3 space-y-2">
        <div class="h-4 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-900"></div>
        <div class="h-3 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-900"></div>
        <div class="h-8 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900"></div>
      </div>
    </div>
  `
  );
  return `<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">${items.join(
    ""
  )}</div>`;
}

export function renderSpinner(label = "Loading…") {
  return `
    <div class="flex items-center justify-center gap-3 py-10">
      <div class="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900 dark:border-slate-700 dark:border-t-white"></div>
      <div class="text-sm font-semibold text-slate-700 dark:text-slate-200">${escapeHtml(
        label
      )}</div>
    </div>
  `;
}

export function unsplashPhotoCard(photo) {
  return `
    <figure class="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-soft dark:border-slate-800 dark:bg-slate-950">
      <div class="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
        <img
          src="${escapeHtml(photo.small)}"
          alt="${escapeHtml(photo.alt || "Mehendi image")}"
          class="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          loading="lazy"
        />
      </div>
      <figcaption class="p-4">
        <div class="line-clamp-2 text-sm font-semibold">${escapeHtml(
          photo.alt || "Mehendi image"
        )}</div>
        ${
          photo.authorName
            ? `<a class="mt-2 inline-flex text-xs font-semibold text-rose-600 hover:underline" href="${escapeHtml(
                photo.authorUrl || "#"
              )}" target="_blank" rel="noreferrer">Photo by ${escapeHtml(
                photo.authorName
              )}</a>`
            : `<div class="mt-2 text-xs text-slate-600 dark:text-slate-400">Unsplash</div>`
        }
      </figcaption>
    </figure>
  `;
}

export function emptyState(title, subtitle, actionHtml = "") {
  return `
    <div class="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div class="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-200">∅</div>
      <h2 class="mt-4 text-lg font-semibold">${escapeHtml(title)}</h2>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">${escapeHtml(
        subtitle
      )}</p>
      ${actionHtml ? `<div class="mt-5">${actionHtml}</div>` : ""}
    </div>
  `;
}

export function designCard(design, { showFavorite = true } = {}) {
  const fav = isFavorite(design.id);
  const views = getEffectiveViews(design);
  const cardImage = design?._imgSmall || design?.image || "";
  return `
    <article class="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-soft dark:border-slate-800 dark:bg-slate-950">
      <a href="#design?id=${encodeURIComponent(
        design.id
      )}" class="block overflow-hidden">
        <div class="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
          <img
            data-design-img="card"
            data-design-id="${escapeHtml(design.id)}"
            src="${escapeHtml(cardImage)}"
            alt="${escapeHtml(design.title)}"
            class="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        </div>
      </a>
      <div class="p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <a href="#design?id=${encodeURIComponent(
              design.id
            )}" class="block">
              <h3 class="truncate text-sm font-semibold">${escapeHtml(
                design.title
              )}</h3>
            </a>
            <p class="mt-1 text-xs text-slate-600 dark:text-slate-400">
              ${views.toLocaleString()} views · ${Number(design.likes || 0).toLocaleString()} likes
            </p>
          </div>
          ${
            showFavorite
              ? `
            <button
              class="fav-btn inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
              data-fav-id="${escapeHtml(design.id)}"
              aria-label="${fav ? "Remove from favorites" : "Add to favorites"}"
              title="${fav ? "Remove favorite" : "Add favorite"}"
            >
              <span aria-hidden="true">${fav ? "♥" : "♡"}</span>
            </button>
          `
              : ""
          }
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          ${badge(design.handSide, handTone(design.handSide))}
          ${badge(design.difficulty, difficultyTone(design.difficulty))}
          ${badge(design.style, "slate")}
        </div>
        <div class="mt-3">
          <a
            href="#design?id=${encodeURIComponent(design.id)}"
            class="inline-flex w-full items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            View details
          </a>
        </div>
      </div>
    </article>
  `;
}

export function renderActiveNav(path) {
  const links = document.querySelectorAll("[data-nav]");
  links.forEach((a) => {
    const key = a.getAttribute("data-nav");
    const active = key === path;
    a.classList.toggle("bg-slate-100", active);
    a.classList.toggle("dark:bg-slate-900", active);
  });
}

export function getUniqueValues(designs, key) {
  const set = new Set();
  for (const d of designs) {
    const v = d?.[key];
    if (v == null) continue;
    if (Array.isArray(v)) v.forEach((x) => set.add(String(x)));
    else set.add(String(v));
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function confirmDialog({ title, message, okText = "Confirm" }) {
  const backdrop = document.getElementById("confirmBackdrop");
  const modal = document.getElementById("confirmModal");
  const titleEl = document.getElementById("confirmTitle");
  const msgEl = document.getElementById("confirmMessage");
  const okBtn = document.getElementById("confirmOk");
  const cancelBtn = document.getElementById("confirmCancel");
  const closeBtn = document.getElementById("confirmClose");

  if (!backdrop || !modal || !titleEl || !msgEl || !okBtn || !cancelBtn || !closeBtn) {
    return Promise.resolve(false);
  }

  titleEl.textContent = title;
  msgEl.textContent = message;
  okBtn.textContent = okText;

  function open() {
    backdrop.classList.remove("hidden");
    modal.classList.remove("hidden");
    okBtn.focus();
  }

  function close() {
    backdrop.classList.add("hidden");
    modal.classList.add("hidden");
  }

  return new Promise((resolve) => {
    const cleanup = () => {
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      closeBtn.removeEventListener("click", onCancel);
      backdrop.removeEventListener("click", onCancel);
      window.removeEventListener("keydown", onKey);
    };

    const onOk = () => {
      cleanup();
      close();
      resolve(true);
    };
    const onCancel = () => {
      cleanup();
      close();
      resolve(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
    };

    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    closeBtn.addEventListener("click", onCancel);
    backdrop.addEventListener("click", onCancel);
    window.addEventListener("keydown", onKey);
    open();
  });
}

export function pickRelated(designs, current, limit = 6) {
  const curTags = new Set((current.tags || []).map(String));
  const curStyle = String(current.style || "");
  const scored = designs
    .filter((d) => String(d.id) !== String(current.id))
    .map((d) => {
      let score = 0;
      if (String(d.style || "") === curStyle) score += 4;
      for (const t of d.tags || []) if (curTags.has(String(t))) score += 1;
      return { d, score };
    })
    .sort((a, b) => b.score - a.score || (b.d.likes || 0) - (a.d.likes || 0));

  return scored.filter((x) => x.score > 0).slice(0, limit).map((x) => x.d);
}

export function favoritesCount() {
  return getFavoritesSet().size;
}
