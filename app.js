/* =========================================================
   China Cars — deal manager
   Storage: localStorage. Bilingual AR/FR. Pure vanilla JS.
   ========================================================= */

const STORE_KEY = "chinacars.deals.v1";
const LANG_KEY = "chinacars.lang";
const LOCK_KEY = "chinacars.lock";

/* ---------- MySQL backend (XAMPP: PHP + MySQL) ----------
   The app talks to api.php in the same folder. If Apache/MySQL
   are off (or the page is opened as a file://), it silently falls
   back to localStorage so nothing breaks. */
const API_URL = "api.php";
let dbOnline = false;
let serverAuth = false;   // true when a PHP/MySQL backend with login is reachable

/* ---------- Safe storage (never crash if localStorage is blocked) ---------- */
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
function lsRemove(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

/* ---------- Seed data (demo only — no real customer data) ---------- */
const SEED = [
  ["Client Démo 1", "KIA KX1", 10100, 1525, 234, 2800000, 2800000],
  ["Client Démo 2", "GEELY COOLRAY", 9450, 1525, 235, 2750000, 1500000],
  ["Client Démo 3", "LIFAN X3 PRO", 7900, 1525, 236, 2450000, 0],
].map((r, i) => ({
  id: "seed-" + i,
  name: r[0], car: r[1], phone: "",
  priceUSD: r[2], shipUSD: r[3], rate: r[4], sellDZD: r[5], paidDZD: r[6],
  status: "delivered", orderDate: "", arrivalDate: "",
}));

/* ---------- Statuses ---------- */
const STATUSES = [
  { key: "ordered", color: "#b9b6ad" },
  { key: "shipped", color: "#fab219" },
  { key: "arrived", color: "#3987e5" },
  { key: "delivered", color: "#0ca30c" },
];
const STATUS_ORDER = STATUSES.reduce((m, s, i) => (m[s.key] = i, m), {});
function statusOf(d) { return d.status || "delivered"; }
function statusKeyLabel(k) { return "st" + k[0].toUpperCase() + k.slice(1); }

/* ---------- Translations ---------- */
const I18N = {
  ar: {
    appTitle: "China Cars", appSub: "إدارة استيراد السيارات من الصين",
    addDeal: "إضافة صفقة", editDeal: "تعديل صفقة",
    export: "تصدير", import: "استيراد", save: "حفظ", cancel: "إلغاء",
    searchPh: "بحث بالاسم أو السيارة...",
    fAll: "الكل", fPaid: "مدفوعة", fDue: "عليها ديون",
    cName: "الاسم", cCar: "السيارة", cPhone: "رقم الهاتف", cStatus: "الحالة",
    cOrderDate: "تاريخ الطلب", cArrivalDate: "تاريخ الوصول",
    cPriceUSD: "سعر الشراء $", cShip: "الشحن $", cTotalUSD: "الإجمالي $", cRate: "الصرف",
    cBuyDZD: "سعر الشراء دج", cSellDZD: "سعر البيع دج", cPaid: "المدفوع دج",
    cRemain: "الباقي دج", cProfit: "الربح دج", cActions: "إجراءات",
    emptyMsg: "لا توجد صفقات مطابقة.",
    stDeals: "عدد الصفقات", stSales: "إجمالي المبيعات", stProfit: "الربح الصافي",
    stDebt: "ديون على الزبائن", stCars: "عدد السيارات",
    kTotalUSD: "الإجمالي بالدولار", kBuyDZD: "سعر الشراء دج",
    kSellUSD: "سعر البيع بالدولار", kRemain: "الباقي على الزبون", kProfit: "الربح",
    confirmDel: "حذف هذه الصفقة؟", edit: "تعديل", del: "حذف",
    badgePaid: "خالص", badgeDue: "دين",
    importErr: "ملف غير صالح.",
    exportExcel: "تصدير Excel للزبون",
    stmtTitle: "كشف حساب الزبون", stmtClient: "الزبون", stmtDate: "التاريخ", stmtTotal: "الإجمالي",
    stOrdered: "مطلوبة", stShipped: "قيد الشحن", stArrived: "وصلت", stDelivered: "مُسلّمة",
    navDeals: "الصفقات", navDebts: "الديون", navReports: "التقارير",
    debtTotal: "إجمالي الديون", debtClients: "زبائن عليهم ديون", noDebts: "لا توجد ديون — كل الزبائن سدّدوا.",
    repProfitByModel: "الربح حسب الموديل", repCarsByStatus: "السيارات حسب الحالة",
    repPaidVsRemain: "المدفوع مقابل الباقي", repMonthly: "الربح الشهري حسب تاريخ الوصول",
    repNoDates: "أضف «تاريخ الوصول» للصفقات لعرض الربح الشهري.", repNoData: "لا توجد بيانات كافية.",
    lockTitle: "الموقع مقفل", lockPrompt: "أدخل كلمة المرور", unlock: "فتح",
    lockWrong: "كلمة مرور خاطئة", setLock: "كلمة المرور", logout: "خروج",
    lockSetNew: "أدخل كلمة مرور جديدة (اتركها فارغة لإزالة القفل):",
    lockConfirm: "أعد إدخال كلمة المرور للتأكيد:",
    lockMismatch: "كلمتا المرور غير متطابقتين.", lockSaved: "تم حفظ كلمة المرور.",
    lockRemoved: "تمت إزالة القفل.",
  },
  fr: {
    appTitle: "China Cars", appSub: "Gestion d'importation de voitures de Chine",
    addDeal: "Ajouter une affaire", editDeal: "Modifier l'affaire",
    export: "Exporter", import: "Importer", save: "Enregistrer", cancel: "Annuler",
    searchPh: "Rechercher par nom ou voiture...",
    fAll: "Tous", fPaid: "Payées", fDue: "Impayées",
    cName: "Nom", cCar: "Voiture", cPhone: "Téléphone", cStatus: "Statut",
    cOrderDate: "Date commande", cArrivalDate: "Date arrivée",
    cPriceUSD: "Prix $", cShip: "Frais $", cTotalUSD: "Total $", cRate: "Change",
    cBuyDZD: "Prix d'achat DZD", cSellDZD: "Prix de vente DZD", cPaid: "Payé DZD",
    cRemain: "Reste DZD", cProfit: "Bénéfice DZD", cActions: "Actions",
    emptyMsg: "Aucune affaire correspondante.",
    stDeals: "Nombre d'affaires", stSales: "Total des ventes", stProfit: "Bénéfice net",
    stDebt: "Créances clients", stCars: "Nombre de voitures",
    kTotalUSD: "Total en dollars", kBuyDZD: "Prix d'achat DZD",
    kSellUSD: "Prix de vente en dollars", kRemain: "Reste à payer", kProfit: "Bénéfice",
    confirmDel: "Supprimer cette affaire ?", edit: "Modifier", del: "Supprimer",
    badgePaid: "Payé", badgeDue: "Dû",
    importErr: "Fichier invalide.",
    exportExcel: "Exporter Excel du client",
    stmtTitle: "Relevé de compte client", stmtClient: "Client", stmtDate: "Date", stmtTotal: "Total",
    stOrdered: "Commandée", stShipped: "En transit", stArrived: "Arrivée", stDelivered: "Livrée",
    navDeals: "Affaires", navDebts: "Créances", navReports: "Rapports",
    debtTotal: "Total des créances", debtClients: "clients débiteurs", noDebts: "Aucune créance — tous les clients ont payé.",
    repProfitByModel: "Bénéfice par modèle", repCarsByStatus: "Voitures par statut",
    repPaidVsRemain: "Payé vs Reste", repMonthly: "Bénéfice mensuel par date d'arrivée",
    repNoDates: "Ajoutez la « date d'arrivée » pour voir le bénéfice mensuel.", repNoData: "Données insuffisantes.",
    lockTitle: "Application verrouillée", lockPrompt: "Entrez le mot de passe", unlock: "Déverrouiller",
    lockWrong: "Mot de passe incorrect", setLock: "Mot de passe", logout: "Déconnexion",
    lockSetNew: "Nouveau mot de passe (vide pour retirer le verrou) :",
    lockConfirm: "Confirmez le mot de passe :",
    lockMismatch: "Les mots de passe ne correspondent pas.", lockSaved: "Mot de passe enregistré.",
    lockRemoved: "Verrou supprimé.",
  },
};

/* ---------- State ---------- */
let deals = load();
let lang = lsGet(LANG_KEY) || "ar";
let filter = "all";
let query = "";
let view = "deals";
let sortKey = null;
let sortDir = "desc";

/* ---------- Persistence ---------- */
function load() {
  try {
    const raw = lsGet(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return SEED.slice();
}
function save() { lsSet(STORE_KEY, JSON.stringify(deals)); }

/* ---------- MySQL sync layer ---------- */
async function apiGet() {
  const res = await fetch(API_URL, { method: "GET", cache: "no-store" });
  if (!res.ok) throw new Error("http " + res.status);
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || "api");
  return j.deals || [];
}
async function apiUpsert(rec) {
  if (!dbOnline) return;
  try {
    await fetch(API_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upsert", deal: rec }),
    });
  } catch (e) { dbOnline = false; setDbBadge(false); }
}
async function apiBulk(list) {
  if (!dbOnline) return;
  try {
    await fetch(API_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "bulk", deals: list }),
    });
  } catch (e) { dbOnline = false; setDbBadge(false); }
}
async function apiDelete(id) {
  if (!dbOnline) return;
  try {
    await fetch(API_URL + "?id=" + encodeURIComponent(id), { method: "DELETE" });
  } catch (e) { dbOnline = false; setDbBadge(false); }
}
/* ---------- Auth (server session) ---------- */
async function apiLogin(password) {
  try {
    const res = await fetch(API_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login", password }),
    });
    const j = await res.json().catch(() => ({ ok: false }));
    return res.ok && j.ok === true;
  } catch (e) { return false; }
}
async function apiLogout() {
  try {
    await fetch(API_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
  } catch (e) { /* ignore */ }
}
/* Pull from MySQL on startup. First run migrates local/seed data into the DB. */
async function syncFromDB() {
  try {
    const rows = await apiGet();
    dbOnline = true;
    if (rows.length) { deals = rows; save(); }
    else if (deals.length) { await apiBulk(deals); }
    setDbBadge(true);
    renderAll();
  } catch (e) {
    dbOnline = false;
    setDbBadge(false);
  }
}
function setDbBadge(online) {
  const el = document.getElementById("dbBadge");
  if (!el) return;
  el.classList.toggle("db-on", online);
  el.classList.toggle("db-off", !online);
  el.title = online ? "متصل بقاعدة البيانات MySQL" : "غير متصل — حفظ محلي مؤقت";
  el.textContent = online ? "● MySQL" : "● محلي";
}

/* ---------- Calculations ---------- */
function compute(d) {
  const totalUSD = num(d.priceUSD) + num(d.shipUSD);
  const rate = num(d.rate) || 1;
  const buyDZD = totalUSD * rate;
  const sellUSD = num(d.sellDZD) / rate;
  const remainDZD = num(d.sellDZD) - num(d.paidDZD);
  const profitDZD = num(d.sellDZD) - buyDZD;
  const profitUSD = sellUSD - totalUSD;
  return { totalUSD, buyDZD, sellUSD, remainDZD, profitDZD, profitUSD };
}
function num(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }

/* ---------- Formatting ---------- */
function fmtUSD(n) {
  return "US$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtDZD(n) {
  return Math.round(n).toLocaleString("fr-DZ").replace(/ | /g, " ") + " دج";
}
function fmtDZDshort(n) {
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + "M دج";
  return Math.round(n).toLocaleString("fr-DZ").replace(/ | /g, " ") + " دج";
}
function fmtDate(s) {
  if (!s) return "";
  const p = String(s).split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : s;
}
function carCount(name) {
  const m = /\*\s*(\d+)/.exec(name || "");
  return m ? parseInt(m[1], 10) : 1;
}
function baseModel(name) { return String(name || "").replace(/\*\s*\d+/, "").trim() || "—"; }

/* ---------- i18n ---------- */
function t(key) { return (I18N[lang] && I18N[lang][key]) || key; }
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.getElementById("langToggle").textContent = lang === "ar" ? "FR" : "AR";
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.getAttribute("data-i18n")); });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.getAttribute("data-i18n-ph")); });
  lsSet(LANG_KEY, lang);
}

/* ---------- Stats ---------- */
function renderStats() {
  let sales = 0, profit = 0, debt = 0, cars = 0;
  deals.forEach((d) => {
    const c = compute(d);
    sales += num(d.sellDZD); profit += c.profitDZD;
    debt += Math.max(0, c.remainDZD); cars += carCount(d.car);
  });
  document.getElementById("stats").innerHTML = `
    <div class="stat blue">
      <p class="stat-label">${t("stDeals")}</p>
      <p class="stat-value">${deals.length}</p>
      <p class="stat-sub">${cars} ${t("stCars")}</p>
    </div>
    <div class="stat">
      <p class="stat-label">${t("stSales")}</p>
      <p class="stat-value">${fmtDZDshort(sales)}</p>
    </div>
    <div class="stat green">
      <p class="stat-label">${t("stProfit")}</p>
      <p class="stat-value">${fmtDZDshort(profit)}</p>
    </div>
    <div class="stat red">
      <p class="stat-label">${t("stDebt")}</p>
      <p class="stat-value">${fmtDZDshort(debt)}</p>
    </div>`;
}

/* ---------- Deals table ---------- */
function statusPill(d) {
  const s = statusOf(d);
  return `<span class="status-pill st-${s}">${t(statusKeyLabel(s))}</span>`;
}
function datesCell(d) {
  const parts = [];
  if (d.orderDate) parts.push(`🛒 ${fmtDate(d.orderDate)}`);
  if (d.arrivalDate) parts.push(`📦 ${fmtDate(d.arrivalDate)}`);
  return parts.length ? `<span class="cell-dates">${parts.join("&nbsp;&nbsp;")}</span>` : "";
}
function sortVal(d, key) {
  const c = compute(d);
  switch (key) {
    case "name": return d.name || "";
    case "car": return d.car || "";
    case "status": return STATUS_ORDER[statusOf(d)];
    case "priceUSD": return num(d.priceUSD);
    case "shipUSD": return num(d.shipUSD);
    case "totalUSD": return c.totalUSD;
    case "rate": return num(d.rate);
    case "buyDZD": return c.buyDZD;
    case "sellDZD": return num(d.sellDZD);
    case "paidDZD": return num(d.paidDZD);
    case "remainDZD": return c.remainDZD;
    case "profitDZD": return c.profitDZD;
    default: return 0;
  }
}
function sortRows(rows) {
  if (!sortKey) return rows;
  const dir = sortDir === "asc" ? 1 : -1;
  return rows.slice().sort((a, b) => {
    const va = sortVal(a, sortKey), vb = sortVal(b, sortKey);
    if (typeof va === "string") return va.localeCompare(vb) * dir;
    return (va - vb) * dir;
  });
}
function updateSortIndicators() {
  document.querySelectorAll("#dealsTable thead th[data-sort]").forEach((th) => {
    const ind = th.querySelector(".sort-ind");
    if (ind) ind.remove();
    if (th.getAttribute("data-sort") === sortKey) {
      const s = document.createElement("span");
      s.className = "sort-ind";
      s.textContent = sortDir === "asc" ? "▲" : "▼";
      th.appendChild(s);
    }
  });
}
function renderTable() {
  const body = document.getElementById("dealsBody");
  const q = query.trim().toLowerCase();
  let rows = deals.filter((d) => {
    const c = compute(d);
    if (filter === "paid" && c.remainDZD > 0) return false;
    if (filter === "due" && c.remainDZD <= 0) return false;
    if (q && !(`${d.name} ${d.car}`.toLowerCase().includes(q))) return false;
    return true;
  });
  rows = sortRows(rows);

  document.getElementById("emptyState").hidden = rows.length > 0;
  document.getElementById("dealsTable").style.display = rows.length ? "" : "none";

  body.innerHTML = rows.map((d) => {
    const c = compute(d);
    const due = c.remainDZD > 0.5, over = c.remainDZD < -0.5;
    const remainTxt = over ? "+" + fmtDZD(-c.remainDZD) : fmtDZD(c.remainDZD);
    const badge = due
      ? `<span class="badge badge-due">${t("badgeDue")}</span>`
      : `<span class="badge badge-paid">${t("badgePaid")}</span>`;
    return `<tr>
      <td data-label="${t("cName")}"><span class="cell-name">${esc(d.name)}</span> ${badge}</td>
      <td data-label="${t("cCar")}" class="cell-car">${esc(d.car)}</td>
      <td data-label="${t("cStatus")}">${statusPill(d)}${datesCell(d)}</td>
      <td data-label="${t("cPriceUSD")}" class="num">${fmtUSD(num(d.priceUSD))}</td>
      <td data-label="${t("cShip")}" class="num">${fmtUSD(num(d.shipUSD))}</td>
      <td data-label="${t("cTotalUSD")}" class="num">${fmtUSD(c.totalUSD)}</td>
      <td data-label="${t("cRate")}" class="num">${num(d.rate)}</td>
      <td data-label="${t("cBuyDZD")}" class="num">${fmtDZD(c.buyDZD)}</td>
      <td data-label="${t("cSellDZD")}" class="num">${fmtDZD(num(d.sellDZD))}</td>
      <td data-label="${t("cPaid")}" class="num">${fmtDZD(num(d.paidDZD))}</td>
      <td data-label="${t("cRemain")}" class="num ${due ? "neg" : "pos"}">${remainTxt}</td>
      <td data-label="${t("cProfit")}" class="num ${c.profitDZD >= 0 ? "pos" : "neg"}">${fmtDZD(c.profitDZD)}</td>
      <td data-label="${t("cActions")}">
        <div class="row-actions">
          <button class="icon-btn" title="${t("exportExcel")}" data-xls="${d.id}">📄</button>
          <button class="icon-btn" title="${t("edit")}" data-edit="${d.id}">✏️</button>
          <button class="icon-btn" title="${t("del")}" data-del="${d.id}">🗑️</button>
        </div>
      </td>
    </tr>`;
  }).join("");
  updateSortIndicators();
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/* ---------- Debts view ---------- */
function renderDebts() {
  const rows = deals.map((d) => ({ d, c: compute(d) }))
    .filter((x) => x.c.remainDZD > 0.5)
    .sort((a, b) => b.c.remainDZD - a.c.remainDZD);

  const totalDebt = rows.reduce((s, x) => s + x.c.remainDZD, 0);
  const clients = new Set(rows.map((x) => x.d.name)).size;
  document.getElementById("debtBanner").innerHTML = `
    <div><div class="db-value">${fmtDZD(totalDebt)}</div><div class="db-label">${t("debtTotal")}</div></div>
    <div><div class="db-value" style="color:var(--text)">${clients}</div><div class="db-label">${t("debtClients")}</div></div>`;

  document.getElementById("debtsEmpty").hidden = rows.length > 0;
  document.getElementById("debtsTable").style.display = rows.length ? "" : "none";

  document.getElementById("debtsBody").innerHTML = rows.map(({ d, c }) => `<tr>
      <td data-label="${t("cName")}"><span class="cell-name">${esc(d.name)}</span></td>
      <td data-label="${t("cPhone")}" dir="ltr" style="text-align:start">${esc(d.phone || "—")}</td>
      <td data-label="${t("cCar")}" class="cell-car">${esc(d.car)}</td>
      <td data-label="${t("cSellDZD")}" class="num">${fmtDZD(num(d.sellDZD))}</td>
      <td data-label="${t("cPaid")}" class="num">${fmtDZD(num(d.paidDZD))}</td>
      <td data-label="${t("cRemain")}" class="num neg">${fmtDZD(c.remainDZD)}</td>
      <td data-label="${t("cActions")}">
        <div class="row-actions">
          <button class="icon-btn" title="${t("exportExcel")}" data-xls="${d.id}">📄</button>
          <button class="icon-btn" title="${t("edit")}" data-edit="${d.id}">✏️</button>
        </div>
      </td>
    </tr>`).join("");
}

/* ---------- Reports view ---------- */
function barRow(label, value, pct, color, valTxt) {
  return `<div class="bar-row">
    <div class="bar-label" title="${esc(label)}">${esc(label)}</div>
    <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${color}"></div></div>
    <div class="bar-val">${valTxt}</div>
  </div>`;
}
function reportProfitByModel() {
  const map = {};
  deals.forEach((d) => { const k = baseModel(d.car); map[k] = (map[k] || 0) + compute(d).profitDZD; });
  const arr = Object.entries(map).sort((a, b) => b[1] - a[1]);
  if (!arr.length) return `<p class="report-note">${t("repNoData")}</p>`;
  const max = Math.max(...arr.map(([, v]) => Math.abs(v))) || 1;
  return `<div class="bars">${arr.map(([k, v]) =>
    barRow(k, v, Math.abs(v) / max * 100, v >= 0 ? "var(--green)" : "var(--red)", fmtDZDshort(v))
  ).join("")}</div>`;
}
function reportCarsByStatus() {
  const counts = {};
  deals.forEach((d) => { const s = statusOf(d); counts[s] = (counts[s] || 0) + carCount(d.car); });
  const max = Math.max(...STATUSES.map((s) => counts[s.key] || 0)) || 1;
  return `<div class="bars">${STATUSES.map((s) =>
    barRow(t(statusKeyLabel(s.key)), counts[s.key] || 0, (counts[s.key] || 0) / max * 100, s.color, String(counts[s.key] || 0))
  ).join("")}</div>`;
}
function reportPaidVsRemain() {
  let paid = 0, remain = 0;
  deals.forEach((d) => { const c = compute(d); paid += num(d.paidDZD); remain += Math.max(0, c.remainDZD); });
  const total = paid + remain || 1;
  const pPaid = paid / total * 100, pRem = remain / total * 100;
  return `<div class="progress-wrap">
    <div class="progress-bar">
      <span style="width:${pPaid}%;background:var(--green)"></span>
      <span style="width:${pRem}%;background:var(--red)"></span>
    </div>
    <div class="progress-legend">
      <div class="legend-item"><span class="legend-dot" style="background:var(--green)"></span>${t("cPaid")}: <b>${fmtDZDshort(paid)}</b></div>
      <div class="legend-item"><span class="legend-dot" style="background:var(--red)"></span>${t("cRemain")}: <b>${fmtDZDshort(remain)}</b></div>
    </div>
  </div>`;
}
function reportMonthly() {
  const map = {};
  deals.forEach((d) => {
    const key = (d.arrivalDate || d.orderDate || "").slice(0, 7);
    if (!key) return;
    map[key] = (map[key] || 0) + compute(d).profitDZD;
  });
  const arr = Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
  if (!arr.length) return `<p class="report-note">${t("repNoDates")}</p>`;
  const max = Math.max(...arr.map(([, v]) => Math.abs(v))) || 1;
  return `<div class="bars">${arr.map(([k, v]) => {
    const p = k.split("-");
    return barRow(`${p[1]}/${p[0]}`, v, Math.abs(v) / max * 100, v >= 0 ? "var(--green)" : "var(--red)", fmtDZDshort(v));
  }).join("")}</div>`;
}
function renderReports() {
  const cards = [
    ["repProfitByModel", reportProfitByModel()],
    ["repPaidVsRemain", reportPaidVsRemain()],
    ["repCarsByStatus", reportCarsByStatus()],
    ["repMonthly", reportMonthly()],
  ];
  document.getElementById("reportsGrid").innerHTML = cards.map(
    ([title, content]) => `<div class="report-card"><h3>${t(title)}</h3>${content}</div>`
  ).join("");
}

/* ---------- Render dispatch ---------- */
function renderAll() {
  renderStats();
  if (view === "deals") renderTable();
  else if (view === "debts") renderDebts();
  else renderReports();
}

/* ---------- Modal ---------- */
const modal = document.getElementById("modal");
const form = document.getElementById("dealForm");

function openModal(id) {
  form.reset();
  const d = id ? deals.find((x) => x.id === id) : null;
  document.getElementById("modalTitle").textContent = d ? t("editDeal") : t("addDeal");
  document.getElementById("f_id").value = d ? d.id : "";
  if (d) {
    f("name").value = d.name; f("car").value = d.car; f("phone").value = d.phone || "";
    f("status").value = statusOf(d); f("orderDate").value = d.orderDate || ""; f("arrivalDate").value = d.arrivalDate || "";
    f("priceUSD").value = d.priceUSD; f("shipUSD").value = d.shipUSD;
    f("rate").value = d.rate; f("sellDZD").value = d.sellDZD; f("paidDZD").value = d.paidDZD;
  }
  updateCalc();
  modal.hidden = false;
}
function closeModal() { modal.hidden = true; }
function f(name) { return document.getElementById("f_" + name); }

function currentFormDeal() {
  return {
    priceUSD: f("priceUSD").value, shipUSD: f("shipUSD").value,
    rate: f("rate").value, sellDZD: f("sellDZD").value, paidDZD: f("paidDZD").value,
  };
}
function updateCalc() {
  const c = compute(currentFormDeal());
  const rows = [
    [t("kTotalUSD"), fmtUSD(c.totalUSD)],
    [t("kBuyDZD"), fmtDZD(c.buyDZD)],
    [t("kSellUSD"), fmtUSD(c.sellUSD)],
    [t("kRemain"), fmtDZD(c.remainDZD), c.remainDZD > 0 ? "neg" : "pos"],
    [t("kProfit"), fmtDZD(c.profitDZD), c.profitDZD >= 0 ? "pos" : "neg"],
  ];
  document.getElementById("calcPreview").innerHTML = rows.map(
    ([k, v, cls]) => `<div class="calc-item"><span>${k}</span><b class="${cls || ""}">${v}</b></div>`
  ).join("");
}

/* ---------- Events: modal & form ---------- */
document.getElementById("addBtn").addEventListener("click", () => openModal(null));
document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelBtn").addEventListener("click", closeModal);
modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
["priceUSD", "shipUSD", "rate", "sellDZD", "paidDZD"].forEach((k) => f(k).addEventListener("input", updateCalc));

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("f_id").value;
  const rec = {
    id: id || ("d-" + Date.now()),
    name: f("name").value.trim(), phone: f("phone").value.trim(), car: f("car").value.trim(),
    status: f("status").value, orderDate: f("orderDate").value, arrivalDate: f("arrivalDate").value,
    priceUSD: num(f("priceUSD").value), shipUSD: num(f("shipUSD").value), rate: num(f("rate").value),
    sellDZD: num(f("sellDZD").value), paidDZD: num(f("paidDZD").value),
  };
  if (id) deals[deals.findIndex((x) => x.id === id)] = rec;
  else deals.unshift(rec);
  save(); apiUpsert(rec); renderAll(); closeModal();
});

/* ---------- Events: row actions (shared across tables) ---------- */
function onRowClick(e) {
  const ed = e.target.closest("[data-edit]");
  const dl = e.target.closest("[data-del]");
  const xl = e.target.closest("[data-xls]");
  if (ed) openModal(ed.getAttribute("data-edit"));
  if (xl) { const d = deals.find((x) => x.id === xl.getAttribute("data-xls")); if (d) exportClientExcel(d.name); }
  if (dl && confirm(t("confirmDel"))) {
    const delId = dl.getAttribute("data-del");
    deals = deals.filter((x) => x.id !== delId);
    save(); apiDelete(delId); renderAll();
  }
}
document.getElementById("dealsBody").addEventListener("click", onRowClick);
document.getElementById("debtsBody").addEventListener("click", onRowClick);

/* ---------- Events: search / filter / sort ---------- */
document.getElementById("search").addEventListener("input", (e) => { query = e.target.value; renderTable(); });
document.querySelectorAll(".chip").forEach((chip) =>
  chip.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach((c) => c.classList.remove("chip-active"));
    chip.classList.add("chip-active");
    filter = chip.getAttribute("data-filter"); renderTable();
  }));
document.querySelectorAll("#dealsTable thead th[data-sort]").forEach((th) =>
  th.addEventListener("click", () => {
    const key = th.getAttribute("data-sort");
    if (sortKey === key) sortDir = sortDir === "asc" ? "desc" : "asc";
    else { sortKey = key; sortDir = "desc"; }
    renderTable();
  }));

/* ---------- Events: tabs ---------- */
document.querySelectorAll(".tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((x) => x.classList.remove("tab-active"));
    tab.classList.add("tab-active");
    view = tab.getAttribute("data-view");
    document.getElementById("view-deals").hidden = view !== "deals";
    document.getElementById("view-debts").hidden = view !== "debts";
    document.getElementById("view-reports").hidden = view !== "reports";
    renderAll();
  }));

/* ---------- Events: language ---------- */
document.getElementById("langToggle").addEventListener("click", () => {
  lang = lang === "ar" ? "fr" : "ar";
  applyLang(); renderAll();
  if (!modal.hidden) updateCalc();
});

/* ---------- Per-client Excel statement ---------- */
function exportClientExcel(name) {
  const rows = deals.filter((d) => d.name === name);
  if (!rows.length) return;
  const cols = ["cCar", "cPriceUSD", "cShip", "cTotalUSD", "cRate", "cBuyDZD", "cSellDZD", "cPaid", "cRemain", "cProfit"];
  const head = cols.map((k) => `<th style="${THS}">${esc(t(k))}</th>`).join("");

  let sPrice = 0, sShip = 0, sTotal = 0, sBuy = 0, sSell = 0, sPaid = 0, sRemain = 0, sProfit = 0;
  const body = rows.map((d) => {
    const c = compute(d);
    sPrice += num(d.priceUSD); sShip += num(d.shipUSD); sTotal += c.totalUSD;
    sBuy += c.buyDZD; sSell += num(d.sellDZD); sPaid += num(d.paidDZD);
    sRemain += c.remainDZD; sProfit += c.profitDZD;
    return `<tr>
      <td style="${TDS}">${esc(d.car)}</td>
      <td style="${TDN}">${money(num(d.priceUSD))}</td>
      <td style="${TDN}">${money(num(d.shipUSD))}</td>
      <td style="${TDN}">${money(c.totalUSD)}</td>
      <td style="${TDN}">${num(d.rate)}</td>
      <td style="${TDN}">${Math.round(c.buyDZD)}</td>
      <td style="${TDN}">${Math.round(num(d.sellDZD))}</td>
      <td style="${TDN}">${Math.round(num(d.paidDZD))}</td>
      <td style="${TDN}">${Math.round(c.remainDZD)}</td>
      <td style="${TDN}">${Math.round(c.profitDZD)}</td>
    </tr>`;
  }).join("");

  const totalRow = `<tr style="font-weight:bold;background:#fff3d6">
    <td style="${TDS}">${esc(t("stmtTotal"))}</td>
    <td style="${TDN}">${money(sPrice)}</td><td style="${TDN}">${money(sShip)}</td>
    <td style="${TDN}">${money(sTotal)}</td><td style="${TDN}"></td>
    <td style="${TDN}">${Math.round(sBuy)}</td><td style="${TDN}">${Math.round(sSell)}</td>
    <td style="${TDN}">${Math.round(sPaid)}</td><td style="${TDN}">${Math.round(sRemain)}</td>
    <td style="${TDN}">${Math.round(sProfit)}</td>
  </tr>`;

  const dir = lang === "ar" ? "rtl" : "ltr";
  const date = new Date().toLocaleDateString(lang === "ar" ? "ar-DZ" : "fr-DZ");
  const phone = (rows.find((d) => d.phone && String(d.phone).trim()) || {}).phone || "";
  const phonePart = phone ? ` &nbsp;&nbsp; <b>${esc(t("cPhone"))}:</b> <span dir="ltr">${esc(phone)}</span>` : "";
  const html =
    `﻿<html><head><meta charset="utf-8"></head>` +
    `<body dir="${dir}" style="font-family:Calibri,Arial,sans-serif">` +
    `<h2 style="color:#c22821">${esc(t("stmtTitle"))}</h2>` +
    `<p><b>${esc(t("stmtClient"))}:</b> ${esc(name)}${phonePart} &nbsp;&nbsp; <b>${esc(t("stmtDate"))}:</b> ${esc(date)}</p>` +
    `<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse">` +
    `<thead><tr>${head}</tr></thead><tbody>${body}${totalRow}</tbody></table></body></html>`;
  downloadFile(html, safeName(name) + ".xls", "application/vnd.ms-excel");
}
const THS = "background:#c22821;color:#fff;border:1px solid #999;text-align:center;white-space:nowrap";
const TDS = "border:1px solid #ccc;text-align:start";
const TDN = "border:1px solid #ccc;text-align:end;mso-number-format:'0'";
function money(n) { return n.toFixed(2); }
function safeName(s) { return String(s).replace(/[\\/:*?"<>|]+/g, "").trim().replace(/\s+/g, "_") || "client"; }
function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

/* ---------- JSON backup export / import ---------- */
document.getElementById("exportBtn").addEventListener("click", () =>
  downloadFile(JSON.stringify(deals, null, 2), "chinacars-backup.json", "application/json"));
document.getElementById("importBtn").addEventListener("click", () => document.getElementById("importFile").click());
document.getElementById("importFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data)) throw new Error("bad");
      deals = data; save(); apiBulk(deals); renderAll();
    } catch (err) { alert(t("importErr")); }
  };
  reader.readAsText(file); e.target.value = "";
});

/* ---------- Password lock ---------- */
function hashStr(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
function getLockHash() { return lsGet(LOCK_KEY); }
const lockScreen = document.getElementById("lockScreen");
const appEl = document.getElementById("app");

function showLock() { lockScreen.hidden = false; appEl.hidden = true; document.getElementById("lockInput").focus(); }
function unlockApp() {
  lockScreen.hidden = true; appEl.hidden = false;
  renderAll();
  syncFromDB();
}
async function tryUnlock() {
  const val = document.getElementById("lockInput").value;
  const ok = serverAuth ? await apiLogin(val) : (hashStr(val) === getLockHash());
  if (ok) { document.getElementById("lockError").hidden = true; unlockApp(); }
  else {
    const err = document.getElementById("lockError"); err.hidden = false;
    const box = document.querySelector(".lock-box");
    box.classList.remove("lock-shake"); void box.offsetWidth; box.classList.add("lock-shake");
  }
}
/* Turn the header's lock button into a "logout" button in server mode. */
function markLogout() {
  const b = document.getElementById("lockBtn");
  b.dataset.i18n = "logout";
  b.textContent = t("logout");
}
document.getElementById("unlockBtn").addEventListener("click", tryUnlock);
document.getElementById("lockInput").addEventListener("keydown", (e) => { if (e.key === "Enter") tryUnlock(); });
document.getElementById("lockToggle").addEventListener("click", () => {
  const inp = document.getElementById("lockInput");
  const show = inp.type === "password";
  inp.type = show ? "text" : "password";
  document.getElementById("lockToggle").textContent = show ? "🙈" : "👁️";
  inp.focus();
});

document.getElementById("lockBtn").addEventListener("click", () => {
  if (serverAuth) { apiLogout().then(() => location.reload()); return; }
  const pw = prompt(t("lockSetNew"));
  if (pw === null) return;
  if (pw === "") { lsRemove(LOCK_KEY); alert(t("lockRemoved")); return; }
  const c = prompt(t("lockConfirm"));
  if (c === null) return;
  if (pw !== c) { alert(t("lockMismatch")); return; }
  lsSet(LOCK_KEY, hashStr(pw));
  alert(t("lockSaved"));
});

/* ---------- Init ----------
   Detects the backend: if api.php answers, use real server login.
   401  -> show the login page.
   200 + JSON -> already logged in (session cookie), open the app.
   anything else (no PHP / opened as file://) -> local dev mode. */
async function boot() {
  applyLang();
  try {
    const res = await fetch(API_URL, { cache: "no-store" });
    if (res.status === 401) { serverAuth = true; setDbBadge(false); markLogout(); showLock(); return; }
    if (res.ok) {
      const j = await res.json();               // throws if api.php isn't executed (raw PHP)
      if (j && j.ok) {
        serverAuth = true; dbOnline = true;
        deals = j.deals || []; save();
        setDbBadge(true); markLogout();
        lockScreen.hidden = true; appEl.hidden = false; renderAll();
        return;
      }
    }
    throw new Error("no-backend");
  } catch (e) {
    serverAuth = false;                          // local dev fallback (localStorage)
    setDbBadge(false);
    if (getLockHash()) showLock(); else unlockApp();
  }
}
boot();
