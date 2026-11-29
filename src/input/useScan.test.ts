import { describe, expect, it } from 'vitest'
import { lockIndex, stepTime } from './useScan'

describe('lockIndex', () => {
  it('locks the item before when the eyes close 200 ms into item 3', () => {
    expect(lockIndex(3, { at: 1000, prev: 2 }, 1200, 300)).toBe(2)
  })

  it('locks the highlighted item after the grace time', () => {
    expect(lockIndex(3, { at: 1000, prev: 2 }, 1300, 300)).toBe(3)
  })

  it('locks the first item of a new screen, which has no item before it', () => {
    expect(lockIndex(0, { at: 1000, prev: null }, 1050, 300)).toBe(0)
  })

  it('takes the last item when a late close follows the wrap to the first item', () => {
    expect(lockIndex(0, { at: 1000, prev: 5 }, 1100, 300)).toBe(5)
  })

  it('gives no grace when it is 0', () => {
    expect(lockIndex(3, { at: 1000, prev: 2 }, 1000, 0)).toBe(3)
  })
})

describe('stepTime', () => {
  it('gives the first item 1.5 step times', () => {
    expect(stepTime(0, 1200, false)).toBe(1800)
    expect(stepTime(1, 1200, false)).toBe(1200)
  })

  it('is 20% slower after a missed round', () => {
    expect(stepTime(2, 1000, true)).toBe(1200)
    expect(stepTime(0, 1000, true)).toBe(1800)
  })
})
