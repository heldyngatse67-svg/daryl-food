import { useState } from 'react';
import { LuX, LuTrash2, LuUtensils, LuShoppingBag, LuBike, LuShieldAlert, LuArrowLeft, LuClipboardCheck } from 'react-icons/lu';
import { fcfa, DELIVERY_FEE } from '../data/catalogue';
import { cartTotal } from '../data/pricing';
import { submitOrder, Service } from '../data/orders';
import { Btn, Qty, img } from './common';
import { CartItem, toLine } from './store';
import { play } from '../audio/sound';

const services: [Service, string, any][] = [['dine-in', 'Sur place', LuUtensils], ['takeaway', 'À emporter', LuShoppingBag], ['delivery', 'Livraison', LuBike]];

export function Cart({ cart, setCart, onClose, onBrowse, defaultName, defaultTable }:
  { cart: CartItem[]; setCart: (c: CartItem[]) => void; onClose: () => void; onBrowse: () => void; defaultName: string; defaultTable: string }) {
  const [view, setView] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [service, setService] = useState<Service>('dine-in');
  const [form, setForm] = useState({ name: defaultName, phone: '', address: '', table: defaultTable, note: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ reference: string; total: number; service: string; items: string[] } | null>(null);
  const [sending, setSending] = useState(false);
  const lines = cart.map(toLine);
  const sub = cartTotal(lines), fee = service === 'delivery' && lines.length ? DELIVERY_FEE : 0, total = sub + fee;
  const setQty = (i: number, qty: number) => setCart(cart.map((c, k) => (k === i ? { ...c, qty } : c)));

  const confirm = async (e: any) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (form.name.trim().length < 2) err.name = 'Indiquez votre nom.';
    if (form.phone.replace(/\D/g, '').length < 8 || /[^\d\s+().-]/.test(form.phone)) err.phone = 'Numéro invalide (8 chiffres au minimum).';
    if (service === 'delivery' && form.address.trim().length < 6) err.address = 'Indiquez l’adresse de livraison.';
    setErrors(err);
    if (Object.keys(err).length || !lines.length || sending) return;
    setSending(true);
    const { reference } = await submitOrder({
      service, name: form.name.trim(), phone: form.phone.trim(), note: form.note.trim() || undefined,
      address: service === 'delivery' ? form.address.trim() : undefined, table: service === 'dine-in' ? form.table.trim() || undefined : undefined,
      lines: lines.map(l => ({ label: l.label, qty: l.qty, unit: l.unit })), total,
    });
    setDone({ reference, total, service: services.find(s => s[0] === service)![1], items: lines.map(l => `${l.qty} × ${l.label}`) });
    setView('done'); setCart([]); setSending(false); play('confirm');
  };
  const field = (key: keyof typeof form, label: string, props: any = {}) => (
    <label className="block text-sm">
      <span className="label">{label}</span>
      <input {...props} name={key} className="field mt-1" value={form[key]} onChange={e => { setForm({ ...form, [key]: e.target.value }); setErrors(err => ({ ...err, [key]: '' })); }} aria-invalid={!!errors[key]} />
      {errors[key] && <span role="alert" className="mt-1 block text-xs text-[#ff7b6b]">{errors[key]}</span>}
    </label>
  );
  const demo = (
    <p className="flex gap-3 rounded-2xl border border-flame/40 bg-flame/10 p-3 text-xs leading-5 text-cream/85">
      <LuShieldAlert className="mt-0.5 shrink-0 text-lg text-flame" />
      <span><b>Démonstration.</b> Le paiement en ligne n’est pas connecté : aucun montant n’est débité et la commande n’est pas transmise au restaurant.</span>
    </p>
  );

  return (
    <div className="absolute inset-0 z-40 flex justify-end">
      <button type="button" aria-label="Fermer le panier" className="flex-1 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="Panier" className="slide-right flex h-full w-full max-w-md flex-col border-l border-cream/10 bg-coal">
        <header className="flex items-center justify-between px-5 py-4">
          <h2 className="font-display text-3xl uppercase">{view === 'cart' ? 'Votre panier' : view === 'checkout' ? 'Finaliser' : 'C’est noté'}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="icon-btn"><LuX /></button>
        </header>
        {view === 'done' && done ? (
          <div className="flex-1 overflow-y-auto px-5 pb-6 text-center">
            <LuClipboardCheck className="rise mx-auto mt-6 text-6xl text-flame" />
            <p className="mt-4 label">Commande de démonstration</p>
            <p className="font-display text-4xl">{done.reference}</p>
            <ul className="mx-auto mt-4 max-w-xs text-sm text-cream/75">{done.items.map((t, i) => <li key={i}>{t}</li>)}</ul>
            <p className="mt-3">{done.service} · <b className="text-flame">{fcfa(done.total)}</b> · <b>non payée</b></p>
            <div className="mt-5 text-left">{demo}</div>
            <Btn className="mt-6" onClick={onClose}>Retour au restaurant</Btn>
          </div>
        ) : !lines.length ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <LuShoppingBag className="text-5xl text-cream/25" /><p className="text-cream/60">Votre panier est vide.</p><Btn onClick={onBrowse}>Voir la carte</Btn>
          </div>
        ) : view === 'cart' ? (
          <>
            <ul className="flex-1 overflow-y-auto px-5">
              {lines.map((l, i) => (
                <li key={l.key} className="rise flex gap-3 border-b border-cream/10 py-3">
                  <img src={img(l.image)} alt="" className="h-16 w-16 shrink-0 object-contain" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-tight">{l.label}</p>
                    {l.details.length > 0 && <p className="text-xs text-cream/55">{l.details.join(' · ')}</p>}
                    <p className="text-xs text-cream/45">{fcfa(l.unit)} l’unité</p>
                    <div className="mt-2 flex items-center justify-between">
                      <Qty value={l.qty} onChange={n => setQty(i, n)} />
                      <span className="font-bold text-flame">{fcfa(l.unit * l.qty)}</span>
                      <button type="button" className="qty-btn" aria-label={'Retirer ' + l.label} onClick={() => setCart(cart.filter((_, k) => k !== i))}><LuTrash2 /></button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <footer className="border-t border-cream/10 px-5 py-4">
              <p className="flex items-baseline justify-between"><span className="label">Sous-total</span><span data-testid="cart-total" className="font-display text-3xl text-flame">{fcfa(sub)}</span></p>
              <Btn className="mt-3 w-full" onClick={() => setView('checkout')}>Commander</Btn>
            </footer>
          </>
        ) : (
          <form onSubmit={confirm} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4">
              <div role="radiogroup" aria-label="Mode de service" className="grid grid-cols-3 gap-2">
                {services.map(([id, label, Icon]) => (
                  <button type="button" role="radio" aria-checked={service === id} key={id} onClick={() => setService(id)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border py-3 text-xs font-bold transition ${service === id ? 'border-flame bg-flame/15' : 'border-cream/15 text-cream/60'}`}>
                    <Icon className="text-xl" />{label}
                  </button>
                ))}
              </div>
              {field('name', 'Nom', { autoComplete: 'name' })}
              {field('phone', 'Téléphone', { type: 'tel', autoComplete: 'tel' })}
              {service === 'delivery' && field('address', 'Adresse de livraison', { autoComplete: 'street-address' })}
              {service === 'dine-in' && field('table', 'Numéro de table (facultatif)', { inputMode: 'numeric' })}
              {field('note', 'Remarque (facultatif)')}
              <dl className="border-t border-cream/10 pt-3 text-sm">
                <div className="flex justify-between"><dt>Articles</dt><dd>{fcfa(sub)}</dd></div>
                {fee > 0 && <div className="flex justify-between"><dt>Livraison</dt><dd>{fcfa(fee)}</dd></div>}
                <div className="mt-1 flex items-baseline justify-between"><dt className="label">Total</dt><dd data-testid="order-total" className="font-display text-3xl text-flame">{fcfa(total)}</dd></div>
              </dl>
              {demo}
            </div>
            <footer className="flex gap-2 border-t border-cream/10 px-5 py-4">
              <Btn variant="ghost" className="!px-4" aria-label="Retour au panier" onClick={() => setView('cart')}><LuArrowLeft /></Btn>
              <Btn type="submit" className="flex-1" disabled={sending}>Confirmer (démo)</Btn>
            </footer>
          </form>
        )}
      </aside>
    </div>
  );
}
