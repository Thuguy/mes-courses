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
const TITRES = { plats: 'Plats', stock: 'Mon stock', courses: 'Courses', chats: 'Les chats', magasins: 'Magasins', enligne: 'Recettes en ligne' };
const CLE_KEY = 'mescourses_cle_spoonacular'; // clé API : stockée à part, jamais dans l'export ni dans le code

const defaut = () => ({
  stock: [], plan: [], manuels: [], pris: {},
  chats: [{ nom: 'Croquettes', qte: 0, unite: 'g', parJour: 120 }, { nom: 'Pâtée', qte: 0, unite: 'sachet', parJour: 2 }, { nom: 'Litière', qte: 0, unite: 'kg', parJour: 0.3 }],
  perso: [], journal: []
});
function charger() { try { return Object.assign(defaut(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return defaut(); } }
let S = charger();
const sauver = () => localStorage.setItem(KEY, JSON.stringify(S));

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/oes$/, 'o').replace(/s$/, '');
const arrondi = n => Math.round(n * 10) / 10;
const fmt = (q, u) => (q == null ? '' : arrondi(q) + (u ? ' ' + u : ''));
// Nom canonique : le français connu du dictionnaire devient son équivalent anglais, pour que « poulet » et « chicken » correspondent
const FR2EN = new Map(Object.entries(DICO_FR_EN).map(([fr, en]) => [norm(fr), en]));
const canon = nom => { const n = norm(nom); return FR2EN.has(n) ? norm(FR2EN.get(n)) : n; };
const enNom = nom => FR2EN.get(norm(nom)) || nom;
const BASE_CANON = BASE.map(canon);
const estBase = nom => BASE_CANON.includes(canon(nom)) || /(^| )(salt|pepper|water|oil)$/.test(canon(nom));
// Correspondance exacte d'abord ; sinon le nom de l'ingrédient doit FINIR par un article du stock (« bow tie pasta » finit par « pasta »,
// mais « chicken broth » ne correspond pas à « chicken »)
const trouveStock = nom => {
  const c = canon(nom);
  return S.stock.find(i => canon(i.nom) === c) || S.stock.find(i => { const s = canon(i.nom); return s && c.endsWith(' ' + s); });
};
const toutes = () => RECETTES.concat(S.perso || []);

// ---- Régime : déduit automatiquement des ingrédients (fonctionne aussi pour tes recettes et celles de Spoonacular).
// Approximatif : seuls les ingrédients listés comptent (pas les bouillons, ni la présure du parmesan ; fromage = végétarien).
const mots = l => new RegExp('(^| )(' + l.join('|') + ')s?( |$)');   // mot entier (« ham » ne correspond pas à « champignon »)
const RE_VIANDE = mots(['chicken', 'beef', 'pork', 'ham', 'bacon', 'sausage', 'turkey', 'duck', 'lamb', 'veal', 'salmon', 'tuna', 'shrimp', 'prawn', 'cod', 'fish', 'anchovy',
  'meat', 'steak', 'chorizo', 'prosciutto', 'salami', 'merguez', 'poulet', 'boeuf', 'porc', 'jambon', 'lardon', 'saucisse', 'dinde', 'canard', 'agneau', 'veau',
  'saumon', 'thon', 'crevette', 'cabillaud', 'poisson', 'viande', 'anchoi']);
const RE_ANIMAL = mots(['egg', 'oeuf', 'milk', 'lait', 'butter', 'beurre', 'cheese', 'fromage', 'parmesan', 'mozzarella', 'emmental', 'chevre', 'feta', 'gorgonzola', 'cream', 'creme',
  'yogurt', 'yaourt', 'honey', 'miel', 'gelatin', 'gelatine', 'reblochon', 'camembert', 'brie', 'comte', 'gruyere', 'ricotta', 'mascarpone', 'burrata', 'cheddar', 'roquefort', 'raclette', 'mimolette', 'skyr', 'kefir']);
const RE_VEGETAL = mots(['coco', 'coconut', 'soy', 'soja', 'almond', 'amande', 'oat', 'avoine', 'peanut', 'cacahuete', 'cocoa', 'cacao']);   // « lait de coco », « peanut butter » : pas animal
function regime(r) {
  const noms = r.ing.map(i => norm(i[0]));
  if (noms.some(n => RE_VIANDE.test(n))) return 'viande';
  if (noms.some(n => RE_ANIMAL.test(n) && !RE_VEGETAL.test(n))) return 'vegetarien';
  return 'vegan';
}
// Gluten : détection par mots (blé, farine, pain, pâtes, sauce soja...). Une farine/pâte « de riz, sarrasin, maïs... » est sans gluten.
// Approximatif : on ne voit pas les traces dans les sauces, bouillons, flocons d'avoine : ne pas s'y fier en cas de maladie coeliaque.
const RE_GLUTEN = mots(['pasta', 'pate', 'noodle', 'nouille', 'flour', 'farine', 'bread', 'pain', 'bun', 'tortilla', 'semoule', 'couscous', 'couscou', 'semolina', 'lasagna', 'lasagne',
  'gnocchi', 'breadcrumb', 'chapelure', 'soy sauce', 'sauce soja', 'wheat', 'ble', 'barley', 'orge', 'rye', 'seigle', 'bulgur', 'boulgour', 'seitan', 'biscuit', 'beer', 'biere',
  'croissant', 'dough', 'crust', 'cracker', 'oat', 'avoine']);
const RE_SANS_GLUTEN = mots(['sarrasin', 'buckwheat', 'riz', 'rice', 'mais', 'mai', 'corn', 'maize', 'chickpea', 'pois', 'poi', 'amande', 'almond', 'coco', 'coconut', 'tapioca', 'manioc', 'cassava', 'quinoa', 'millet']);
const sansGluten = r => !r.ing.some(i => { const n = norm(i[0]); return RE_GLUTEN.test(n) && !RE_SANS_GLUTEN.test(n); });
const LABEL_REGIME = { vegetarien: 'Végétarien', vegan: 'Vegan' };
let filtreRegime = 'tous', recherche = '';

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
  const it = S.stock.find(i => canon(i.nom) === canon(nom) && (i.unite || '') === (unite || ''));
  if (it) { it.qte = qte == null || it.qte == null ? it.qte ?? qte : arrondi(it.qte + qte); }
  else S.stock.push({ nom, qte, unite: unite || '' });
}

// ---- Courses : plats au menu + chats + ajouts manuels, moins le stock
function calculCourses() {
  const m = new Map();
  const add = (nom, q, u, rayon, extra) => {
    const key = canon(nom) + '|' + (u || '');
    const e = m.get(key) || { key, nom, q: 0, u: u || '', rayon, ...extra };
    e.q += q; m.set(key, e);
  };
  for (const id of S.plan) {
    const r = toutes().find(x => x.id === id); if (!r) continue;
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
    const rs = toutes().map(r => ({ r, m: couverture(r) })).sort((a, b) => a.m.length - b.m.length || a.r.nom.localeCompare(b.r.nom));
    const formulaire = `<details class="carte"><summary><b>Ajouter ma recette</b></summary>
      <form data-a="ajout-recette" class="form" style="margin-top:10px"><input name="nom" placeholder="Nom du plat" required><input name="temps" type="number" min="0" placeholder="Min">
      <textarea name="ing" rows="6" required placeholder="Un ingrédient par ligne, pour 1 personne :&#10;200 g pâtes&#10;2 oeufs&#10;100 ml crème fraîche&#10;sel"></textarea>
      <button>Enregistrer la recette</button></form></details>`;
    const chips = [['tous', 'Tous'], ['vegetarien', 'Végétarien'], ['vegan', 'Vegan'], ['sansgluten', 'Sans gluten'], ['dessert', 'Dessert'], ['base', 'Fait maison'], ['rapide', 'Rapide (20 min)']]
      .map(([v, l]) => `<button data-a="filtre" data-v="${v}" class="chip ${filtreRegime === v ? 'on' : ''}">${l}</button>`).join('');
    return formulaire + `<input id="q" type="search" placeholder="Chercher un plat ou un ingrédient" value="${esc(recherche)}"><div class="btns chips">${chips}</div>` + rs.map(({ r, m }) => {
      const rg = regime(r);
      const au = S.plan.includes(r.id);
      const statut = m.length === 0 ? '<span class="ok">Tout est là</span>' : `<span class="ko">Il manque : ${esc(m.map(x => x[0]).join(', '))}</span>`;
      const lis = r.ing.map(i => `<li class="${estBase(i[0]) || dispo(i) >= i[1] ? 'ok' : 'ko'}">${esc(i[0])} : ${fmt(i[1], i[2])}</li>`).join('');
      return `<article class="carte" data-nom="${esc(norm(r.nom + ' ' + r.ing.map(i => i[0]).join(' ')))}" data-regime="${rg}" data-temps="${r.temps}" data-gluten="${sansGluten(r) ? 'sans' : 'avec'}" data-base="${r.base ? '1' : ''}" data-dessert="${r.dessert ? '1' : ''}">
        <h3>${esc(r.nom)}${LABEL_REGIME[rg] ? ` <span class="badge ${rg}">${LABEL_REGIME[rg]}</span>` : ''}${sansGluten(r) ? ' <span class="badge">Sans gluten</span>' : ''}${r.base ? ' <span class="badge base">Fait maison</span>' : ''}${r.dessert ? ' <span class="badge dessert">Dessert</span>' : ''}</h3><p class="meta">${r.temps} min · ${statut}</p>
        <details><summary>Ingrédients</summary><ul>${lis}</ul></details>
        <div class="btns"><button data-a="menu" data-id="${r.id}" class="${au ? 'on' : ''}">${au ? 'Au menu (retirer)' : 'Ajouter au menu'}</button>
        <button data-a="mange" data-id="${r.id}">${r.produit ? 'Cuisiné (ajoute au stock)' : 'Mangé'}</button>${r.perso ? `<button data-a="suppr-perso" data-id="${r.id}">Supprimer</button>` : ''}</div></article>`;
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
  },
  enligne() {
    const cle = localStorage.getItem(CLE_KEY) || '';
    const noms = ingredientsRecherche();
    const res = enLigne.resultats.map(x => `<article class="carte"><h3>${esc(x.title)}</h3>
      <p class="meta"><span class="ok">${x.usedIngredientCount} de tes ingrédients</span> · <span class="ko">manque ${x.missedIngredientCount} : ${esc(x.missedIngredients.map(m => m.name).join(', '))}</span></p>
      <div class="btns"><button data-a="sp-ajouter" data-id="${x.id}">Ajouter à mes plats</button></div></article>`).join('');
    return `<p class="meta">Recettes en anglais, fournies par <a href="https://spoonacular.com/food-api" target="_blank" rel="noopener">spoonacular.com</a> (50 points par jour en gratuit).
      Ta clé reste dans ce navigateur. Elle n'est ni envoyée ailleurs qu'à Spoonacular, ni incluse dans l'export.</p>
      <form data-a="sp-cle" class="form"><input name="cle" type="password" placeholder="Clé API Spoonacular" value="${esc(cle)}" autocomplete="off"><button>Enregistrer</button></form>
      <p class="meta">Recherche avec ton stock (${noms.length} ingrédient(s) envoyé(s)) : ${esc(noms.join(', ') || 'stock vide')}</p>
      <div class="btns"><button data-a="sp-chercher" ${cle && noms.length ? '' : 'disabled'}>Chercher des plats avec mon stock</button></div>
      <p class="meta" id="sp-etat">${esc(enLigne.etat)}</p>${res}`;
  }
};
const enLigne = { resultats: [], etat: '', quota: null };
let vue = 'plats';
function rendre() {
  $('#titre').textContent = TITRES[vue];
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === vue));
  $('#vue').innerHTML = VUES[vue]();
  if (vue === 'plats') appliquerFiltres();
}
// Masque les plats selon la recherche et le filtre de régime (sans recréer la liste, pour garder le focus du champ)
function appliquerFiltres() {
  const t = norm(recherche);
  document.querySelectorAll('.carte[data-nom]').forEach(c => {
    const okRecherche = !t || c.dataset.nom.includes(t);
    const rg = c.dataset.regime;
    const okRegime = filtreRegime === 'tous' || (filtreRegime === 'vegetarien' && rg !== 'viande') || (filtreRegime === 'vegan' && rg === 'vegan')
      || (filtreRegime === 'sansgluten' && c.dataset.gluten === 'sans') || (filtreRegime === 'base' && c.dataset.base === '1') || (filtreRegime === 'dessert' && c.dataset.dessert === '1')
      || (filtreRegime === 'rapide' && +c.dataset.temps <= 20);
    c.hidden = !(okRecherche && okRegime);
  });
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
  filtre(el) { filtreRegime = el.dataset.v; document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.v === filtreRegime)); appliquerFiltres(); },
  menu(el) { const id = el.dataset.id; S.plan = S.plan.includes(id) ? S.plan.filter(x => x !== id) : [...S.plan, id]; sauver(); rendre(); },
  mange(el) {
    const r = toutes().find(x => x.id === el.dataset.id); avant();
    for (const ing of r.ing) {
      if (estBase(ing[0])) continue;
      const it = trouveStock(ing[0]);
      if (it && it.qte != null && it.unite === ing[2]) { it.qte = arrondi(it.qte - ing[1]); if (it.qte <= 0) S.stock.splice(S.stock.indexOf(it), 1); }
    }
    if (r.produit) ajouterStock(r.produit[0], r.produit[1], r.produit[2]);
    S.plan = S.plan.filter(x => x !== r.id); S.journal.push({ id: r.id, date: new Date().toISOString().slice(0, 10) });
    sauver(); rendre(); toast(r.produit ? `Ajouté au stock : ${r.produit[0]} ${fmt(r.produit[1], r.produit[2])}` : 'Stock mis à jour : ' + r.nom, true);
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
  async 'sp-chercher'() {
    const noms = ingredientsRecherche(); enLigne.etat = 'Recherche…'; rendre();
    try {
      enLigne.resultats = await spoonacular('/recipes/findByIngredients', { ingredients: noms.join(','), number: 12, ranking: 2, ignorePantry: 'true' });
      enLigne.etat = enLigne.resultats.length ? `${enLigne.resultats.length} plat(s) trouvé(s). Points restants aujourd'hui : ${enLigne.quota ?? '?'}` : 'Aucun plat trouvé avec ce stock.';
    } catch (e) { enLigne.resultats = []; enLigne.etat = 'Recherche impossible : ' + e.message; }
    rendre();
  },
  async 'sp-ajouter'(el) {
    enLigne.etat = 'Ajout en cours…'; rendre();
    try {
      const info = await spoonacular(`/recipes/${encodeURIComponent(el.dataset.id)}/information`, {});
      const r = recetteDepuisSpoonacular(info);
      S.perso = (S.perso || []).filter(x => x.id !== r.id).concat(r); sauver();
      enLigne.etat = `« ${r.nom} » ajouté à tes plats (quantités pour 1 personne). Points restants : ${enLigne.quota ?? '?'}`;
    } catch (e) { enLigne.etat = "Ajout impossible : " + e.message; }
    rendre();
  },
  'suppr-perso'(el) { S.perso = S.perso.filter(x => x.id !== el.dataset.id); S.plan = S.plan.filter(x => x !== el.dataset.id); sauver(); rendre(); },
  geo() {
    const res = $('#geo-res'); res.innerHTML = '<p>Position en cours…</p>';
    if (!navigator.geolocation) { res.innerHTML = '<p class="ko">Géolocalisation indisponible (il faut https ou localhost).</p>'; return; }
    navigator.geolocation.getCurrentPosition(p => chercherMagasins(p.coords.latitude, p.coords.longitude),
      e => { res.innerHTML = `<p class="ko">Position refusée ou indisponible (${esc(e.message)}).</p>`; }, { timeout: 15000 });
  }
};
// Une ligne = « 200 g pâtes », « 2 oeufs », « 1,5 kg pommes de terre » ou « sel » (sans quantité -> 1 pièce)
const UNITES_SAISIE = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], 'pièce': ['pièce', 1], piece: ['pièce', 1], pièces: ['pièce', 1], pieces: ['pièce', 1],
  tranche: ['tranche', 1], tranches: ['tranche', 1], gousse: ['gousse', 1], gousses: ['gousse', 1], sachet: ['sachet', 1], sachets: ['sachet', 1] };
function rayonConnu(nom) {
  for (const r of RECETTES) for (const i of r.ing) if (canon(i[0]) === canon(nom)) return i[3];
  return 'Épicerie';
}
function parseIngredients(texte) {
  const res = [];
  for (const ligne of String(texte).split(/\r?\n/)) {
    const l = ligne.trim(); if (!l) continue;
    const m = l.match(/^([\d]+(?:[.,]\d+)?)\s*([a-zA-Zéèêùôî]+)?\s+(.+)$/) || l.match(/^([\d]+(?:[.,]\d+)?)()\s*(.+)$/);
    let q = 1, u = 'pièce', nom = l;
    if (m) {
      const n = parseFloat(m[1].replace(',', '.')); const cle = (m[2] || '').toLowerCase();
      if (cle && UNITES_SAISIE[cle]) { q = arrondi(n * UNITES_SAISIE[cle][1]); u = UNITES_SAISIE[cle][0]; nom = m[3]; }
      else { q = n; u = 'pièce'; nom = ((m[2] || '') + ' ' + m[3]).trim(); }   // « 2 oeufs » : le mot n'est pas une unité
    }
    res.push([nom.trim(), q, u, rayonConnu(nom)]);
  }
  return res;
}
const SUBMIT = {
  'ajout-recette'(f) {
    const d = new FormData(f); const ing = parseIngredients(d.get('ing'));
    if (!ing.length) { toast('Ajoute au moins un ingrédient'); return; }
    S.perso = (S.perso || []).concat({ id: 'p' + Date.now(), nom: d.get('nom').trim(), temps: parseInt(d.get('temps')) || 0, ing, perso: true });
    sauver(); rendre(); toast('Recette ajoutée : ' + d.get('nom').trim());
  },
  'sp-cle'(f) { const c = new FormData(f).get('cle').trim(); if (c) localStorage.setItem(CLE_KEY, c); else localStorage.removeItem(CLE_KEY); enLigne.etat = c ? 'Clé enregistrée.' : 'Clé effacée.'; rendre(); },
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
  if (e.target.id !== 'q') return; recherche = e.target.value; appliquerFiltres();
});
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { vue = b.dataset.v; rendre(); window.scrollTo(0, 0); } });
function importer(file) {
  const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!Array.isArray(d.stock)) throw 0; avant(); S = Object.assign(defaut(), d); sauver(); rendre(); toast('Données importées', true); } catch (x) { toast('Fichier invalide'); } };
  r.readAsText(file);
}

// ---- Recettes en ligne (Spoonacular). Clé envoyée en en-tête x-api-key (autorisé par CORS, vérifié le 16/12/2026).
const ingredientsRecherche = () => [...new Set(S.stock.filter(i => !estBase(i.nom) && (i.qte == null || i.qte > 0)).map(i => enNom(i.nom)))].slice(0, 20);
async function spoonacular(chemin, params) {
  const cle = localStorage.getItem(CLE_KEY);
  if (!cle) throw new Error('clé API absente');
  const r = await fetch('https://api.spoonacular.com' + chemin + '?' + new URLSearchParams(params), { headers: { 'x-api-key': cle } });
  const q = r.headers.get('X-Api-Quota-Left'); if (q != null) enLigne.quota = arrondi(parseFloat(q));
  if (!r.ok) throw new Error(r.status === 401 ? 'clé refusée (401)' : r.status === 402 ? 'quota du jour épuisé (402)' : 'erreur HTTP ' + r.status);
  return r.json();
}
function rayonDepuisAllee(aisle) {
  const a = String(aisle || '').toLowerCase();
  if (/produce|vegetable|fruit/.test(a)) return 'Fruits & légumes';
  if (/meat|seafood|fish|poultry/.test(a)) return 'Boucherie / Poisson';
  if (/milk|egg|dairy|cheese|cream|yogurt/.test(a)) return 'Crèmerie';
  if (/bakery|bread/.test(a)) return 'Boulangerie';
  if (/frozen/.test(a)) return 'Surgelés';
  return 'Épicerie';
}
// Transforme une fiche Spoonacular en recette locale pour 1 personne, en unités métriques
function recetteDepuisSpoonacular(info) {
  const parts = info.servings > 0 ? info.servings : 1;
  const ing = (info.extendedIngredients || []).map(e => {
    const m = e.measures && e.measures.metric ? e.measures.metric : { amount: e.amount, unitShort: e.unit };
    const unite = (m.unitShort || '').trim();
    return [e.nameClean || e.name, arrondi((m.amount || 0) / parts), unite === '' ? 'pièce' : unite, rayonDepuisAllee(e.aisle)];
  }).filter(x => x[1] > 0);
  return { id: 'sp' + info.id, nom: info.title, temps: info.readyInMinutes || 0, ing, perso: true };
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
