import { LIMITS } from './types';

async function encode(bitmap: ImageBitmap, side: number, quality: number): Promise<string> {
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

async function fit(bitmap: ImageBitmap, side: number, max: number): Promise<string> {
  for (let s = side, q = 0.8; s > 60; s = Math.round(s * 0.8), q = Math.max(0.5, q - 0.08)) {
    const url = await encode(bitmap, s, q);
    if (url.length <= max) return url;
  }
  throw new Error('That photo could not be made small enough. Try another one.');
}

/** Re-encoding also strips EXIF data, including the GPS position phones embed. */
export async function preparePhoto(file: File): Promise<{ photo: string; thumb: string }> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('This browser cannot open that image. Try a JPEG or PNG.');
  }
  try {
    return { photo: await fit(bitmap, 1280, LIMITS.photo), thumb: await fit(bitmap, 360, LIMITS.thumb) };
  } finally {
    bitmap.close();
  }
}
