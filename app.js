const API = "https://streamfinder-api.csernak-gergo.workers.dev/api";
const IMG = "https://image.tmdb.org/t/p/w342";
const form = document.querySelector("#searchForm");
const query = document.querySelector("#query");
const statusEl = document.querySelector("#status");
const results = document.querySelector("#results");
const homeDiscovery = document.querySelector("#homeDiscovery");
const providerFilters = document.querySelector("#providerFilters");
const typeButtons = [...document.querySelectorAll("[data-type]")];
const includeRentBuy = document.querySelector("#includeRentBuy");
const searchTab = document.querySelector("#searchTab");
const favoritesTab = document.querySelector("#favoritesTab");
const FAVORITES_KEY = "sf_favorites_v1";
const IMDB_CACHE_KEY = "sf_imdb_cache_v1";
let imdbCache = JSON.parse(localStorage.getItem(IMDB_CACHE_KEY) || "{}");
let favorites = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
let currentView = "search";

const PROVIDERS = [
  { key: "netflix", label: "Netflix", test: name => /netflix/i.test(name) },
  { key: "disney", label: "Disney+", test: name => /disney/i.test(name) },
  { key: "max", label: "Max", test: name => /(^|\\s)(max|hbo max)(\\s|$)/i.test(name) },
  { key: "skyshowtime", label: "SkyShowtime", test: name => /skyshowtime/i.test(name) },
  { key: "prime", label: "Amazon Prime Video", test: name => /amazon|prime video/i.test(name) },
  { key: "apple", label: "Apple TV / Store", test: name => /apple/i.test(name) }
];

let selectedType = "movie";
let lastTerm = "";
let searchSequence = 0;
let selectedProviderKeys = new Set();
includeRentBuy.checked = localStorage.getItem("sf_include_rent_buy") === "true";

typeButtons.forEach(btn => btn.addEventListener("click", () => {
  selectedType = btn.dataset.type;
  typeButtons.forEach(b => {
    b.classList.toggle("active", b === btn);
    b.setAttribute("aria-pressed", b === btn ? "true" : "false");
  });
  query.placeholder = selectedType === "movie" ? "Film címe…" : "Sorozat címe…";
  selectedProviderKeys.clear();
  results.innerHTML = "";
  providerFilters.innerHTML = "";
  statusEl.textContent = selectedType === "movie" ? "Filmek keresése Magyarországon." : "Sorozatok keresése Magyarországon.";
  if (lastTerm) runSearch(lastTerm, true);
}));

includeRentBuy.addEventListener("change", () => {
  localStorage.setItem("sf_include_rent_buy", String(includeRentBuy.checked));
  if (lastTerm) runSearch(lastTerm, false);
});

function esc(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function tmdb(path) {
  const r = await fetch(API + path + (path.includes("?") ? "&" : "?") + "language=hu-HU");
  if (!r.ok) throw new Error("A filmes adatbázis hibát jelzett (" + r.status + ").");
  return r.json();
}

function providerKey(provider) {
  const found = PROVIDERS.find(p => p.test(provider.provider_name || ""));
  return found ? found.key : null;
}

function relevantOffers(hu) {
  return [
    ...(hu.flatrate || []),
    ...(includeRentBuy.checked ? (hu.rent || []) : []),
    ...(includeRentBuy.checked ? (hu.buy || []) : [])
  ];
}

function availableProviderKeys(checked) {
  const present = new Set();
  checked.forEach(({ hu }) => relevantOffers(hu).forEach(p => {
    const key = providerKey(p);
    if (key) present.add(key);
  }));
  return PROVIDERS.filter(p => present.has(p.key));
}

function renderProviderFilters() {
  providerFilters.innerHTML =
    '<div class="filter-heading"><strong>Szolgáltató szerinti szűrés</strong><div class="filter-actions"><button type="button" class="clear-filters" id="selectAllProviders">Összes</button><button type="button" class="clear-filters" id="clearProviderFilters">Egyik sem</button></div></div>' +
    '<div class="provider-filter-list">' +
    PROVIDERS.map(p => '<button type="button" class="provider-filter' + (selectedProviderKeys.has(p.key) ? ' active' : '') + '" data-provider-filter="' + p.key + '" aria-pressed="' + (selectedProviderKeys.has(p.key) ? 'true' : 'false') + '">' + esc(p.label) + '</button>').join("") +
    '</div>';
  providerFilters.querySelectorAll("[data-provider-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.providerFilter;
      if (selectedProviderKeys.has(key)) selectedProviderKeys.delete(key);
      else selectedProviderKeys.add(key);
      updateVisibleResults();
    });
  });
  document.querySelector("#selectAllProviders").addEventListener("click", () => {
    selectedProviderKeys = new Set(PROVIDERS.map(p => p.key));
    updateVisibleResults();
  });
  document.querySelector("#clearProviderFilters").addEventListener("click", () => {
    selectedProviderKeys.clear();
    updateVisibleResults();
  });
}

function providerSearchUrl(provider, title) {
  const q = encodeURIComponent(title);
  const key = providerKey(provider);
  const urls = {
    netflix: "https://www.netflix.com/search?q=" + q,
    disney: "https://www.disneyplus.com/search?q=" + q,
    max: "https://www.max.com/search?q=" + q,
    skyshowtime: "https://www.skyshowtime.com/hu/search?q=" + q,
    prime: "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=" + q,
    apple: "https://tv.apple.com/search?term=" + q
  };
  return urls[key] || "https://www.google.com/search?q=" + encodeURIComponent(provider.provider_name + " " + title);
}

function providerList(items, label, title) {
  if (!items?.length) return "";
  const filtered = selectedProviderKeys.size
    ? items.filter(p => selectedProviderKeys.has(providerKey(p)))
    : items;
  if (!filtered.length) return "";
  return '<div class="kind">' + label + '</div><div class="providers">' + filtered.map(p =>
    '<a class="provider provider-link provider-' + (providerKey(p) || "other") + '" href="' + esc(providerSearchUrl(p, title)) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(p.provider_name + " megnyitása: " + title) + '">' +
    (p.logo_path ? '<img src="' + IMG.replace("w342", "w92") + p.logo_path + '" alt="">' : "") +
    '<span>' + esc(p.provider_name) + '</span><span class="provider-open">Megnyitás ↗</span></a>'
  ).join("") + '</div>';
}

async function getWatchData(item, type = selectedType) {
  const detail = await tmdb('/' + type + '/' + item.id + '/watch/providers');
  return detail.results?.HU || {};
}

async function getImdbRating(item, type = selectedType) {
  try {
    const external = await tmdb('/' + type + '/' + item.id + '/external_ids');
    const imdbId = external.imdb_id;
    if (!imdbId) return null;
    if (imdbCache[imdbId]) return imdbCache[imdbId];
    const response = await fetch(API + '/omdb?i=' + encodeURIComponent(imdbId));
    if (!response.ok) return null;
    const data = await response.json();
    if (data.Response !== "True" || !data.imdbRating || data.imdbRating === "N/A") return null;
    const rating = { value: data.imdbRating, votes: data.imdbVotes || "" };
    imdbCache[imdbId] = rating;
    localStorage.setItem(IMDB_CACHE_KEY, JSON.stringify(imdbCache));
    return rating;
  } catch {
    return null;
  }
}

function hasSubscription(hu) {
  return Array.isArray(hu.flatrate) && hu.flatrate.length > 0;
}

function hasAnyOffer(hu) {
  return hasSubscription(hu) || (hu.rent?.length > 0) || (hu.buy?.length > 0);
}

function matchesSelectedProvider(hu) {
  if (!selectedProviderKeys.size) return true;
  return relevantOffers(hu).some(p => selectedProviderKeys.has(providerKey(p)));
}

function renderItem(item, hu, type = selectedType) {
  const title = item.title || item.name;
  const year = (item.release_date || item.first_air_date || "").slice(0, 4);
  const poster = item.poster_path ? IMG + item.poster_path : "";
  const offers = [
    providerList(hu.flatrate, "Előfizetéssel", title),
    includeRentBuy.checked ? providerList(hu.rent, "Kölcsönzés", title) : "",
    includeRentBuy.checked ? providerList(hu.buy, "Vásárlás", title) : ""
  ].filter(Boolean).join("");
  const card = document.createElement("article");
  card.className = "movie";
  const imdbBadge = item.imdbRating ? '<span class="imdb-rating">★ IMDb ' + esc(item.imdbRating.value) + '/10</span>' : '';
  const overview = item.overview || "Ehhez a címhez nem érhető el magyar nyelvű tartalmi leírás.";
  const hasOverview = Boolean(item.overview);
  card.innerHTML = (poster ? '<img class="poster" src="' + poster + '" alt="A(z) ' + esc(title) + ' plakátja">' : '<div class="poster"></div>') +
    '<div><div class="movie-title-row"><div class="title-rating"><h2>' + esc(title) + '</h2>' + imdbBadge + '</div><button type="button" class="favorite-btn ' + (isFavorite(type, item.id) ? 'saved' : '') + '" data-favorite-type="' + type + '" data-favorite-id="' + item.id + '" aria-label="' + (isFavorite(type, item.id) ? 'Eltávolítás a kedvencekből' : 'Hozzáadás a kedvencekhez') + '">' + (isFavorite(type, item.id) ? '♥' : '♡') + '</button></div><div class="meta">' + (year || "Évszám nélkül") + ' · ' + (type === "movie" ? "Film" : "Sorozat") + '</div>' +
    (hasOverview ? '<div class="movie-overview collapsed" data-overview><p>' + esc(overview) + '</p></div><button type="button" class="overview-toggle" aria-expanded="false">Teljes leírás <span>⌄</span></button>' : '<div class="none">' + esc(overview) + '</div>') +
    (offers || '<div class="none">Ehhez a címhez jelenleg nincs megjeleníthető magyarországi ajánlat.</div>') +
    '<div class="kind">Az adatok forrása: TMDB</div></div>';
  results.append(card);
}

function renderFeatured(item, hu, type = selectedType) {
  const title = item.title || item.name;
  const year = (item.release_date || item.first_air_date || "").slice(0, 4);
  const backdrop = item.backdrop_path ? "https://image.tmdb.org/t/p/w1280" + item.backdrop_path : "";
  const offers = [
    providerList(hu.flatrate, "Előfizetéssel", title),
    includeRentBuy.checked ? providerList(hu.rent, "Kölcsönzés", title) : "",
    includeRentBuy.checked ? providerList(hu.buy, "Vásárlás", title) : ""
  ].filter(Boolean).join("");
  const card = document.createElement("article");
  card.className = "featured";
  if (backdrop) card.style.setProperty("--featured-image", 'url("' + backdrop + '")');
  const rating = item.imdbRating ? '<span class="imdb-rating">★ IMDb ' + esc(item.imdbRating.value) + '/10</span>' : "";
  const overview = item.overview || "";
  const overviewMarkup = overview
    ? '<div class="featured-overview collapsed" data-overview><p>' + esc(overview) + '</p></div><button type="button" class="overview-toggle featured-overview-toggle" aria-expanded="false">Teljes leírás <span>⌄</span></button>'
    : '<p class="featured-overview">Fedezd fel, hol érhető el ez a cím Magyarországon.</p>';
  card.innerHTML = '<div class="featured-copy"><div class="featured-kicker"><span class="featured-dot"></span> STREAMFINDER VÁLASZTÁS</div><h2>' + esc(title) + '</h2><div class="featured-meta">' + (year || "Évszám nélkül") + ' · ' + (type === "movie" ? "Film" : "Sorozat") + '</div>' + rating + overviewMarkup + '<div class="featured-actions"><button type="button" class="favorite-btn ' + (isFavorite(type, item.id) ? "saved" : "") + '" data-favorite-type="' + type + '" data-favorite-id="' + item.id + '" aria-label="Kedvenc váltása">' + (isFavorite(type, item.id) ? "♥" : "♡") + '</button></div><div class="featured-offers">' + (offers || '<div class="none">Nincs megjeleníthető magyarországi ajánlat.</div>') + '</div></div><div class="featured-art" aria-hidden="true"></div>';
  results.append(card);
}

function isFavorite(type, id) { return favorites.some(f => f.type === type && String(f.item.id) === String(id)); }
function saveFavorites() { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)); updateFavoriteTab(); }
function updateFavoriteTab() { favoritesTab.textContent = "♥ Kedvencek (" + favorites.length + ")"; }
function showView(view) {
  currentView = view;
  searchTab.classList.toggle("active", view === "search");
  favoritesTab.classList.toggle("active", view === "favorites");
  providerFilters.hidden = view === "favorites";
  homeDiscovery.hidden = view !== "search" || Boolean(lastTerm);
  if (view === "favorites") {
    results.innerHTML = "";
    statusEl.textContent = favorites.length ? "Az elmentett filmjeid és sorozataid:" : "Még nincsenek kedvenceid. A keresési találatoknál koppints a ♡ jelre!";
    favorites.forEach(f => renderItem(f.item, f.hu, f.type));
  } else {
    updateVisibleResults();
  }
}
favoritesTab.addEventListener("click", () => showView("favorites"));
searchTab.addEventListener("click", () => showView("search"));
results.addEventListener("click", event => {
  const overviewBtn = event.target.closest(".overview-toggle");
  if (overviewBtn) {
    const overview = overviewBtn.previousElementSibling;
    const expanded = overview.classList.toggle("expanded");
    overview.classList.toggle("collapsed", !expanded);
    overviewBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
    overviewBtn.innerHTML = expanded ? 'Leírás bezárása <span>⌃</span>' : 'Teljes leírás <span>⌄</span>';
    return;
  }
  const btn = event.target.closest("[data-favorite-id]");
  if (!btn) return;
  const type = btn.dataset.favoriteType;
  const id = btn.dataset.favoriteId;
  const existing = favorites.findIndex(f => f.type === type && String(f.item.id) === String(id));
  if (existing >= 0) favorites.splice(existing, 1);
  else {
    const found = currentChecked.find(f => f.item.id === Number(id));
    if (!found) return;
    favorites.push({ type, item: found.item, hu: found.hu });
  }
  saveFavorites();
  if (currentView === "favorites") showView("favorites");
  else updateVisibleResults();
});
updateFavoriteTab();

let currentChecked = [];

function updateVisibleResults() {
  if (currentView !== "search" || !currentChecked.length) return;
  providerFilters.querySelectorAll("[data-provider-filter]").forEach(btn => {
    const active = selectedProviderKeys.has(btn.dataset.providerFilter);
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
  const visible = currentChecked.filter(({ hu }) =>
    (includeRentBuy.checked ? hasAnyOffer(hu) : hasSubscription(hu)) && matchesSelectedProvider(hu)
  );
  results.innerHTML = "";
  if (!visible.length) {
    statusEl.textContent = "A kiválasztott szolgáltatóknál nincs találat ehhez a címhez. Válassz másik szolgáltatót, vagy koppints az „Összes mutatása” gombra.";
    return;
  }
  const typeLabel = selectedType === "movie" ? "filmtalálat" : "sorozattalálat";
  statusEl.textContent = selectedProviderKeys.size
    ? visible.length + " " + typeLabel + " – a kiválasztott szolgáltatóknál:"
    : visible.length + " " + typeLabel + " – " + (includeRentBuy.checked ? "minden elérhető ajánlat" : "előfizetéssel nézhető magyarországi találatok") + ":";
  const [lead, ...rest] = visible;
  renderFeatured(lead.item, lead.hu, selectedType);
  rest.forEach(({ item, hu }) => renderItem(item, hu));
}

async function runSearch(term, resetFilters = true) {
  const thisSearch = ++searchSequence;
  results.innerHTML = "";
  providerFilters.innerHTML = "";
  currentChecked = [];
  homeDiscovery.hidden = true;
  if (resetFilters) selectedProviderKeys.clear();
  statusEl.textContent = "Keresés…";
  try {
    const data = await tmdb('/search/' + selectedType + '?query=' + encodeURIComponent(term) + '&include_adult=false&page=1');
    const items = (data.results || []).filter(x => x.poster_path || x.title || x.name).slice(0, 10);
    if (thisSearch !== searchSequence) return;
    if (!items.length) {
      statusEl.textContent = "Nem találtam ilyen címet. Próbáld meg az eredeti címmel.";
      return;
    }

    const checked = await Promise.all(items.map(async item => {
      const [hu, imdbRating] = await Promise.all([
        getWatchData(item, selectedType).catch(() => ({})),
        getImdbRating(item, selectedType)
      ]);
      return { item: { ...item, imdbRating }, hu };
    }));
    if (thisSearch !== searchSequence) return;

    currentChecked = checked;
    renderProviderFilters();

    const withOffers = checked.filter(({ hu }) => includeRentBuy.checked ? hasAnyOffer(hu) : hasSubscription(hu));
    if (!withOffers.length) {
      statusEl.textContent = includeRentBuy.checked
        ? "A találatok között nincs feltüntetett magyarországi előfizetéses, kölcsönzési vagy vásárlási ajánlat."
        : "Nem találtam előfizetéssel nézhető magyarországi találatot. Kapcsold be a kölcsönzés és vásárlás megjelenítését is, hátha úgy találunk ajánlatot.";
      return;
    }
    updateVisibleResults();
  } catch (err) {
    if (thisSearch === searchSequence) statusEl.textContent = err.message;
  }
}

function movieTile(item, type) {
  const title = item.title || item.name || "Ismeretlen cím";
  const year = (item.release_date || item.first_air_date || "").slice(0,4);
  const poster = item.poster_path ? IMG + item.poster_path : "";
  return '<button type="button" class="discovery-tile" data-home-title="' + esc(title) + '" data-home-type="' + type + '">' + (poster ? '<img src="' + poster + '" alt="" loading="lazy">': '<span class="tile-placeholder">SF</span>') + '<span class="tile-info"><strong>' + esc(title) + '</strong><small>' + (year || "Most népszerű") + '</small><span class="tile-rating">★ ' + (item.vote_average ? Number(item.vote_average).toFixed(1) : "Új") + '</span></span></button>';
}

function renderHomeSection(title, subtitle, items, type) {
  if (!items.length) return "";
  return '<section class="discovery-section"><div class="discovery-heading"><div><span class="discovery-overline">FELFEDEZÉS</span><h2>' + title + '</h2><p>' + subtitle + '</p></div><span class="discovery-count">' + items.length + ' cím</span></div><div class="discovery-rail">' + items.map(item => movieTile(item,type)).join("") + '</div></section>';
}

async function loadHome() {
  homeDiscovery.hidden = false;
  homeDiscovery.innerHTML = '<div class="home-loading"><span class="loading-orb"></span><span>Összeállítjuk a mai filmes válogatást…</span></div>';
  try {
    const [movies, shows] = await Promise.all([tmdb("/trending/movie/week"), tmdb("/trending/tv/week")]);
    const movieItems = (movies.results || []).slice(0,10);
    const showItems = (shows.results || []).slice(0,10);
    const lead = movieItems[0];
    let spotlight = "";
    if (lead) {
      const title = lead.title || lead.name;
      const backdrop = lead.backdrop_path ? "https://image.tmdb.org/t/p/w1280" + lead.backdrop_path : "";
      spotlight = '<article class="home-spotlight"' + (backdrop ? ' style="--spotlight-image:url(&quot;' + backdrop + '&quot;)"' : "") + '><div class="spotlight-content"><span class="spotlight-tag"><i></i> A HÉT KIEMELT FILMJE</span><h2>' + esc(title) + '</h2><p>' + esc(lead.overview || "Fedezd fel, hol nézheted meg ezt a filmet Magyarországon.") + '</p><div class="spotlight-meta"><span>★ ' + (lead.vote_average ? Number(lead.vote_average).toFixed(1) + " / 10" : "Népszerű") + '</span><span>' + ((lead.release_date || "").slice(0,4) || "Film") + '</span></div><button type="button" class="spotlight-button" data-home-title="' + esc(title) + '" data-home-type="movie">Hol nézhetem meg? <b>→</b></button></div></article>';
    }
    homeDiscovery.innerHTML = spotlight + renderHomeSection("Most népszerű filmek","A nézők kedvencei ezen a héten",movieItems,"movie") + renderHomeSection("Felkapott sorozatok","Sorozatok, amelyekről most beszélnek",showItems,"tv");
  } catch (error) {
    homeDiscovery.innerHTML = '<div class="home-loading">A kezdőlap ajánlatai most nem tölthetők be. A kereső ettől még működik.</div>';
  }
}

homeDiscovery.addEventListener("click", event => {
  const button = event.target.closest("[data-home-title]");
  if (!button) return;
  selectedType = button.dataset.homeType;
  typeButtons.forEach(b => {
    const active = b.dataset.type === selectedType;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", active ? "true" : "false");
  });
  query.value = button.dataset.homeTitle;
  query.placeholder = selectedType === "movie" ? "Film címe…" : "Sorozat címe…";
  lastTerm = query.value;
  homeDiscovery.hidden = true;
  runSearch(lastTerm,true);
  window.scrollTo({top:0,behavior:"smooth"});
});

form.addEventListener("submit", e => {
  e.preventDefault();
  const term = query.value.trim();
  if (!term) return;
  lastTerm = term;
  homeDiscovery.hidden = true;
  if (currentView !== "search") showView("search");
  runSearch(term, true);
});

if (!lastTerm) loadHome();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}