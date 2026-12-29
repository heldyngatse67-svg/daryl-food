type Name = 'ambience' | 'click' | 'door' | 'confirm';
let on = false;
const cache: Partial<Record<Name, HTMLAudioElement>> = {};
const get = (n: Name) => (cache[n] ??= new Audio(`assets/audio/${n}.wav`));
export function setSound(v: boolean) {
  on = v; const a = get('ambience'); a.loop = true; a.volume = 0.5;
  if (v) void a.play().catch(() => {}); else a.pause();
}
export function play(n: Name) {
  if (!on) return;
  const a = get(n).cloneNode() as HTMLAudioElement; a.volume = n === 'click' ? 0.5 : 0.8; void a.play().catch(() => {});
}
