const MAX_WALLPAPER_EDGE = 1920
const MAX_OUTPUT_CHARS = 2_000_000

/**
 * Downscales an uploaded image file onto an offscreen canvas and encodes it as
 * a compact JPEG data URL suitable for portable JSON storage (~<=1.5MB).
 */
export async function compressWallpaperFile(file: File): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(bitmapUrl)
    const scale = Math.min(
      1,
      MAX_WALLPAPER_EDGE /
        Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    )
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable')
    }
    ctx.drawImage(img, 0, 0, width, height)
    let dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    if (dataUrl.length > MAX_OUTPUT_CHARS) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.68)
    }
    if (dataUrl.length > MAX_OUTPUT_CHARS) {
      throw new Error('Compressed image exceeds maximum size')
    }
    return dataUrl
  } finally {
    URL.revokeObjectURL(bitmapUrl)
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Failed to decode image'))
    image.src = src
  })
}
