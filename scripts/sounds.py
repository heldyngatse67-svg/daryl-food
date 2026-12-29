"""Synthesises every sound of the experience (original, royalty-free)."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'audio')
random.seed(4)

def save(name, data, peak):
    m = max(abs(x) for x in data) or 1
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(x / m * peak * 32767)) for x in data))

def tone(data, start, freq, dur, amp, decay):
    s = int(start * SR)
    for i in range(int(dur * SR)):
        if s + i >= len(data): break
        t = i / SR
        data[s + i] += amp * min(1, t * 200) * math.exp(-t * decay) * math.sin(2 * math.pi * freq * t)

def lowpass(x, a):
    y, out = 0.0, []
    for v in x:
        y += a * (v - y); out.append(y)
    return out

# Ambience: room tone, murmur, cutlery. Cross-faded to loop.
N, X = SR * 14, SR * 1
base = lowpass(lowpass([random.uniform(-1, 1) for _ in range(N + X)], 0.06), 0.06)
amb = [v * 1.4 for v in base]
for voice in range(6):
    band = lowpass([random.uniform(-1, 1) for _ in range(N + X)], 0.16)
    low = lowpass(band, 0.04)
    f, ph = random.uniform(1.7, 3.6), random.uniform(0, 6)
    for i in range(N + X):
        t = i / SR
        env = max(0, math.sin(2 * math.pi * f * t + ph) * math.sin(0.9 * t + voice))
        amb[i] += (band[i] - low[i]) * env * 0.22
for _ in range(22):
    t0, f = random.uniform(0.5, 13), random.uniform(2200, 4200)
    tone(amb, t0, f, 0.25, 0.022, 28); tone(amb, t0, f * 1.51, 0.2, 0.012, 34)
for i in range(X):
    k = i / X
    amb[i] = amb[i] * k + amb[N + i] * (1 - k)
save('ambience.wav', amb[:N], 0.45)

click = [0.0] * int(SR * 0.09)
tone(click, 0, 880, 0.09, 1, 60); tone(click, 0, 1320, 0.09, 0.4, 80)
save('click.wav', click, 0.35)

door = lowpass([random.uniform(-1, 1) for _ in range(int(SR * 2.2))], 0.12)
door = [v * math.sin(math.pi * i / len(door)) ** 2 * 3 for i, v in enumerate(door)]
tone(door, 0.05, 120, 0.4, 0.5, 14); tone(door, 0.25, 1046, 1.4, 0.16, 3); tone(door, 0.5, 784, 1.5, 0.16, 3)
save('door.wav', door, 0.6)

ok = [0.0] * int(SR * 1.4)
for k, f in enumerate([659.25, 830.6, 987.8, 1318.5]):
    tone(ok, k * 0.11, f, 1.0, 0.6, 4.5); tone(ok, k * 0.11, f * 2, 0.6, 0.12, 8)
save('confirm.wav', ok, 0.5)
