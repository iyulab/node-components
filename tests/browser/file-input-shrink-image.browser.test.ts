import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/index.js';
import type { UFileInput, UFileInputRejectDetail } from '../../src/components/file-input/UFileInput.js';
import { shrinkImage } from '../../src/utilities/shrinkImage.js';
import { hasCustomState } from '../../src/utilities/customState.js';

/**
 * A phone photo is large and carries where it was taken. `shrinkImage()` draws it again — smaller, upright and without
 * that record — and `<u-file-input image-max-dimension>` does it for every photo it takes.
 */
afterEach(() => document.body.replaceChildren());

async function picture(width: number, height: number, type = 'image/jpeg', paint?: (c: CanvasRenderingContext2D) => void): Promise<Blob> {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const c = canvas.getContext('2d')!;
  if (paint) paint(c);
  else {
    c.fillStyle = '#f00'; c.fillRect(0, 0, width / 2, height);
    c.fillStyle = '#00f'; c.fillRect(width / 2, 0, width / 2, height);
  }
  return new Promise((r) => canvas.toBlob((b) => r(b!), type, 0.95));
}

/** A JPEG as a phone writes it: pixels on their side, orientation 6 ("turn right to view") and a place name in the EXIF block. */
async function phonePhoto(name = 'IMG_1.jpeg', width = 800, height = 400): Promise<File> {
  const jpeg = new Uint8Array(await (await picture(width, height)).arrayBuffer());
  const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0, ...new TextEncoder().encode('GPS-SECRET-PLACE')];
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const length = body.length + 2;
  const app1 = [0xff, 0xe1, length >> 8, length & 255, ...body];
  return new File([jpeg.slice(0, 2), new Uint8Array(app1), jpeg.slice(2)], name, { type: 'image/jpeg', lastModified: 1_700_000_000_000 });
}
const text = async (f: Blob) => new TextDecoder('latin1').decode(await f.arrayBuffer());
async function pixel(f: Blob, x: number, y: number) {
  const bitmap = await createImageBitmap(f);
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: bitmap.width, height: bitmap.height });
  const c = canvas.getContext('2d')!;
  c.drawImage(bitmap, 0, 0);
  return { width: bitmap.width, height: bitmap.height, rgb: Array.from(c.getImageData(x, y, 1, 1).data.slice(0, 3)) };
}

describe('shrinkImage', () => {
  it('🔴fits the longest side, turns the photo upright and drops what the camera recorded', async () => {
    const photo = await phonePhoto();
    expect(await text(photo)).toContain('GPS-SECRET-PLACE');
    const small = await shrinkImage(photo, { maxDimension: 200 });
    expect(await text(small)).not.toContain('GPS-SECRET-PLACE');
    const top = await pixel(small, 50, 10);
    expect([top.width, top.height]).toEqual([100, 200]);
    expect(top.rgb[0]).toBeGreaterThan(200); // the left half of the pixels is the top once turned
    expect((await pixel(small, 50, 190)).rgb[2]).toBeGreaterThan(200);
    expect([small.name, small.type, small.lastModified]).toEqual(['IMG_1.jpeg', 'image/jpeg', 1_700_000_000_000]);
  });

  it('🔴a photo that is already small keeps its size and still loses the record', async () => {
    const small = await shrinkImage(await phonePhoto('a.jpg', 80, 40), { maxDimension: 1600 });
    expect(await text(small)).not.toContain('GPS-SECRET-PLACE');
    const { width, height } = await pixel(small, 0, 0);
    expect([width, height]).toEqual([40, 80]);
  });

  it('keeps PNG transparency by default; written as JPEG the clear part is white, and the name follows the format', async () => {
    const dot = (c: CanvasRenderingContext2D) => { c.fillStyle = '#0a0'; c.fillRect(0, 0, 10, 10); };
    const png = new File([await picture(40, 40, 'image/png', dot)], 'logo.v2.png', { type: 'image/png' });
    const same = await shrinkImage(png, { maxDimension: 20 });
    expect([same.name, same.type]).toEqual(['logo.v2.png', 'image/png']);
    const jpeg = await shrinkImage(png, { maxDimension: 20, type: 'image/jpeg' });
    expect([jpeg.name, jpeg.type]).toEqual(['logo.v2.jpg', 'image/jpeg']);
    expect(Math.min(...(await pixel(jpeg, 15, 15)).rgb)).toBeGreaterThan(245);
    const webp = await shrinkImage(png, { maxDimension: 20, type: 'image/webp' });
    expect([webp.name, webp.type]).toEqual(['logo.v2.webp', 'image/webp']);
  });

  it('⚪a document, an SVG and a GIF come back as they are; a broken photo rejects', async () => {
    for (const type of ['application/pdf', 'image/svg+xml', 'image/gif']) {
      const f = new File(['x'], 'a', { type });
      expect(await shrinkImage(f, { maxDimension: 10 })).toBe(f);
    }
    await expect(shrinkImage(new File(['x'], 'a.jpg', { type: 'image/jpeg' }), { maxDimension: 10 })).rejects.toThrow();
  });
});

async function mount(attrs: string) {
  document.body.innerHTML = `<form><u-file-input name="photo" aria-label="Photo" ${attrs}></u-file-input></form>`;
  const el = document.querySelector('u-file-input') as UFileInput;
  await el.updateComplete;
  const events: string[] = [];
  const rejected: UFileInputRejectDetail['files'] = [];
  for (const n of ['input', 'change']) el.addEventListener(n, () => events.push(`${n}:${el.value?.map((f) => f.size < 20_000).join() ?? ''}`));
  el.addEventListener('reject', (e) => rejected.push(...e.detail.files));
  const choose = (...files: File[]) => {
    const input = el.shadowRoot!.querySelector<HTMLInputElement>('input[type="file"]')!;
    const data = new DataTransfer();
    files.forEach((f) => data.items.add(f));
    input.files = data.files;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const done = () => vi.waitFor(() => { if (hasCustomState(el, 'processing')) throw new Error('still processing'); }, 5000);
  return { el, events, rejected, choose, done, form: document.querySelector('form')! };
}
const status = (el: UFileInput) => el.shadowRoot!.querySelector('[part~="status"]')!.textContent;

describe('u-file-input image-max-dimension', () => {
  it('🔴the value is the smaller photo; input and change come once, after it', async () => {
    const { el, events, choose, done, form } = await mount('required image-max-dimension="200"');
    choose(await phonePhoto());
    await el.updateComplete;
    expect(hasCustomState(el, 'processing')).toBe(true);
    expect(status(el)).toBe('Preparing images…');
    expect(form.checkValidity()).toBe(false);
    await done();
    expect(Math.max((await pixel(el.value![0], 0, 0)).width, (await pixel(el.value![0], 0, 0)).height)).toBe(200);
    expect(events).toEqual(['input:true', 'change:true']);
    expect(status(el)).toBe('IMG_1.jpeg');
    expect(form.checkValidity()).toBe(true);
    expect((new FormData(form).get('photo') as File).size).toBe(el.value![0].size);
  });

  it('other files pass untouched beside photos, in the order chosen; max-size is checked on the result', async () => {
    const photo = await phonePhoto();
    const pdf = new File(['x'.repeat(500)], 'a.pdf', { type: 'application/pdf' });
    const { el, rejected, choose, done } = await mount(`multiple image-max-dimension="100" max-size="${photo.size - 1}"`);
    choose(pdf, photo);
    await el.updateComplete;
    await done();
    expect(el.value!.map((f) => f.name)).toEqual(['a.pdf', 'IMG_1.jpeg']);
    expect(el.value![0]).toBe(pdf);
    expect(rejected).toEqual([]);
  });

  it('a photo it cannot read is refused with the reason, and the earlier choice stays', async () => {
    const { el, rejected, choose, done } = await mount('image-max-dimension="100"');
    choose(await phonePhoto('good.jpg'));
    await el.updateComplete;
    await done();
    choose(new File(['nope'], 'bad.heic', { type: 'image/heic' }));
    await el.updateComplete;
    await done();
    await el.updateComplete;
    expect(rejected.map((r) => [r.file.name, r.reason])).toEqual([['bad.heic', 'image']]);
    expect(el.value!.map((f) => f.name)).toEqual(['good.jpg']);
    expect(el.shadowRoot!.querySelector('[part~="rejected"]')!.textContent).toBe('bad.heic: this image cannot be read');
  });

  it('🔴a newer choice, a reset or a value set from code wins over the one still being made smaller', async () => {
    const { el, events, choose, done } = await mount('image-max-dimension="100"');
    // Both photos exist before the first is chosen — making the second takes long enough for the first to finish.
    const [first, second] = [await phonePhoto('first.jpg', 3000, 2000), await phonePhoto('second.jpg')];
    choose(first);
    choose(second);
    await el.updateComplete;
    await done();
    await new Promise((r) => setTimeout(r, 300));
    expect(el.value!.map((f) => f.name)).toEqual(['second.jpg']);
    expect(events.length).toBe(2);

    choose(await phonePhoto('third.jpg', 3000, 2000));
    el.reset();
    await new Promise((r) => setTimeout(r, 400));
    expect(el.value).toBeNull();

    const mine = new File(['x'], 'mine.txt', { type: 'text/plain' });
    choose(await phonePhoto('fourth.jpg', 3000, 2000));
    await el.updateComplete;
    el.value = [mine];
    await new Promise((r) => setTimeout(r, 400));
    expect(el.value).toEqual([mine]);
    expect(hasCustomState(el, 'processing')).toBe(false);
  });

  it('⚪without the attribute the chosen file is the value, at once', async () => {
    const { el, choose } = await mount('');
    const photo = await phonePhoto();
    choose(photo);
    expect(el.value![0]).toBe(photo);
  });
});
