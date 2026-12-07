const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const saved = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};
for (const key of ["markets", "fx", "watchlist", "trades", "theme"]) {
  const previous = `candlepoint:${key}`;
  const current = `cryptocurrent:${key}`;
  if (localStorage.getItem(current) === null && localStorage.getItem(previous) !== null) {
    localStorage.setItem(current, localStorage.getItem(previous));
  }
}
const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

const params = new URLSearchParams(location.search);
const urlHasWatch = params.has("watch");
let coins = saved("cryptocurrent:markets", []);
let fx = saved("cryptocurrent:fx", null);
let watchlist = urlHasWatch
  ? (params.get("watch") || "").split(",").filter(Boolean)
  : saved("cryptocurrent:watchlist", []);
let trades = saved("cryptocurrent:trades", []);
let currency = params.get("currency") === "PKR" ? "PKR" : "USD";
let state = {
  search: params.get("q") || "",
  filter: ["all", "watchlist", "gainers", "losers"].includes(params.get("filter")) ? params.get("filter") : "all",
  sort: ["rank", "price", "change24h", "volume"].includes(params.get("sort")) ? params.get("sort") : "rank",
};
let activeView = "markets";
let selectedCoin = coins[0] || null;
let chartRange = "7";
let activeTrade = null;
let marketMeta = null;
let failedMarket = false;
let failedFx = false;
let marketWarning = null;
let fxWarning = null;

function money(value, digits = 2) {
  if (!Number.isFinite(Number(value))) return "—";
  if (currency === "PKR" && !fx) return "—";
  const converted = Number(value) * (currency === "PKR" ? number(fx.rate) : 1);
  const code = currency;
  const maximumFractionDigits = Math.abs(converted) < 1 ? 6 : digits;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: code, maximumFractionDigits, minimumFractionDigits: Math.abs(converted) < 1 ? 2 : 2 }).format(converted);
}
function compact(value) {
  if (currency === "PKR" && !fx) return "—";
  const converted = number(value) * (currency === "PKR" ? number(fx.rate) : 1);
  return new Intl.NumberFormat("en-US", { style: "currency", currency, notation: "compact", maximumFractionDigits: 2 }).format(converted);
}
function formatNumber(value, digits = 6) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(number(value));
}
function changeMarkup(value) {
  if (value == null || !Number.isFinite(Number(value))) return '<span class="neutral">—</span>';
  const up = Number(value) >= 0;
  return `<span class="${up ? "positive" : "negative"}">${up ? "↗" : "↘"} ${Math.abs(Number(value)).toFixed(2)}%</span>`;
}
function coinIcon(coin, large = false) {
  const symbol = escapeHtml((coin.symbol || "?").slice(0, 1));
  return coin.image
    ? `<img class="coin-icon ${large ? "big" : ""}" src="${escapeHtml(coin.image)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'coin-icon ${large ? "big" : ""}',textContent:'${symbol}'}))">`
    : `<span class="coin-icon ${large ? "big" : ""}">${symbol}</span>`;
}
function setBanner(message, tone = "warning") {
  const banner = $("#status-banner");
  banner.className = `status-banner ${tone}`;
  banner.innerHTML = `<span class="banner-mark">${tone === "error" ? "!" : "◷"}</span><span>${escapeHtml(message)}</span>`;
}
function hideBanner() {
  $("#status-banner").classList.add("hidden");
}
function updateBanner() {
  if (marketWarning) setBanner(marketWarning, failedMarket && !coins.length ? "error" : "warning");
  else if (fxWarning) setBanner(fxWarning, failedFx && !fx ? "error" : "warning");
  else hideBanner();
}
function syncURL() {
  const next = new URLSearchParams();
  if (state.search) next.set("q", state.search);
  if (state.filter !== "all") next.set("filter", state.filter);
  if (state.sort !== "rank") next.set("sort", state.sort);
  if (currency !== "USD") next.set("currency", currency);
  if (watchlist.length) next.set("watch", watchlist.join(","));
  const query = next.toString();
  history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
}

async function requestJSON(url) {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

async function loadMarket() {
  try {
    marketMeta = await requestJSON("/api/markets");
    coins = marketMeta.coins;
    localStorage.setItem("cryptocurrent:markets", JSON.stringify(coins));
    failedMarket = false;
    $("#provider-name").textContent = marketMeta.provider;
    $("#last-updated").textContent = `${marketMeta.stale ? "Cached" : "Updated"} · ${new Date(marketMeta.updatedAt).toLocaleTimeString()}`;
    marketWarning = marketMeta.warning
      ? `${marketMeta.warning}${marketMeta.stale ? ` Showing saved market data from ${new Date(marketMeta.updatedAt).toLocaleTimeString()}.` : ""}`
      : marketMeta.stale ? `Showing saved market data from ${new Date(marketMeta.updatedAt).toLocaleTimeString()}.` : null;
  } catch (error) {
    failedMarket = true;
    $("#provider-name").textContent = "Offline cache";
    $("#last-updated").textContent = "Offline";
    marketWarning = coins.length
      ? `${error.message} Showing the last market snapshot saved in this browser.`
      : `${error.message} No cached market snapshot is available yet.`;
  }
  updateBanner();
  if (!selectedCoin || !coins.some((coin) => coin.id === selectedCoin.id)) selectedCoin = coins[0] || null;
  $("#asset-count").textContent = coins.length ? `${coins.length} assets` : "—";
  renderMarket();
  renderDetail();
  renderPortfolio();
}

async function loadFx() {
  try {
    fx = await requestJSON("/api/fx");
    localStorage.setItem("cryptocurrent:fx", JSON.stringify(fx));
    failedFx = false;
    $("#fx-rate").textContent = `Rs ${number(fx.rate).toFixed(2)}`;
    fxWarning = fx.stale ? `${fx.warning || "FX provider unavailable"} Showing the last saved USD/PKR rate.` : null;
  } catch (error) {
    failedFx = true;
    $("#fx-rate").textContent = fx ? `Rs ${number(fx.rate).toFixed(2)} · cached` : "Unavailable";
    fxWarning = fx ? `${error.message} Using the last saved USD/PKR rate.` : `${error.message} PKR conversion is temporarily unavailable.`;
  }
  updateBanner();
  renderMarket();
  renderDetail();
  renderPortfolio();
}

function filteredCoins() {
  const term = state.search.trim().toLowerCase();
  let list = coins.filter((coin) => {
    const matchesText = !term || [coin.name, coin.symbol, coin.id].some((value) => String(value || "").toLowerCase().includes(term));
    const matchesFilter = state.filter === "all" ||
      (state.filter === "watchlist" && watchlist.includes(coin.id)) ||
      (state.filter === "gainers" && number(coin.change24h) > 0) ||
      (state.filter === "losers" && number(coin.change24h) < 0);
    return matchesText && matchesFilter;
  });
  const key = state.sort;
  list.sort((a, b) => key === "rank" ? number(a.rank || 99999) - number(b.rank || 99999) : number(b[key]) - number(a[key]));
  return list;
}

function renderSparkline(coin) {
  const values = (coin.sparkline || []).map(Number).filter(Number.isFinite);
  if (values.length < 2) return '<span class="spark-empty">—</span>';
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 100},${27 - ((value - min) / span) * 23}`).join(" ");
  const color = number(coin.change24h) >= 0 ? "#2dd4bf" : "#f06c7d";
  return `<svg class="sparkline" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="7 day trend"><polyline points="${points}" fill="none" stroke="${color}" stroke-width="2"/></svg>`;
}

function renderMarket() {
  const list = filteredCoins();
  $("#watch-count").textContent = watchlist.length;
  $("#market-rows").innerHTML = list.map((coin) => `
    <tr class="${selectedCoin?.id === coin.id ? "row-selected" : ""}" data-select-coin="${escapeHtml(coin.id)}">
      <td class="rank-col">${coin.rank ?? "—"}</td>
      <td><div class="asset-cell">${coinIcon(coin)}<div><strong>${escapeHtml(coin.name)}</strong><small>${escapeHtml(coin.symbol)} <span class="asset-tag">CRYPTO</span></small></div></div></td>
      <td class="numeric">${money(coin.price, Math.abs(number(coin.price)) < 1 ? 6 : 2)}</td>
      <td>${changeMarkup(coin.change24h)}</td>
      <td class="numeric muted">${compact(coin.marketCap)}</td>
      <td>${renderSparkline(coin)}</td>
      <td class="row-actions"><button class="star-button ${watchlist.includes(coin.id) ? "starred" : ""}" data-watch="${escapeHtml(coin.id)}" aria-label="${watchlist.includes(coin.id) ? "Remove from" : "Add to"} watchlist" title="Toggle watchlist">${watchlist.includes(coin.id) ? "★" : "☆"}</button><button class="trade-button" data-trade="buy" data-coin="${escapeHtml(coin.id)}">Buy</button></td>
    </tr>`).join("");
  $("#empty-results").classList.toggle("hidden", list.length > 0);
  if (!list.length) $("#market-rows").innerHTML = "";
  $$("#market-rows [data-select-coin]").forEach((row) => row.addEventListener("click", (event) => {
    if (event.target.closest("button")) return;
    selectedCoin = coins.find((coin) => coin.id === row.dataset.selectCoin);
    renderMarket();
    renderDetail();
  }));
  $$("#market-rows [data-watch]").forEach((button) => button.addEventListener("click", () => toggleWatch(button.dataset.watch)));
  $$("#market-rows [data-trade]").forEach((button) => button.addEventListener("click", () => openTrade("buy", button.dataset.coin)));
}

async function renderDetail() {
  if (!selectedCoin) {
    $("#detail-name").innerHTML = "Market data unavailable";
    $("#detail-price").textContent = "—";
    $("#detail-change").textContent = "Try again when a connection is available.";
    $("#chart").innerHTML = '<div class="chart-empty">Live history appears when market data is available.</div>';
    return;
  }
  const coin = selectedCoin;
  $("#detail-icon").outerHTML = coinIcon(coin, true).replace('class="coin-icon', 'id="detail-icon" class="coin-icon');
  $("#detail-name").innerHTML = `${escapeHtml(coin.name)} <small>${escapeHtml(coin.symbol)}</small>`;
  $("#detail-price").textContent = money(coin.price, Math.abs(number(coin.price)) < 1 ? 6 : 2);
  $("#detail-change").innerHTML = `${changeMarkup(coin.change24h)} <span>24h</span>`;
  $$(".range-switch button").forEach((button) => button.classList.toggle("selected", button.dataset.range === chartRange));
  const marker = coin.change24h >= 0 ? "up" : "down";
  $("#chart").innerHTML = '<div class="chart-empty">Loading live history…</div>';
  try {
    const result = await requestJSON(`/api/history?coin=${encodeURIComponent(coin.id)}&days=${chartRange}&provider=${encodeURIComponent(marketMeta?.provider || "CoinGecko")}`);
    const points = result.prices.filter((entry) => Array.isArray(entry) && Number.isFinite(Number(entry[1])));
    if (selectedCoin?.id !== coin.id) return;
    drawChart(points, marker);
    if (result.stale) setBanner(`${result.warning || "History provider unavailable"} Showing the last saved chart.`);
  } catch (error) {
    if (selectedCoin?.id !== coin.id) return;
    $("#chart").innerHTML = `<div class="chart-empty">Historical prices could not load: ${escapeHtml(error.message)}</div>`;
  }
}

function drawChart(points, direction) {
  if (points.length < 2) {
    $("#chart").innerHTML = '<div class="chart-empty">Not enough live history points to draw this chart.</div>';
    return;
  }
  const width = 1000, height = 220, pad = { top: 16, right: 6, bottom: 8, left: 6 };
  const values = points.map((point) => Number(point[1]));
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const coords = values.map((value, index) => [
    pad.left + index / (values.length - 1) * (width - pad.left - pad.right),
    height - pad.bottom - (value - min) / span * (height - pad.top - pad.bottom),
  ]);
  const polyline = coords.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const area = `${pad.left},${height} ${polyline} ${width - pad.right},${height}`;
  const color = direction === "up" ? "#2dd4bf" : "#f06c7d";
  const labels = [points[0], points[Math.floor(points.length / 2)], points.at(-1)];
  $("#chart").innerHTML = `<svg class="price-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${chartRange}-day live price chart"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity=".2"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="M0 ${height * .25}H${width} M0 ${height * .5}H${width} M0 ${height * .75}H${width}" stroke="var(--line)" stroke-dasharray="4 8"/><polygon points="${area}" fill="url(#chart-fill)"/><polyline points="${polyline}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><div class="chart-labels">${labels.map((point) => `<span>${new Date(point[0]).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: chartRange === "1" ? "numeric" : undefined })}</span>`).join("")}</div><div class="chart-range">Low ${money(min, 2)} <span>High ${money(max, 2)}</span></div>`;
}

function toggleWatch(id) {
  watchlist = watchlist.includes(id) ? watchlist.filter((item) => item !== id) : [...watchlist, id];
  localStorage.setItem("cryptocurrent:watchlist", JSON.stringify(watchlist));
  syncURL();
  renderMarket();
}

function positionMap() {
  const positions = new Map();
  for (const trade of trades) {
    const current = positions.get(trade.coinId) || { coinId: trade.coinId, name: trade.name, symbol: trade.symbol, quantity: 0, cost: 0 };
    const quantity = number(trade.quantity);
    if (trade.side === "buy") {
      current.quantity += quantity;
      current.cost += quantity * number(trade.price);
    } else {
      const average = current.quantity > 0 ? current.cost / current.quantity : 0;
      current.quantity = Math.max(0, current.quantity - quantity);
      current.cost = Math.max(0, current.cost - average * quantity);
    }
    positions.set(trade.coinId, current);
  }
  return [...positions.values()].filter((position) => position.quantity > 1e-12);
}

function renderPortfolio() {
  const positions = positionMap();
  const valued = positions.map((position) => {
    const coin = coins.find((item) => item.id === position.coinId);
    const price = number(coin?.price);
    const value = position.quantity * price;
    const average = position.quantity ? position.cost / position.quantity : 0;
    return { ...position, price, value, average, pnl: value - position.cost, pnlPct: position.cost ? (value - position.cost) / position.cost * 100 : 0 };
  });
  const total = valued.reduce((sum, position) => sum + position.value, 0);
  const pnl = valued.reduce((sum, position) => sum + position.pnl, 0);
  $("#portfolio-value").textContent = money(total);
  $("#portfolio-pnl").textContent = `${money(pnl)} (${valued.reduce((sum, position) => sum + position.cost, 0) ? (pnl / valued.reduce((sum, position) => sum + position.cost, 0) * 100).toFixed(2) : "0.00"}%)`;
  $("#portfolio-pnl").className = pnl >= 0 ? "positive-text" : "negative-text";
  $("#position-count").textContent = valued.length;
  $("#trade-count").textContent = trades.length;
  $("#holdings-rows").innerHTML = valued.map((position) => {
    const coin = coins.find((item) => item.id === position.coinId) || position;
    return `<tr><td><div class="asset-cell">${coinIcon(coin)}<div><strong>${escapeHtml(position.name)}</strong><small>${escapeHtml(position.symbol)}</small></div></div></td><td class="numeric">${formatNumber(position.quantity, 8)} ${escapeHtml(position.symbol)}</td><td class="numeric">${money(position.average, 6)}</td><td class="numeric">${money(position.value)}</td><td>${total ? (position.value / total * 100).toFixed(1) : "0.0"}%</td><td>${changeMarkup(position.pnlPct)}</td><td><button class="trade-button sell" data-sell="${escapeHtml(position.coinId)}">Sell</button></td></tr>`;
  }).join("");
  $("#empty-holdings").classList.toggle("hidden", valued.length > 0);
  $("#ledger-rows").innerHTML = [...trades].reverse().map((trade) => `<tr><td><span class="side ${trade.side}">${trade.side.toUpperCase()}</span></td><td><strong>${escapeHtml(trade.name)}</strong> <span class="muted">${escapeHtml(trade.symbol)}</span></td><td class="numeric">${formatNumber(trade.quantity, 8)}</td><td class="numeric">${money(trade.price, 6)}</td><td class="muted">${new Date(trade.createdAt).toLocaleString()}</td></tr>`).join("");
  $("#empty-ledger").classList.toggle("hidden", trades.length > 0);
  $$("[data-sell]").forEach((button) => button.addEventListener("click", () => openTrade("sell", button.dataset.sell)));
}

function openTrade(side, id) {
  const coin = coins.find((item) => item.id === id);
  if (!coin) return;
  activeTrade = { side, coin };
  $("#trade-title").textContent = `${side === "buy" ? "Buy" : "Sell"} ${coin.name}`;
  $("#trade-coin").textContent = `${coin.symbol} · current price ${money(coin.price, 6)}`;
  $("#trade-quantity").value = "";
  $("#trade-error").textContent = "";
  $("#trade-submit").textContent = `Confirm ${side}`;
  $("#trade-submit").className = `button ${side === "buy" ? "primary" : "sell-primary"}`;
  $("#trade-dialog").showModal();
}

function handleTrade(event) {
  event.preventDefault();
  if (!activeTrade) return;
  const quantity = Number($("#trade-quantity").value);
  const { side, coin } = activeTrade;
  if (!Number.isFinite(quantity) || quantity <= 0) {
    $("#trade-error").textContent = "Enter a quantity greater than zero.";
    return;
  }
  if (side === "sell") {
    const position = positionMap().find((item) => item.coinId === coin.id);
    if (!position || quantity > position.quantity + 1e-12) {
      $("#trade-error").textContent = `You can sell up to ${formatNumber(position?.quantity || 0, 8)} ${coin.symbol}.`;
      return;
    }
  }
  trades.push({ id: crypto.randomUUID(), coinId: coin.id, name: coin.name, symbol: coin.symbol, side, quantity, price: number(coin.price), createdAt: new Date().toISOString() });
  localStorage.setItem("cryptocurrent:trades", JSON.stringify(trades));
  $("#trade-dialog").close();
  renderPortfolio();
}

$("#search").value = state.search;
$("#sort").value = state.sort;
$("#search").addEventListener("input", (event) => { state.search = event.target.value; syncURL(); renderMarket(); });
$("#sort").addEventListener("change", (event) => { state.sort = event.target.value; syncURL(); renderMarket(); });
$$("[data-filter]").forEach((button) => {
  button.classList.toggle("selected", button.dataset.filter === state.filter);
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    $$("[data-filter]").forEach((item) => item.classList.toggle("selected", item === button));
    syncURL(); renderMarket();
  });
});
$$("[data-currency]").forEach((button) => {
  button.classList.toggle("selected", button.dataset.currency === currency);
  button.addEventListener("click", () => {
    currency = button.dataset.currency;
    $$("[data-currency]").forEach((item) => item.classList.toggle("selected", item === button));
    syncURL(); renderMarket(); renderDetail(); renderPortfolio();
  });
});
$$("[data-view]").forEach((button) => button.addEventListener("click", () => {
  activeView = button.dataset.view;
  $$("[data-view]").forEach((item) => item.classList.toggle("active", item === button));
  $("#markets-view").classList.toggle("hidden", activeView !== "markets");
  $("#portfolio-view").classList.toggle("hidden", activeView !== "portfolio");
}));
$$("[data-range]").forEach((button) => button.addEventListener("click", () => { chartRange = button.dataset.range; renderDetail(); }));
$("#theme-toggle").addEventListener("click", () => {
  const theme = document.body.classList.toggle("light") ? "light" : "dark";
  localStorage.setItem("cryptocurrent:theme", theme);
});
if (saved("cryptocurrent:theme", "dark") === "light") document.body.classList.add("light");
$("#trade-form").addEventListener("submit", handleTrade);
$$(".close-button").forEach((button) => button.addEventListener("click", () => $("#trade-dialog").close()));
$("#clear-ledger").addEventListener("click", () => {
  if (trades.length && confirm("Delete all paper trades and holdings from this browser?")) {
    trades = [];
    localStorage.setItem("cryptocurrent:trades", "[]");
    renderPortfolio();
  }
});
$("#year").textContent = new Date().getFullYear();

if (urlHasWatch) localStorage.setItem("cryptocurrent:watchlist", JSON.stringify(watchlist));
syncURL();
renderMarket();
renderPortfolio();
loadMarket();
loadFx();
setInterval(() => { loadMarket(); loadFx(); }, 60000);
