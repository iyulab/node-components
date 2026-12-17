/** Image formats {@link shrinkImage} can write. */
export type ShrinkImageType = 'image/jpeg' | 'image/webp' | 'image/png';

/** Options of {@link shrinkImage}. */
export interface ShrinkImageOptions {
  /** The longest side of the result, in pixels. A smaller image keeps its size. */
  maxDimension: number;
  /**
   * The format to write. Left out, a JPEG, PNG or WebP keeps its own format and anything else becomes JPEG. A browser that
   * cannot write WebP writes JPEG.
   */
  type?: ShrinkImageType;
  /** 0–1, for JPEG and WebP. @default 0.85 */
  quality?: number;
}

const EXTENSION: Record<ShrinkImageType, string> = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };
/** 같은 형식이면 이름을 건드리지 않는다 — `.jpeg` 를 `.jpg` 로 바꿀 까닭이 없다. */
const SAME_EXTENSION: Record<ShrinkImageType, RegExp> = {
  'image/jpeg': /\.(jpe?g|jfif)$/i, 'image/webp': /\.webp$/i, 'image/png': /\.png$/i,
};
const isWritable = (type: string): type is ShrinkImageType => type in EXTENSION;

/** 다시 그려도 뜻이 남는 사진인가 — 벡터(SVG)와 움직이는 그림(GIF)은 아니다. */
export function isShrinkable(file: File): boolean {
  return file.type.startsWith('image/') && file.type !== 'image/svg+xml' && file.type !== 'image/gif';
}

/**
 * A smaller copy of a photo, drawn again — so what the camera wrote into the file (the place it was taken, the device) is
 * gone, and the rotation it only noted is applied. The result is the copy even when it is not smaller than the original:
 * the original would still carry the place.
 *
 * A file that is not an image, an SVG and a GIF come back unchanged. Rejects when the browser cannot read the image.
 *
 * @example
 * const photo = await shrinkImage(file, { maxDimension: 1600 });
 */
export async function shrinkImage(file: File, { maxDimension, type, quality = 0.85 }: ShrinkImageOptions): Promise<File> {
  if (!isShrinkable(file)) return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const scale = maxDimension > 0 ? Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height)) : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D canvas');
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const wanted = type ?? (isWritable(file.type) ? file.type : 'image/jpeg');
    let blob = wanted === 'image/jpeg' ? undefined : await encode(canvas, wanted, quality);
    // 쓸 줄 모르는 형식을 청하면 브라우저는 PNG 를 준다 — 사진을 PNG 로 두면 원본보다 몇 배 커진다.
    if (blob?.type !== wanted) {
      // JPEG 에는 투명이 없다 — 뒤를 칠하지 않으면 투명한 자리가 검게 나온다.
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      blob = await encode(canvas, 'image/jpeg', quality);
    }
    const written = blob.type as ShrinkImageType;
    const name = SAME_EXTENSION[written].test(file.name) ? file.name : `${file.name.replace(/\.[^.]*$/, '')}.${EXTENSION[written]}`;
    const copy = new File([blob], name, { type: written, lastModified: file.lastModified });
    // 폴더에서 고른 파일의 상대 경로 — `File` 생성자로는 줄 수 없다.
    if (file.webkitRelativePath) Object.defineProperty(copy, 'webkitRelativePath', { value: file.webkitRelativePath });
    return copy;
  } finally {
    bitmap.close();
  }
}

function encode(canvas: HTMLCanvasElement, type: ShrinkImageType, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(`Could not write ${type}`))), type, quality));
}
