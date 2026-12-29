import { byId, extras, sauces, SAUCE_INCLUDED, SAUCE_PRICE, MENU_DISCOUNT, Product } from './catalogue';

export interface Meal { main?: string; side?: string; drink?: string; extras: string[]; sauces: string[] }
export interface Line { key: string; label: string; details: string[]; unit: number; qty: number; image: string }

export const unitPrice = (p: Product, opts: string[]) => p.price + p.options.filter(o => opts.includes(o.id)).reduce((s, o) => s + o.price, 0);
export function mealPrice(m: Meal) {
  let t = 0;
  for (const id of [m.main, m.side, m.drink]) if (id) t += byId(id).price;
  t += extras.filter(e => m.extras.includes(e.id)).reduce((s, e) => s + e.price, 0);
  t += Math.max(0, m.sauces.length - SAUCE_INCLUDED) * SAUCE_PRICE;
  if (m.main && m.side && m.drink) t -= MENU_DISCOUNT;
  return t;
}
export function productLine(p: Product, opts: string[], qty: number): Line {
  const picked = p.options.filter(o => opts.includes(o.id));
  return { key: p.id + ':' + picked.map(o => o.id).join(','), label: p.name, details: picked.map(o => o.label), unit: unitPrice(p, opts), qty, image: p.id };
}
export function mealLine(m: Meal): Line {
  const details = [
    ...[m.side, m.drink].filter(Boolean).map(id => byId(id!).name),
    ...extras.filter(e => m.extras.includes(e.id)).map(e => '+ ' + e.label),
    ...sauces.filter(s => m.sauces.includes(s.id)).map(s => s.label),
  ];
  return { key: 'meal:' + JSON.stringify([m.main, m.side, m.drink, [...m.extras].sort(), [...m.sauces].sort()]), label: 'Menu ' + byId(m.main!).name, details, unit: mealPrice(m), qty: 1, image: m.main! };
}
export const cartTotal = (lines: Line[]) => lines.reduce((s, l) => s + l.unit * l.qty, 0);
