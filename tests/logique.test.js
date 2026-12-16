'use strict';
// Test de la logique (sans navigateur) : node tests/logique.test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '..');
const el = () => ({ textContent: '', innerHTML: '', className: '', dataset: {}, classList: { toggle() {} }, addEventListener() {}, click() {} });
const mem = {};
const ctx = {
  console, setTimeout, clearTimeout, Math, JSON, Date, Map, Set, Promise, FormData: class {}, URLSearchParams,
  localStorage: { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } },
  document: { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: el },
  navigator: {}, location: { protocol: 'file:' }, window: { scrollTo() {} }, URL: { createObjectURL() {} }, Blob: class {}
};
vm.createContext(ctx);
// const/let de recettes.js et app.js : on les exporte via un epilogue
const src = fs.readFileSync(path.join(dir, 'recettes.js'), 'utf8') + '\n' + fs.readFileSync(path.join(dir, 'dico.js'), 'utf8') + '\n' + ['etapes.js', 'etapes_a.js', 'etapes_b.js', 'etapes_c.js', 'etapes_d.js', 'images.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') + '\n' + fs.readFileSync(path.join(dir, 'app.js'), 'utf8') +
  '\n;globalThis.RAYONS_TEST=RAYONS;globalThis.UNITES_TEST=UNITES;globalThis.T={norm,couverture,calculCourses,ACTIONS,get S(){return S},set S(v){S=v},RECETTES,ajouterStock,canon,estBase,recetteDepuisSpoonacular,rayonDepuisAllee,spoonacular,enLigne,ingredientsRecherche,toutes,parseIngredients,SUBMIT,regime,sansGluten,etapesDe,machineOk,proposerSemaine,penalites,profil,remplacer,proposerDesserts,ETAPES,IMAGES,imageHtml};';
vm.runInContext(src, ctx);
const T = ctx.T;
T.RAYONS = ctx.RAYONS_TEST;

// ---- Validité de la base de recettes
{
  const ids = new Set(), rayons = new Set(ctx.RAYONS_TEST), unites = new Set(ctx.UNITES_TEST);
  for (const r of T.RECETTES) {
    assert.ok(!ids.has(r.id), 'id en double ' + r.id); ids.add(r.id);
    assert.ok(r.nom && r.temps > 0, 'nom/temps ' + r.id);
    assert.ok(r.ing.length >= (r.base ? 1 : 2), 'ingredients ' + r.id);
    if (r.produit) { assert.ok(r.base && r.produit[1] > 0 && unites.has(r.produit[2]), 'produit ' + r.id); }
    for (const [n, q, u, ray] of r.ing) {
      assert.ok(n && q > 0, 'quantite ' + r.id + ' ' + n);
      assert.ok(unites.has(u), 'unite inconnue ' + u + ' dans ' + r.id);
      assert.ok(rayons.has(ray), 'rayon inconnu ' + ray + ' dans ' + r.id);
    }
  }
  console.log('ok base de recettes :', T.RECETTES.length, 'recettes valides');
}
assert.strictEqual(T.norm('Pâtes'), 'pate');
assert.strictEqual(T.norm('Oeufs'), T.norm('oeuf'));
console.log('ok normalisation');

// Stock vide : tout manque pour une recette (sel/huile exclus)
const r1 = T.RECETTES.find(r => r.id === 'r1');
assert.strictEqual(T.couverture(r1).length, r1.ing.length);

// Stock complet pour les pates sauce tomate -> rien ne manque
T.S.stock = [{ nom: 'pâtes', qte: 500, unite: 'g' }, { nom: 'sauce tomate', qte: 400, unite: 'g' }, { nom: 'oignon', qte: 2, unite: 'pièce' }, { nom: 'ail', qte: 5, unite: 'gousse' }, { nom: 'parmesan', qte: 100, unite: 'g' }];
assert.strictEqual(T.couverture(r1).length, 0);
console.log('ok couverture');

// Courses : menu = r2 carbonara avec 100 g de pates en stock
T.S.stock = [{ nom: 'pâtes', qte: 60, unite: 'g' }];
T.S.plan = ['r2']; T.S.chats = []; T.S.manuels = [];
let c = T.calculCourses();
const pates = c.find(x => x.nom === 'pâtes');
assert.strictEqual(pates.q, 40, 'il manque 40 g de pates');
assert.ok(c.find(x => x.nom === 'lardons'));
console.log('ok courses', c.map(x => x.nom + ':' + x.q).join(', '));

// Chats : 3 jours restants -> a racheter 14 j
T.S.chats = [{ nom: 'Croquettes', qte: 300, unite: 'g', parJour: 100 }];
c = T.calculCourses();
const ch = c.find(x => x.type === 'chat'); assert.strictEqual(ch.q, 1100); assert.strictEqual(ch.rayon, 'Animalerie');
T.S.chats = [{ nom: 'Croquettes', qte: 900, unite: 'g', parJour: 100 }];
assert.ok(!T.calculCourses().find(x => x.type === 'chat'), '9 jours : pas de rachat');
console.log('ok chats');

// Manger un plat retire du stock ; undo restaure
T.S.chats = []; T.S.plan = ['r1'];
T.S.stock = [{ nom: 'pâtes', qte: 150, unite: 'g' }, { nom: 'sauce tomate', qte: 150, unite: 'g' }, { nom: 'oignon', qte: 0.5, unite: 'pièce' }];
T.ACTIONS.mange({ dataset: { id: 'r1' } });
const st = Object.fromEntries(T.S.stock.map(i => [i.nom, i.qte]));
assert.strictEqual(JSON.stringify(st), JSON.stringify({ 'pâtes': 50 }), 'sauce et oignon epuises, pates 50 g');
assert.strictEqual(JSON.stringify(T.S.plan), JSON.stringify([]));
T.ACTIONS.undo();
assert.strictEqual(T.S.stock.length, 3, 'undo restaure le stock');
assert.strictEqual(JSON.stringify(T.S.plan), JSON.stringify(['r1']));
console.log('ok manger + annuler');

// Courses faites : les articles coches vont au stock et les chats se remplissent
T.S.stock = []; T.S.plan = ['r3']; T.S.pris = {}; T.S.manuels = [{ id: 'm1', nom: 'papier', rayon: 'Autre' }];
T.S.chats = [{ nom: 'Pâtée', qte: 0, unite: 'sachet', parJour: 2 }];
for (const x of T.calculCourses()) T.S.pris[x.key] = true;
T.ACTIONS.rentrer();
const noms = T.S.stock.map(i => i.nom);
assert.ok(noms.includes('oeufs') && noms.includes('champignons'), 'recette -> stock');
assert.strictEqual(T.S.manuels.length, 0, 'manuel retire');
assert.strictEqual(T.S.chats[0].qte, 28, 'chat : 2/j x 14 j');
assert.ok(!noms.includes('papier'), 'article manuel pas dans le stock alimentaire');
console.log('ok courses faites');
// ---- Régime détecté automatiquement
const rg = id => T.regime(T.RECETTES.find(r => r.id === id));
assert.strictEqual(rg('r1'), 'vegetarien', 'pâtes sauce tomate + parmesan');
assert.strictEqual(rg('r3'), 'vegetarien', 'omelette aux champignons : champignon ne doit pas contenir ham');
assert.strictEqual(rg('r2'), 'viande'); assert.strictEqual(rg('r23'), 'viande', 'poisson pané');
assert.strictEqual(rg('r68'), 'vegan', 'chili sin carne'); assert.strictEqual(rg('r66'), 'vegan', 'lait de coco n\'est pas du lait animal');
assert.strictEqual(rg('r69'), 'vegan'); assert.strictEqual(rg('r71'), 'vegan', 'tofu + sauce soja');
assert.strictEqual(rg('r80'), 'vegetarien', 'riz au lait');
assert.strictEqual(T.regime({ ing: [['peanut butter', 1, 'g', 'x'], ['hamburger bun', 1, 'g', 'x'], ['laitue', 1, 'g', 'x']] }), 'vegan', 'peanut butter, hamburger bun, laitue : pas d\'animal');
assert.strictEqual(T.regime({ ing: [['smoked ham', 1, 'g', 'x']] }), 'viande');
const nbV = T.RECETTES.filter(r => T.regime(r) !== 'viande').length, nbVg = T.RECETTES.filter(r => T.regime(r) === 'vegan').length;
assert.ok(nbV >= 20 && nbVg >= 8, 'assez de recettes végétariennes : ' + nbV + ' dont ' + nbVg + ' vegan');
console.log('ok régimes :', nbV, 'végétariennes dont', nbVg, 'vegan sur', T.RECETTES.length);

// ---- Sans gluten
const g = id => T.sansGluten(T.RECETTES.find(r => r.id === id));
assert.strictEqual(g('r1'), false, 'pâtes'); assert.strictEqual(g('r6'), true, 'salade de thon'); assert.strictEqual(g('r4'), false, 'sauce soja');
assert.strictEqual(g('r9'), true, 'saumon riz brocoli'); assert.strictEqual(g('b11'), true, 'farine de sarrasin = sans gluten'); assert.strictEqual(g('b1'), false, 'farine de blé');
assert.strictEqual(g('r21'), false, 'gnocchis'); assert.strictEqual(g('r48'), false, 'flocons d\'avoine : par précaution');
assert.strictEqual(T.sansGluten({ ing: [['farine de riz', 1, 'g', 'x'], ['nouilles de riz', 1, 'g', 'x'], ['tortillas de maïs', 1, 'g', 'x'], ['rice noodles', 1, 'g', 'x']] }), true);
assert.strictEqual(T.sansGluten({ ing: [['hamburger bun', 1, 'g', 'x']] }), false);
assert.strictEqual(T.sansGluten({ ing: [['champignons', 1, 'g', 'x'], ['pommes de terre', 1, 'g', 'x'], ['laitue', 1, 'g', 'x']] }), true);
console.log('ok sans gluten :', T.RECETTES.filter(T.sansGluten).length, 'recettes sur', T.RECETTES.length);

// ---- Desserts et plats ajoutés
const rd = id => T.RECETTES.find(r => r.id === id);
assert.strictEqual(T.regime(rd('d1')), 'vegetarien'); assert.strictEqual(T.regime(rd('d2')), 'vegan'); assert.strictEqual(T.regime(rd('d14')), 'vegan');
assert.strictEqual(T.regime(rd('d17')), 'vegetarien', 'mascarpone'); assert.strictEqual(T.regime(rd('r94')), 'viande'); assert.strictEqual(T.regime(rd('r99')), 'vegan');
assert.strictEqual(T.regime({ ing: [['reblochon', 1, 'g', 'x'], ['camembert', 1, 'g', 'x']] }), 'vegetarien', 'fromages');
assert.strictEqual(T.sansGluten(rd('d2')), true); assert.strictEqual(T.sansGluten(rd('d17')), false, 'biscuits'); assert.strictEqual(T.sansGluten(rd('d1')), true);
const nbD = T.RECETTES.filter(r => r.dessert).length; assert.ok(nbD >= 20, 'desserts : ' + nbD);
console.log('ok desserts :', nbD, '/', T.RECETTES.length, 'recettes au total');

// ---- Fait maison : le produit fini arrive au stock, les ingrédients en sortent, annulation possible
T.S.perso = []; T.S.plan = ['b3']; T.S.chats = []; T.S.journal = [];
T.S.stock = [{ nom: 'tomates concassées', qte: 500, unite: 'g' }, { nom: 'oignon', qte: 2, unite: 'pièce' }, { nom: 'ail', qte: 3, unite: 'gousse' }, { nom: 'basilic', qte: 10, unite: 'g' }];
T.ACTIONS.mange({ dataset: { id: 'b3' } });
const stM = Object.fromEntries(T.S.stock.map(i => [i.nom, i.qte]));
assert.strictEqual(stM['sauce tomate'], 400, 'sauce tomate maison ajoutée au stock'); assert.strictEqual(stM['tomates concassées'], 100);
assert.strictEqual(stM['oignon'], 1); assert.strictEqual(stM['ail'], 1); assert.strictEqual(stM['basilic'], 5);
T.ACTIONS.undo(); assert.ok(!T.S.stock.some(i => i.nom === 'sauce tomate'), 'annulation retire le produit');
// ... et la sauce maison couvre une recette qui en demande
T.S.stock = [{ nom: 'sauce tomate', qte: 400, unite: 'g' }, { nom: 'pâtes', qte: 200, unite: 'g' }, { nom: 'oignon', qte: 1, unite: 'pièce' }, { nom: 'ail', qte: 1, unite: 'gousse' }, { nom: 'parmesan', qte: 50, unite: 'g' }];
assert.strictEqual(T.couverture(T.RECETTES.find(r => r.id === 'r1')).length, 0);
console.log('ok fait maison');

// ---- Recettes en ligne
assert.strictEqual(T.canon('poulet'), T.canon('chicken'), 'poulet = chicken');
assert.strictEqual(T.canon('Tomates'), T.canon('tomatoes'), 'tomates = tomatoes');
assert.strictEqual(T.canon('oeufs'), T.canon('eggs'));
assert.ok(T.estBase('sel') && T.estBase('olive oil') && T.estBase('Salt') && T.estBase('black pepper') && !T.estBase('poulet'));
console.log('ok dictionnaire');

const fiche = { id: 716429, title: 'Pasta with Garlic, Scallions', servings: 2, readyInMinutes: 45, extendedIngredients: [
  { name: 'pasta', nameClean: 'pasta', aisle: 'Pasta and Rice', measures: { metric: { amount: 200, unitShort: 'g' } } },
  { name: 'cloves garlic', nameClean: 'garlic', aisle: 'Produce', measures: { metric: { amount: 4, unitShort: '' } } },
  { name: 'chicken breast', aisle: 'Meat', measures: { metric: { amount: 300, unitShort: 'g' } } },
  { name: 'milk', aisle: 'Milk, Eggs, Other Dairy', measures: { metric: { amount: 100, unitShort: 'ml' } } }] };
const rc = T.recetteDepuisSpoonacular(fiche);
assert.strictEqual(rc.id, 'sp716429'); assert.strictEqual(rc.temps, 45); assert.strictEqual(rc.perso, true);
assert.strictEqual(JSON.stringify(rc.ing[0]), JSON.stringify(['pasta', 100, 'g', 'Épicerie']), 'quantité pour 1 personne');
assert.strictEqual(JSON.stringify(rc.ing[1]), JSON.stringify(['garlic', 2, 'pièce', 'Fruits & légumes']));
assert.strictEqual(rc.ing[2][3], 'Boucherie / Poisson'); assert.strictEqual(rc.ing[3][3], 'Crèmerie');
console.log('ok conversion Spoonacular');

// La recette importée s'intègre au stock français et aux courses
T.S.perso = [rc]; T.S.plan = [rc.id]; T.S.chats = []; T.S.manuels = [];
T.S.stock = [{ nom: 'pâtes', qte: 60, unite: 'g' }, { nom: 'poulet', qte: 500, unite: 'g' }];
const c2 = T.calculCourses();
assert.strictEqual(c2.find(x => x.nom === 'pasta').q, 40, 'pâtes (stock FR) comptées pour pasta : 100 - 60');
assert.ok(c2.find(x => x.nom === 'garlic') && c2.find(x => x.nom === 'milk'));
console.log('ok recette en ligne dans les courses :', c2.map(x => x.nom + ':' + x.q).join(', '));

// Correspondance par fin de nom : bow tie pasta = pâtes, mais chicken broth <> poulet
T.S.stock = [{ nom: 'pâtes', qte: 200, unite: 'g' }, { nom: 'poulet', qte: 400, unite: 'g' }];
assert.ok(T.couverture({ ing: [['bow tie pasta', 36, 'g', 'Épicerie']] }).length === 0, 'bow tie pasta couvert par pâtes');
assert.ok(T.couverture({ ing: [['chicken broth', 200, 'ml', 'Épicerie']] }).length === 1, 'chicken broth non couvert par poulet');
console.log('ok correspondance par fin de nom');

// Recherche : stock envoyé en anglais, sans sel/eau/huile, sans doublon
T.S.stock = [{ nom: 'poulet', qte: 1, unite: 'g' }, { nom: 'sel', qte: 1, unite: 'g' }, { nom: 'Tomates', qte: 2, unite: 'pièce' }, { nom: 'riz', qte: 0, unite: 'g' }, { nom: 'basilic frais', qte: 1, unite: '' }];
assert.strictEqual(JSON.stringify(T.ingredientsRecherche()), JSON.stringify(['chicken', 'tomato', 'basilic frais']));
console.log('ok ingredients de recherche');

// Saisie d'une recette perso
const J = JSON.stringify;
const p = T.parseIngredients('200 g pâtes\n2 oeufs\n1,5 kg pommes de terre\n100 cl lait\n3 gousses ail\nsel\n\n2 pommes de terre');
assert.strictEqual(J(p.map(x => x.slice(0, 3))), J([['pâtes', 200, 'g'], ['oeufs', 2, 'pièce'], ['pommes de terre', 1500, 'g'], ['lait', 1000, 'ml'], ['ail', 3, 'gousse'], ['sel', 1, 'pièce'], ['pommes de terre', 2, 'pièce']]));
assert.strictEqual(p[0][3], 'Épicerie'); assert.strictEqual(p[1][3], 'Crèmerie', 'rayon deduit des recettes connues');
T.S.perso = []; T.S.stock = [];
const form = { dataset: { a: 'ajout-recette' } }; // FormData simulé
ctx.FormData = class { constructor() {} get(k) { return { nom: ' Mon gratin ', temps: '30', ing: '200 g pâtes\n2 oeufs\nsel' }[k]; } };
T.SUBMIT['ajout-recette'](form);
assert.strictEqual(T.S.perso.length, 1); assert.strictEqual(T.S.perso[0].nom, 'Mon gratin'); assert.strictEqual(T.S.perso[0].temps, 30); assert.strictEqual(T.S.perso[0].perso, true);
console.log('ok recette perso');

// Appel API : en-tête x-api-key, quota lu, erreurs lisibles (fetch simulé, aucune requête réelle)
// ---- Étapes, personnes, machines, semaine équilibrée
{
  for (const r of T.RECETTES) {
    const es = T.etapesDe(r); assert.ok(es.length >= 6 && es.length <= 9, 'etapes ' + r.id + ' : ' + es.length);
    const noms = r.ing.map(i => i[0]); let nt = 0;
    for (const e of es) { assert.ok(!/[—–]/.test(e), 'tiret long ' + r.id); for (const m of e.matchAll(/\{([^}]+)\}/g)) { nt++; assert.ok(noms.includes(m[1]), 'token inconnu {' + m[1] + '} dans ' + r.id); } }
    assert.ok(nt >= 2, 'peu de quantites dans ' + r.id);
  }
  for (const id of Object.keys(T.ETAPES)) assert.ok(T.RECETTES.some(r => r.id === id), 'etapes orphelines ' + id);
  console.log('ok étapes pour', T.RECETTES.length, 'recettes');

  T.S.perso = []; T.S.plan = ['r2']; T.S.stock = []; T.S.chats = []; T.S.manuels = []; T.S.machines = [];
  T.S.personnes = 1; const c1 = T.calculCourses().find(x => x.nom === 'pâtes').q;
  T.S.personnes = 3; assert.strictEqual(T.calculCourses().find(x => x.nom === 'pâtes').q, c1 * 3);
  T.S.plan = ['b3']; const q3 = T.calculCourses().find(x => x.nom === 'tomates concassées').q;
  T.S.personnes = 1; assert.strictEqual(T.calculCourses().find(x => x.nom === 'tomates concassées').q, q3, 'les bases maison ne changent pas');
  T.S.plan = ['d4']; T.S.personnes = 4; assert.strictEqual(T.calculCourses().find(x => x.nom === 'farine').q, T.RECETTES.find(r => r.id === 'd4').ing.find(i => i[0] === 'farine')[1], 'les lots ne changent pas');
  T.S.plan = []; T.S.personnes = 1;
  console.log('ok nombre de personnes');

  assert.ok(!T.toutes().filter(T.machineOk).some(r => r.machine), 'sans machine, aucune recette à machine');
  T.S.machines = ['easy soup']; const ok = T.toutes().filter(T.machineOk).filter(r => r.machine);
  assert.ok(ok.length === 6 && ok.every(r => r.machine === 'Easy Soup'), 'Easy Soup débloque ses 6 soupes');
  T.S.machines = [];
  assert.ok(!T.proposerSemaine({ n: 7, regime: 'tous', gluten: false, tempsMax: 0 }).some(id => T.RECETTES.find(r => r.id === id).machine), 'la semaine ignore les machines absentes');
  console.log('ok machines');

  for (const o of [{ n: 7, regime: 'tous' }, { n: 5, regime: 'vegetarien' }, { n: 7, regime: 'vegan' }, { n: 7, regime: 'tous', gluten: true }, { n: 4, regime: 'tous', tempsMax: 30 }]) {
    let parfait = 0; const N = 60;
    for (let k = 0; k < N; k++) {
      const ids = T.proposerSemaine({ tempsMax: 0, gluten: false, ...o });
      assert.strictEqual(ids.length, o.n); assert.strictEqual(new Set(ids).size, ids.length, 'doublon');
      const rs = ids.map(id => T.RECETTES.find(r => r.id === id));
      assert.ok(rs.every(r => !r.dessert && !r.base), 'ni dessert ni base');
      if (o.regime === 'vegan') assert.ok(rs.every(r => T.regime(r) === 'vegan'));
      if (o.regime === 'vegetarien') assert.ok(rs.every(r => T.regime(r) !== 'viande'));
      if (o.gluten) assert.ok(rs.every(T.sansGluten));
      if (o.tempsMax) assert.ok(rs.every(r => r.temps <= o.tempsMax));
      if (T.penalites(rs, { ...o }) === 0) parfait++;
    }
    assert.ok(parfait >= N * 0.9, JSON.stringify(o) + ' : semaines équilibrées ' + parfait + '/' + N);
  }
  const base = T.proposerSemaine({ n: 7, regime: 'tous', gluten: false, tempsMax: 0 });
  const rs = base.map(id => T.RECETTES.find(r => r.id === id)), ps = rs.map(T.profil);
  assert.ok(ps.filter(p => p.prot === 'poisson').length >= 2 && ps.filter(p => p.prot === 'rouge').length <= 2, 'poisson >= 2, viande rouge <= 2');
  const ni = T.remplacer(base, 3, { n: 7, regime: 'tous', gluten: false, tempsMax: 0 }); assert.ok(!base.includes(ni));
  const d = T.proposerDesserts({ regime: 'tous', gluten: false }); assert.strictEqual(d.length, 2); assert.ok(d.every(id => T.RECETTES.find(r => r.id === id).dessert));
  console.log('ok semaine équilibrée');

  const sp = T.recetteDepuisSpoonacular({ id: 7, title: 'X', servings: 2, extendedIngredients: [{ name: 'egg', amount: 2, measures: { metric: { amount: 2, unitShort: '' } }, aisle: 'Dairy' }],
    analyzedInstructions: [{ steps: [{ number: 1, step: 'Boil.' }, { number: 2, step: 'Serve.' }] }] });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sp.etapes)), ['Boil.', 'Serve.']);
  const sp2 = T.recetteDepuisSpoonacular({ id: 8, title: 'Y', servings: 1, extendedIngredients: [], instructions: '<ol><li>Mix.</li><li>Bake.</li></ol>' });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sp2.etapes)), ['Mix.', 'Bake.']);
  console.log('ok étapes Spoonacular');
}
// ---- Images : chaque photo a un auteur, une licence libre et une page source ; chaque id existe
{
  const ok = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)/;
  const ids = Object.keys(T.IMAGES); assert.ok(ids.length >= 40, 'images : ' + ids.length);
  for (const id of ids) {
    const i = T.IMAGES[id];
    assert.ok(T.RECETTES.some(r => r.id === id), 'image orpheline ' + id);
    assert.ok(/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(i.u), 'url ' + id);
    assert.ok(ok.test(i.l), 'licence ' + id + ' ' + i.l); assert.ok(i.a && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(i.s), 'credit ' + id);
  }
  const h = T.imageHtml(T.RECETTES.find(r => r.id === 'r2')); assert.ok(h.includes('<img') && h.includes('Javier Somoza') && h.includes('CC BY-SA 4.0'), 'credit affiche');
  assert.strictEqual(T.imageHtml(T.RECETTES.find(r => r.id === 'r1')), '');
  assert.ok(T.imageHtml({ id: 'x', nom: 'a<b', image: 'https://img.spoonacular.com/a.jpg' }).includes('&lt;'));
  console.log('ok images :', ids.length, 'photos libres avec crédit');
}
(async () => {
  let vu;
  ctx.fetch = async (url, opt) => { vu = { url, opt }; return { ok: true, status: 200, headers: { get: h => (h === 'X-Api-Quota-Left' ? '47.97' : null) }, json: async () => [{ id: 1 }] }; };
  mem.mescourses_cle_spoonacular = 'CLE_TEST';
  const rr = await T.spoonacular('/recipes/findByIngredients', { ingredients: 'chicken', number: 2 });
  assert.ok(vu.url.startsWith('https://api.spoonacular.com/recipes/findByIngredients?ingredients=chicken&number=2'));
  assert.strictEqual(vu.opt.headers['x-api-key'], 'CLE_TEST'); assert.ok(!vu.url.includes('CLE_TEST'), 'cle jamais dans URL');
  assert.strictEqual(T.enLigne.quota, 48); assert.strictEqual(JSON.stringify(rr), JSON.stringify([{ id: 1 }]));
  ctx.fetch = async () => ({ ok: false, status: 402, headers: { get: () => null } });
  await assert.rejects(() => T.spoonacular('/x', {}), /quota du jour/);
  delete mem.mescourses_cle_spoonacular;
  await assert.rejects(() => T.spoonacular('/x', {}), /clé API absente/);
  assert.ok(!JSON.stringify(mem).includes('CLE_TEST'), 'la cle n\'est pas dans l\'etat exporte');
  console.log('ok appel API (simulé)');
  console.log('TOUS LES TESTS PASSENT');
})().catch(e => { console.error('ECHEC', e.message); process.exit(1); });

