'use strict';

/* ============================================================
 * Carte di Famiglia — tutte le carte fedeltà sul telefono.
 * Dati salvati solo sul dispositivo (localStorage).
 * Condivisione tra familiari con link, QR o file: niente cloud.
 * ============================================================ */

const APP_VERSION = 9;
const STORE_KEY = 'carte.v1';
const OWNER_KEY = 'carte.filtro';
const TOMBSTONE_DAYS = 180;
const COLORS = [
  '#e53935', '#d81b60', '#8e24aa', '#5e35b1', '#1e88e5', '#039be5', '#00897b', '#43a047',
  '#7cb342', '#fdd835', '#fb8c00', '#f4511e', '#6d4c41', '#546e7a', '#212121',
];
const FORMATS = ['CODE128', 'EAN13', 'EAN8', 'UPC', 'CODE39', 'ITF', 'codabar', 'QR', 'NONE'];

if (window.qrcode && qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
}

const $ = (sel) => document.querySelector(sel);
const now = () => Math.floor(Date.now() / 1000);
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function uid() {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => (b % 36).toString(36)).join('');
}

function norm(s) {
  return (s || '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/* ---------------- Archivio ---------------- */

/* ---------------- Loghi automatici ----------------
 * Dal nome del negozio si ricava il sito (es. "Esselunga" -> esselunga.it)
 * e si mostra la sua icona. A Google viene inviato solo il nome del sito,
 * mai il numero della carta. Le icone restano in cache per l'uso offline. */
const KNOWN_SITES = {
  esselunga: 'esselunga.it', coop: 'coop.it', ipercoop: 'coop.it', conad: 'conad.it', carrefour: 'carrefour.it',
  lidl: 'lidl.it', eurospin: 'eurospin.it', pam: 'pampanorama.it', panorama: 'pampanorama.it', despar: 'despar.it',
  eurospar: 'despar.it', interspar: 'despar.it', bennet: 'bennet.com', iper: 'iper.it', famila: 'famila.it',
  penny: 'pennymarket.it', md: 'mdspa.it', crai: 'crai-supermercati.it', sigma: 'supersigma.com', unes: 'unes.it',
  ilgigante: 'ilgigante.net', gigante: 'ilgigante.net', tigros: 'tigros.it', basko: 'basko.it', tuodi: 'tuodi.it',
  ally: 'ally.it', aldi: 'aldi.it', decathlon: 'decathlon.it', ikea: 'ikea.com', ikeafamily: 'ikea.com',
  mediaworld: 'mediaworld.it', unieuro: 'unieuro.it', euronics: 'euronics.it', expert: 'expertonline.it',
  trony: 'trony.it', feltrinelli: 'lafeltrinelli.it', lafeltrinelli: 'lafeltrinelli.it', mondadori: 'mondadoristore.it',
  giunti: 'giuntialpunto.it', sephora: 'sephora.it', douglas: 'douglas.it', kiko: 'kikocosmetics.com',
  tigota: 'tigota.it', acquaesapone: 'acquaesapone.it', acquasapone: 'acquaesapone.it', pinalli: 'pinalli.it',
  limoni: 'limoni.it', marionnaud: 'marionnaud.it', yvesrocher: 'yves-rocher.it', bottegaverde: 'bottegaverde.it',
  lerbolario: 'erbolario.com', erbolario: 'erbolario.com', ovs: 'ovs.it', upim: 'upim.it', coin: 'coin.it',
  rinascente: 'rinascente.it', zara: 'zara.com', hm: 'hm.com', calzedonia: 'calzedonia.com',
  intimissimi: 'intimissimi.com', tezenis: 'tezenis.com', benetton: 'benetton.com', pittarosso: 'pittarosso.com',
  deichmann: 'deichmann.com', footlocker: 'footlocker.it', leroymerlin: 'leroymerlin.it', bricoman: 'bricoman.it',
  bricocenter: 'bricocenter.it', obi: 'obi-italia.it', brico: 'bricoio.it', bricoio: 'bricoio.it',
  toyscenter: 'toyscenter.it', prenatal: 'prenatal.com', arcaplanet: 'arcaplanet.it', maxizoo: 'maxizoo.it',
  isola: 'isoladeitesori.it', isoladeitesori: 'isoladeitesori.it', gamestop: 'gamestop.it', kasanova: 'kasanova.it',
  maisonsdumonde: 'maisonsdumonde.com', tiger: 'flyingtiger.com', flyingtiger: 'flyingtiger.com',
  mondoconvenienza: 'mondoconvenienza.it', cisalfa: 'cisalfasport.it', sportler: 'sportler.com',
  autogrill: 'autogrill.com', eni: 'eni.com', enilive: 'enilive.com', q8: 'q8.it', ip: 'ip.gruppoapi.com',
  esso: 'esso.it', trenitalia: 'trenitalia.com', italo: 'italotreno.com', ita: 'ita-airways.com',
  ryanair: 'ryanair.com', payback: 'payback.it', amex: 'americanexpress.com', mcdonalds: 'mcdonalds.it',
  burgerking: 'burgerking.it', lush: 'lush.com', primark: 'primark.com', terranova: 'terranovastyle.com',
  carpisa: 'carpisa.it', yamamay: 'yamamay.com', piazzaitalia: 'piazzaitalia.it', globo: 'globoshop.it',
  granmercato: 'gran-mercato.it', desigual: 'desigual.com', kiabi: 'kiabi.it', lindt: 'lindt.it', libraccio: 'libraccio.it', grancasa: 'grancasa.it',
  scarpamondo: 'scarpamondo.it', roadhouse: 'roadhouse.it', galbusera: 'galbusera.it', equi: 'equi.it',
  scarpescarpe: 'scarpescarpe.it', scarpeescarpe: 'scarpescarpe.it', stroili: 'stroilioro.com',
  stroilioro: 'stroilioro.com', auchan: 'auchan.it', chicco: 'chicco.it', caddys: 'caddys.it',
  naturasi: 'naturasi.it', eataly: 'eataly.net', esselungaacasa: 'esselunga.it', famiglia: '',
};

function siteKey(name) {
  return norm(name).replace(/&/g, 'e').replace(/[^a-z0-9]/g, '');
}

function guessSite(name) {
  const k = siteKey(name);
  if (!k) return '';
  if (KNOWN_SITES[k]) return KNOWN_SITES[k];
  const k2 = norm(name).replace(/[^a-z0-9]/g, '');
  if (KNOWN_SITES[k2]) return KNOWN_SITES[k2];
  // "Coop Alleanza 3.0", "Conad Superstore"… -> prima parola conosciuta
  const words = norm(name).replace(/\d+$/, '').split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = words.length; i > 0; i--) {
    const w = words.slice(0, i).join('');
    if (KNOWN_SITES[w]) return KNOWN_SITES[w];
  }
  const base = k.replace(/\d+$/, '');
  return base.length >= 3 ? base + '.it' : '';
}

function cleanSite(s) {
  s = String(s || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) && s.length <= 60 ? s : '';
}

const siteOf = (c) => cleanSite(c.site) || guessSite(c.name);
// logo.dev: loghi veri e nitidi. La chiave "pk_" è pubblica per natura (fatta per stare nelle app).
const LOGO_DEV_KEY = 'pk_dDsDosmQTk2DD_sErbJfKA';
const logoDevUrl = (domain) =>
  `https://img.logo.dev/${encodeURIComponent(domain)}?token=${LOGO_DEV_KEY}&size=256&format=png&retina=true&fallback=404`;
const logoUrl = (domain) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=256`;
const MIN_LOGO = 48; // sotto questa misura il logo verrebbe sgranato: meglio il colore
const logoCache = new Map(); // sito -> Promise<{ url, cors, w, bg } | null>

/** Carica un'immagine; con cors=true si possono leggere i colori. */
function loadLogoImg(url, cors) {
  return new Promise((res) => {
    const im = new Image();
    if (cors) im.crossOrigin = 'anonymous';
    if (url.includes('google.com')) im.referrerPolicy = 'no-referrer';
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = url;
  });
}

/** Legge i pixel del logo: riconosce l'icona "non trovato" di Google e il colore di sfondo. */
function inspectLogo(im) {
  const n = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(im, 0, 0, n, n);
  const d = ctx.getImageData(0, 0, n, n).data; // lancia un errore se l'immagine non è leggibile
  let opaque = 0, grey = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    opaque++;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx - mn < 18 && mx > 130 && mx < 215) grey++;
  }
  // Icona "non trovato": cerchio grigio con freccia bianca
  if (!opaque || grey / opaque > 0.45) return { missing: true };
  // Colore dei bordi: se è uniforme diventa lo sfondo della scheda
  const edge = [];
  for (let k = 0; k < n; k++) {
    for (const [x, y] of [[k, 0], [k, n - 1], [0, k], [n - 1, k], [k, 1], [k, n - 2], [1, k], [n - 2, k]]) {
      const i = (y * n + x) * 4;
      edge.push([d[i], d[i + 1], d[i + 2], d[i + 3]]);
    }
  }
  const solid = edge.filter((p) => p[3] > 200);
  if (solid.length < edge.length * 0.8) return { bg: null }; // bordi trasparenti: sfondo bianco
  const avg = [0, 1, 2].map((j) => Math.round(solid.reduce((t, p) => t + p[j], 0) / solid.length));
  const spread = solid.reduce((t, p) => t + Math.abs(p[0] - avg[0]) + Math.abs(p[1] - avg[1]) + Math.abs(p[2] - avg[2]), 0) / solid.length;
  if (spread > 40) return { bg: null };
  return { bg: '#' + avg.map((v) => v.toString(16).padStart(2, '0')).join('') };
}

function findLogo(site) {
  if (logoCache.has(site)) return logoCache.get(site);
  const p = (async () => {
    // Prima logo.dev (loghi veri), poi le icone di Google; alcuni negozi le hanno solo su www.
    const bare = site.replace(/^www\./, '');
    const urls = [logoDevUrl(bare), logoUrl(bare), logoUrl('www.' + bare)];
    for (const url of urls) {
      let im = await loadLogoImg(url, true);
      let cors = !!im;
      if (!im) im = await loadLogoImg(url, false);
      if (!im || im.naturalWidth < MIN_LOGO) continue;
      let info = { bg: null };
      if (cors) {
        try { info = inspectLogo(im); } catch { cors = false; }
      }
      if (info.missing) continue;
      return { url, cors, w: im.naturalWidth, bg: info.bg };
    }
    return null;
  })();
  logoCache.set(site, p);
  return p;
}

/**
 * Crea l'immagine del logo (nascosta finché non è pronta).
 * Quando il logo c'è, lancia l'evento "logo" con im.dataset.bg = colore di sfondo.
 */
function autoLogo(site, cls) {
  const im = new Image();
  im.className = cls;
  im.alt = '';
  im.decoding = 'async';
  im.hidden = true;
  findLogo(site).then((info) => {
    if (!info) { im.remove(); return; }
    if (info.url.includes('google.com')) im.referrerPolicy = 'no-referrer';
    if (info.cors) im.crossOrigin = 'anonymous';
    im.onload = () => {
      im.hidden = false;
      // Al massimo 2 volte la misura reale, così non si vede sgranato
      const max = Math.round((info.w * 2) / Math.min(window.devicePixelRatio || 1, 3));
      im.style.maxWidth = im.style.maxHeight = Math.max(max, 48) + 'px';
      if (info.bg) im.dataset.bg = info.bg;
      im.dispatchEvent(new Event('logo'));
    };
    im.onerror = () => im.remove();
    im.src = info.url;
  });
  return im;
}

/** Applica il colore di sfondo del logo a un elemento (scheda, riquadro). */
function applyLogoBg(el, im) {
  const bg = im.dataset.bg || '#ffffff';
  el.style.setProperty('--logo-bg', bg);
  el.classList.toggle('logo-dark', !isLight(bg));
}

let cards = loadCards();

function loadCards() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY));
    return Array.isArray(v) ? v.filter((c) => c && c.id) : [];
  } catch {
    return [];
  }
}

function saveCards() {
  const limit = now() - TOMBSTONE_DAYS * 86400;
  cards = cards.filter((c) => !c.deleted || c.updatedAt > limit);
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(cards));
  } catch {
    toast('Impossibile salvare sul telefono');
  }
}

const active = () => cards.filter((c) => !c.deleted);
const byId = (id) => cards.find((c) => c.id === id);

/* ---------------- Lista ---------------- */

let query = '';
let ownerFilter = localStorage.getItem(OWNER_KEY) || '';

function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 170;
}

function owners() {
  const set = new Map();
  for (const c of active()) {
    const o = (c.owner || '').trim();
    if (o && !set.has(norm(o))) set.set(norm(o), o);
  }
  return [...set.values()].sort((a, b) => a.localeCompare(b, 'it'));
}

function renderOwners() {
  const list = owners();
  const box = $('#owners');
  if (ownerFilter && !list.some((o) => norm(o) === norm(ownerFilter))) ownerFilter = '';
  box.hidden = list.length === 0;
  box.replaceChildren();
  for (const o of ['', ...list]) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = o || 'Tutti';
    b.setAttribute('aria-pressed', String(norm(o) === norm(ownerFilter)));
    b.onclick = () => {
      ownerFilter = o;
      try { localStorage.setItem(OWNER_KEY, o); } catch { /* ignora */ }
      render();
    };
    box.appendChild(b);
  }
  const dl = $('#ownerList');
  dl.replaceChildren(...list.map((o) => Object.assign(document.createElement('option'), { value: o })));
}

function render() {
  renderOwners();
  const q = norm(query.trim());
  const list = active()
    .filter((c) => !ownerFilter || norm(c.owner) === norm(ownerFilter) || !c.owner)
    .filter((c) => !q || norm(c.name).includes(q) || norm(c.owner).includes(q) || norm(c.note).includes(q) || norm(c.number).includes(q))
    .sort((a, b) => (b.uses || 0) - (a.uses || 0) || a.name.localeCompare(b.name, 'it'));

  const grid = $('#grid');
  grid.replaceChildren();
  for (const c of list) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'tile' + (c.img ? ' has-img' : (isLight(c.color) ? ' light-bg' : ''));
    btn.style.backgroundColor = c.color;
    if (c.img) btn.style.backgroundImage = `url("${c.img}")`;
    const name = document.createElement('span');
    name.className = 'tile-name';
    name.textContent = c.name;
    const owner = document.createElement('span');
    owner.className = 'tile-owner';
    owner.textContent = c.owner || '';
    const label = document.createElement('span');
    label.className = 'tile-label';
    label.append(name, owner);
    btn.append(label);
    if (!c.img) {
      const site = siteOf(c);
      if (site) {
        const im = autoLogo(site, 'tile-logo');
        im.addEventListener('logo', () => { btn.classList.add('has-logo'); applyLogoBg(btn, im); });
        btn.prepend(im);
      }
    }
    btn.onclick = () => showCard(c.id);
    li.appendChild(btn);
    grid.appendChild(li);
  }
  $('#empty').hidden = list.length > 0;
  if (!list.length && active().length) {
    $('#empty').querySelector('.empty-title').textContent = 'Nessun risultato';
    $('#empty').querySelector('p:last-child').textContent = 'Prova a cercare un altro nome.';
  } else {
    $('#empty').querySelector('.empty-title').textContent = 'Nessuna carta';
    $('#empty').querySelector('p:last-child').innerHTML =
      'Premi <b>+</b> per aggiungere la prima carta, oppure ricevi quelle della famiglia dal pulsante <b>Famiglia</b> in alto.';
  }
}

$('#search').addEventListener('input', (e) => { query = e.target.value; render(); });

/* ---------------- Disegno codici ---------------- */

function drawQR(canvas, text, targetPx) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 4;
  const cell = Math.max(2, Math.floor(targetPx / (n + quiet * 2)));
  const size = (n + quiet * 2) * cell;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
    }
  }
  return size;
}

/** Disegna il codice nel canvas. Ritorna false se il numero non è valido per il formato. */
function drawCode(canvas, number, format, maxCssWidth) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const target = Math.round(maxCssWidth * dpr);
  canvas.hidden = false;
  if (format === 'NONE') { canvas.hidden = true; return true; }
  try {
    if (format === 'QR') {
      const size = drawQR(canvas, number, Math.min(target, 340 * dpr));
      canvas.style.width = Math.round(size / dpr) + 'px';
      return true;
    }
    let ok = false;
    for (let w = Math.max(2, Math.round(4 * dpr)); w >= 1; w--) {
      ok = false;
      JsBarcode(canvas, number, {
        format, width: w, height: Math.round(110 * dpr), margin: Math.round(10 * dpr),
        displayValue: false, background: '#ffffff', lineColor: '#000000',
        valid: (v) => { ok = v; },
      });
      if (!ok) break;
      if (canvas.width <= target) break;
    }
    if (!ok) { canvas.hidden = true; return false; }
    canvas.style.width = Math.round(canvas.width / dpr) + 'px';
    return true;
  } catch {
    canvas.hidden = true;
    return false;
  }
}

/* ---------------- Dialog & tasto Indietro (Android) ---------------- */

let ignorePops = 0;
let pendingPush = [];

function openDialog(d) {
  if (d.open) return;
  d.showModal();
  // Se un "indietro" è ancora in corso, aggiungi la voce di cronologia dopo.
  if (ignorePops > 0) pendingPush.push(d);
  else history.pushState({ dlg: d.id }, '');
}

document.querySelectorAll('dialog').forEach((d) => {
  d.addEventListener('close', () => {
    if (d._fromPop) { d._fromPop = false; return; }
    if (pendingPush.includes(d)) { pendingPush = pendingPush.filter((x) => x !== d); return; }
    if (history.state && history.state.dlg === d.id) { ignorePops++; history.back(); }
  });
});

window.addEventListener('popstate', () => {
  if (ignorePops > 0) {
    ignorePops--;
    if (ignorePops === 0) {
      pendingPush.filter((d) => d.open).forEach((d) => history.pushState({ dlg: d.id }, ''));
      pendingPush = [];
    }
    return;
  }
  const open = [...document.querySelectorAll('dialog[open]')];
  const top = open[open.length - 1];
  if (top) { top._fromPop = true; top.close(); }
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-close]');
  if (b) b.closest('dialog').close();
});

/* ---------------- Vista carta ---------------- */

let showingId = null;
let wakeLock = null;

async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* non supportato */ }
}

function fillShow(c) {
  const badge = $('#showBadge');
  badge.style.backgroundColor = c.color;
  badge.style.color = isLight(c.color) ? '#17191c' : '#fff';
  badge.classList.toggle('has-img', !!c.img);
  badge.style.backgroundImage = c.img ? `url("${c.img}")` : '';
  badge.textContent = c.img ? '' : (c.name.trim()[0] || '?').toUpperCase();
  if (!c.img && siteOf(c)) {
    const im = autoLogo(siteOf(c), 'badge-logo');
    im.addEventListener('logo', () => {
      if (showingId === c.id) { badge.textContent = ''; badge.classList.add('auto-logo'); applyLogoBg(badge, im); badge.appendChild(im); }
    });
    badge.classList.remove('auto-logo');
  } else {
    badge.classList.remove('auto-logo');
  }
  $('#showName').textContent = c.name;
  $('#showOwner').textContent = c.owner ? 'Carta di ' + c.owner : '';
  $('#showOwner').hidden = !c.owner;
  $('#showNumber').textContent = c.number;
  $('#showNote').textContent = c.note || '';
  $('#showNote').hidden = !c.note;
  const box = $('.code-box');
  box.hidden = c.format === 'NONE';
  const width = Math.min(window.innerWidth - 68, 560);
  if (!drawCode($('#showCode'), c.number, c.format, width) && c.format !== 'NONE') {
    box.hidden = true;
  }
}

function showCard(id) {
  const c = byId(id);
  if (!c) return;
  showingId = id;
  c.uses = (c.uses || 0) + 1;
  c.lastUsed = now();
  saveCards();
  openDialog($('#dlgShow'));
  fillShow(c);
  keepAwake(true);
}

$('#dlgShow').addEventListener('close', () => { keepAwake(false); showingId = null; render(); });
$('#showEdit').onclick = () => openEditor(showingId);
$('#showShare').onclick = () => {
  const c = byId(showingId);
  if (c) shareLink([c], `Carta ${c.name}`);
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && showingId) keepAwake(true);
});

/* ---------------- Editor ---------------- */

let editingId = null;
let editColor = COLORS[4];
let editImg = '';

let logoTimer = null;
function renderLogo() {
  const p = $('#logoPreview');
  p.classList.toggle('has-img', !!editImg);
  p.style.backgroundImage = editImg ? `url("${editImg}")` : '';
  p.replaceChildren();
  p.classList.remove('auto-logo');
  $('#logoRemove').hidden = !editImg;
  const site = cleanSite(form.site.value) || guessSite(form.name.value);
  form.site.placeholder = guessSite(form.name.value) || 'es. negozio.it';
  $('#logoSearch').href = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent((form.name.value.trim() || 'negozio') + ' logo');
  if (editImg) return;
  p.textContent = 'Nessun logo';
  if (!site) return;
  const im = autoLogo(site, 'preview-logo');
  im.addEventListener('logo', () => {
    if (!editImg) { p.textContent = ''; applyLogoBg(p, im); p.classList.add('auto-logo'); p.appendChild(im); }
  });
}
function renderLogoSoon() { clearTimeout(logoTimer); logoTimer = setTimeout(renderLogo, 500); }

/** Riduce l'immagine a formato carta (~30 KB) per non appesantire il telefono. */
async function makeCardImage(file) {
  const img = await loadImage(file);
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const W = 480, H = 302;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const ratio = iw / ih;
  if (ratio > 1.25 && ratio < 2) {
    // Foto della carta: riempi tutto
    const k = Math.max(W / iw, H / ih);
    ctx.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
  } else {
    // Logo: centrato su fondo bianco
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    const k = Math.min((W * 0.86) / iw, (H * 0.8) / ih);
    ctx.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
  }
  return cv.toDataURL('image/jpeg', 0.78);
}
const form = $('#editForm');

function renderSwatches() {
  const box = $('#colorList');
  box.replaceChildren();
  box.setAttribute('role', 'radiogroup');
  for (const col of COLORS) {
    const s = document.createElement('button');
    s.type = 'button';
    s.className = 'swatch';
    s.style.background = col;
    s.setAttribute('role', 'radio');
    s.setAttribute('aria-label', 'Colore ' + col);
    s.setAttribute('aria-checked', String(col === editColor));
    s.onclick = () => { editColor = col; renderSwatches(); };
    box.appendChild(s);
  }
}

function updatePreview() {
  const number = form.number.value.trim();
  const format = form.format.value;
  const wrap = $('#editPreviewWrap');
  const err = $('#editError');
  if (!number || format === 'NONE') { wrap.hidden = true; err.hidden = true; return true; }
  const ok = drawCode($('#editPreview'), number, format, Math.min(window.innerWidth - 60, 400));
  wrap.hidden = !ok;
  err.hidden = ok;
  if (!ok) err.textContent = 'Il numero non è valido per questo tipo di codice. Controlla le cifre o scegli "Codice a barre standard".';
  return ok;
}

function openEditor(id) {
  const c = id ? byId(id) : null;
  editingId = c ? c.id : null;
  $('#editTitle').textContent = c ? 'Modifica carta' : 'Nuova carta';
  form.name.value = c ? c.name : '';
  form.number.value = c ? c.number : '';
  form.format.value = c ? c.format : 'CODE128';
  form.owner.value = c ? (c.owner || '') : (ownerFilter || '');
  form.note.value = c ? (c.note || '') : '';
  editColor = c ? c.color : COLORS[(active().length * 7 + 4) % COLORS.length];
  editImg = c ? (c.img || '') : '';
  form.site.value = c ? (c.site || '') : '';
  renderLogo();
  $('#editDelete').hidden = !c;
  $('#editScan').hidden = !!c;
  renderSwatches();
  openDialog($('#dlgEdit'));
  updatePreview();
}

form.number.addEventListener('input', updatePreview);
form.name.addEventListener('input', renderLogoSoon);
form.site.addEventListener('input', renderLogoSoon);
form.format.addEventListener('change', updatePreview);

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = form.name.value.trim();
  const number = form.number.value.trim();
  if (!name || !number) return;
  if (!updatePreview()) return;
  const data = {
    name, number,
    format: FORMATS.includes(form.format.value) ? form.format.value : 'CODE128',
    color: editColor,
    owner: form.owner.value.trim(),
    note: form.note.value.trim(),
    img: editImg || undefined,
    site: cleanSite(form.site.value) || undefined,
    updatedAt: now(),
  };
  if (editingId) {
    Object.assign(byId(editingId), data);
  } else {
    cards.push({ id: uid(), uses: 0, ...data });
  }
  saveCards();
  $('#dlgEdit').close();
  if (showingId) fillShow(byId(showingId));
  render();
  toast('Carta salvata');
});

$('#editDelete').onclick = () => {
  const c = byId(editingId);
  if (!c || !confirm(`Eliminare la carta "${c.name}"?`)) return;
  const idx = cards.indexOf(c);
  cards[idx] = { id: c.id, deleted: true, updatedAt: now() };
  saveCards();
  $('#dlgEdit').close();
  if ($('#dlgShow').open) $('#dlgShow').close();
  render();
  toast('Carta eliminata');
};

$('#editScan').onclick = () => {
  openScanner((r) => {
    if (isShareText(r.text)) { handleIncoming(r.text); return; }
    form.number.value = r.text;
    form.format.value = r.format || 'CODE128';
    if (!updatePreview()) { form.format.value = 'CODE128'; updatePreview(); }
    if (r.warn) toast(r.warn, 4000);
    if (!form.name.value) form.name.focus();
  }, 'Inquadra il codice a barre della carta');
};

$('#btnAdd').onclick = () => openEditor(null);

$('#logoFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    editImg = await makeCardImage(file);
    renderLogo();
  } catch {
    toast('Impossibile usare questa immagine');
  }
});
$('#logoRemove').onclick = () => { editImg = ''; renderLogo(); };

/* ---------------- Scanner ---------------- */

const NATIVE_MAP = {
  ean_13: 'EAN13', ean_8: 'EAN8', upc_a: 'UPC', upc_e: 'CODE128', code_128: 'CODE128',
  code_39: 'CODE39', itf: 'ITF', codabar: 'codabar', qr_code: 'QR',
};
// Numeri dell'enum BarcodeFormat di ZXing
const ZX_MAP = { 1: 'codabar', 2: 'CODE39', 4: 'CODE128', 6: 'EAN8', 7: 'EAN13', 8: 'ITF', 11: 'QR', 14: 'UPC' };
const UNSUPPORTED_WARN = 'Questo tipo di codice non si può riprodurre: verrà mostrato come codice standard. Se alla cassa non funziona, detta il numero.';

let detector = null;
let scanStream = null;
let scanning = false;
let scanHandler = null;
const scanCanvas = document.createElement('canvas');

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
}

async function getDetector() {
  if (detector) return detector;
  if ('BarcodeDetector' in window) {
    try {
      const fmts = await BarcodeDetector.getSupportedFormats();
      if (fmts && fmts.length) {
        const bd = new BarcodeDetector({ formats: fmts });
        detector = {
          native: true,
          async decode(src) {
            const r = await bd.detect(src);
            if (!r.length) return null;
            const f = NATIVE_MAP[r[0].format];
            return { text: r[0].rawValue, format: f || 'CODE128', warn: f ? '' : UNSUPPORTED_WARN };
          },
        };
        return detector;
      }
    } catch { /* passa a ZXing */ }
  }
  if (!window.ZXing) await loadScript('vendor/zxing.min.js');
  const Z = window.ZXing;
  const reader = new Z.MultiFormatReader();
  const hints = new Map();
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  reader.setHints(hints);
  detector = {
    native: false,
    async decode(canvas) {
      try {
        const lum = new Z.HTMLCanvasElementLuminanceSource(canvas);
        const res = reader.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(lum)));
        const f = ZX_MAP[res.getBarcodeFormat()];
        return { text: res.getText(), format: f || 'CODE128', warn: f ? '' : UNSUPPORTED_WARN };
      } catch {
        return null;
      }
    },
  };
  return detector;
}

function frameToCanvas(src, w, h, maxSide) {
  const k = Math.min(1, maxSide / Math.max(w, h));
  scanCanvas.width = Math.round(w * k);
  scanCanvas.height = Math.round(h * k);
  const ctx = scanCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, scanCanvas.width, scanCanvas.height);
  return scanCanvas;
}

async function openScanner(onResult, hint) {
  scanHandler = onResult;
  $('#scanHint').textContent = hint || 'Inquadra il codice';
  openDialog($('#dlgScan'));
  const video = $('#scanVideo');
  try {
    await getDetector();
  } catch {
    $('#scanHint').textContent = 'Lettore non disponibile. Scrivi il numero a mano.';
    return;
  }
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch {
    $('#scanHint').textContent = 'Fotocamera non disponibile: consenti l\'accesso, oppure usa "Da foto".';
    return;
  }
  if (!$('#dlgScan').open) { stopStream(); return; }
  video.srcObject = scanStream;
  try { await video.play(); } catch { /* autoplay */ }
  scanning = true;
  scanTick();
}

async function scanTick() {
  if (!scanning) return;
  const video = $('#scanVideo');
  if (video.readyState >= 2 && video.videoWidth) {
    try {
      const src = detector.native ? video : frameToCanvas(video, video.videoWidth, video.videoHeight, 960);
      const r = await detector.decode(src);
      if (r && r.text && scanning) { scanDone(r); return; }
    } catch { /* riprova */ }
  }
  setTimeout(scanTick, detector.native ? 120 : 200);
}

function stopStream() {
  scanning = false;
  if (scanStream) scanStream.getTracks().forEach((t) => t.stop());
  scanStream = null;
  $('#scanVideo').srcObject = null;
}

function scanDone(r) {
  if (navigator.vibrate) navigator.vibrate(60);
  const h = scanHandler;
  scanHandler = null;
  $('#dlgScan').close();
  if (h) h(r);
}

$('#dlgScan').addEventListener('close', stopStream);
$('#scanCancel').onclick = () => $('#dlgScan').close();

$('#scanFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const det = await getDetector();
    const img = await loadImage(file);
    let r = null;
    for (const side of [1600, 1000, 2400]) {
      r = await det.decode(frameToCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height, side));
      if (r) break;
    }
    if (r) scanDone(r);
    else toast('Nessun codice trovato nella foto');
  } catch {
    toast('Impossibile leggere la foto');
  }
});

function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); rej(e); };
    img.src = url;
  });
}

/* ---------------- Condivisione in famiglia ---------------- */

function b64urlEncode(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (ch) => ch.charCodeAt(0));
}

async function streamBytes(bytes, transform) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(transform));
  return new Uint8Array(await out.arrayBuffer());
}

function packCards(list) {
  return list.map((c) => (c.deleted
    ? [c.id, c.updatedAt, 1]
    : [c.id, c.updatedAt, 0, c.name, c.number, c.format, c.color, c.owner || '', c.note || '', c.site || '']));
}

function unpackCards(arr) {
  const out = [];
  for (const a of arr || []) {
    if (!Array.isArray(a) || typeof a[0] !== 'string') continue;
    if (a[2] === 1) { out.push({ id: a[0], updatedAt: +a[1] || 0, deleted: true }); continue; }
    out.push(sanitize({
      id: a[0], updatedAt: a[1], name: a[3], number: a[4], format: a[5], color: a[6], owner: a[7], note: a[8], site: a[9],
    }));
  }
  return out.filter(Boolean);
}

function sanitize(c) {
  if (!c || typeof c.id !== 'string') return null;
  if (c.deleted) return { id: c.id.slice(0, 40), deleted: true, updatedAt: +c.updatedAt || 0 };
  const name = String(c.name || '').slice(0, 40).trim();
  const number = String(c.number || '').slice(0, 200).trim();
  if (!name || !number) return null;
  return {
    id: c.id.slice(0, 40),
    updatedAt: +c.updatedAt || 0,
    name, number,
    format: FORMATS.includes(c.format) ? c.format : 'CODE128',
    color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : COLORS[4],
    owner: String(c.owner || '').slice(0, 30).trim(),
    note: String(c.note || '').slice(0, 300),
    site: cleanSite(c.site) || undefined,
    img: (typeof c.img === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(c.img) && c.img.length < 400000) ? c.img : undefined,
  };
}

async function encodeShare(list) {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, c: packCards(list) }));
  if ('CompressionStream' in window) {
    try { return 'z' + b64urlEncode(await streamBytes(bytes, new CompressionStream('deflate-raw'))); } catch { /* sotto */ }
  }
  return 'j' + b64urlEncode(bytes);
}

async function decodeShare(payload) {
  const kind = payload[0];
  let bytes = b64urlDecode(payload.slice(1));
  if (kind === 'z') {
    if (!('DecompressionStream' in window)) throw new Error('Aggiorna il browser per ricevere le carte');
    bytes = await streamBytes(bytes, new DecompressionStream('deflate-raw'));
  } else if (kind !== 'j') {
    throw new Error('Link non valido');
  }
  const data = JSON.parse(new TextDecoder().decode(bytes));
  return unpackCards(data.c);
}

function appUrl() {
  return location.origin + location.pathname;
}

async function shareUrl(list) {
  return appUrl() + '#i=' + await encodeShare(list);
}

function isShareText(text) {
  return /#i=[zj][A-Za-z0-9_-]+/.test(text || '');
}

async function shareLink(list, title) {
  const url = await shareUrl(list);
  const text = list.length === 1
    ? `Ti mando la carta ${list[0].name || ''}. Apri il link per aggiungerla:`
    : 'Ecco le nostre carte fedeltà. Apri il link per aggiungerle:';
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  await copyText(url);
  toast('Link copiato: incollalo in WhatsApp o in un messaggio');
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

$('#btnFamily').onclick = () => {
  $('#famQrBox').hidden = true;
  openDialog($('#dlgFamily'));
};

$('#famShare').onclick = () => {
  if (!active().length) { toast('Non hai ancora carte da inviare'); return; }
  shareLink(cards, 'Carte di famiglia');
};

$('#famQr').onclick = async () => {
  if (!active().length) { toast('Non hai ancora carte da inviare'); return; }
  const box = $('#famQrBox');
  if (!box.hidden) { box.hidden = true; return; }
  const url = await shareUrl(cards);
  try {
    const canvas = $('#famQrCanvas');
    drawQR(canvas, url, 900);
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch {
    toast('Troppe carte per un solo QR: usa "Invia tutte le carte"', 4000);
  }
};

$('#famScan').onclick = () => {
  openScanner((r) => {
    if (isShareText(r.text)) handleIncoming(r.text);
    else toast('Questo QR non contiene carte');
  }, 'Inquadra il QR mostrato sull\'altro telefono');
};

$('#famPaste').onclick = async () => {
  $('#pasteText').value = '';
  openDialog($('#dlgPaste'));
  try {
    const t = await navigator.clipboard.readText();
    if (isShareText(t)) $('#pasteText').value = t;
  } catch { /* l'utente incolla a mano */ }
  $('#pasteText').focus();
};

$('#pasteForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = $('#pasteText').value;
  if (!isShareText(t)) { toast('Questo non sembra un link di Carte'); return; }
  $('#dlgPaste').close();
  handleIncoming(t);
});

$('#famShareFile').onclick = () => {
  if (!active().length) { toast('Non hai ancora carte da inviare'); return; }
  exportFile('Carte di famiglia (con loghi)');
};
$('#famExport').onclick = () => exportFile('Backup carte');

async function exportFile(title) {
  const data = JSON.stringify({ app: 'carte-famiglia', v: 1, exported: new Date().toISOString(), cards: cards.map(sanitize).filter(Boolean) }, null, 1);
  const name = `carte-famiglia-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([data], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

$('#famFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const list = (Array.isArray(data) ? data : data.cards || []).map(sanitize).filter(Boolean);
    if (!list.length) throw new Error();
    $('#dlgFamily').close();
    previewImport(list, null);
  } catch {
    toast('File non valido');
  }
});

/* ---------------- Ricezione / unione ---------------- */

let pendingImport = null;

function diffImport(list) {
  const result = [];
  for (const inc of list) {
    const local = byId(inc.id);
    if (!local) {
      if (inc.deleted) { result.push({ inc, kind: 'tomb' }); continue; }
      const dup = active().find((c) => c.number === inc.number && c.format === inc.format);
      result.push({ inc, kind: dup ? 'dup' : 'new' });
    } else if (inc.updatedAt > (local.updatedAt || 0)) {
      if (inc.deleted && local.deleted) result.push({ inc, kind: 'tomb' });
      else result.push({ inc, kind: inc.deleted ? 'del' : (local.deleted ? 'new' : 'upd'), local });
    } else if (!inc.deleted && !local.deleted && inc.img && inc.img !== local.img && !local.img) {
      result.push({ inc: { ...local, img: inc.img }, kind: 'img', local });
    } else {
      result.push({ inc, kind: 'same' });
    }
  }
  return result;
}

async function handleIncoming(text) {
  const m = /#i=([zj][A-Za-z0-9_-]+)/.exec(text || '');
  if (!m) return;
  try {
    const list = await decodeShare(m[1]);
    previewImport(list, appUrl() + '#i=' + m[1]);
  } catch (e) {
    toast(e && e.message && e.message.startsWith('Aggiorna') ? e.message : 'Link non valido o incompleto', 4000);
  }
}

function previewImport(list, link) {
  const diff = diffImport(list);
  const counts = { new: 0, upd: 0, del: 0, img: 0 };
  const ul = $('#importList');
  ul.replaceChildren();
  for (const d of diff) {
    if (!(d.kind in counts)) continue;
    counts[d.kind]++;
    const c = d.kind === 'del' ? d.local : d.inc;
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = c.color || '#888';
    const name = document.createElement('span');
    name.textContent = c.name + (c.owner ? ` · ${c.owner}` : '');
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = { new: 'nuova', upd: 'aggiornata', del: 'da eliminare', img: 'logo' }[d.kind];
    li.append(dot, name, tag);
    ul.appendChild(li);
  }
  const parts = [];
  if (counts.new) parts.push(`${counts.new} ${counts.new === 1 ? 'carta nuova' : 'carte nuove'}`);
  if (counts.upd) parts.push(`${counts.upd} ${counts.upd === 1 ? 'aggiornata' : 'aggiornate'}`);
  if (counts.del) parts.push(`${counts.del} da eliminare`);
  if (counts.img) parts.push(`${counts.img} ${counts.img === 1 ? 'logo' : 'loghi'}`);
  const changes = counts.new + counts.upd + counts.del + counts.img;
  $('#importSummary').textContent = changes ? parts.join(', ') + '.' : 'Hai già tutte queste carte.';
  $('#importOk').hidden = !changes;
  pendingImport = diff;
  const iosHint = !!link && isIOS && !isStandalone();
  $('#importIosHint').hidden = !iosHint;
  $('#importCopy').onclick = async () => { await copyText(link); toast('Link copiato'); };
  openDialog($('#dlgImport'));
}

$('#importOk').onclick = () => {
  if (!pendingImport) return;
  let n = 0;
  for (const d of pendingImport) {
    if (d.kind !== 'same' && d.kind !== 'dup') {
      const local = byId(d.inc.id);
      if (local) {
        const uses = local.uses || 0;
        // Il link e il QR non portano i loghi: tieni quello già presente
        const img = d.inc.img || local.img;
        Object.keys(local).forEach((k) => delete local[k]);
        Object.assign(local, d.inc, d.inc.deleted ? {} : { uses, img });
      } else {
        cards.push(d.inc.deleted ? d.inc : { ...d.inc, uses: 0 });
      }
      if (d.kind !== 'tomb') n++;
    }
  }
  pendingImport = null;
  saveCards();
  render();
  $('#dlgImport').close();
  if ($('#dlgFamily').open) $('#dlgFamily').close();
  toast(n === 1 ? '1 carta ricevuta' : `${n} carte ricevute`);
};

/* ---------------- Toast ---------------- */

let toastTimer = null;
function toast(msg, ms = 2400) {
  const t = $('#toast');
  const dlgs = document.querySelectorAll('dialog[open]');
  const host = dlgs.length ? dlgs[dlgs.length - 1] : document.body;
  if (t.parentElement !== host) host.appendChild(t);
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------------- Avvio ---------------- */

function checkHash() {
  if (location.hash.startsWith('#i=')) {
    const text = location.href;
    history.replaceState(null, '', location.pathname + location.search);
    handleIncoming(text);
  }
}

window.addEventListener('hashchange', checkHash);
render();
checkHash();

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // Controlla gli aggiornamenti ogni volta che l'app torna in primo piano
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
  // Nuova versione installata: ricarica subito (se non stai mostrando una carta)
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    if (!document.querySelector('dialog[open]')) location.reload();
  });
}
$('#appVersion').textContent = 'Versione ' + APP_VERSION;
