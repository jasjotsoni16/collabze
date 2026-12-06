/** Picture types the browser can decode and we accept as avatars (HEIC is not reliably decodable). */
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/** Originals are processed in the browser; this only stops absurd files before we decode them. */
export const MAX_AVATAR_SOURCE_BYTES = 15 * 1024 * 1024

/** Why a file cannot be used as an avatar, or null if it can. */
export function avatarFileProblem(file: File): string | null {
  if (!AVATAR_TYPES.includes(file.type)) return 'Choose a JPEG, PNG, WebP or GIF picture.'
  if (file.size > MAX_AVATAR_SOURCE_BYTES) return 'This picture is larger than 15 MB. Choose a smaller one.'
  return null
}

/**
 * Crops the centre square of a picture and scales it to `size` px as a JPEG.
 * Done in the browser so uploads are small (tens of kB) even for phone photos; the server re-encodes it again.
 * `createImageBitmap` applies the EXIF orientation, so portrait phone photos stay upright.
 */
export async function centreSquareJpeg(file: Blob, size = 512): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const side = Math.min(bitmap.width, bitmap.height)
    const sx = (bitmap.width - side) / 2
    const sy = (bitmap.height - side) / 2
    const target = Math.min(size, side)
    const canvas = document.createElement('canvas')
    canvas.width = target
    canvas.height = target
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not available')
    // JPEG has no transparency: paint a white background first.
    context.fillStyle = 'white'
    context.fillRect(0, 0, target, target)
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the picture'))), 'image/jpeg', 0.9)
    })
  } finally {
    bitmap.close()
  }
}
