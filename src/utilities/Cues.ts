import { Locale, type LocaleMessageKey } from './Locale.js';

/** 신호의 종류 — `u-verdict` 의 톤과 같은 이름이라 판정 하나로 화면과 소리를 함께 낸다. */
export type CueKind = 'success' | 'warning' | 'danger' | 'info' | 'pending' | 'neutral';

/** 신호 하나의 모양. */
export interface CuePattern {
  /** 소리의 길이(ms) — 켜고 끄기를 번갈아 적는다(`[140, 80, 140]` = 울림 · 쉼 · 울림). 진동과 같은 규칙이다. */
  tones: number[];
  /** 소리의 높이(Hz) */
  pitch: number;
  /** 진동의 길이(ms) — `navigator.vibrate()` 의 꼴 */
  vibration: number[];
  /** 소리를 설명하는 말 — 화면에 신호를 풀이할 때 쓴다 */
  soundLabel?: string;
  /** 진동을 설명하는 말 */
  vibrationLabel?: string;
}

export interface CuesOptions {
  /** 켜고 끈 것을 기억하는 localStorage 열쇠. 화면마다 따로 기억하려면 다른 이름을 준다. */
  storageKey?: string;
  /** 종류마다 신호를 바꾼다 — 준 것만 덮는다. */
  patterns?: Partial<Record<CueKind, CuePattern>>;
  /** 소리의 크기(0~1) */
  volume?: number;
}

type BuiltIn = CuePattern & { sound: LocaleMessageKey; buzz: LocaleMessageKey };

const already: BuiltIn = { tones: [60, 60, 60], pitch: 660, vibration: [40, 60, 40], sound: 'cueShortTwice', buzz: 'buzzLightTwice' };

/** 높낮이와 횟수가 함께 갈린다 — 소리만 들어도, 손으로만 느껴도 구별된다. */
const PATTERNS: Record<CueKind, BuiltIn> = {
  success: { tones: [90], pitch: 1320, vibration: [60], sound: 'cueHighOnce', buzz: 'buzzOnce' },
  warning: { tones: [140, 80, 140], pitch: 440, vibration: [120, 80, 120], sound: 'cueLowTwice', buzz: 'buzzTwice' },
  danger: { tones: [420], pitch: 220, vibration: [400], sound: 'cueLowLong', buzz: 'buzzLong' },
  info: already,
  neutral: already,
  pending: { tones: [60], pitch: 660, vibration: [40], sound: 'cueShortOnce', buzz: 'buzzLightOnce' },
};

/** 막혀 있던 소리가 이보다 늦게 풀리면 내지 않는다(ms) — 지난 결과의 소리가 다음 것의 답으로 들린다. */
const STALE = 300;

/**
 * Tells the outcome of an action by sound and vibration, so a person scanning one item after another does not have to
 * look up — a different pattern per outcome, each switched on or off and remembered on the device.
 *
 * Browsers keep a page silent until the person has touched it or typed. An instance waits for that first press or key
 * (a barcode reader's keystrokes count) and opens the sound then; a cue asked for before is dropped, not played late.
 *
 * ```ts
 * const cues = new Cues({ storageKey: 'scan-cues' });
 * cues.play('success');
 * cues.vibration = false;      // remembered
 * cues.describe('warning');    // { sound: 'Two low tones', vibration: 'Two buzzes' }
 * cues.dispose();              // when the screen goes away
 * ```
 */
export class Cues {
  private readonly key: string;
  private readonly volume: number;
  private readonly patterns: Partial<Record<CueKind, CuePattern>>;
  private readonly state = { sound: true, vibration: true };
  private audio?: AudioContext;
  private playing: OscillatorNode[] = [];

  constructor(options: CuesOptions = {}) {
    this.key = options.storageKey ?? 'u-cues';
    this.volume = Math.max(0, Math.min(1, options.volume ?? 0.05));
    this.patterns = options.patterns ?? {};
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(this.key) ?? 'null');
      for (const name of ['sound', 'vibration'] as const) {
        const value = (saved as Record<string, unknown> | null)?.[name];
        if (typeof value === 'boolean') this.state[name] = value;
      }
    } catch { /* 저장소가 없거나 막혔다 — 켜진 채 시작한다 */ }
    if (typeof window === 'undefined') return;
    for (const type of ['pointerup', 'keydown']) window.addEventListener(type, this.unlock, true);
  }

  /** 소리를 내는가 — 바꾸면 기기에 기억한다. */
  get sound(): boolean { return this.state.sound; }
  set sound(on: boolean) { this.remember('sound', on); }

  /** 진동을 내는가 — 바꾸면 기기에 기억한다. */
  get vibration(): boolean { return this.state.vibration; }
  set vibration(on: boolean) { this.remember('vibration', on); }

  /** 이 브라우저에 진동 기능이 있는가 — 없으면 켜고 끄는 단추를 두지 않는다(iOS 에는 없다). 모터가 있는지는 알 수 없다. */
  get canVibrate(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  /** 신호를 낸다. 앞의 신호가 아직 울리면 끊는다 — 소리는 언제나 마지막 결과의 것이다. */
  play(kind: CueKind): void {
    const pattern = this.patterns[kind] ?? PATTERNS[kind];
    if (this.vibration && this.canVibrate) {
      try { navigator.vibrate(pattern.vibration); } catch { /* 막힌 프레임 */ }
    }
    this.silence();
    if (!this.sound) return;
    const audio = this.context();
    if (!audio) return;
    if (audio.state === 'running') {
      this.schedule(audio, pattern);
      return;
    }
    const asked = performance.now();
    audio.resume().then(() => {
      if (this.sound && performance.now() - asked < STALE) this.schedule(audio, pattern);
    }, () => { /* 아직 허락되지 않았다 */ });
  }

  /** 신호를 글로 — «높게 한 번» 처럼. 화면에 신호를 풀이하거나 켜고 끄는 단추 곁에 둔다. */
  describe(kind: CueKind): { sound: string; vibration: string } {
    const own = this.patterns[kind];
    if (own) return { sound: own.soundLabel ?? '', vibration: own.vibrationLabel ?? '' };
    return { sound: Locale.getValue(PATTERNS[kind].sound), vibration: Locale.getValue(PATTERNS[kind].buzz) };
  }

  /** 듣던 것을 놓고 소리 장치를 닫는다 — 화면이 사라질 때 부른다. */
  dispose(): void {
    this.stopWaiting();
    this.silence();
    void this.audio?.close().catch(() => undefined);
    this.audio = undefined;
  }

  private remember(name: 'sound' | 'vibration', on: boolean): void {
    this.state[name] = on;
    if (name === 'sound' && !on) this.silence();
    try { localStorage.setItem(this.key, JSON.stringify(this.state)); } catch { /* 이번 화면에서만 기억한다 */ }
  }

  private context(): AudioContext | undefined {
    if (!this.audio && typeof AudioContext !== 'undefined') {
      try { this.audio = new AudioContext(); } catch { /* 소리 장치가 없다 */ }
    }
    return this.audio;
  }

  /** 사람이 처음 누르거나 친 때 — 소리를 연다. 열릴 때까지 계속 듣는다(Escape 처럼 허락으로 치지 않는 키가 있다). */
  private unlock = (): void => {
    if (!this.sound) return;
    const audio = this.context();
    if (!audio) return;
    if (audio.state === 'running') this.stopWaiting();
    else void audio.resume().then(() => this.stopWaiting(), () => undefined);
  };

  private stopWaiting(): void {
    if (typeof window === 'undefined') return;
    for (const type of ['pointerup', 'keydown']) window.removeEventListener(type, this.unlock, true);
  }

  private silence(): void {
    for (const node of this.playing) {
      try { node.stop(); } catch { /* 이미 멈췄다 */ }
    }
    this.playing = [];
  }

  private schedule(audio: AudioContext, pattern: CuePattern): void {
    let at = audio.currentTime;
    pattern.tones.forEach((ms, i) => {
      if (i % 2 === 0) {
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        tone.type = 'square';
        tone.frequency.value = pattern.pitch;
        gain.gain.value = this.volume;
        tone.connect(gain).connect(audio.destination);
        tone.start(at);
        tone.stop(at + ms / 1000);
        this.playing.push(tone);
      }
      at += ms / 1000;
    });
  }
}
