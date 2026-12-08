/**
 * oms 1061 — "A photo is resized before upload" (spec 4966: photos resized on the phone, limited in size per visit). The
 * decision and the hand-over are pure; the canvas is injected, so the test sees exactly what would be drawn and sent.
 */
import { describe, expect, it } from 'vitest'
import { PHOTO_JPEG_QUALITY, PHOTO_MAX_EDGE, fitWithin, photoForm, photoRefusal, preparePhoto, type PhotoTools } from './photo'

function tools(width: number, height: number) {
  const drawn: { width: number; height: number; quality: number }[] = []
  const t: PhotoTools = {
    decode: async () => ({ width, height, source: 'bitmap' }),
    encode: async (_source, w, h, quality) => {
      drawn.push({ width: w, height: h, quality })
      return new Blob(['j'.repeat(1000)], { type: 'image/jpeg' })
    },
  }
  return { t, drawn }
}

describe('a photo before upload', () => {
  it('🚩 a phone’s 4000 × 3000 photo is drawn at 1600 × 1200 and sent as a JPEG, never the original', async () => {
    const original = new File(['x'.repeat(6_000_000)], 'IMG_0042.HEIC.png', { type: 'image/png' })
    const { t, drawn } = tools(4000, 3000)
    const photo = await preparePhoto(original, t)
    expect(drawn).toEqual([{ width: 1600, height: 1200, quality: PHOTO_JPEG_QUALITY }])
    expect(photo.ok && photo.blob.size).toBe(1000)
    expect(photo.ok && photo.blob.type).toBe('image/jpeg')
    expect(photo.ok && photo.fileName).toBe('IMG_0042.HEIC.jpg')
  })

  it('a portrait photo keeps its shape; a small one keeps its size and is still re-encoded', () => {
    expect(PHOTO_MAX_EDGE).toBe(1600)
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 })
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
  })

  it('anything but an image is refused before anything is drawn or sent', async () => {
    expect(photoRefusal({ type: 'application/pdf', name: 'a.pdf' })).toBe('type')
    expect(photoRefusal({ type: '', name: 'photo.jpeg' })).toBeNull() // a phone may send no type
    const { t, drawn } = tools(10, 10)
    expect(await preparePhoto(new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' }), t)).toEqual({ ok: false, refusal: 'type' })
    expect(drawn).toEqual([])
  })

  it('an image the phone cannot read is refused as unreadable', async () => {
    const t: PhotoTools = { decode: async () => Promise.reject(new Error('decode')), encode: async () => new Blob() }
    expect(await preparePhoto(new File(['x'], 'a.jpg', { type: 'image/jpeg' }), t)).toEqual({ ok: false, refusal: 'unreadable' })
  })

  it('the form the photo door takes: file, the item, and the id a retry repeats', async () => {
    const blob = new Blob(['j'], { type: 'image/jpeg' })
    const form = photoForm({ file: blob, fileName: 'p.jpg', itemKey: 'IT7', clientRequestId: 'c-1' })
    const file = form.get('file') as File
    expect(file.name).toBe('p.jpg')
    expect(file.type).toBe('image/jpeg')
    expect(form.get('itemKey')).toBe('IT7')
    expect(form.get('clientRequestId')).toBe('c-1')
  })
})
