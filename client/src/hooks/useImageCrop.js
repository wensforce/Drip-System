import { useCallback, useEffect, useRef, useState } from 'react'
import { THUMBNAIL_ASPECT, getCroppedImageFile } from '../utils/cropImage'

/**
 * State for a "pick file → crop → get cropped File" flow.
 * Pair with <ImageCropModal />.
 *
 * @param {{ aspect?: number }} [options]
 */
export function useImageCrop({ aspect = THUMBNAIL_ASPECT } = {}) {
  const [source, setSource] = useState(null) // { file, url }
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState(null)

  // Track the live object URL so it's always revoked (close / replace / unmount).
  const urlRef = useRef('')

  const releaseUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = ''
    }
  }, [])

  useEffect(() => releaseUrl, [releaseUrl])

  const start = useCallback(
    (nextFile) => {
      if (!nextFile) return
      releaseUrl()
      const url = URL.createObjectURL(nextFile)
      urlRef.current = url

      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setCroppedAreaPixels(null)
      setError(null)
      setSource({ file: nextFile, url })
    },
    [releaseUrl],
  )

  const cancel = useCallback(() => {
    releaseUrl()
    setSource(null)
    setCroppedAreaPixels(null)
    setError(null)
    setProcessing(false)
  }, [releaseUrl])

  const onCropComplete = useCallback((_area, areaPixels) => {
    setCroppedAreaPixels(areaPixels)
  }, [])

  /** Resolves with the cropped File, or null if it failed (see `error`). */
  const confirm = useCallback(async () => {
    if (!source) return null

    setProcessing(true)
    setError(null)
    try {
      const cropped = await getCroppedImageFile(
        source.url,
        croppedAreaPixels,
        { fileName: source.file.name, fileType: source.file.type },
      )
      releaseUrl()
      setSource(null)
      setCroppedAreaPixels(null)
      return cropped
    } catch (err) {
      setError(err?.message || 'Failed to crop image')
      return null
    } finally {
      setProcessing(false)
    }
  }, [source, croppedAreaPixels, releaseUrl])

  return {
    isOpen: Boolean(source),
    imageSrc: source?.url ?? '',
    aspect,
    crop,
    zoom,
    setCrop,
    setZoom,
    onCropComplete,
    canConfirm: Boolean(croppedAreaPixels),
    processing,
    error,
    start,
    cancel,
    confirm,
  }
}
