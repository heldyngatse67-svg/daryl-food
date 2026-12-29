import { useState } from 'react';
import { LuShoppingBag } from 'react-icons/lu';
import { categories, products, fcfa, CategoryId } from '../data/catalogue';
import { unitPrice } from '../data/pricing';
import { Screen, Stage, Qty, Chip, Btn, img } from './common';
import { CartItem } from './store';

export function Menu({ is3D, low, onClose, onAdd }: { is3D: boolean; low: boolean; onClose: () => void; onAdd: (c: CartItem) => void }) {
  const [cat, setCat] = useState<CategoryId>('burgers');
  const [pid, setPid] = useState(products[0].id);
  const [opts, setOpts] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const list = products.filter(p => p.category === cat);
  const p = products.find(x => x.id === pid)!;
  const pick = (id: string) => { setPid(id); setOpts([]); setQty(1); };
  const price = unitPrice(p, opts) * qty;
  return (
    <Screen title="La carte" kicker="Faites votre choix" onClose={onClose}>
      <nav aria-label="Catégories" className="scroll-x mt-3 flex shrink-0 gap-6 border-b border-cream/10 px-5 md:px-10">
        {categories.map(c => (
          <button type="button" key={c.id} aria-current={c.id === cat} onClick={() => { setCat(c.id); pick(products.find(x => x.category === c.id)!.id); }}
            className={`whitespace-nowrap border-b-2 py-3 font-display text-lg uppercase tracking-wide transition ${c.id === cat ? 'border-flame text-flame' : 'border-transparent text-cream/50 hover:text-cream'}`}>{c.label}</button>
        ))}
      </nav>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[300px_1fr_300px] lg:grid-rows-1 lg:overflow-hidden xl:grid-cols-[340px_1fr_360px]">
        <div key={'i' + pid} className="slide-left order-2 shrink-0 px-5 py-4 md:px-10 lg:order-1 lg:overflow-y-auto lg:pr-0">
          <h3 className="font-display text-4xl uppercase leading-[.95] xl:text-5xl">{p.name}</h3>
          <p className="mt-3 text-cream/70">{p.description}</p>
          <p className="mt-4 font-display text-3xl text-flame">{fcfa(unitPrice(p, opts))}</p>
          <h4 className="label mt-6">Ingrédients</h4>
          <ul className="mt-2 flex flex-wrap gap-1.5 text-sm text-cream/80">{p.ingredients.map(i => <li key={i} className="rounded-md border border-cream/10 px-2.5 py-1">{i}</li>)}</ul>
        </div>
        <div className="stage-glow relative order-1 h-[36vh] min-h-56 shrink-0 lg:order-2 lg:h-auto lg:min-h-0">
          <Stage items={[{ id: pid, opts }]} is3D={is3D} low={low} label={p.name} />
          {is3D && <p className="pointer-events-none absolute inset-x-0 top-1 text-center text-[11px] uppercase tracking-[.3em] text-cream/35">Glissez pour tourner</p>}
        </div>
        <div key={'o' + pid} className="slide-right order-3 flex shrink-0 flex-col px-5 py-4 md:px-10 lg:overflow-y-auto lg:pl-0">
          <h4 className="label">Personnaliser</h4>
          <div className="mt-3 flex flex-wrap gap-2 lg:flex-col lg:items-stretch">
            {p.options.map(o => (
              <Chip key={o.id} on={opts.includes(o.id)} onClick={() => setOpts(opts.includes(o.id) ? opts.filter(x => x !== o.id) : [...opts, o.id])}>
                <span className="flex-1 text-left">{o.label}</span><span className="text-xs text-cream/50">{o.price ? '+' + fcfa(o.price) : 'offert'}</span>
              </Chip>
            ))}
          </div>
          <div className="sticky bottom-0 mt-5 flex items-center gap-3 bg-char/90 py-3 lg:mt-auto lg:flex-col">
            <Qty value={qty} onChange={setQty} />
            <Btn className="flex-1 whitespace-nowrap !px-3 lg:w-full lg:flex-none" onClick={() => onAdd({ kind: 'product', id: pid, opts, qty })}><LuShoppingBag className="text-base" />Ajouter · {fcfa(price)}</Btn>
          </div>
        </div>
      </div>
      <div key={cat} className="scroll-x flex shrink-0 gap-3 border-t border-cream/10 bg-black/40 px-5 py-3 md:px-10 [&>:first-child]:ml-auto [&>:last-child]:mr-auto">
        {list.map((x, i) => (
          <button type="button" key={x.id} onClick={() => pick(x.id)} aria-pressed={x.id === pid} style={{ animationDelay: i * 70 + 'ms' }}
            className={`rise group flex w-56 shrink-0 items-center gap-2 rounded-2xl border p-2 text-left transition ${x.id === pid ? 'border-flame bg-flame/10' : 'border-transparent hover:border-cream/20'}`}>
            <img src={img(x.id)} alt="" className="h-14 w-14 object-contain transition duration-300 group-hover:scale-110" />
            <span className="min-w-0"><span className="block truncate text-sm font-bold">{x.name}</span><span className="text-xs text-flame">{fcfa(x.price)}</span></span>
          </button>
        ))}
      </div>
    </Screen>
  );
}
