/**
 * A visit's photo between the phone's camera and `POST FieldVisits/{visitId}/Photos` (oms 1061, spec 4966: "resized on the
 * phone before upload"). A phone photo is 3-8 MB; the door takes 3 MB by default (`FieldVisits:Photos:MaxBytes`) over a
 * store's mobile signal. So every photo is redrawn with its longest edge at `PHOTO_MAX_EDGE` and re-encoded as JPEG — a
 * small one too, so a PNG never travels and the camera's location tags are left behind.
 *
 * Pure but for the canvas, which is injected (`PhotoTools`; the browser's is `browserPhotoTools`), so a test sees what is
 * drawn and what is sent. Copied in spirit from the NPHIES attachment pair (`features/nphies/authorizations/attachment-*`),
 * which a feature may not import. In core since oms 1062: the store's "done" photo on an open point (desktop) is resized the
 * same way before `POST FieldVisits/OpenPoints/{pointId}/Photo`.
 */

export const PHOTO_MAX_EDGE = 1600
export const PHOTO_JPEG_QUALITY = 0.8
export const PHOTO_CONTENT_TYPE = 'image/jpeg'
/** What the picker offers; `photoRefusal` decides. */
export const PHOTO_ACCEPT = 'image/*'

export type PhotoRefusal = 'type' | 'unreadable'

export interface PhotoTools {
  decode(file: Blob): Promise<{ width: number; height: number; source: unknown }>
  encode(source: unknown, width: number, height: number, quality: number): Promise<Blob>
}

/** The size drawn: the longest edge at most `PHOTO_MAX_EDGE`, the shape kept. */
export function fitWithin(width: number, height: number, max = PHOTO_MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'heic', 'heif', 'webp']

/** Null when the file is an image (by its type, or by its name when the phone sends no type). */
export function photoRefusal(file: { type: string; name: string }): PhotoRefusal | null {
  const type = (file.type ?? '').toLowerCase()
  if (type.startsWith('image/')) return null
  if (type !== '') return 'type'
  const dot = file.name.lastIndexOf('.')
  return IMAGE_EXTENSIONS.includes(file.name.slice(dot + 1).toLowerCase()) && dot >= 0 ? null : 'type'
}

const jpegName = (name: string) => {
  const dot = name.lastIndexOf('.')
  return `${dot > 0 ? name.slice(0, dot) : name || 'photo'}.jpg`
}

export type PreparedPhoto = { ok: true; blob: Blob; fileName: string } | { ok: false; refusal: PhotoRefusal }

/** The photo as it will be sent: redrawn at `fitWithin` and re-encoded as JPEG. The original never leaves the phone. */
export async function preparePhoto(file: File, tools: PhotoTools = browserPhotoTools): Promise<PreparedPhoto> {
  const refusal = photoRefusal(file)
  if (refusal) return { ok: false, refusal }
  try {
    const decoded = await tools.decode(file)
    const size = fitWithin(decoded.width, decoded.height)
    const blob = await tools.encode(decoded.source, size.width, size.height, PHOTO_JPEG_QUALITY)
    return { ok: true, blob, fileName: jpegName(file.name) }
  } catch {
    return { ok: false, refusal: 'unreadable' }
  }
}

/** The multipart form the photo door reads: `file`, `itemKey` ('' = the visit), `clientRequestId` (a retry files nothing twice). */
export function photoForm(p: { file: Blob; fileName: string; itemKey: string; clientRequestId: string }): FormData {
  const form = new FormData()
  form.append('file', new File([p.file], p.fileName, { type: PHOTO_CONTENT_TYPE }))
  form.append('itemKey', p.itemKey)
  form.append('clientRequestId', p.clientRequestId)
  return form
}

/** The browser's canvas: decode with `createImageBitmap` (honours the camera's rotation), draw, `toBlob` as JPEG. */
export const browserPhotoTools: PhotoTools = {
  async decode(file) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { width: bitmap.width, height: bitmap.height, source: bitmap }
  },
  encode(source, width, height, quality) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return Promise.reject(new Error('no canvas'))
    context.drawImage(source as ImageBitmap, 0, 0, width, height)
    ;(source as ImageBitmap).close?.()
    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode failed'))), PHOTO_CONTENT_TYPE, quality),
    )
  },
}
