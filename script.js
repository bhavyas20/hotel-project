/* ==========================================================================
   Wayfare — script.js
   Talks to the Hotel Search API (https://demohotelsapi.pythonanywhere.com/)
   Fetches the full catalogue once, caches it for the browser session, then
   performs search / filter / sort / pagination against that cached copy so
   the UI stays instant and correct even if a given query-param combination
   isn't honoured server-side.
   ========================================================================== */

const API_BASE = "https://demohotelsapi.pythonanywhere.com/hotels/";
const CACHE_KEY = "wayfare_hotels_v1";

const CITIES = [
  "Ahmedabad", "Bengaluru", "Chennai", "Delhi", "Goa", "Gurgaon",
  "Hyderabad", "Jaipur", "Kolkata", "Mumbai", "Noida", "Pune"
];

const state = {
  all: [],
  search: "",
  location: "",
  minPrice: null,
  maxPrice: null,
  minRating: 0,
  sort: "",
  page: 1,
  pageSize: 12,
};

const el = (id) => document.getElementById(id);

/* ---------------- Data loading ---------------- */

async function loadHotels() {
  const cached = sessionStorage.getItem(CACHE_KEY);
  if (cached) {
    try {
      state.all = JSON.parse(cached);
      return;
    } catch (e) { /* fall through to fetch */ }
  }

  const res = await fetch(API_BASE);
  if (!res.ok) throw new Error(`API responded with ${res.status}`);
  const json = await res.json();
  const list = (json && json.data) || [];

  // normalise price to a number up front
  state.all = list.map(h => ({ ...h, price: parseFloat(h.price) }));
  sessionStorage.setItem(CACHE_KEY, JSON.stringify(state.all));
}

/* ---------------- Filtering / sorting ---------------- */

function getFilteredHotels() {
  let list = [...state.all];

  if (state.search.trim()) {
    const q = state.search.trim().toLowerCase();
    list = list.filter(h =>
      h.name.toLowerCase().includes(q) || h.location.toLowerCase().includes(q)
    );
  }
  if (state.location) {
    list = list.filter(h => h.location === state.location);
  }
  if (state.minPrice !== null && !Number.isNaN(state.minPrice)) {
    list = list.filter(h => h.price >= state.minPrice);
  }
  if (state.maxPrice !== null && !Number.isNaN(state.maxPrice)) {
    list = list.filter(h => h.price <= state.maxPrice);
  }
  if (state.minRating > 0) {
    list = list.filter(h => h.rating >= state.minRating);
  }

  switch (state.sort) {
    case "price": list.sort((a, b) => a.price - b.price); break;
    case "-price": list.sort((a, b) => b.price - a.price); break;
    case "rating": list.sort((a, b) => a.rating - b.rating); break;
    case "-rating": list.sort((a, b) => b.rating - a.rating); break;
    case "name": list.sort((a, b) => a.name.localeCompare(b.name)); break;
    default: break; // featured / API order
  }

  return list;
}

/* ---------------- Rendering ---------------- */

function formatPrice(n) {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function cardTemplate(hotel) {
  return `
    <a class="card" href="details.html?id=${hotel.id}" aria-label="View details for ${hotel.name}">
      <div class="card-photo">
        <img src="${hotel.thumbnail}" alt="${hotel.name}" loading="lazy">
        <div class="card-rating">${hotel.rating.toFixed(1)}<span style="font-size:.55rem;opacity:.8;">/5</span></div>
      </div>
      <div class="card-body">
        <span class="card-loc">${hotel.location}</span>
        <h3 class="card-name">${hotel.name}</h3>
        <p class="card-desc">${hotel.description}</p>
        <div class="card-foot">
          <div class="card-price">${formatPrice(hotel.price)} <small>/ night</small></div>
          <span class="card-cta">Details</span>
        </div>
      </div>
    </a>
  `;
}

function skeletonCards(n = 8) {
  return Array.from({ length: n }).map(() => `
    <div class="card skeleton-card">
      <div class="card-photo skeleton"></div>
      <div class="card-body">
        <div class="skeleton" style="height:10px;width:40%;border-radius:3px;"></div>
        <div class="skeleton" style="height:18px;width:80%;border-radius:3px;margin-top:8px;"></div>
        <div class="skeleton" style="height:12px;width:100%;border-radius:3px;margin-top:10px;"></div>
      </div>
    </div>
  `).join("");
}

function render() {
  const grid = el("hotelGrid");
  const filtered = getFilteredHotels();
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * state.pageSize;
  const pageItems = filtered.slice(start, start + state.pageSize);

  if (total === 0) {
    grid.innerHTML = `
      <div class="state-msg">
        <strong>No hotels match those filters.</strong>
        Try widening your price range or clearing a filter.
      </div>`;
  } else {
    grid.innerHTML = pageItems.map(cardTemplate).join("");
  }

  el("resultsCount").innerHTML = total
    ? `<b>${total}</b> hotel${total === 1 ? "" : "s"} found`
    : "No hotels found";

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
  const nav = el("pagination");
  if (totalPages <= 1) { nav.innerHTML = ""; return; }
  nav.innerHTML = `
    <button id="prevPage" ${state.page === 1 ? "disabled" : ""}>&larr; Prev</button>
    <span class="page-info">Page ${state.page} of ${totalPages}</span>
    <button id="nextPage" ${state.page === totalPages ? "disabled" : ""}>Next &rarr;</button>
  `;
  el("prevPage")?.addEventListener("click", () => { state.page--; render(); window.scrollTo({top:0, behavior:"smooth"}); });
  el("nextPage")?.addEventListener("click", () => { state.page++; render(); window.scrollTo({top:0, behavior:"smooth"}); });
}

/* ---------------- Filter UI wiring ---------------- */

function populateLocationSelect() {
  const select = el("locationSelect");
  CITIES.forEach(city => {
    const opt = document.createElement("option");
    opt.value = city;
    opt.textContent = city;
    select.appendChild(opt);
  });
}

function debounce(fn, delay = 300) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}

function wireControls() {
  el("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.search = el("searchInput").value;
    state.page = 1;
    render();
  });
  el("searchInput").addEventListener("input", debounce(() => {
    state.search = el("searchInput").value;
    state.page = 1;
    render();
  }, 350));

  el("locationSelect").addEventListener("change", (e) => {
    state.location = e.target.value;
    state.page = 1;
    render();
  });

  el("minPrice").addEventListener("input", debounce((e) => {
    const v = parseFloat(el("minPrice").value);
    state.minPrice = el("minPrice").value === "" ? null : v;
    state.page = 1;
    render();
  }, 350));

  el("maxPrice").addEventListener("input", debounce((e) => {
    const v = parseFloat(el("maxPrice").value);
    state.maxPrice = el("maxPrice").value === "" ? null : v;
    state.page = 1;
    render();
  }, 350));

  el("ratingChips").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    [...el("ratingChips").children].forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    state.minRating = parseFloat(chip.dataset.value);
    state.page = 1;
    render();
  });
  el("ratingChips").children[0].classList.add("active");

  el("pageSize").addEventListener("change", (e) => {
    state.pageSize = parseInt(e.target.value, 10);
    state.page = 1;
    render();
  });

  el("sortSelect").addEventListener("change", (e) => {
    state.sort = e.target.value;
    state.page = 1;
    render();
  });

  el("resetFilters").addEventListener("click", () => {
    state.search = ""; state.location = ""; state.minPrice = null;
    state.maxPrice = null; state.minRating = 0; state.sort = ""; state.page = 1;
    el("searchInput").value = ""; el("locationSelect").value = "";
    el("minPrice").value = ""; el("maxPrice").value = "";
    el("sortSelect").value = ""; el("pageSize").value = "12";
    state.pageSize = 12;
    [...el("ratingChips").children].forEach(c => c.classList.remove("active"));
    el("ratingChips").children[0].classList.add("active");
    render();
  });
}

/* ---------------- Init ---------------- */

async function init() {
  populateLocationSelect();
  wireControls();
  el("hotelGrid").innerHTML = skeletonCards();

  try {
    await loadHotels();
    const cities = new Set(state.all.map(h => h.location));
    el("headerMeta").textContent = `${state.all.length} hotels · ${cities.size} cities`;
    render();
  } catch (err) {
    el("hotelGrid").innerHTML = `
      <div class="state-msg">
        <strong>Couldn't reach the Hotel Search API.</strong>
        ${err.message || "Please check your connection and try again."}
      </div>`;
    el("resultsCount").textContent = "—";
  }
}

init();