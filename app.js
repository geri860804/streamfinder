const API = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p/w342";
const form = document.querySelector("#searchForm");
const query = document.querySelector("#query");
const statusEl = document.querySelector("#status");
const results = document.querySelector("#results");
const dialog = document.querySelector("#settings");
const keyInput = document.querySelector("#apiKey");
const typeButtons = [...document.querySelectorAll("[data-type]")];
const includeRentBuy = document.querySelector("#includeRentBuy");

let selectedType = "movie";
let apiKey = localStorage.getItem("sf_tmdb_key") || "";
let lastTerm = "";
let searchSequence = 0;
keyInput.value = apiKey;
includeRentBuy.checked = localStorage.getItem("sf_include_rent_buy") === "true";

document.querySelector("#settingsBtn").onclick = () => dialog.showModal();
document.querySelector("#saveKey").onclick = () => {
  apiKey = keyInput.value.trim();
  localStorage.setItem("sf_tmdb_key", apiKey);
  dialog.close();
  statusEl.textContent = apiKey ? "API-kulcs elmentve. Már kereshetsz is." : "Add meg a TMDB API-kulcsot a kereséshez.";
};

typeButtons.forEach(btn => btn.addEventListener("click", () => {
  selectedType = btn.dataset.type;
  typeButtons.forEach(b => {
    b.classList.toggle("active", b === btn);
    b.setAttribute("aria-pressed", b === btn ? "true" : "false");
  });
  query.placeholder = selectedType === "movie" ? "Film címe…" : "Sorozat címe…";
  results.innerHTML = "";
  statusEl.textContent = selectedType === "movie" ? "Filmek keresése Magyarországon." : "Sorozatok keresése Magyarországon.";
  if (lastTerm) runSearch(lastTerm);
}));

includeRentBuy.addEventListener("change", () => {
  localStorage.setItem("sf_include_rent_buy", String(includeRentBuy.checked));
  if (lastTerm) runSearch(lastTerm);
});

function esc(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function tmdb(path) {
  const r = await fetch(API + path + (path.includes("?") ? "&" : "?") + "api_key=" + encodeURIComponent(apiKey) + "&language=hu-HU");
  if (!r.ok) throw new Error(r.status === 401 ? "Érvénytelen API-kulcs. Ellenőrizd a beállításokat." : `A filmes adatbázis hibát jelzett (${r.status}).`);
  return r.json();
}

function providerList(items, label) {
  if (!items?.length) return "";
  return `<div class="kind">${label}</div><div class="providers">${items.map(p => `<div class="provider">${p.logo_path ? `<img src="${IMG.replace("w342", "w92") + p.logo_path}" alt="">` : ""}<span>${esc(p.provider_name)}</span></div>`).join("")}</div>`;
}

async function getWatchData(item) {
  const detail = await tmdb(`/${selectedType}/${item.id}/watch/providers`);
  return detail.results?.HU || {};
}

function hasSubscription(hu) {
  return Array.isArray(hu.flatrate) && hu.flatrate.length > 0;
}

function hasAnyOffer(hu) {
  return hasSubscription(hu) || (hu.rent?.length > 0) || (hu.buy?.length > 0);
}

function renderItem(item, hu) {
  const title = item.title || item.name;
  const year = (item.release_date || item.first_air_date || "").slice(0, 4);
  const poster = item.poster_path ? IMG + item.poster_path : "";
  const offers = [
    providerList(hu.flatrate, "Előfizetéssel"),
    includeRentBuy.checked ? providerList(hu.rent, "Kölcsönzés") : "",
    includeRentBuy.checked ? providerList(hu.buy, "Vásárlás") : ""
  ].filter(Boolean).join("");
  const card = document.createElement("article");
  card.className = "movie";
  card.innerHTML = `${poster ? `<img class="poster" src="${poster}" alt="A(z) ${esc(title)} plakátja">` : `<div class="poster"></div>`}
    <div><h2>${esc(title)}</h2><div class="meta">${year || "Évszám nélkül"} · ${selectedType === "movie" ? "Film" : "Sorozat"}</div>
    ${offers || `<div class="none">Ehhez a címhez jelenleg nincs megjeleníthető magyarországi ajánlat.</div>`}
    <div class="kind">Az adatok forrása: TMDB</div></div>`;
  results.append(card);
}

async function runSearch(term) {
  const thisSearch = ++searchSequence;
  results.innerHTML = "";
  if (!apiKey) {
    statusEl.textContent = "A kereséshez előbb add meg a TMDB API-kulcsodat a ⚙ beállításokban.";
    dialog.showModal();
    return;
  }
  statusEl.textContent = "Keresés…";
  try {
    const data = await tmdb(`/search/${selectedType}?query=${encodeURIComponent(term)}&include_adult=false&page=1`);
    const items = (data.results || []).filter(x => x.poster_path || x.title || x.name).slice(0, 10);
    if (thisSearch !== searchSequence) return;
    if (!items.length) {
      statusEl.textContent = "Nem találtam ilyen címet. Próbáld meg az eredeti címmel.";
      return;
    }

    const checked = await Promise.all(items.map(async item => {
      try { return { item, hu: await getWatchData(item) }; }
      catch { return { item, hu: {} }; }
    }));
    if (thisSearch !== searchSequence) return;

    const visible = checked.filter(({ hu }) => includeRentBuy.checked ? hasAnyOffer(hu) : hasSubscription(hu));
    if (!visible.length) {
      statusEl.textContent = includeRentBuy.checked
        ? "A találatok között nincs feltüntetett magyarországi előfizetéses, kölcsönzési vagy vásárlási ajánlat."
        : "Nem találtam előfizetéssel nézhető magyarországi találatot. Kapcsold be a kölcsönzés és vásárlás megjelenítését is, hátha úgy találunk ajánlatot.";
      return;
    }

    const typeLabel = selectedType === "movie" ? "filmtalálat" : "sorozattalálat";
    statusEl.textContent = `${visible.length} ${typeLabel} – ${includeRentBuy.checked ? "minden elérhető ajánlat" : "előfizetéssel nézhető magyarországi találatok"}:`;
    visible.forEach(({ item, hu }) => renderItem(item, hu));
  } catch (err) {
    if (thisSearch === searchSequence) statusEl.textContent = err.message;
  }
}

form.addEventListener("submit", e => {
  e.preventDefault();
  const term = query.value.trim();
  if (!term) return;
  lastTerm = term;
  runSearch(term);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
