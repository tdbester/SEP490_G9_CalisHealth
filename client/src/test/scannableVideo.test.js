import { describe, it, expect } from 'vitest'
import { attachScannableVideo, isCrossOriginError } from '../utils/scannableVideo.js'

function fakeVideo({ succeedWithCors }) {
  const video = {
    attributes: {},
    src: '',
    setAttribute(name, value) { this.attributes[name] = value },
    removeAttribute(name) { delete this.attributes[name] },
    addEventListener(event, handler) { this[`on_${event}`] = handler },
    removeEventListener(event) { delete this[`on_${event}`] },
    load() {
      const shouldLoad = succeedWithCors ? Boolean(this.attributes.crossorigin) : true
      queueMicrotask(() => (shouldLoad ? this.on_loadeddata?.() : this.on_error?.()))
    },
  }
  return video
}

describe('scannableVideo (CORS vs missing video diagnosis)', () => {
  it('rejects when video or url is missing', async () => {
    await expect(attachScannableVideo(null, 'https://example.com/v.mp4')).rejects.toThrow('VIDEO_SOURCE_MISSING')
    await expect(attachScannableVideo({}, '')).rejects.toThrow('VIDEO_SOURCE_MISSING')
  })

  it('sets crossorigin=anonymous on a CORS-enabled source', async () => {
    const video = fakeVideo({ succeedWithCors: true })
    await expect(attachScannableVideo(video, 'https://cdn.example.com/demo.mp4')).resolves.toEqual({
      corsBlocked: false,
      loadFailed: false,
    })
    expect(video.attributes.crossorigin).toBe('anonymous')
  })

  it('reports corsBlocked only when the retry without crossorigin succeeds', async () => {
    const video = fakeVideo({ succeedWithCors: true })
    // First load with crossorigin fails, retry without succeeds -> CORS blocked.
    video.load = function () {
      const shouldLoad = !this.attributes.crossorigin
      queueMicrotask(() => (shouldLoad ? this.on_loadeddata?.() : this.on_error?.()))
    }
    await expect(attachScannableVideo(video, 'https://origin.example.com/demo.mp4')).resolves.toEqual({
      corsBlocked: true,
      loadFailed: false,
    })
  })

  it('reports loadFailed when both attempts fail (missing file)', async () => {
    const video = fakeVideo({ succeedWithCors: false })
    video.load = function () {
      queueMicrotask(() => this.on_error?.())
    }
    await expect(attachScannableVideo(video, 'https://origin.example.com/missing.mp4')).resolves.toEqual({
      corsBlocked: false,
      loadFailed: true,
    })
  })

  it('recognises WebGL cross-origin / tainted canvas errors', () => {
    expect(isCrossOriginError({ name: 'SecurityError', message: '' })).toBe(true)
    expect(isCrossOriginError(new Error('Tainted canvases may not be exported'))).toBe(true)
    expect(isCrossOriginError(new Error('Failed to load resource: 404'))).toBe(false)
  })
})
