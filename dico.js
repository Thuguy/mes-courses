'use strict';
// Dictionnaire français -> anglais des ingrédients courants (pour interroger l'API en ligne et faire correspondre ton stock).
const DICO_FR_EN = {
  'pâtes': 'pasta', 'riz': 'rice', 'riz rond': 'arborio rice', 'oeufs': 'eggs', 'lait': 'milk', 'beurre': 'butter', 'farine': 'flour', 'sucre': 'sugar',
  'sel': 'salt', 'poivre': 'pepper', 'huile': 'oil', "huile d'olive": 'olive oil', 'eau': 'water', 'épices': 'spice',
  'poulet': 'chicken', 'cuisses de poulet': 'chicken thighs', 'boeuf': 'beef', 'boeuf haché': 'ground beef', 'steak haché': 'ground beef', 'porc': 'pork',
  'jambon': 'ham', 'lardons': 'bacon', 'saucisses': 'sausage', 'dinde': 'turkey', 'canard': 'duck', 'agneau': 'lamb',
  'saumon': 'salmon', 'pavé de saumon': 'salmon', 'thon': 'tuna', 'thon en boîte': 'tuna', 'crevettes': 'shrimp', 'cabillaud': 'cod', 'poisson pané': 'fish sticks',
  'tomates': 'tomato', 'tomates concassées': 'canned tomatoes', 'sauce tomate': 'tomato sauce', 'oignon': 'onion', 'ail': 'garlic', 'carottes': 'carrot',
  'pommes de terre': 'potato', 'poireau': 'leek', 'courgette': 'zucchini', 'aubergine': 'eggplant', 'poivron': 'bell pepper', 'champignons': 'mushroom',
  'brocoli': 'broccoli', 'épinards': 'spinach', 'salade': 'lettuce', 'concombre': 'cucumber', 'avocat': 'avocado', 'haricots verts': 'green beans',
  'haricots rouges': 'kidney beans', 'pois chiches': 'chickpeas', 'lentilles': 'lentils', 'maïs': 'corn', 'petits pois': 'peas', 'chou': 'cabbage',
  'chou-fleur': 'cauliflower', 'céleri': 'celery', 'citron': 'lemon', 'pomme': 'apple', 'banane': 'banana', 'orange': 'orange', 'fraises': 'strawberry',
  'patate douce': 'sweet potato', 'potiron': 'pumpkin', 'courge': 'squash', 'betterave': 'beet', 'radis': 'radish', 'fenouil': 'fennel',
  'parmesan': 'parmesan', 'mozzarella': 'mozzarella', 'emmental râpé': 'cheese', 'fromage': 'cheese', 'fromage râpé': 'cheese', 'chèvre': 'goat cheese',
  'feta': 'feta', 'crème fraîche': 'cream', 'crème': 'cream', 'yaourt': 'yogurt',
  'pain': 'bread', 'pain de mie': 'bread', 'nouilles': 'noodles', 'semoule': 'couscous', 'quinoa': 'quinoa', 'lasagnes': 'lasagna', 'tortillas': 'tortilla',
  'gnocchis': 'gnocchi', 'pâte brisée': 'pie crust', 'pâte à pizza': 'pizza dough', 'chapelure': 'breadcrumbs', 'maïzena': 'cornstarch',
  'lait de coco': 'coconut milk', 'sauce soja': 'soy sauce', 'moutarde': 'mustard', 'vinaigre': 'vinegar', 'bouillon cube': 'bouillon', 'miel': 'honey',
  'chocolat': 'chocolate', 'cacao': 'cocoa', 'levure': 'yeast', 'vin blanc': 'white wine', 'vin rouge': 'red wine',
  'basilic': 'basil', 'persil': 'parsley', 'thym': 'thyme', 'gingembre': 'ginger', 'cumin': 'cumin', 'curry': 'curry', 'paprika': 'paprika',
  'coriandre': 'cilantro', 'menthe': 'mint', 'ciboulette': 'chives', 'romarin': 'rosemary', 'laurier': 'bay leaf', 'cannelle': 'cinnamon', 'vanille': 'vanilla',
  'piment': 'chili pepper', 'olives': 'olives', 'noix': 'walnut', 'amandes': 'almond', 'cacahuètes': 'peanut', 'noix de coco': 'coconut', 'tofu': 'tofu',
  "flocons d'avoine": 'oats', 'merguez': 'merguez sausage', 'pesto': 'pesto', 'gorgonzola': 'gorgonzola', 'galettes de sarrasin': 'buckwheat crepes',
  'pain à burger': 'hamburger bun', 'houmous': 'hummus', 'mayonnaise': 'mayonnaise', 'béchamel': 'bechamel sauce', 'vinaigrette': 'vinaigrette',
  'bouillon de légumes': 'vegetable broth', 'farine de sarrasin': 'buckwheat flour', 'farine de riz': 'rice flour', 'graines de chia': 'chia seeds', 'mascarpone': 'mascarpone', 'reblochon': 'reblochon', 'fromage blanc': 'cottage cheese', 'café': 'coffee', 'biscuits à la cuillère': 'ladyfingers'
};
