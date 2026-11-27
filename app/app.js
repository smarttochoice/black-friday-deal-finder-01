// FridayLens app: renders the deal board, the search and filters, and one
// detail page per deal. All state lives in the URL hash, so a filtered view
// is a link you can share, and the page needs no network request: the deals
// are the data.js module, loaded from this same folder.

import { deals, discountOf, money, VERDICTS, CHECKED_AT } from "./data.js";

const root = document.getElementById("app");

const CATEGORIES = [...new Set(deals.map((d) => d.category))].sort();
const STORES = [...new Set(deals.map((d) => d.store))].sort();
const DISCOUNT_STEPS = [0, 20, 30, 40, 50];
const SORTS = {
  discount: "Biggest discount",
  priceAsc: "Price: low to high",
  priceDesc: "Price: high to low",
  saving: "Biggest saving ($)",
};

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const params = new URLSearchParams(query);
  return {
    deal: path.startsWith("deal/") ? path.slice(5) : null,
    q: params.get("q") || "",
    category: params.get("category") || "All",
    store: params.get("store") || "All",
    min: Number(params.get("min") || 0),
    sort: SORTS[params.get("sort")] ? params.get("sort") : "discount",
  };
}

function stateToHash(state) {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.category !== "All") params.set("category", state.category);
  if (state.store !== "All") params.set("store", state.store);
  if (state.min) params.set("min", String(state.min));
  if (state.sort !== "discount") params.set("sort", state.sort);
  const query = params.toString();
  return "#/" + (query ? "?" + query : "");
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function verdictBadge(deal) {
  const v = VERDICTS[deal.verdict];
  return `<span class="verdict v-${deal.verdict}" title="${escapeHtml(v.blurb)}">${v.label} · ${discountOf(deal)}% off</span>`;
}

function checkedLine(deal) {
  const when = new Date(deal.checked).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone: "UTC",
  });
  return `Checked ${when} · Source: ${escapeHtml(deal.source)}`;
}

function dealCard(deal) {
  return `<li class="card">
    <div class="card-top"><span class="store">${escapeHtml(deal.store)}</span><span class="cat">${escapeHtml(deal.category)}</span></div>
    <h2><a href="#/deal/${deal.id}">${escapeHtml(deal.title)}</a></h2>
    <div class="price-line">
      <span class="price">${money(deal.price)}</span>
      <span class="was">${money(deal.was)}</span>
      <span class="off">−${discountOf(deal)}%</span>
    </div>
    ${verdictBadge(deal)}
    <p class="evidence">${escapeHtml(deal.evidence)}</p>
    <p class="checked">${checkedLine(deal)}</p>
    <a class="go" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener">View at ${escapeHtml(deal.store)} ↗</a>
  </li>`;
}

function filterDeals(state) {
  const q = state.q.trim().toLowerCase();
  return deals.filter((d) => {
    if (q && !(d.title + " " + d.store + " " + d.category).toLowerCase().includes(q)) return false;
    if (state.category !== "All" && d.category !== state.category) return false;
    if (state.store !== "All" && d.store !== state.store) return false;
    if (discountOf(d) < state.min) return false;
    return true;
  });
}

function sortDeals(list, sort) {
  const copy = [...list];
  if (sort === "priceAsc") copy.sort((a, b) => a.price - b.price);
  else if (sort === "priceDesc") copy.sort((a, b) => b.price - a.price);
  else if (sort === "saving") copy.sort((a, b) => (b.was - b.price) - (a.was - a.price));
  else copy.sort((a, b) => discountOf(b) - discountOf(a) || (b.was - b.price) - (a.was - a.price));
  return copy;
}

function boardStats() {
  const totalSaving = deals.reduce((s, d) => s + (d.was - d.price), 0);
  const avg = Math.round(deals.reduce((s, d) => s + discountOf(d), 0) / deals.length);
  const newLows = deals.filter((d) => d.verdict === "new-low").length;
  return [
    { value: String(deals.length), label: "deals checked" },
    { value: newLows + "", label: "at a new low" },
    { value: avg + "%", label: "average discount" },
    { value: money(Math.round(totalSaving)), label: "total savings if you bought one of each" },
  ];
}

function renderBoard(state) {
  const shown = sortDeals(filterDeals(state), state.sort);
  const stats = boardStats()
    .map((s) => `<div class="stat"><b>${s.value}</b><span>${s.label}</span></div>`)
    .join("");
  const chips = ["All", ...CATEGORIES]
    .map((c) => `<button class="chip" data-category="${escapeHtml(c)}" aria-pressed="${state.category === c}">${escapeHtml(c)}</button>`)
    .join("");
  const storeOptions = ["All", ...STORES]
    .map((s) => `<option value="${escapeHtml(s)}" ${state.store === s ? "selected" : ""}>${escapeHtml(s)}</option>`)
    .join("");
  const minOptions = DISCOUNT_STEPS
    .map((m) => `<option value="${m}" ${state.min === m ? "selected" : ""}>${m === 0 ? "Any discount" : m + "% off or more"}</option>`)
    .join("");
  const sortOptions = Object.entries(SORTS)
    .map(([k, label]) => `<option value="${k}" ${state.sort === k ? "selected" : ""}>${label}</option>`)
    .join("");
  const cards = shown.map(dealCard).join("");
  root.innerHTML = `
    <section class="stats" aria-label="Board summary">${stats}</section>
    <section class="controls">
      <input class="search" id="q" type="search" placeholder="Search deals — try “AirPods”, “OLED” or “Dyson”…" value="${escapeHtml(state.q)}" aria-label="Search deals">
      <div class="row" id="cats">${chips}</div>
      <div class="row">
        <label>Store <select id="store">${storeOptions}</select></label>
        <label>Discount <select id="min">${minOptions}</select></label>
        <label>Sort <select id="sort">${sortOptions}</select></label>
        <span class="count">${shown.length} of ${deals.length} deals</span>
      </div>
    </section>
    ${shown.length ? `<ul class="grid">${cards}</ul>` : `<div class="empty"><p>No deals match those filters.</p><button id="reset">Clear all filters</button></div>`}`;

  const go = (patch) => { location.hash = stateToHash({ ...state, ...patch }); };
  document.getElementById("q").addEventListener("input", (e) => {
    clearTimeout(window.__lensTimer);
    window.__lensTimer = setTimeout(() => go({ q: e.target.value }), 250);
  });
  document.querySelectorAll("#cats .chip").forEach((chip) => {
    chip.addEventListener("click", () => go({ category: chip.dataset.category }));
  });
  document.getElementById("store").addEventListener("change", (e) => go({ store: e.target.value }));
  document.getElementById("min").addEventListener("change", (e) => go({ min: Number(e.target.value) }));
  document.getElementById("sort").addEventListener("change", (e) => go({ sort: e.target.value }));
  const reset = document.getElementById("reset");
  if (reset) reset.addEventListener("click", () => { location.hash = "#/"; });
}

function renderDetail(deal) {
  const sameCategory = deals
    .filter((d) => d.id !== deal.id && d.category === deal.category)
    .sort((a, b) => discountOf(b) - discountOf(a));
  const sameStore = deals
    .filter((d) => d.id !== deal.id && d.category !== deal.category && d.store === deal.store)
    .sort((a, b) => discountOf(b) - discountOf(a));
  const related = [...sameCategory, ...sameStore].slice(0, 3);
  root.innerHTML = `
    <a class="back" href="#/">← All deals</a>
    <article class="detail">
      <div class="card-top"><span class="store">${escapeHtml(deal.store)}</span><span class="cat">${escapeHtml(deal.category)}</span></div>
      <h1>${escapeHtml(deal.title)}</h1>
      <div class="price-line">
        <span class="price">${money(deal.price)}</span>
        <span class="was">${money(deal.was)}</span>
        <span class="off">−${discountOf(deal)}% · save ${money(Math.round((deal.was - deal.price) * 100) / 100)}</span>
      </div>
      <p>${verdictBadge(deal)} — ${escapeHtml(VERDICTS[deal.verdict].blurb)}.</p>
      <p class="evidence">${escapeHtml(deal.evidence)}</p>
      <ul class="facts">
        <li><b>Store</b> ${escapeHtml(deal.store)}</li>
        <li><b>Category</b> ${escapeHtml(deal.category)}</li>
        <li><b>Price checked</b> ${checkedLine(deal)}</li>
        <li><b>Deal link</b> <a href="${escapeHtml(deal.url)}" target="_blank" rel="noopener">open at ${escapeHtml(deal.store)} ↗</a></li>
      </ul>
      <a class="go" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener">View at ${escapeHtml(deal.store)} ↗</a>
    </article>
    ${related.length ? `<section class="related"><h2>More like this</h2><ul class="grid">${related.map(dealCard).join("")}</ul></section>` : ""}`;
}

function render() {
  const state = parseHash();
  const deal = state.deal ? deals.find((d) => d.id === state.deal) : null;
  if (state.deal && !deal) { location.hash = "#/"; return; }
  if (deal) renderDetail(deal);
  else renderBoard(state);
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", render);
render();
