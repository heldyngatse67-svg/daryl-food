import { useEffect, useState } from 'react';
import { LuArrowLeft, LuUsers, LuCalendarCheck, LuX } from 'react-icons/lu';
import { tableSpots } from '../data/tables';
import { Btn } from './common';
import { Booking, slots, localDate, isPast } from './store';
import { play } from '../audio/sound';

interface Props {
  is3D: boolean; selected: string | null; setSelected: (id: string | null) => void;
  date: string; time: string; setWhen: (date: string, time: string) => void;
  bookings: Booking[]; setBookings: (b: Booking[]) => void; taken: Set<string>; onClose: () => void;
}

export function Tables({ is3D, selected, setSelected, date, time, setWhen, bookings, setBookings, taken, onClose }: Props) {
  const [step, setStep] = useState<'choose' | 'form' | 'done'>('choose');
  const [name, setName] = useState(''), [guests, setGuests] = useState(2), [error, setError] = useState('');
  const [ticket, setTicket] = useState<Booking | null>(null);
  const table = tableSpots.find(t => t.id === selected);
  const free = !!table && !taken.has(table.id);
  useEffect(() => { setError(''); if (step === 'done') setStep('choose'); }, [selected]);
  useEffect(() => { if (table) setGuests(g => Math.min(g, table.seats)); }, [selected]);

  const confirm = (e: any) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError('Indiquez votre nom.');
    if (!table || guests < 1 || guests > table.seats) return setError(`Cette table accueille ${table?.seats} personnes au maximum.`);
    if (!date || date < localDate() || isPast(date, time)) return setError('Choisissez un créneau à venir.');
    if (taken.has(table.id)) return setError('Cette table n’est plus disponible sur ce créneau.');
    const b: Booking = { ref: 'R-' + Date.now().toString(36).slice(-5).toUpperCase(), table: table.id, name: name.trim(), guests, date, time };
    setBookings([...bookings, b].slice(-10)); setTicket(b); setStep('done'); setError(''); play('confirm');
  };
  const when = (
    <div className="grid grid-cols-2 gap-2">
      <label><span className="label">Date</span><input type="date" className="field mt-1" min={localDate()} value={date} onChange={e => e.target.value && setWhen(e.target.value, time)} /></label>
      <label><span className="label">Heure</span><select className="field mt-1" value={time} onChange={e => setWhen(date, e.target.value)}>
        {slots.map(s => <option key={s} value={s} disabled={isPast(date, s)}>{s}</option>)}</select></label>
    </div>
  );
  const state = (id: string) => (taken.has(id) ? 'taken' : id === selected ? 'selected' : 'free');

  return (
    <>
      {!is3D && (
        <svg viewBox="-9.5 -8 19 14" className="plan absolute" aria-label="Plan de la salle">
          <rect x="-9" y="-7.5" width="18" height="13" rx=".3" fill="#1a1715" stroke="#f6ead240" strokeWidth=".05" />
          <rect x="-6" y="-7.5" width="12" height=".9" fill="#ff7a1a55" /><text x="0" y="-6.85" fill="#f6ead2" fontSize=".45" textAnchor="middle">CUISINE</text>
          {tableSpots.map(t => (
            <g key={t.id} onClick={() => setSelected(t.id)} className="cursor-pointer">
              <rect x={t.x - (t.seats > 4 ? 1.2 : 0.75)} y={t.z - 0.65} width={t.seats > 4 ? 2.4 : 1.5} height="1.3" rx={t.kind === 'booth' ? 0.5 : 0.2} className={'plan-' + state(t.id)} strokeWidth=".09" />
              <text x={t.x} y={t.z + 0.2} fill="#fff" fontSize=".6" textAnchor="middle">{t.id}</text>
            </g>
          ))}
        </svg>
      )}
      <aside aria-label="Réservation" className="sheet slide-up absolute z-20 overflow-y-auto border border-cream/10 bg-coal/95 p-4 backdrop-blur">
        <header className="flex items-start justify-between">
          <div><p className="text-[11px] font-bold uppercase tracking-[.35em] text-flame">Salle</p><h2 className="font-display text-2xl uppercase lg:text-3xl">Réserver une table</h2></div>
          <button type="button" className="icon-btn" aria-label="Fermer la réservation" onClick={onClose}><LuX /></button>
        </header>
        {step === 'done' && ticket ? (
          <div className="rise py-5 text-center">
            <LuCalendarCheck className="mx-auto text-5xl text-flame" />
            <p className="label mt-3">Réservation de démonstration</p><p className="font-display text-4xl">{ticket.ref}</p>
            <p className="mt-2">Table {ticket.table} · {ticket.guests} pers.<br />{new Date(ticket.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à {ticket.time}<br />au nom de {ticket.name}</p>
            <p className="mt-3 text-xs text-cream/55">Enregistrée sur cet appareil uniquement : le restaurant n’est pas prévenu.</p>
            <Btn className="mt-4" onClick={() => { setStep('choose'); setSelected(null); }}>Nouvelle réservation</Btn>
          </div>
        ) : step === 'form' && table ? (
          <form onSubmit={confirm} noValidate className="slide-left mt-3 space-y-3">
            <p className="font-bold">Table {table.id} · {table.seats} places</p>
            <label className="block"><span className="label">Nom</span><input className="field mt-1" name="guestName" autoComplete="name" value={name} onChange={e => { setName(e.target.value); setError(''); }} /></label>
            <label className="block"><span className="label">Nombre de convives</span><select className="field mt-1" name="guests" value={guests} onChange={e => setGuests(Number(e.target.value))}>
              {Array.from({ length: table.seats }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
            {when}
            {error && <p role="alert" className="text-sm text-[#ff7b6b]">{error}</p>}
            {!free && <p className="text-sm text-[#ff7b6b]">Table indisponible sur ce créneau : changez l’heure ou la table.</p>}
            <div className="flex gap-2"><Btn variant="ghost" className="!px-4" aria-label="Retour" onClick={() => setStep('choose')}><LuArrowLeft /></Btn><Btn type="submit" className="flex-1" disabled={!free}>Confirmer la réservation</Btn></div>
          </form>
        ) : (
          <div className="mt-3 space-y-3">
            {when}
            <p className="flex gap-4 text-xs text-cream/70"><span><i className="dot bg-[#2fd36b]" />Libre</span><span><i className="dot bg-flame" />Choisie</span><span><i className="dot bg-chili" />Occupée</span></p>
            <div className="tables-grid grid gap-1.5" role="group" aria-label="Tables">
              {tableSpots.map(t => (
                <button type="button" key={t.id} aria-pressed={selected === t.id} aria-label={`Table ${t.id}, ${t.seats} places, ${taken.has(t.id) ? 'occupée' : 'libre'}`} onClick={() => setSelected(t.id)}
                  className={`tbl tbl-${state(t.id)} ${selected === t.id ? 'ring-2 ring-flame' : ''}`}>{t.id}</button>
              ))}
            </div>
            {table ? (
              <div key={table.id} className="rise flex items-center gap-4 border-t border-cream/10 pt-3">
                <span className="font-display text-6xl leading-none text-flame">{table.id}</span>
                <span className="flex-1 text-sm"><b className="block">{table.kind === 'booth' ? 'Banquette' : 'Table'} n° {table.id}</b>
                  <span className="flex items-center gap-1 text-cream/70"><LuUsers />{table.seats} places</span>
                  <span className={free ? 'text-[#4be283]' : 'text-[#ff7b6b]'}>{free ? 'Disponible' : 'Indisponible sur ce créneau'}</span></span>
              </div>
            ) : <p className="border-t border-cream/10 pt-3 text-sm text-cream/60">{is3D ? 'Touchez une table dans la salle ou choisissez un numéro.' : 'Choisissez une table sur le plan.'}</p>}
            {table && <Btn className="w-full" disabled={!free} onClick={() => setStep('form')}>Choisir cette table</Btn>}
            {bookings.length > 0 && (
              <div className="border-t border-cream/10 pt-3"><p className="label">Mes réservations</p>
                <ul>{bookings.map(b => <li key={b.ref} className="flex items-center justify-between py-1 text-sm"><span>Table {b.table} · {b.date.split('-').reverse().join('/')} {b.time}</span>
                  <button type="button" className="text-xs text-cream/50 underline hover:text-chili" onClick={() => setBookings(bookings.filter(x => x.ref !== b.ref))}>Annuler</button></li>)}</ul>
              </div>
            )}
            <p className="text-[11px] text-cream/40">Démo : les disponibilités affichées sont fictives.</p>
          </div>
        )}
      </aside>
    </>
  );
}
