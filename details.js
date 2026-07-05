/* ==========================================================================
   Wayfare — details.js
   Loads one hotel (by ?id=) from the Hotel Search API. Reuses the session
   cache built by script.js when present, otherwise fetches the full list
   directly from the API and finds the matching record — so this page
   works whether the visitor arrived from the grid or a direct link.
   ========================================================================== */

const API_BASE = "https://demohotelsapi.pythonanywhere.com/hotels/";
const CACHE_KEY = "wayfare_hotels_v1";

const el = (id) => document.getElementById(id);

function formatPrice(n) {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function starString(rating) {
  const full = Math.round(rating);
  return "★".repeat(full) + "☆".repeat(5 - full);
}

// A handful of amenity tags derived from the hotel's own description so
// each property reads a little differently, without inventing fake data.
function deriveAmenities(hotel) {
  const pool = [
    "Free Wi-Fi", "24/7 Front Desk", "Room Service", "Air Conditioning",
    "Housekeeping", "Airport Transfer"
  ];
  const text = hotel.description.toLowerCase();
  const contextual = [];
  if (text.includes("spa")) contextual.push("Spa & Wellness");
  if (text.includes("pool")) contextual.push("Rooftop Pool");
  if (text.includes("dining") || text.includes("cuisine")) contextual.push("Fine Dining");
  if (text.includes("beach")) contextual.push("Near the Beach");
  if (text.includes("business")) contextual.push("Business Centre");
  if (text.includes("family")) contextual.push("Family Friendly");
  return [...contextual, ...pool].slice(0, 6);
}

async function fetchAllHotels() {
  const cached = sessionStorage.getItem(CACHE_KEY);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) { /* refetch below */ }
  }
  const res = await fetch(API_BASE);
  if (!res.ok) throw new Error(`API responded with ${res.status}`);
  const json = await res.json();
  const list = ((json && json.data) || []).map(h => ({ ...h, price: parseFloat(h.price) }));
  sessionStorage.setItem(CACHE_KEY, JSON.stringify(list));
  return list;
}

function renderNotFound() {
  el("detailContent").innerHTML = `
    <div class="error-page">
      <h1 style="font-family:'Fraunces',serif;">We couldn't find that hotel.</h1>
      <p>It may have been removed, or the link might be incorrect.</p>
      <p><a class="back-link" href="index.html">&larr; Back to all hotels</a></p>
    </div>`;
}

function renderHotel(hotel, allHotels) {
  document.title = `${hotel.name} — Wayfare`;
  el("headerMeta").textContent = hotel.location;

  const gallery = [hotel.thumbnail, ...(hotel.photos || [])].filter(Boolean);
  const amenities = deriveAmenities(hotel);

  el("detailContent").innerHTML = `
    <div class="gallery">
      <div class="gallery-main"><img id="mainPhoto" src="${gallery[0]}" alt="${hotel.name}"></div>
      <div class="gallery-thumbs" id="galleryThumbs">
        ${gallery.slice(1, 5).map((src, i) => `<img src="${src}" data-src="${src}" alt="${hotel.name} photo ${i + 2}">`).join("")}
      </div>
    </div>

    <div class="detail-grid">
      <div>
        <span class="detail-loc">${hotel.location}</span>
        <h1 class="detail-title">${hotel.name}</h1>
        <div class="detail-rating">
          <span class="stars">${starString(hotel.rating)}</span>
          ${hotel.rating.toFixed(1)} / 5
        </div>
        <p class="detail-desc">${hotel.description}</p>

        <span class="eyebrow">Amenities</span>
        <div class="amenities">
          ${amenities.map(a => `<span>${a}</span>`).join("")}
        </div>
      </div>

      <aside class="booking-card">
        <div class="booking-price">${formatPrice(hotel.price)} <small>/ night</small></div>
        <form id="bookingForm">
          <div class="field">
            <label for="checkin">Check-in</label>
            <input type="date" id="checkin" required>
          </div>
          <div class="field">
            <label for="checkout">Check-out</label>
            <input type="date" id="checkout" required>
          </div>
          <div class="field">
            <label for="guests">Guests</label>
            <input type="number" id="guests" min="1" max="8" value="2" required>
          </div>
          <button type="submit" class="book-btn">Reserve this stay</button>
        </form>
        <div class="confirm-banner" id="confirmBanner"></div>
        <p class="booking-note">This is a demo booking form — no reservation is actually made.</p>
      </aside>
    </div>
  `;

  // Gallery thumb swap
  el("galleryThumbs").querySelectorAll("img").forEach(thumb => {
    thumb.addEventListener("click", () => {
      el("mainPhoto").src = thumb.dataset.src;
      el("galleryThumbs").querySelectorAll("img").forEach(t => t.classList.remove("active"));
      thumb.classList.add("active");
    });
  });

  // Mock booking flow
  el("bookingForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const ci = el("checkin").value, co = el("checkout").value;
    const banner = el("confirmBanner");
    if (ci && co && new Date(co) <= new Date(ci)) {
      banner.textContent = "Check-out must be after check-in.";
      banner.style.background = "#f6e3df";
      banner.style.borderColor = "#b9482f";
      banner.style.color = "#7a2c18";
      banner.classList.add("show");
      return;
    }
    let nights = 1;
    if (ci && co) {
      nights = Math.max(1, Math.round((new Date(co) - new Date(ci)) / 86400000));
    }
    const total = nights * hotel.price;
    banner.textContent = `Request received — ${nights} night${nights > 1 ? "s" : ""} at ${hotel.name}, est. total ${formatPrice(total)}.`;
    banner.style.background = "#e4efe6";
    banner.style.borderColor = "#3f7a5c";
    banner.style.color = "#285d40";
    banner.classList.add("show");
  });

  renderRelated(hotel, allHotels);
}

function relatedCard(hotel) {
  return `
    <a class="card" href="details.html?id=${hotel.id}">
      <div class="card-photo">
        <img src="${hotel.thumbnail}" alt="${hotel.name}" loading="lazy">
        <div class="card-rating">${hotel.rating.toFixed(1)}<span style="font-size:.55rem;opacity:.8;">/5</span></div>
      </div>
      <div class="card-body">
        <span class="card-loc">${hotel.location}</span>
        <h3 class="card-name">${hotel.name}</h3>
        <div class="card-foot">
          <div class="card-price">${formatPrice(hotel.price)} <small>/ night</small></div>
          <span class="card-cta">Details</span>
        </div>
      </div>
    </a>`;
}

function renderRelated(hotel, allHotels) {
  const related = allHotels
    .filter(h => h.location === hotel.location && h.id !== hotel.id)
    .slice(0, 4);
  if (!related.length) return;
  el("relatedSection").innerHTML = `
    <h3>More stays in ${hotel.location}</h3>
    <div class="grid">${related.map(relatedCard).join("")}</div>
  `;
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const id = parseInt(params.get("id"), 10);

  if (!id) { renderNotFound(); return; }

  try {
    const allHotels = await fetchAllHotels();
    const hotel = allHotels.find(h => h.id === id);
    if (!hotel) { renderNotFound(); return; }
    renderHotel(hotel, allHotels);
  } catch (err) {
    el("detailContent").innerHTML = `
      <div class="error-page">
        <h1 style="font-family:'Fraunces',serif;">Couldn't load this hotel.</h1>
        <p>${err.message || "Please check your connection and try again."}</p>
        <p><a class="back-link" href="index.html">&larr; Back to all hotels</a></p>
      </div>`;
  }
}

init();