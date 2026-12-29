/**
 * CATALOGUE DARYL'S FOOD — c'est LE fichier à modifier pour changer la carte.
 * Prix en FCFA (exemples). `model` choisit le modèle 3D (voir src/scene/food.ts).
 * Après une modification : `node scripts/build.mjs` puis `node scripts/shoot.mjs` (photos).
 */
export type CategoryId = 'burgers' | 'tacos' | 'sandwiches' | 'pizzas' | 'chicken' | 'sides' | 'drinks' | 'desserts';
export interface Option { id: string; label: string; price: number }
export interface Product {
  id: string; category: CategoryId; name: string; description: string; price: number;
  ingredients: string[]; options: Option[]; model: string; variant?: string;
}

export const categories: { id: CategoryId; label: string }[] = [
  { id: 'burgers', label: 'Burgers' }, { id: 'tacos', label: 'Tacos' }, { id: 'sandwiches', label: 'Sandwichs' }, { id: 'pizzas', label: 'Pizzas' },
  { id: 'chicken', label: 'Poulet' }, { id: 'sides', label: 'Frites & à-côtés' }, { id: 'drinks', label: 'Boissons' }, { id: 'desserts', label: 'Desserts' },
];

const o = (id: string, label: string, price = 0): Option => ({ id, label, price });
const burgerOpts = [o('extraCheese', 'Cheddar en plus', 300), o('doublePatty', 'Double steak', 1200), o('noOnion', 'Sans oignons'), o('noTomato', 'Sans tomate')];
const tacoOpts = [o('gratine', 'Gratiné au fromage', 500), o('extraMeat', 'Supplément viande', 800), o('spicy', 'Très pimenté')];
const sandOpts = [o('extraCheese', 'Fromage en plus', 300), o('noTomato', 'Sans tomate'), o('spicy', 'Sauce piquante')];
const pizzaOpts = [o('large', 'Grande taille', 2000), o('extraCheese', 'Supplément mozzarella', 700), o('spicy', 'Huile pimentée')];
const chickOpts = [o('extraPiece', '2 morceaux en plus', 1200), o('spicy', 'Marinade piquante')];
const sideOpts = [o('large', 'Grande portion', 500), o('cheeseSauce', 'Sauce cheddar', 300)];
const drinkOpts = [o('large', 'Grand format 50 cl', 300), o('noIce', 'Sans glaçons')];
const dessertOpts = [o('topping', 'Nappage en plus', 300)];

const P = (id: string, category: CategoryId, name: string, price: number, model: string, description: string, ingredients: string, options: Option[], variant?: string): Product =>
  ({ id, category, name, price, model, description, ingredients: ingredients.split(', '), options, variant });

export const products: Product[] = [
  P('daryl-signature', 'burgers', "Le Daryl's Signature", 4500, 'burger', 'Notre icône : bœuf grillé à la flamme, cheddar fondant et sauce maison fumée.', 'Pain brioché, Bœuf 150 g, Cheddar, Salade, Tomate, Oignon rouge, Cornichons, Sauce Daryl', burgerOpts),
  P('inferno', 'burgers', 'Inferno', 4800, 'burger', 'Pour les amateurs de feu : sauce piment et cheddar.', 'Pain brioché, Bœuf 150 g, Cheddar, Sauce piment, Oignon rouge, Salade, Tomate', burgerOpts, 'hot'),
  P('crispy-chicken', 'burgers', 'Crispy Chicken', 4000, 'burger', 'Filet de poulet ultra croustillant et mayonnaise citronnée.', 'Pain brioché, Poulet pané, Salade, Tomate, Oignon, Mayo citron', burgerOpts, 'chicken'),
  P('tacos-classic', 'tacos', 'Tacos Classique', 3000, 'tacos', 'Galette croustillante, viande hachée épicée et fromage.', 'Tortilla, Bœuf haché, Cheddar, Salade, Tomate', tacoOpts),
  P('tacos-poulet', 'tacos', 'Tacos Poulet Braisé', 3500, 'tacos', 'Poulet braisé effiloché et sauce blanche.', 'Tortilla, Poulet braisé, Cheddar, Salade, Tomate, Sauce blanche', tacoOpts, 'chicken'),
  P('club', 'sandwiches', 'Club Daryl', 3200, 'sandwich', 'Baguette dorée, poulet grillé et crudités.', 'Baguette, Poulet grillé, Cheddar, Salade, Tomate, Mayonnaise', sandOpts, 'chicken'),
  P('steak-sandwich', 'sandwiches', 'Steak & Oignons', 3800, 'sandwich', 'Lamelles de bœuf saisies et oignons.', 'Baguette, Bœuf, Oignons, Cheddar, Salade, Tomate', sandOpts),
  P('margherita', 'pizzas', 'Margherita', 4000, 'pizza', "La simplicité parfaite, basilic et mozzarella.", 'Pâte maison, Sauce tomate, Mozzarella, Basilic', pizzaOpts, 'margherita'),
  P('pepperoni', 'pizzas', 'Pepperoni', 5000, 'pizza', 'Généreuse en pepperoni de bœuf.', 'Pâte maison, Sauce tomate, Mozzarella, Pepperoni de bœuf', pizzaOpts, 'pepperoni'),
  P('supreme', 'pizzas', 'Suprême Daryl', 5800, 'pizza', 'Pepperoni, poivrons, olives et basilic.', 'Pâte maison, Sauce tomate, Mozzarella, Pepperoni de bœuf, Poivrons, Olives, Basilic', pizzaOpts, 'supreme'),
  P('bucket', 'chicken', 'Bucket Croustillant', 6500, 'bucket', 'Morceaux de poulet panés à partager.', 'Poulet, Panure aux épices, Sel', chickOpts),
  P('tenders', 'chicken', 'Tenders x5', 3500, 'tenders', 'Aiguillettes tendres, panure dorée.', 'Filet de poulet, Panure, Sauce au choix', chickOpts),
  P('wings', 'chicken', 'Wings Braisées x6', 3800, 'wings', 'Ailes marinées et laquées.', 'Ailes de poulet, Ail, Gingembre, Piment doux', chickOpts),
  P('fries', 'sides', 'Frites Maison', 1000, 'fries', "Coupées sur place, dorées et salées à point.", 'Pommes de terre, Huile végétale, Sel', sideOpts),
  P('onion-rings', 'sides', 'Onion Rings', 1500, 'rings', "Rondelles d'oignon en panure légère.", 'Oignon, Panure, Sel', sideOpts),
  P('alloco', 'sides', 'Alloco', 1200, 'alloco', 'Banane plantain mûre frite, un classique.', 'Banane plantain, Huile végétale, Sel', sideOpts),
  P('salad', 'sides', 'Salade Fraîcheur', 1800, 'salad', 'Feuilles croquantes et tomates.', 'Laitue, Tomate, Oignon rouge, Vinaigrette', sideOpts),
  P('cola', 'drinks', 'Cola Glacé', 700, 'soda', 'Le classique bien frais.', 'Boisson gazeuse, Glaçons', drinkOpts, 'cola'),
  P('bissap', 'drinks', 'Bissap Maison', 800, 'glass', "Infusion d'hibiscus à la menthe.", 'Hibiscus, Menthe, Sucre de canne', drinkOpts, 'bissap'),
  P('ginger', 'drinks', 'Gingembre Citron', 800, 'glass', 'Vif et désaltérant.', 'Gingembre, Citron, Sucre de canne', drinkOpts, 'ginger'),
  P('shake', 'drinks', 'Milkshake Vanille', 1800, 'shake', 'Onctueux, coiffé de chantilly.', 'Lait, Glace vanille, Chantilly', drinkOpts),
  P('sundae', 'desserts', 'Sundae Choco', 1500, 'sundae', 'Glace vanille et chocolat chaud.', 'Glace vanille, Sauce chocolat, Cerise', dessertOpts),
  P('brownie', 'desserts', 'Brownie Fondant', 1500, 'brownie', 'Cœur moelleux au chocolat noir.', 'Chocolat noir, Beurre, Œufs, Farine', dessertOpts),
  P('donut', 'desserts', 'Donut Glacé', 1000, 'donut', 'Glaçage fraise et éclats colorés.', 'Pâte briochée, Glaçage fraise, Vermicelles', dessertOpts),
];

export const extras: Option[] = [o('x-cheese', 'Cheddar', 300), o('x-egg', 'Œuf au plat', 400), o('x-bacon', 'Bacon de bœuf', 700), o('x-jalapeno', 'Piments jalapeño', 200)];
export const sauces: Option[] = [o('s-daryl', 'Sauce Daryl'), o('s-bbq', 'Barbecue fumée'), o('s-piment', 'Piment maison'), o('s-blanche', 'Sauce blanche')];
export const SAUCE_INCLUDED = 1;
export const SAUCE_PRICE = 200;
export const MENU_DISCOUNT = 500; // remise quand plat + accompagnement + boisson
export const DELIVERY_FEE = 1000;

export const fcfa = (n: number) => n.toLocaleString('fr-FR').replace(/\u202f/g, ' ') + ' FCFA';
export const byId = (id: string) => products.find(p => p.id === id)!;
