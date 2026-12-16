'use strict';
// Recettes pour 1 personne. Ingredient = [nom, quantite, unite, rayon]
const RECETTES = (() => {
const F = 'Fruits & légumes', B = 'Boucherie / Poisson', C = 'Crèmerie', P = 'Boulangerie', E = 'Épicerie', S = 'Surgelés';
return [
  { id: 'r1', nom: 'Pâtes sauce tomate', temps: 20, ing: [['pâtes', 100, 'g', E], ['sauce tomate', 150, 'g', E], ['oignon', 0.5, 'pièce', F], ['ail', 1, 'gousse', F], ['parmesan', 20, 'g', C]] },
  { id: 'r2', nom: 'Pâtes carbonara', temps: 20, ing: [['pâtes', 100, 'g', E], ['lardons', 80, 'g', B], ['oeufs', 2, 'pièce', C], ['parmesan', 30, 'g', C]] },
  { id: 'r3', nom: 'Omelette aux champignons', temps: 15, ing: [['oeufs', 3, 'pièce', C], ['champignons', 100, 'g', F], ['beurre', 10, 'g', C]] },
  { id: 'r4', nom: 'Riz sauté au poulet', temps: 25, ing: [['riz', 80, 'g', E], ['poulet', 120, 'g', B], ['carottes', 1, 'pièce', F], ['oignon', 0.5, 'pièce', F], ['sauce soja', 15, 'ml', E]] },
  { id: 'r5', nom: 'Cuisses de poulet et pommes de terre', temps: 50, ing: [['cuisses de poulet', 2, 'pièce', B], ['pommes de terre', 300, 'g', F], ['ail', 2, 'gousse', F]] },
  { id: 'r6', nom: 'Salade de thon', temps: 10, ing: [['thon en boîte', 1, 'pièce', E], ['tomates', 2, 'pièce', F], ['oeufs', 1, 'pièce', C], ['salade', 0.5, 'pièce', F]] },
  { id: 'r7', nom: 'Soupe de légumes', temps: 30, ing: [['carottes', 2, 'pièce', F], ['pommes de terre', 200, 'g', F], ['poireau', 1, 'pièce', F], ['oignon', 0.5, 'pièce', F], ['bouillon cube', 1, 'pièce', E]] },
  { id: 'r8', nom: 'Steak haché et purée', temps: 25, ing: [['steak haché', 2, 'pièce', B], ['pommes de terre', 250, 'g', F], ['lait', 100, 'ml', C], ['beurre', 15, 'g', C]] },
  { id: 'r9', nom: 'Saumon, riz et brocoli', temps: 25, ing: [['pavé de saumon', 1, 'pièce', B], ['riz', 80, 'g', E], ['brocoli', 150, 'g', F]] },
  { id: 'r10', nom: 'Quiche lorraine (2 repas)', temps: 45, ing: [['pâte brisée', 1, 'pièce', C], ['lardons', 100, 'g', B], ['oeufs', 3, 'pièce', C], ['crème fraîche', 100, 'ml', C]] },
  { id: 'r11', nom: 'Wok de légumes et nouilles', temps: 20, ing: [['nouilles', 100, 'g', E], ['poivron', 1, 'pièce', F], ['carottes', 1, 'pièce', F], ['courgette', 0.5, 'pièce', F], ['sauce soja', 20, 'ml', E]] },
  { id: 'r12', nom: 'Chili con carne', temps: 40, ing: [['boeuf haché', 150, 'g', B], ['haricots rouges', 120, 'g', E], ['tomates concassées', 200, 'g', E], ['oignon', 1, 'pièce', F], ['riz', 80, 'g', E]] },
  { id: 'r13', nom: 'Gratin de pâtes au jambon', temps: 30, ing: [['pâtes', 100, 'g', E], ['jambon', 2, 'tranche', B], ['crème fraîche', 80, 'ml', C], ['emmental râpé', 40, 'g', C]] },
  { id: 'r14', nom: 'Croque-monsieur', temps: 15, ing: [['pain de mie', 2, 'tranche', P], ['jambon', 1, 'tranche', B], ['emmental râpé', 30, 'g', C], ['beurre', 10, 'g', C]] },
  { id: 'r15', nom: 'Lentilles et saucisses', temps: 35, ing: [['lentilles', 100, 'g', E], ['saucisses', 2, 'pièce', B], ['carottes', 1, 'pièce', F], ['oignon', 0.5, 'pièce', F]] },
  { id: 'r16', nom: 'Salade de pâtes tomate mozzarella', temps: 20, ing: [['pâtes', 100, 'g', E], ['tomates', 2, 'pièce', F], ['mozzarella', 60, 'g', C]] },
  { id: 'r17', nom: 'Pizza maison au jambon', temps: 30, ing: [['pâte à pizza', 1, 'pièce', C], ['sauce tomate', 100, 'g', E], ['jambon', 2, 'tranche', B], ['mozzarella', 100, 'g', C]] },
  { id: 'r18', nom: 'Curry de pois chiches', temps: 30, ing: [['pois chiches', 200, 'g', E], ['lait de coco', 150, 'ml', E], ['tomates concassées', 100, 'g', E], ['oignon', 1, 'pièce', F], ['riz', 80, 'g', E]] },
  { id: 'r19', nom: 'Ratatouille', temps: 45, ing: [['aubergine', 0.5, 'pièce', F], ['courgette', 1, 'pièce', F], ['poivron', 1, 'pièce', F], ['tomates', 3, 'pièce', F], ['oignon', 1, 'pièce', F]] },
  { id: 'r20', nom: 'Tartines avocat et oeuf', temps: 10, ing: [['pain', 2, 'tranche', P], ['avocat', 1, 'pièce', F], ['oeufs', 2, 'pièce', C]] },
  { id: 'r21', nom: 'Poêlée de gnocchis courgette mozzarella', temps: 15, ing: [['gnocchis', 200, 'g', E], ['courgette', 1, 'pièce', F], ['mozzarella', 60, 'g', C], ['sauce tomate', 100, 'g', E]] },
  { id: 'r22', nom: 'Risotto aux champignons', temps: 35, ing: [['riz rond', 80, 'g', E], ['champignons', 150, 'g', F], ['oignon', 0.5, 'pièce', F], ['bouillon cube', 1, 'pièce', E], ['parmesan', 30, 'g', C]] },
  { id: 'r23', nom: 'Poisson pané et haricots verts', temps: 20, ing: [['poisson pané', 3, 'pièce', S], ['haricots verts', 150, 'g', S]] },
  { id: 'r24', nom: 'Pancakes', temps: 20, ing: [['farine', 100, 'g', E], ['oeufs', 1, 'pièce', C], ['lait', 150, 'ml', C], ['sucre', 20, 'g', E]] }
];
})();
// Ingredients de base, jamais comptes dans les courses ni retires du stock
const BASE = ['sel', 'poivre', 'huile', 'eau', 'epices'];
