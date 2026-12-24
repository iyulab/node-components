# Cues

```ts
import { Cues } from '@iyulab/components/utilities/cues';
```

Tells the outcome of an action by sound and vibration. A person scanning one item after another keeps their eyes on the
work: each outcome has its own pattern, told apart by pitch and count.

```ts
const cues = new Cues({ storageKey: 'scan-cues' });

cues.play('success');
cues.sound = false;            // remembered on this device
cues.describe('warning');      // { sound: 'Two low tones', vibration: 'Two buzzes' }
cues.dispose();                // when the screen goes away
```

| Kind | Sound | Vibration |
|------|-------|-----------|
| `success` | one high tone | one buzz |
| `warning` | two low tones | two buzzes |
| `danger` | one long low tone | one long buzz |
| `info`, `neutral` | two short tones | two light buzzes |
| `pending` | one short tone | one light buzz |

The kinds are the tones of [`u-verdict`](../components/verdict.md).

## Before the first press

Browsers keep a page silent until the person has touched it or typed. An instance opens the sound on the first press or
key — a barcode reader's keystrokes count — so create it when the screen opens, not at the first cue. A cue played
before that is dropped instead of being heard late, on top of the next outcome.

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `storageKey` | `string` | `'u-cues'` | localStorage key for what is switched on |
| `patterns` | `Partial<Record<CueKind, CuePattern>>` | — | Replaces the pattern of a kind: `{ tones, pitch, vibration, soundLabel?, vibrationLabel? }`. `tones` and `vibration` are milliseconds, on and off by turns |
| `volume` | `number` | `0.05` | 0 to 1. The tone is a square wave, loud for its number |

## Members

| Member | Description |
|--------|-------------|
| `play(kind)` | Plays the cue; one still sounding is cut short |
| `sound`, `vibration` | Switched on or not; setting one is remembered |
| `canVibrate` | The browser can vibrate (iPhone and iPad cannot) — hide the switch when it is `false`. It does not say whether the device has a motor |
| `describe(kind)` | The cue in words, in the active locale |
| `dispose()` | Stops listening and closes the audio device |

Sound and vibration add to what the screen says; never let them be the only sign.
