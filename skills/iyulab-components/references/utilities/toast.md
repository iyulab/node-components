# Toast

```ts
import { Toast } from '@iyulab/components';
```

Programmatically display toast notifications. Creates `u-alert` elements dynamically and mounts them in a toast container.

The message is **text** — it is set as the alert's text content, so an error message from a server or a name typed by
a user cannot inject markup.

## Usage

```ts
// Shorthand methods
Toast.success('File saved.');
Toast.error('Upload failed.', { duration: 5000 });
Toast.warning('Low disk space.', { closable: true });
Toast.info('Update available.');
Toast.notice('New message received.', { position: 'bottom-right' });
Toast.message('Hello!', { title: 'Greetings' });

Toast.DefaultOptions = {
  position: 'bottom-center',
  duration: 3000
};

// Full control
await Toast.show('success', 'Custom message', {
  title: 'Done',
  position: 'top-center',
  duration: 3000,
  appearance: 'outlined',
  closable: true
});
```

### Actions — «Saved · Undo»

```ts
const toast = await Toast.success('Saved.', { actions: [{ label: 'Undo', onClick: () => restore() }] });
if (await toast.closed !== 'action') commit();
```

`actions` are buttons under the message; choosing one closes the toast, then calls `onClick`. They suit a change that can be
taken back, in place of asking first. A toast with actions stays at least 8 seconds unless that call sets `duration`
(a shorter `DefaultOptions.duration` does not cut it). For every toast the time stops while the pointer is on it or focus
is inside, and starts again after. When a toast closes with focus inside, focus goes back to where it came from.

While a modal dialog is open, focus stays in the dialog, so the keyboard cannot reach a button outside it, and a native
`<dialog>.showModal()` also blocks the pointer. Give that dialog as `target` when the toast belongs to it.

The call resolves when the toast is **shown**. The handle it returns has `closed`, a promise of how it ended
(`'action'` · `'timeout'` · `'closed'`), and `close()`.

### Clear of a header and a bottom bar

Toasts at a `top-*` position stand 20px below `--u-viewport-inset-top`, those at a `bottom-*` position 20px above
`--u-viewport-inset-bottom`. The defaults are the device's safe area (`env(safe-area-inset-top)`,
`env(safe-area-inset-bottom)`). An app that docks its own header or bar to an edge of the screen sets the token on `:root` to
its whole height, safe area included; toasts already on screen follow. `u-sidebar-layout` of `@iyulab/modern-app` sets them
for its mobile header and its `mobileBar`. A toast with `target` is placed in that element and does not use them.

```css
:root {
  --u-viewport-inset-top: calc(48px + env(safe-area-inset-top, 0px));
  --u-viewport-inset-bottom: calc(56px + env(safe-area-inset-bottom, 0px));
}
```

## API

| Method | Description |
|--------|-------------|
| `Toast.message(content, options?)` | Plain message (no status icon) |
| `Toast.notice(content, options?)` | Notice toast |
| `Toast.info(content, options?)` | Info toast |
| `Toast.success(content, options?)` | Success toast |
| `Toast.warning(content, options?)` | Warning toast |
| `Toast.error(content, options?)` | Error toast |
| `Toast.show(status?, content?, options?)` | Generic toast with custom options |
| `Toast.DefaultOptions` | Global default options applied to every toast call (per-call options win) |

## ToastOptions

```ts
interface ToastOptions {
  target?: HTMLElement;       // mount point (default: document.body)
  appearance?: AlertAppearance; // 'soft' | 'outlined' — default: 'soft'
  title?: string;             // Optional title override
  position?: ToastPosition;
  duration?: number;          // Auto-dismiss ms (0 = no auto-dismiss) — default 4000, at least 8000 with actions
  closable?: boolean;
  actions?: ToastAction[];    // buttons under the message; choosing one closes the toast
}

interface ToastAction {
  label: string;
  onClick?: () => void;
}

interface ToastHandle {
  readonly closed: Promise<'action' | 'timeout' | 'closed'>;
  close(): void;
}

type ToastPosition =
  | 'top-left'    | 'top-center'    | 'top-right'
  | 'middle-left' | 'middle-center' | 'middle-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right';
```
