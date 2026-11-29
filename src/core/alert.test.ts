import { afterEach, describe, expect, it, vi } from 'vitest'
import { newTopic, sendAlert } from './alert'

afterEach(() => vi.unstubAllGlobals())

describe('sendAlert', () => {
  it('posts the text to the topic with the alert headers', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetch)
    expect(await sendAlert('transcendent-abc', 'I need help now. Please come.')).toBe(true)
    expect(fetch).toHaveBeenCalledWith('https://ntfy.sh/transcendent-abc', {
      method: 'POST',
      headers: { Title: 'Transcendent', Priority: 'urgent', Tags: 'rotating_light' },
      body: 'I need help now. Please come.',
    })
  })

  it('gives false when the fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    expect(await sendAlert('t', 'x')).toBe(false)
  })

  it('gives false when ntfy refuses the alert', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }))
    expect(await sendAlert('t', 'x')).toBe(false)
  })
})

describe('newTopic', () => {
  it('makes a different random topic each time', () => {
    const a = newTopic()
    expect(a).toMatch(/^transcendent-[a-z2-7]{20}$/)
    expect(newTopic()).not.toBe(a)
  })
})
