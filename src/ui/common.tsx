import { useEffect, useRef, useState, ReactNode } from 'react';
import { LuX, LuMinus, LuPlus, LuCheck } from 'react-icons/lu';
import { FoodViewer } from '../engine/viewer';
import { HIGH, LOW } from '../engine/renderer';
import type { Item } from '../scene/food';

export const img = (id: string) => `assets/products/${id}.webp`;

export function Btn({ children, variant = 'primary', className = '', ...p }: any) {
  const look = variant === 'primary' ? 'bg-flame text-char hover:bg-[#ff9440] shadow-[0_8px_30px_-8px_rgba(255,122,26,.6)]'
    : variant === 'ghost' ? 'border border-cream/25 text-cream hover:border-flame hover:text-flame bg-char/40 backdrop-blur'
    : 'text-cream/70 hover:text-flame';
  return <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold uppercase tracking-wider transition duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-35 disabled:pointer-events-none ${look} ${className}`}>{children}</button>;
}

export function Screen({ title, kicker, onClose, children }: { title: string; kicker: string; onClose: () => void; children: ReactNode }) {
  return (
    <section role="dialog" aria-modal="true" aria-label={title} className="screen absolute inset-0 z-30 flex flex-col pt-16">
      <header className="flex items-end justify-between gap-4 px-5 pt-3 md:px-10">
        <div className="rise">
          <p className="text-[11px] font-bold uppercase tracking-[.35em] text-flame">{kicker}</p>
          <h2 className="font-display text-3xl uppercase leading-none md:text-5xl">{title}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer" className="icon-btn"><LuX /></button>
      </header>
      {children}
    </section>
  );
}

/** Rotating 3D dish, with the rendered photo as fallback. */
export function Stage({ items, is3D, low, label }: { items: Item[]; is3D: boolean; low: boolean; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), viewer = useRef<FoodViewer | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(items), main = useRef('');
  useEffect(() => {
    if (!is3D || !canvas.current) return;
    try { viewer.current = new FoodViewer(canvas.current, low ? LOW : HIGH); } catch { setFailed(true); }
    main.current = '';
    return () => { viewer.current?.dispose(); viewer.current = null; };
  }, [is3D, low]);
  useEffect(() => {
    if (!viewer.current || !items.length) return;
    viewer.current.show(items, main.current !== items[0].id); // replay the reveal only when the dish changes
    main.current = items[0].id;
  }, [key, is3D, low]);
  if (!is3D || failed) return (
    <div className="flex h-full w-full items-center justify-center gap-2 p-4" role="img" aria-label={label}>
      {items.filter(i => !i.id.startsWith('s-')).map(i => <img key={i.id} src={img(i.id)} alt="" className="floaty max-h-full min-w-0 max-w-full flex-1 object-contain" />)}
    </div>
  );
  return <canvas key={String(low)} ref={canvas} aria-label={label + ' en 3D, glisser pour tourner'} className="h-full w-full cursor-grab touch-none active:cursor-grabbing" />;
}

export function Qty({ value, onChange, min = 1 }: { value: number; onChange: (n: number) => void; min?: number }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-cream/20 p-1">
      <button type="button" className="qty-btn" aria-label="Diminuer" disabled={value <= min} onClick={() => onChange(value - 1)}><LuMinus /></button>
      <span className="w-7 text-center font-bold tabular-nums">{value}</span>
      <button type="button" className="qty-btn" aria-label="Augmenter" disabled={value >= 99} onClick={() => onChange(value + 1)}><LuPlus /></button>
    </div>
  );
}

export function Chip({ on, children, onClick }: { on: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${on ? 'border-flame bg-flame/15 text-cream' : 'border-cream/15 text-cream/70 hover:border-cream/45'}`}>
      {on && <LuCheck className="text-flame" />}{children}
    </button>
  );
}
