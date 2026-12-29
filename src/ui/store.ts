import { useEffect, useState } from 'react';
import { products, byId } from '../data/catalogue';
import { Line, Meal, productLine, mealLine } from '../data/pricing';
import { tableSpots } from '../data/tables';

export function useStored<T>(key: string, initial: T, clean: (v: any) => T) {
  const [value, set] = useState<T>(() => {
    try { const raw = localStorage.getItem(key); if (raw) return clean(JSON.parse(raw)); } catch { /* ignore */ }
    return initial;
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } }, [key, value]);
  return [value, set] as const;
}

/* ---- panier : on ne stocke que les choix, les prix sont toujours relus dans le catalogue ---- */
export type CartItem = { kind: 'product'; id: string; opts: string[]; qty: number } | { kind: 'meal'; meal: Meal; qty: number };
export const toLine = (c: CartItem): Line => (c.kind === 'product' ? productLine(byId(c.id), c.opts, c.qty) : { ...mealLine(c.meal), qty: c.qty });
const exists = (id?: string) => !id || products.some(p => p.id === id);
export const cleanCart = (v: any): CartItem[] => (Array.isArray(v) ? v : []).filter((c: any) =>
  c && Number.isInteger(c.qty) && c.qty > 0 && (c.kind === 'product'
    ? products.some(p => p.id === c.id) && Array.isArray(c.opts)
    : c.kind === 'meal' && c.meal?.main && [c.meal.main, c.meal.side, c.meal.drink].every(exists) && Array.isArray(c.meal.extras) && Array.isArray(c.meal.sauces)));
export function addToCart(cart: CartItem[], item: CartItem): CartItem[] {
  const key = toLine(item).key, i = cart.findIndex(c => toLine(c).key === key);
  return i < 0 ? [...cart, item] : cart.map((c, k) => (k === i ? { ...c, qty: Math.min(99, c.qty + item.qty) } : c));
}

/* ---- réservations ---- */
export interface Booking { ref: string; table: string; name: string; guests: number; date: string; time: string }
export const cleanBookings = (v: any): Booking[] => (Array.isArray(v) ? v : []).filter((b: any) => b && b.ref && b.table && b.date && b.time);
export const slots = Array.from({ length: 22 }, (_, i) => `${String(11 + Math.floor((i + 1) / 2)).padStart(2, '0')}:${(i + 1) % 2 ? '30' : '00'}`);
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const isPast = (date: string, time: string) => new Date(`${date}T${time}`).getTime() <= Date.now();
export function firstSlot() {
  const now = new Date(), today = localDate(now), next = slots.find(t => !isPast(today, t));
  if (next) return { date: today, time: next };
  now.setDate(now.getDate() + 1);
  return { date: localDate(now), time: '12:00' };
}
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
/** Disponibilités FICTIVES (démo) + les réservations faites sur cet appareil (durée 1 h 30). */
export function unavailableTables(date: string, time: string, bookings: Booking[]) {
  const taken = new Set<string>();
  for (const t of tableSpots) {
    let h = 17;
    for (const ch of `${date}|${time}|${t.id}`) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    if (h % 9 < 2) taken.add(t.id);
  }
  for (const b of bookings) if (b.date === date && Math.abs(minutes(b.time) - minutes(time)) < 90) taken.add(b.table);
  return taken;
}
