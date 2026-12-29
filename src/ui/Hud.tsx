import { useEffect, useRef, useState } from 'react';
import { LuMousePointerClick, LuCircleHelp, LuX, LuDoorOpen, LuChevronUp, LuChevronDown, LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import { World, views, hotspots } from '../engine/world';

export function Hud({ world, onAction, onExit }: { world: World; onAction: (a: string) => void; onExit: () => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [view, setView] = useState(world.view);
  const [help, setHelp] = useState(() => innerWidth > 900);
  const touch = matchMedia('(pointer: coarse)').matches;
  useEffect(() => {
    const update = () => {
      const placed: [number, number, number][] = []; // x, y, width: labels never overlap
      hotspots.forEach((h, i) => {
        const el = refs.current[i]; if (!el) return;
        const p = world.r.project(h.pos), d = Math.hypot(...h.pos.map((v, k) => v - world.eye[k]));
        let visible = world.mode === 'explore' && !!p && p[1] > 90 && p[1] < innerHeight - 200 && d > 2.2 && d < 15;
        el.style.display = visible ? '' : 'none';
        if (!visible) return;
        const w = el.offsetWidth, x = p![0]; let y = p![1];
        if (x < w / 2 + 6 || x > innerWidth - w / 2 - 6) { el.style.display = 'none'; return; }
        while (placed.some(([px, py, pw]) => Math.abs(px - x) < (pw + w) / 2 + 6 && Math.abs(py - y) < 38)) y += 40;
        placed.push([x, y, w]);
        el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      });
    };
    world.onFrame = update; world.invalidate();
    return () => { world.onFrame = () => {}; };
  }, [world]);
  const go = (id: string) => { setView(id); world.goView(id); };
  const hold = (code: string) => ({ onPointerDown: (e: any) => { e.currentTarget.setPointerCapture(e.pointerId); world.hold(code, true); }, onPointerUp: () => world.hold(code, false), onPointerCancel: () => world.hold(code, false) });
  const current = views.find(v => v.id === view)!;
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {hotspots.map((h, i) => (
        <button type="button" key={h.id} ref={el => { refs.current[i] = el; }} style={{ display: 'none' }} className="hotspot pointer-events-auto"
          onClick={() => (h.action === 'view' ? go(h.view!) : onAction(h.action))}>
          <span className="hotspot-dot" /><span>{h.label}</span>
        </button>
      ))}
      <div className="pointer-events-auto absolute right-3 top-20 flex flex-col items-end gap-2 md:right-5">
        <div className="flex gap-2">
          <button type="button" className="icon-btn" aria-label="Ressortir du restaurant" title="Ressortir" onClick={onExit}><LuDoorOpen /></button>
          <button type="button" className="icon-btn" aria-label="Aide à la navigation" aria-expanded={help} onClick={() => setHelp(!help)}>{help ? <LuX /> : <LuCircleHelp />}</button>
        </div>
        {help && (
          <div className="rise w-64 rounded-2xl border border-cream/10 bg-coal/90 p-4 text-sm leading-6 backdrop-blur">
            <p className="mb-1 flex items-center gap-2 font-bold text-flame"><LuMousePointerClick />Se déplacer</p>
            {touch ? <ul><li>Glissez pour regarder autour</li><li>Touchez le sol pour avancer</li><li>Utilisez les flèches</li><li>Touchez une table pour la réserver</li></ul>
              : <ul><li>Glisser : regarder autour</li><li>Clic au sol : s’y rendre</li><li>Z Q S D / W A S D, flèches, molette</li><li>Clic sur une table : réserver</li></ul>}
            <p className="mt-2 text-cream/55">Perdu ? Choisissez « Accueil » en bas.</p>
          </div>
        )}
      </div>
      {touch && (
        <div className="pointer-events-auto absolute bottom-36 left-3 grid grid-cols-3 gap-1">
          <span /><button type="button" className="pad" aria-label="Avancer" {...hold('KeyW')}><LuChevronUp /></button><span />
          <button type="button" className="pad" aria-label="Tourner à gauche" {...hold('ArrowLeft')}><LuChevronLeft /></button>
          <button type="button" className="pad" aria-label="Reculer" {...hold('KeyS')}><LuChevronDown /></button>
          <button type="button" className="pad" aria-label="Tourner à droite" {...hold('ArrowRight')}><LuChevronRight /></button>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-16 flex flex-col items-center gap-2 px-2 md:bottom-5">
        <p key={view} className="rise text-center text-sm text-cream/80 drop-shadow-[0_2px_6px_#000]">{current.text}</p>
        <nav aria-label="Points de vue" className="scroll-x pointer-events-auto flex max-w-full gap-1 rounded-full border border-cream/10 bg-coal/85 p-1.5 backdrop-blur">
          {views.map(v => (
            <button type="button" key={v.id} aria-current={v.id === view} onClick={() => go(v.id)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${v.id === view ? 'bg-flame text-char' : 'text-cream/70 hover:text-cream'}`}>{v.label}</button>
          ))}
        </nav>
      </div>
    </div>
  );
}
