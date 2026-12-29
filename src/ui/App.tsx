import { useEffect, useMemo, useRef, useState } from 'react';
import { LuVolume2, LuVolumeX, LuShoppingBag, LuSparkles, LuGauge, LuCompass, LuArmchair, LuBookOpen, LuChefHat, LuArrowRight, LuMusic2 } from 'react-icons/lu';
import { World } from '../engine/world';
import { setSound, play } from '../audio/sound';
import { Btn, img } from './common';
import { Hud } from './Hud';
import { Menu } from './Menu';
import { Builder } from './Builder';
import { Cart } from './Cart';
import { Tables } from './Tables';
import { useStored, cleanCart, cleanBookings, addToCart, CartItem, unavailableTables, firstSlot } from './store';

type Phase = 'loading' | 'outside' | 'entering' | 'inside';
type Panel = 'menu' | 'builder' | 'cart' | null;
const weak = () => matchMedia('(pointer: coarse)').matches || innerWidth < 800 || (navigator.hardwareConcurrency || 8) <= 3 || ((navigator as any).deviceMemory || 8) <= 3;

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const songVideo = useRef<HTMLVideoElement>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [is3D, setIs3D] = useState(() => !/[?&#]2d\b/.test(location.search + location.hash));
  const [low, setLow] = useState(weak);
  const [phase, setPhase] = useState<Phase>('loading');
  const [panel, setPanel] = useState<Panel>(null);
  const [tables, setTables] = useState(false);
  const [sound, setSoundState] = useState(false);
  const [songPlaying, setSongPlaying] = useState(false);
  const [toast, setToast] = useState('');
  const [tour_, setTour] = useState(0); // remounts the tour overlay when the visitor goes back to the entrance view
  const [selected, setSelected] = useState<string | null>(null);
  const [when, setWhen] = useState(firstSlot);
  const [cart, setCart] = useStored<CartItem[]>('daryl.cart', [], cleanCart);
  const [bookings, setBookings] = useStored('daryl.bookings', [], cleanBookings);
  const taken = useMemo(() => unavailableTables(when.date, when.time, bookings), [when, bookings]);
  const count = cart.reduce((s, c) => s + c.qty, 0);

  /* boot */
  useEffect(() => {
    let w: World | null = null;
    const t = setTimeout(() => {
      if (is3D) try {
        w = new World(canvas.current!, low, true);
        w.onQuality = setLow; setWorld(w); (window as any).daryl = w;
        canvas.current!.addEventListener('webglcontextlost', () => { setIs3D(false); setWorld(null); w?.dispose(); setPhase('inside'); });
      } catch (e) { console.warn('3D indisponible, passage en version 2D', e); setIs3D(false); }
      setTimeout(() => setPhase('outside'), 900);
    }, 120);
    return () => { clearTimeout(t); w?.dispose(); };
  }, []);

  const openTables = (id?: string) => {
    if (id) setSelected(id);
    setPanel(null); setTables(true);
    if (phase !== 'inside') setPhase('inside');
    world?.showTables();
  };
  useEffect(() => { if (world) world.onPick = id => openTables(id); });
  useEffect(() => { world?.setTables(tables ? selected : null, taken); }, [world, tables, selected, taken]);
  useEffect(() => { world?.setDancing(songPlaying); }, [world, songPlaying]);
  useEffect(() => { if (world) world.paused = panel !== null; if (world && !panel) world.invalidate(); }, [world, panel]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (panel) setPanel(null); else if (tables) closeTables(); } };
    const click = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('button')) play('click'); };
    addEventListener('keydown', key); addEventListener('click', click);
    return () => { removeEventListener('keydown', key); removeEventListener('click', click); };
  });

  const enter = () => {
    setPanel(null); play('door');
    if (!world) return setPhase('inside');
    setPhase('entering'); world.enter(() => setPhase('inside'));
  };
  const tour = () => {
    setPanel(null); setTables(false);
    if (phase === 'outside') return enter();
    world?.goView('hall'); setTour(k => k + 1);
  };
  const closeTables = () => { setTables(false); world?.goView('hall'); };
  const exit = () => { setPanel(null); setTables(false); setPhase('outside'); world?.exit(); };
  const open = (a: string) => (a === 'tables' ? openTables() : setPanel(a as Panel));
  const add = (item: CartItem) => { setCart(addToCart(cart, item)); setToast('Ajouté au panier'); };
  const toggleSound = () => { setSound(!sound); setSoundState(!sound); };
  const toggleSong = () => {
    const video = songVideo.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setToast('Impossible de lire la chanson.'));
    else video.pause();
  };

  const nav: [string, string, any, boolean, () => void][] = [
    ['tour', 'Visite', LuCompass, !panel && !tables, tour],
    ['tables', 'Réserver', LuArmchair, !panel && tables, () => openTables()],
    ['menu', 'La carte', LuBookOpen, panel === 'menu', () => setPanel('menu')],
    ['builder', 'Composer', LuChefHat, panel === 'builder', () => setPanel('builder')],
  ];
  const navButtons = (mobile: boolean) => nav.map(([id, label, Icon, active, go]) => (
    <button type="button" key={id} data-nav={id} aria-current={active ? 'page' : undefined} onClick={go}
      className={mobile ? `flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-bold uppercase ${active ? 'text-flame' : 'text-cream/60'}`
        : `flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${active ? 'bg-cream text-char' : 'text-cream/75 hover:text-flame'}`}>
      <Icon className={mobile ? 'text-xl' : 'text-base'} />{label}
    </button>
  ));

  return (
    <main className="relative h-full w-full overflow-hidden">
      <canvas ref={canvas} className={'absolute inset-0 h-full w-full touch-none ' + (is3D ? '' : 'hidden')} aria-label="Restaurant Daryl’s Food en 3D" />
      <video ref={songVideo} src="assets/media/dune-chance.mp4" loop playsInline preload="none" onPlay={() => setSongPlaying(true)} onPause={() => setSongPlaying(false)} className="pointer-events-none absolute h-px w-px opacity-0" aria-hidden="true" tabIndex={-1} />

      {/* 2D fallback scenery */}
      {!is3D && phase !== 'loading' && (
        <div className="absolute inset-0 overflow-hidden">
          <img src={`assets/views/${phase === 'outside' ? 'facade' : 'salle'}.webp`} alt="Le restaurant Daryl’s Food" className="h-full w-full object-cover opacity-70" />
          {phase === 'inside' && !tables && (
            <div className="absolute inset-x-0 bottom-24 flex flex-wrap items-end justify-center gap-3 px-4">
              {['daryl-signature', 'pepperoni', 'fries'].map((id, i) => <button type="button" key={id} onClick={() => setPanel('menu')} aria-label="Voir la carte"><img src={img(id)} alt="" className="floaty h-28 md:h-52" style={{ animationDelay: i * -1.3 + 's' }} /></button>)}
              <div className="flex w-full justify-center gap-3"><Btn onClick={() => setPanel('menu')}>Voir la carte</Btn><Btn variant="ghost" onClick={() => openTables()}>Réserver</Btn></div>
            </div>
          )}
        </div>
      )}

      {phase !== 'loading' && (
        <header className="absolute inset-x-0 top-0 z-40 flex h-16 items-center justify-between gap-3 bg-gradient-to-b from-black/80 to-transparent px-3 md:px-6" style={{ zIndex: panel === 'cart' ? 30 : 40 }}>
          <button type="button" onClick={exit} aria-label="Daryl’s Food, retour à l’entrée" className="font-display text-xl uppercase tracking-wide md:text-2xl">Daryl’s <span className="text-flame">Food</span></button>
          {phase === 'inside' && <nav aria-label="Navigation principale" className="hidden gap-1 rounded-full border border-cream/10 bg-coal/80 p-1 backdrop-blur lg:flex">{navButtons(false)}</nav>}
          <div className="flex items-center gap-2">
            {is3D && world && <button type="button" className="icon-btn" title={low ? 'Qualité éco — passer en HD' : 'Qualité HD — passer en éco'} aria-label={low ? 'Activer la qualité haute' : 'Activer le mode éco'} onClick={() => world.setLow(!low)}>{low ? <LuGauge /> : <LuSparkles />}</button>}
            <button type="button" className={'icon-btn ' + (songPlaying ? 'text-flame' : '')} aria-pressed={songPlaying} aria-label={songPlaying ? "Mettre la chanson en pause" : "Lancer la chanson"} title="D'une chance" onClick={toggleSong}><LuMusic2 /></button>
            <button type="button" className="icon-btn" aria-pressed={sound} aria-label={sound ? 'Couper le son' : 'Activer le son'} onClick={toggleSound}>{sound ? <LuVolume2 /> : <LuVolumeX />}</button>
            <button type="button" className="icon-btn relative" data-nav="cart" aria-label={`Panier, ${count} article(s)`} onClick={() => setPanel('cart')}>
              <LuShoppingBag />{count > 0 && <span key={count} className="badge">{count}</span>}
            </button>
          </div>
        </header>
      )}

      {phase === 'outside' && !panel && (
        <div className="hero pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-end px-5 pb-8 text-center md:pb-10">
          <h1 className="font-display text-4xl uppercase leading-none md:text-6xl" aria-label="Daryl’s Food — Taste the experience.">
            {['Taste', 'the', 'experience.'].map((w, i) => <span key={w} className="word" style={{ animationDelay: 0.25 + i * 0.18 + 's' }}>{i === 2 ? <em className="not-italic text-flame">{w}</em> : w} </span>)}
          </h1>
          <p className="rise mt-2 max-w-md text-sm text-cream/70" style={{ animationDelay: '.9s' }}>Burgers, tacos, pizzas et cuisine ouverte. Poussez la porte.</p>
          <div className="rise pointer-events-auto mt-5 flex flex-col items-center gap-3 sm:flex-row" style={{ animationDelay: '1.1s' }}>
            <Btn className="!px-8 !py-4" onClick={enter} data-testid="enter">Entrer dans le restaurant<LuArrowRight /></Btn>
            <Btn variant="ghost" onClick={() => setPanel('menu')}>Voir la carte</Btn>
          </div>
        </div>
      )}
      {phase === 'entering' && <p className="rise absolute inset-x-0 bottom-10 text-center font-display text-2xl uppercase tracking-[.3em] text-cream/80">Bienvenue</p>}

      {phase === 'inside' && world && !tables && !panel && <Hud key={tour_} world={world} onAction={open} onExit={exit} />}
      {tables && !panel && <Tables is3D={is3D} selected={selected} setSelected={setSelected} date={when.date} time={when.time}
        setWhen={(date, time) => setWhen({ date, time })} bookings={bookings} setBookings={setBookings} taken={taken} onClose={closeTables} />}
      {panel === 'menu' && <Menu is3D={is3D} low={low} onClose={() => setPanel(null)} onAdd={add} />}
      {panel === 'builder' && <Builder is3D={is3D} low={low} onClose={() => setPanel(null)} onAdd={c => { add(c); setPanel('cart'); }} />}
      {panel === 'cart' && <Cart cart={cart} setCart={setCart} onClose={() => setPanel(null)} onBrowse={() => setPanel('menu')}
        defaultName={bookings.at(-1)?.name ?? ''} defaultTable={bookings.at(-1)?.date === firstSlot().date ? bookings.at(-1)!.table : ''} />}

      {phase === 'inside' && <nav aria-label="Navigation" className="absolute inset-x-0 bottom-0 z-30 flex h-14 border-t border-cream/10 bg-coal/95 lg:hidden">{navButtons(true)}</nav>}
      {toast && panel !== 'cart' && <button type="button" role="status" onClick={() => setPanel('cart')} className="rise absolute left-1/2 top-[4.5rem] z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-cream px-5 py-2 text-sm font-bold text-char shadow-xl">{toast} · Voir</button>}

      <div className={'loader ' + (phase === 'loading' ? '' : 'loader-out')} aria-hidden={phase !== 'loading'}>
        <p className="font-display text-5xl uppercase md:text-7xl">{'Daryl’s'.split('').map((c, i) => <span key={i} className="letter" style={{ animationDelay: i * 60 + 'ms' }}>{c}</span>)} <span className="letter text-flame" style={{ animationDelay: '480ms' }}>Food</span></p>
        <p className="mt-2 text-xs uppercase tracking-[.5em] text-cream/60">Nous dressons la salle</p>
        <div className="mt-6 h-0.5 w-56 overflow-hidden bg-cream/10"><div className="loader-bar h-full bg-flame" /></div>
      </div>
    </main>
  );
}
