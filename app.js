'use strict';
const KEY = 'mescourses_v1';
const RAYONS = ['Fruits & légumes', 'Boucherie / Poisson', 'Crèmerie', 'Boulangerie', 'Épicerie', 'Surgelés', 'Animalerie', 'Autre'];
const RAYON_TYPES = {
  'Fruits & légumes': ['greengrocer', 'supermarket', 'convenience'],
  'Boucherie / Poisson': ['butcher', 'seafood', 'supermarket'],
  'Crèmerie': ['supermarket', 'convenience', 'farm'],
  'Boulangerie': ['bakery', 'supermarket'],
  'Épicerie': ['supermarket', 'convenience'],
  'Surgelés': ['supermarket'],
  'Animalerie': ['pet', 'supermarket'],
  'Autre': ['supermarket', 'convenience']
};
const TYPE_LABEL = { supermarket: 'Supermarché', convenience: 'Supérette', butcher: 'Boucherie', bakery: 'Boulangerie', greengrocer: 'Primeur', seafood: 'Poissonnerie', pet: 'Animalerie', deli: 'Épicerie fine', farm: 'Ferme' };
const UNITES = ['g', 'ml', 'pièce', 'tranche', 'gousse', 'kg', 'sachet', ''];
const TITRES = { plats: 'Plats', stock: 'Mon stock', courses: 'Courses', chats: 'Les chats', magasins: 'Magasins' };

const defaut = () => ({
  stock: [], plan: [], manuels: [], pris: {},
  chats: [{ nom: 'Croquettes', qte: 0, unite: 'g', parJour: 120 }, { nom: 'Pâtée', qte: 0, unite: 'sachet', parJour: 2 }, { nom: 'Litière', qte: 0, unite: 'kg', parJour: 0.3 }],
  journal: []
});
function charger() { try { return Object.assign(defaut(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return defaut(); } }
let S = charger();
const sauver = () => localStorage.setItem(KEY, JSON.stringify(S));

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/s$/, '');
const arrondi = n => Math.round(n * 10) / 10;
const fmt = (q, u) => (q == null ? '' : arrondi(q) + (u ? ' ' + u : ''));
const estBase = nom => BASE.includes(norm(nom));
const trouveStock = nom => S.stock.find(i => norm(i.nom) === norm(nom));

// Quantite disponible pour un ingredient : Infinity si le stock existe mais sans quantite comparable
function dispo(ing) {
  const it = trouveStock(ing[0]);
  if (!it) return 0;
  if (it.qte == null || it.unite !== ing[2]) return Infinity;
  return it.qte;
}
function couverture(r) {
  const manque = [];
  for (const ing of r.ing) {
    if (estBase(ing[0])) continue;
    const m = ing[1] - dispo(ing);
    if (m > 0) manque.push([ing[0], m, ing[2], ing[3]]);
  }
  return manque;
}
function ajouterStock(nom, qte, unite) {
  const it = S.stock.find(i => norm(i.nom) === norm(nom) && (i.unite || '') === (unite || ''));
  if (it) { it.qte = qte == null || it.qte == null ? it.qte ?? qte : arrondi(it.qte + qte); }
  else S.stock.push({ nom, qte, unite: unite || '' });
}

// ---- Courses : plats au menu + chats + ajouts manuels, moins le stock
function calculCourses() {
  const m = new Map();
  const add = (nom, q, u, rayon, extra) => {
    const key = norm(nom) + '|' + (u || '');
    const e = m.get(key) || { key, nom, q: 0, u: u || '', rayon, ...extra };
    e.q += q; m.set(key, e);
  };
  for (const id of S.plan) {
    const r = RECETTES.find(x => x.id === id); if (!r) continue;
    for (const ing of r.ing) if (!estBase(ing[0])) add(ing[0], ing[1], ing[2], ing[3], { type: 'recette' });
  }
  const liste = [];
  for (const e of m.values()) {
    const it = trouveStock(e.nom);
    let reste = e.q;
    if (it && (it.qte == null || it.unite === e.u)) reste = it.qte == null ? 0 : e.q - it.qte;
    if (reste > 0) liste.push({ ...e, q: reste });
  }
  for (const c of S.chats) {
    if (c.parJour > 0 && c.qte / c.parJour < 7) {
      liste.push({ key: 'chat|' + norm(c.nom), nom: c.nom, q: Math.max(1, arrondi(c.parJour * 14 - c.qte)), u: c.unite, rayon: 'Animalerie', type: 'chat' });
    }
  }
  for (const x of S.manuels) liste.push({ key: 'man|' + x.id, nom: x.nom, q: null, u: '', rayon: x.rayon, type: 'manuel', id: x.id });
  return liste;
}

// ---- Vues
const VUES = {
  plats() {
    const rs = RECETTES.map(r => ({ r, m: couverture(r) })).sort((a, b) => a.m.length - b.m.length || a.r.nom.localeCompare(b.r.nom));
    return `<input id="q" type="search" placeholder="Chercher un plat ou un ingrédient">` + rs.map(({ r, m }) => {
      const au = S.plan.includes(r.id);
      const statut = m.length === 0 ? '<span class="ok">Tout est là</span>' : `<span class="ko">Il manque : ${esc(m.map(x => x[0]).join(', '))}</span>`;
      const lis = r.ing.map(i => `<li class="${estBase(i[0]) || dispo(i) >= i[1] ? 'ok' : 'ko'}">${esc(i[0])} : ${fmt(i[1], i[2])}</li>`).join('');
      return `<article class="carte" data-nom="${esc(norm(r.nom + ' ' + r.ing.map(i => i[0]).join(' ')))}">
        <h3>${esc(r.nom)}</h3><p class="meta">${r.temps} min · ${statut}</p>
        <details><summary>Ingrédients</summary><ul>${lis}</ul></details>
        <div class="btns"><button data-a="menu" data-id="${r.id}" class="${au ? 'on' : ''}">${au ? 'Au menu (retirer)' : 'Ajouter au menu'}</button>
        <button data-a="mange" data-id="${r.id}">Mangé</button></div></article>`;
    }).join('');
  },
  stock() {
    const opts = UNITES.map(u => `<option value="${u}">${u || '(sans unité)'}</option>`).join('');
    const l = [...S.stock].sort((a, b) => a.nom.localeCompare(b.nom)).map((it, i) => {
      const idx = S.stock.indexOf(it);
      return `<li><span class="nom">${esc(it.nom)}</span>
        <input type="number" step="any" min="0" value="${it.qte ?? ''}" data-a="qte-stock" data-i="${idx}" placeholder="?"> <small>${esc(it.unite)}</small>
        <button data-a="suppr-stock" data-i="${idx}" aria-label="Supprimer">×</button></li>`;
    }).join('');
    return `<form data-a="ajout-stock" class="form"><input name="nom" placeholder="Ingrédient" required list="ings">
      <input name="qte" type="number" step="any" min="0" placeholder="Qté"><select name="unite">${opts}</select><button>Ajouter</button></form>
      <datalist id="ings">${[...new Set(RECETTES.flatMap(r => r.ing.map(i => i[0])))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <ul class="liste">${l || '<li class="vide">Stock vide : ajoute ce que tu as chez toi.</li>'}</ul>
      <div class="btns"><button data-a="export">Exporter mes données</button><button data-a="import">Importer</button></div>
      <input id="fichier" type="file" accept="application/json" hidden>`;
  },
  courses() {
    const liste = calculCourses();
    const parRayon = RAYONS.map(r => [r, liste.filter(x => x.rayon === r)]).filter(x => x[1].length);
    const html = parRayon.map(([r, xs]) => `<h3>${esc(r)}</h3><ul class="liste">` + xs.map(x =>
      `<li><label><input type="checkbox" data-a="pris" data-k="${esc(x.key)}" ${S.pris[x.key] ? 'checked' : ''}> <span class="${S.pris[x.key] ? 'barre' : ''}">${esc(x.nom)}</span>
      <small>${esc(fmt(x.q, x.u))}</small></label>${x.type === 'manuel' ? `<button data-a="suppr-manuel" data-id="${x.id}">×</button>` : ''}</li>`).join('') + '</ul>').join('');
    const opts = RAYONS.map(r => `<option>${esc(r)}</option>`).join('');
    return `<form data-a="ajout-manuel" class="form"><input name="nom" placeholder="Autre article" required><select name="rayon">${opts}</select><button>Ajouter</button></form>
      ${html || '<p class="vide">Rien à acheter. Ajoute des plats au menu.</p>'}
      <div class="btns"><button data-a="rentrer">Courses faites (cochés vers le stock)</button></div>`;
  },
  chats() {
    const l = S.chats.map((c, i) => {
      const j = c.parJour > 0 ? c.qte / c.parJour : null;
      const cl = j == null ? '' : j < 3 ? 'ko' : j < 7 ? 'moy' : 'ok';
      return `<li class="chat"><span class="nom">${esc(c.nom)}</span>
        <label>Reste <input type="number" step="any" min="0" value="${c.qte}" data-a="chat-qte" data-i="${i}"> ${esc(c.unite)}</label>
        <label>Par jour <input type="number" step="any" min="0" value="${c.parJour}" data-a="chat-jour" data-i="${i}"></label>
        <span class="${cl}">${j == null ? '' : arrondi(j) + ' jours'}</span><button data-a="suppr-chat" data-i="${i}">×</button></li>`;
    }).join('');
    return `<p class="meta">Quand il reste moins de 7 jours, l'article passe dans tes courses (rayon Animalerie, de quoi tenir 14 jours). Règle la consommation pour tes deux chats.</p>
      <ul class="liste">${l}</ul>
      <form data-a="ajout-chat" class="form"><input name="nom" placeholder="Article (ex. friandises)" required><input name="unite" placeholder="Unité" size="6"><button>Ajouter</button></form>`;
  },
  magasins() {
    const rayons = [...new Set(calculCourses().map(x => x.rayon))];
    return `<p class="meta">Les magasins viennent d'OpenStreetMap. Ta position est envoyée au service Overpass uniquement quand tu appuies sur le bouton. Je ne sais pas ce qu'ils ont en rayon, seulement leur type.</p>
      <div class="btns"><button data-a="geo">Chercher autour de moi (1,2 km)</button></div>
      <div id="geo-res">${rayons.length ? '' : '<p class="vide">Ta liste de courses est vide.</p>'}</div>`;
  }
};
let vue = 'plats';
function rendre() {
  $('#titre').textContent = TITRES[vue];
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === vue));
  $('#vue').innerHTML = VUES[vue]();
}

// ---- Toast + annulation
let snap = null;
function toast(msg, annulable) {
  const t = $('#toast');
  t.innerHTML = esc(msg) + (annulable ? ' <button data-a="undo">Annuler</button>' : '');
  t.className = 'vu'; clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 8000);
}
const avant = () => { snap = JSON.stringify(S); };

// ---- Actions
const ACTIONS = {
  menu(el) { const id = el.dataset.id; S.plan = S.plan.includes(id) ? S.plan.filter(x => x !== id) : [...S.plan, id]; sauver(); rendre(); },
  mange(el) {
    const r = RECETTES.find(x => x.id === el.dataset.id); avant();
    for (const ing of r.ing) {
      if (estBase(ing[0])) continue;
      const it = trouveStock(ing[0]);
      if (it && it.qte != null && it.unite === ing[2]) { it.qte = arrondi(it.qte - ing[1]); if (it.qte <= 0) S.stock.splice(S.stock.indexOf(it), 1); }
    }
    S.plan = S.plan.filter(x => x !== r.id); S.journal.push({ id: r.id, date: new Date().toISOString().slice(0, 10) });
    sauver(); rendre(); toast('Stock mis à jour : ' + r.nom, true);
  },
  undo() { if (snap) { S = Object.assign(defaut(), JSON.parse(snap)); snap = null; sauver(); rendre(); toast('Annulé'); } },
  'qte-stock'(el) { const v = el.value === '' ? null : parseFloat(el.value); const it = S.stock[el.dataset.i]; it.qte = v; if (v === 0) S.stock.splice(el.dataset.i, 1); sauver(); },
  'suppr-stock'(el) { S.stock.splice(el.dataset.i, 1); sauver(); rendre(); },
  pris(el) { S.pris[el.dataset.k] = el.checked; sauver(); rendre(); },
  'suppr-manuel'(el) { S.manuels = S.manuels.filter(x => x.id !== el.dataset.id); sauver(); rendre(); },
  rentrer() {
    avant(); let n = 0;
    for (const x of calculCourses()) {
      if (!S.pris[x.key]) continue; n++;
      if (x.type === 'recette') ajouterStock(x.nom, x.q, x.u);
      else if (x.type === 'chat') { const c = S.chats.find(c => 'chat|' + norm(c.nom) === x.key); if (c) c.qte = arrondi(c.qte + x.q); }
      else if (x.type === 'manuel') S.manuels = S.manuels.filter(m => m.id !== x.id);
      delete S.pris[x.key];
    }
    sauver(); rendre(); toast(n + ' article(s) rangé(s)', n > 0);
  },
  'chat-qte'(el) { S.chats[el.dataset.i].qte = parseFloat(el.value) || 0; sauver(); },
  'chat-jour'(el) { S.chats[el.dataset.i].parJour = parseFloat(el.value) || 0; sauver(); },
  'suppr-chat'(el) { S.chats.splice(el.dataset.i, 1); sauver(); rendre(); },
  export() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }));
    a.download = 'mescourses-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  },
  import() { $('#fichier').click(); },
  geo() {
    const res = $('#geo-res'); res.innerHTML = '<p>Position en cours…</p>';
    if (!navigator.geolocation) { res.innerHTML = '<p class="ko">Géolocalisation indisponible (il faut https ou localhost).</p>'; return; }
    navigator.geolocation.getCurrentPosition(p => chercherMagasins(p.coords.latitude, p.coords.longitude),
      e => { res.innerHTML = `<p class="ko">Position refusée ou indisponible (${esc(e.message)}).</p>`; }, { timeout: 15000 });
  }
};
const SUBMIT = {
  'ajout-stock'(f) { const d = new FormData(f); const q = d.get('qte'); ajouterStock(d.get('nom').trim(), q === '' ? null : parseFloat(q), d.get('unite')); sauver(); rendre(); },
  'ajout-manuel'(f) { const d = new FormData(f); S.manuels.push({ id: 'm' + Date.now(), nom: d.get('nom').trim(), rayon: d.get('rayon') }); sauver(); rendre(); },
  'ajout-chat'(f) { const d = new FormData(f); S.chats.push({ nom: d.get('nom').trim(), qte: 0, unite: d.get('unite').trim(), parJour: 0 }); sauver(); rendre(); }
};
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el && !['INPUT', 'FORM'].includes(el.tagName) && ACTIONS[el.dataset.a]) ACTIONS[el.dataset.a](el); });
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset.a) { if (el.id === 'fichier' && el.files[0]) importer(el.files[0]); return; }
  if (el.type === 'checkbox' || el.type === 'number') ACTIONS[el.dataset.a]?.(el);
});
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; SUBMIT[f.dataset.a]?.(f); });
document.addEventListener('input', e => {
  if (e.target.id !== 'q') return; const t = norm(e.target.value);
  document.querySelectorAll('.carte').forEach(c => c.hidden = t && !c.dataset.nom.includes(t));
});
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { vue = b.dataset.v; rendre(); window.scrollTo(0, 0); } });
function importer(file) {
  const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!Array.isArray(d.stock)) throw 0; avant(); S = Object.assign(defaut(), d); sauver(); rendre(); toast('Données importées', true); } catch (x) { toast('Fichier invalide'); } };
  r.readAsText(file);
}

// ---- Magasins proches (OpenStreetMap / Overpass)
function distance(a, b, c, d) {
  const R = 6371000, rad = x => x * Math.PI / 180, dLa = rad(c - a), dLo = rad(d - b);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
async function chercherMagasins(lat, lon) {
  const res = $('#geo-res'); res.innerHTML = '<p>Recherche des magasins…</p>';
  const q = `[out:json][timeout:20];nwr["shop"~"^(supermarket|convenience|butcher|bakery|greengrocer|seafood|pet|deli|farm)$"](around:1200,${lat},${lon});out center 80;`;
  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const shops = (await r.json()).elements.map(e => {
      const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
      return { nom: e.tags.name || TYPE_LABEL[e.tags.shop] || 'Magasin', type: e.tags.shop, la, lo, d: Math.round(distance(lat, lon, la, lo)) };
    }).filter(s => s.la != null).sort((a, b) => a.d - b.d);
    const rayons = [...new Set(calculCourses().map(x => x.rayon))];
    const sug = rayons.map(ry => {
      const s = shops.find(x => RAYON_TYPES[ry].includes(x.type));
      return `<li><b>${esc(ry)}</b> : ${s ? `${esc(s.nom)} (${esc(TYPE_LABEL[s.type])}, ${s.d} m)` : 'rien trouvé à proximité'}</li>`;
    }).join('');
    res.innerHTML = (sug ? `<h3>Pour ta liste</h3><ul class="liste">${sug}</ul>` : '') +
      `<h3>Tous les magasins (${shops.length})</h3><ul class="liste">` + shops.map(s =>
        `<li><a href="geo:${s.la},${s.lo}?q=${s.la},${s.lo}(${encodeURIComponent(s.nom)})">${esc(s.nom)}</a> <small>${esc(TYPE_LABEL[s.type] || s.type)} · ${s.d} m</small></li>`).join('') + '</ul>';
  } catch (e) { res.innerHTML = `<p class="ko">Recherche impossible (${esc(e.message)}). Vérifie ta connexion.</p>`; }
}

rendre();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
