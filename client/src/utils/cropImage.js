/** Thumbnail aspect ratio (width / height). */
export const THUMBNAIL_ASPECT = 16 / 9

/** Cap output width so uploads stay reasonably small. */
const MAX_OUTPUT_WIDTH = 1280

/** GIF can't be re-encoded by canvas, so it's exported as PNG (first frame). */
const OUTPUT_TYPE_BY_INPUT = {
  'image/jpeg': 'image/jpeg',
  'image/png': 'image/png',
  'image/webp': 'image/webp',
  'image/gif': 'image/png',
}

const EXT_BY_TYPE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not read the selected image'))
    img.src = src
  })

const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error('Failed to crop image')),
      type,
      quality,
    )
  })

const withExtension = (name, ext) => {
  const base = (name || 'thumbnail').replace(/\.[^./\\]+$/, '')
  return `${base}.${ext}`
}

/**
 * Crop `imageSrc` to `pixelCrop` (from react-easy-crop `croppedAreaPixels`)
 * and return a File ready to upload.
 *
 * @param {string} imageSrc object URL of the picked file
 * @param {{ x: number, y: number, width: number, height: number }} pixelCrop
 * @param {{ fileName?: string, fileType?: string }} [options]
 * @returns {Promise<File>}
 */
export async function getCroppedImageFile(
  imageSrc,
  pixelCrop,
  { fileName, fileType } = {},
) {
  if (!pixelCrop?.width || !pixelCrop?.height) {
    throw new Error('Select an area to crop')
  }

  const image = await loadImage(imageSrc)
  const outputType = OUTPUT_TYPE_BY_INPUT[fileType] ?? 'image/jpeg'

  const scale = Math.min(1, MAX_OUTPUT_WIDTH / pixelCrop.width)
  const width = Math.max(1, Math.round(pixelCrop.width * scale))
  const height = Math.max(1, Math.round(pixelCrop.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Image cropping is not supported in this browser')

  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    width,
    height,
  )

  const blob = await canvasToBlob(canvas, outputType, 0.92)
  return new File([blob], withExtension(fileName, EXT_BY_TYPE[outputType]), {
    type: outputType,
  })
}
