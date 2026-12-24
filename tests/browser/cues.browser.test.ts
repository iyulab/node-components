import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cues, type CueKind } from '../../src/utilities/Cues.js';
import { Locale } from '../../src/utilities/Locale.js';

/** An audio device that writes down what it was asked to play, and stays closed until it is allowed. */
class FakeAudio {
  static all: FakeAudio[] = [];
  static allowed = true;
  state = FakeAudio.allowed ? 'running' : 'suspended';
  currentTime = 1;
  destination = {};
  tones: { pitch: number; start: number; stop: number; cut: boolean }[] = [];
  private waiting: (() => void)[] = [];
  constructor() { FakeAudio.all.push(this); }
  createOscillator() {
    const tone = { pitch: 0, start: 0, stop: 0, cut: false };
    this.tones.push(tone);
    return {
      type: '', connect: (n: unknown) => n,
      frequency: { set value(v: number) { tone.pitch = v; } },
      start: (t: number) => { tone.start = t; },
      stop: (t?: number) => { if (t === undefined) tone.cut = true; else tone.stop = t; },
    };
  }
  createGain() { return { gain: { value: 0 }, connect: (n: unknown) => n }; }
  resume() { return new Promise<void>((r) => { if (this.state === 'running') r(); else this.waiting.push(() => { this.state = 'running'; r(); }); }); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  allow() { for (const go of this.waiting.splice(0)) go(); }
}

let made: Cues[] = [];
const cues = (options?: ConstructorParameters<typeof Cues>[0]) => { const c = new Cues({ storageKey: 'test-cues', ...options }); made.push(c); return c; };
const shape = (a: FakeAudio) => a.tones.map((t) => [t.pitch, Math.round((t.start - 1) * 1000), Math.round((t.stop - 1) * 1000)]);
let buzz: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  FakeAudio.all = [];
  FakeAudio.allowed = true;
  vi.stubGlobal('AudioContext', FakeAudio);
  buzz = vi.fn(() => true);
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: buzz });
  Locale.set('en');
});
afterEach(() => {
  made.forEach((c) => c.dispose());
  made = [];
  vi.unstubAllGlobals();
  delete (navigator as { vibrate?: unknown }).vibrate;
  localStorage.clear();
});

describe('Cues', () => {
  it('plays a different pattern for each outcome', () => {
    const c = cues();
    c.play('warning');
    expect(shape(FakeAudio.all[0])).toEqual([[440, 0, 140], [440, 220, 360]]);
    expect(buzz).toHaveBeenLastCalledWith([120, 80, 120]);
    const said = (['success', 'warning', 'danger', 'neutral', 'pending'] as CueKind[]).map((k) => Object.values(c.describe(k)).join());
    expect(new Set(said).size).toBe(5);
    expect(c.describe('warning')).toEqual({ sound: 'Two low tones', vibration: 'Two buzzes' });
  });

  it('cuts the previous cue short — what is heard is the last outcome', () => {
    const c = cues();
    c.play('danger');
    c.play('success');
    const [first, last] = FakeAudio.all[0].tones;
    expect(first.cut).toBe(true);
    expect(last.cut).toBe(false);
  });

  it('remembers what was switched off on this device', () => {
    const c = cues();
    c.sound = false;
    c.play('success');
    expect(FakeAudio.all).toHaveLength(0);
    expect(buzz).toHaveBeenCalledTimes(1);
    const next = cues();
    expect([next.sound, next.vibration]).toEqual([false, true]);
    expect(cues({ storageKey: 'other' }).sound).toBe(true);
  });

  it('starts switched on when what was stored cannot be read', () => {
    localStorage.setItem('test-cues', '{oops');
    expect(cues().sound).toBe(true);
    localStorage.setItem('test-cues', '{"sound":"no"}');
    expect(cues().sound).toBe(true);
  });

  it('opens the sound on the first key — a reader typing counts', async () => {
    FakeAudio.allowed = false;
    const c = cues();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'G' }));
    FakeAudio.all[0].allow();
    await Promise.resolve();
    c.play('success');
    expect(FakeAudio.all).toHaveLength(1);
    expect(shape(FakeAudio.all[0])).toEqual([[1320, 0, 90]]);
  });

  it('drops a cue the browser held back too long', async () => {
    FakeAudio.allowed = false;
    const c = cues();
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    c.play('danger');
    now = 5000;
    FakeAudio.all[0].allow();
    await new Promise((r) => setTimeout(r));
    expect(FakeAudio.all[0].tones).toHaveLength(0);
    vi.restoreAllMocks();
  });

  it('says so when there is no vibration, and still plays the sound', () => {
    delete (navigator as { vibrate?: unknown }).vibrate;
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: undefined });
    const c = cues();
    expect(c.canVibrate).toBe(false);
    c.play('success');
    expect(FakeAudio.all[0].tones).toHaveLength(1);
  });

  it('takes a pattern of the app, with its own words', () => {
    const c = cues({ patterns: { success: { tones: [10], pitch: 900, vibration: [5], soundLabel: 'Tick' } } });
    c.play('success');
    expect(shape(FakeAudio.all[0])).toEqual([[900, 0, 10]]);
    expect(c.describe('success')).toEqual({ sound: 'Tick', vibration: '' });
  });

  it('stops listening once disposed', () => {
    cues().dispose();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'G' }));
    expect(FakeAudio.all).toHaveLength(0);
  });
});
