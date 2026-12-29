import { useMemo, useState } from 'react';
import { LuArrowLeft, LuArrowRight, LuShoppingBag, LuCheck } from 'react-icons/lu';
import { products, extras, sauces, byId, fcfa, MENU_DISCOUNT, SAUCE_INCLUDED, SAUCE_PRICE, CategoryId } from '../data/catalogue';
import { Meal, mealPrice } from '../data/pricing';
import type { Item } from '../scene/food';
import { Screen, Stage, Chip, Btn, img } from './common';
import { CartItem } from './store';

const steps = ['Plat', 'Accompagnement', 'Boisson', 'Suppléments', 'Sauces'];
const mains: CategoryId[] = ['burgers', 'tacos', 'sandwiches', 'pizzas', 'chicken'];

export function Builder({ is3D, low, onClose, onAdd }: { is3D: boolean; low: boolean; onClose: () => void; onAdd: (c: CartItem) => void }) {
  const [step, setStep] = useState(0);
  const [meal, setMeal] = useState<Meal>({ extras: [], sauces: [] });
  const toggle = (k: 'extras' | 'sauces', id: string) => setMeal(m => ({ ...m, [k]: m[k].includes(id) ? m[k].filter(x => x !== id) : [...m[k], id] }));
  const items = useMemo(() => {
    const out: Item[] = [];
    if (meal.main) out.push({ id: meal.main, add: meal.extras, size: 2.5 });
    if (meal.side) out.push({ id: meal.side, pos: [2.15, -0.5], size: 1.8 });
    if (meal.drink) out.push({ id: meal.drink, pos: [-1.9, -0.6], size: 1.9 });
    meal.sauces.forEach((s, i) => out.push({ id: s, pos: [-1.05 + i * 0.72, 1.7], size: 0.62 }));
    return out;
  }, [meal]);

  const choice = (kind: 'main' | 'side' | 'drink', cats: CategoryId[]) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
      {products.filter(p => cats.includes(p.category)).map(p => (
        <button type="button" key={p.id} aria-pressed={meal[kind] === p.id}
          onClick={() => setMeal(m => ({ ...m, [kind]: kind !== 'main' && m[kind] === p.id ? undefined : p.id }))}
          className={`group relative rounded-2xl border p-2 text-center transition ${meal[kind] === p.id ? 'border-flame bg-flame/10' : 'border-cream/10 hover:border-cream/35'}`}>
          {meal[kind] === p.id && <LuCheck className="absolute right-2 top-2 text-flame" />}
          <img src={img(p.id)} alt="" loading="lazy" className="mx-auto h-20 w-full object-contain transition duration-300 group-hover:scale-110" />
          <span className="block text-sm font-bold leading-tight">{p.name}</span><span className="text-xs text-flame">{fcfa(p.price)}</span>
        </button>
      ))}
    </div>
  );
  const complete = meal.main && meal.side && meal.drink;
  return (
    <Screen title="Composez votre menu" kicker="Cinq étapes, à votre goût" onClose={onClose}>
      <ol className="scroll-x mt-3 flex shrink-0 gap-2 px-5 md:px-10">
        {steps.map((s, i) => (
          <li key={s}><button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)} disabled={i > 0 && !meal.main}
            className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition disabled:opacity-35 ${i === step ? 'border-flame bg-flame text-char font-bold' : 'border-cream/20 hover:border-cream/50'}`}>{i + 1}. {s}</button></li>
        ))}
      </ol>
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[300px_1fr_260px] xl:grid-cols-[400px_1fr_300px]">
        <div key={step} className="slide-left order-2 min-h-0 flex-1 overflow-y-auto px-5 py-3 md:px-10 lg:order-1 lg:pr-0">
          {step === 0 && choice('main', mains)}
          {step === 1 && choice('side', ['sides'])}
          {step === 2 && choice('drink', ['drinks'])}
          {step === 3 && <div className="flex flex-col gap-2">
            {extras.map(e => <Chip key={e.id} on={meal.extras.includes(e.id)} onClick={() => toggle('extras', e.id)}><span className="flex-1 text-left">{e.label}</span><span className="text-xs text-cream/50">+{fcfa(e.price)}</span></Chip>)}
            {meal.main && byId(meal.main).category !== 'burgers' && <p className="mt-1 text-xs text-cream/45">Les suppléments sont servis avec votre plat ; l’aperçu 3D ne les montre que sur les burgers.</p>}
          </div>}
          {step === 4 && <div className="flex flex-col gap-2">
            <p className="text-sm text-cream/60">{SAUCE_INCLUDED} sauce offerte, puis {fcfa(SAUCE_PRICE)} par sauce.</p>
            {sauces.map(s => <Chip key={s.id} on={meal.sauces.includes(s.id)} onClick={() => toggle('sauces', s.id)}><span className="flex-1 text-left">{s.label}</span></Chip>)}
          </div>}
        </div>
        <div className="stage-glow order-1 h-[28vh] min-h-44 shrink-0 lg:order-2 lg:h-auto lg:min-h-0">
          {items.length && meal.main ? <Stage items={items} is3D={is3D} low={low} label="Votre menu" />
            : <p className="flex h-full items-center justify-center px-8 text-center font-display text-2xl uppercase text-cream/30">Choisissez d’abord votre plat</p>}
        </div>
        <aside className="order-3 flex shrink-0 flex-col border-t border-cream/10 px-5 py-3 md:px-10 lg:border-t-0 lg:pl-0">
          <ul className="hidden text-sm text-cream/75 lg:block">
            {[meal.main, meal.side, meal.drink].filter(Boolean).map(id => <li key={id} className="flex justify-between gap-3 border-b border-cream/10 py-2"><span>{byId(id!).name}</span><span className="whitespace-nowrap">{fcfa(byId(id!).price)}</span></li>)}
            {extras.filter(e => meal.extras.includes(e.id)).map(e => <li key={e.id} className="flex justify-between border-b border-cream/10 py-2"><span>+ {e.label}</span><span>{fcfa(e.price)}</span></li>)}
            {meal.sauces.length > 0 && <li className="flex justify-between gap-3 border-b border-cream/10 py-2"><span>{sauces.filter(s => meal.sauces.includes(s.id)).map(s => s.label).join(', ')}</span><span className="whitespace-nowrap">{fcfa(Math.max(0, meal.sauces.length - SAUCE_INCLUDED) * SAUCE_PRICE)}</span></li>}
            {complete && <li className="flex justify-between py-2 text-flame"><span>Remise menu complet</span><span>−{fcfa(MENU_DISCOUNT)}</span></li>}
          </ul>
          <div className="mt-auto flex items-baseline justify-between py-2">
            <span className="label">Total</span><span data-testid="meal-total" className="font-display text-3xl text-flame" aria-live="polite">{fcfa(mealPrice(meal))}</span>
          </div>
          {!complete && meal.main && <p className="pb-2 text-xs text-cream/50">Ajoutez accompagnement et boisson : {fcfa(MENU_DISCOUNT)} de remise.</p>}
          <div className="flex gap-2">
            <Btn variant="ghost" className="!px-4" aria-label="Étape précédente" disabled={step === 0} onClick={() => setStep(step - 1)}><LuArrowLeft /></Btn>
            {step < 4 && <Btn variant="ghost" className="flex-1 !px-3" disabled={!meal.main} onClick={() => setStep(step + 1)}>Suivant<LuArrowRight /></Btn>}
            <Btn className="flex-1 !px-3" disabled={!meal.main} onClick={() => onAdd({ kind: 'meal', meal, qty: 1 })}><LuShoppingBag />Ajouter</Btn>
          </div>
        </aside>
      </div>
    </Screen>
  );
}
