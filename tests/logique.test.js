'use strict';
// Test de la logique (sans navigateur) : node tests/logique.test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '..');
const el = () => ({ textContent: '', innerHTML: '', className: '', dataset: {}, classList: { toggle() {} }, addEventListener() {}, click() {} });
const mem = {};
const ctx = {
  console, setTimeout, clearTimeout, Math, JSON, Date, Map, Set, Promise, FormData: class {},
  localStorage: { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } },
  document: { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, createElement: el },
  navigator: {}, location: { protocol: 'file:' }, window: { scrollTo() {} }, URL: { createObjectURL() {} }, Blob: class {}
};
vm.createContext(ctx);
// const/let de recettes.js et app.js : on les exporte via un epilogue
const src = fs.readFileSync(path.join(dir, 'recettes.js'), 'utf8') + '\n' + fs.readFileSync(path.join(dir, 'app.js'), 'utf8') +
  '\n;globalThis.T={norm,couverture,calculCourses,ACTIONS,get S(){return S},set S(v){S=v},RECETTES,ajouterStock};';
vm.runInContext(src, ctx);
const T = ctx.T;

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
assert.deepStrictEqual(st, { 'pâtes': 50 }, 'sauce et oignon epuises, pates 50 g');
assert.deepStrictEqual(T.S.plan, []);
T.ACTIONS.undo();
assert.strictEqual(T.S.stock.length, 3, 'undo restaure le stock');
assert.deepStrictEqual(T.S.plan, ['r1']);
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
console.log('TOUS LES TESTS PASSENT');
