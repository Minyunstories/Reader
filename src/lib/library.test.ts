import { describe, expect, it } from 'vitest'
import { continueUrl, createStory, currentChapter, currentPage, mergeStories, newChapters, sameStory, unreadChapters } from './library'
import type { Story, StoryInfo } from './types'

function story(over: Partial<Story> = {}): Story {
  return {
    id: 'a',
    url: 'https://example.org/X/index.html',
    importUrl: 'https://example.org/X/X3.html',
    site: 'example.org',
    addedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    status: 'lese',
    progress: { chapter: 0, auto: true },
    rating: 0,
    favorite: false,
    tags: [],
    ...over,
  }
}

const info: StoryInfo = {
  checkedAt: '2026-01-02T00:00:00.000Z',
  chapters: [1, 2, 3, 4, 5].map((n) => ({ title: `Chapter ${n}`, url: `https://example.org/X/X${n}.html` })),
}

describe('mergeStories', () => {
  it('keeps the newer version of each story and all others', () => {
    const old = story({ rating: 1 })
    const newer = story({ rating: 5, updatedAt: '2026-02-01T00:00:00.000Z' })
    const other = story({ id: 'b' })
    expect(mergeStories([old, other], [newer])).toEqual([newer, other])
    expect(mergeStories([newer], [old, other])).toEqual([newer, other])
  })

  it('decides equal times the same way on every device', () => {
    const a = story({ rating: 1 })
    const b = story({ rating: 2 })
    expect(mergeStories([a], [b])).toEqual(mergeStories([b], [a]))
  })
})

describe('progress', () => {
  it('finds the imported chapter once the chapter list is known', () => {
    expect(currentChapter(story(), info)).toBe(3)
    expect(unreadChapters(story(), info)).toBe(3)
    expect(continueUrl(story(), info)).toBe('https://example.org/X/X3.html')
  })

  it('uses the set chapter after a manual change', () => {
    const s = story({ progress: { chapter: 4 } })
    expect(currentChapter(s, info)).toBe(4)
    expect(continueUrl(s, info)).toBe('https://example.org/X/X4.html')
  })

  it('opens the last chapter when all are read', () => {
    const s = story({ progress: { chapter: 6 } })
    expect(unreadChapters(s, info)).toBe(0)
    expect(continueUrl(s, info)).toBe('https://example.org/X/X5.html')
  })

  it('opens the imported link until the site has been read', () => {
    expect(continueUrl(story(), undefined)).toBe('https://example.org/X/X3.html')
  })

  it('counts chapters added since the last look', () => {
    expect(newChapters(story({ seenChapters: 3 }), info)).toBe(2)
    expect(newChapters(story(), info)).toBe(0)
    expect(newChapters(story(), { ...info, baseline: 4 })).toBe(1)
  })

  it('takes chapter and page from what the update check found about the link', () => {
    const s = createStory('https://example.org/s/tale-ch-14?page=2')!
    expect(s.progress).toEqual({ chapter: 0, auto: true })
    const found: StoryInfo = { checkedAt: 'x', importUrl: s.importUrl, start: { chapter: 2, page: 3 }, pageParam: 'page', chapters: [{ title: '1', url: 'https://example.org/s/tale-ch-13' }, { title: '2', url: 'https://example.org/s/tale-ch-14' }] }
    expect(currentChapter(s, found)).toBe(2)
    expect(currentPage(s, found)).toBe(3)
    expect(continueUrl(s, found)).toBe('https://example.org/s/tale-ch-14?page=3')
    // A newer link than the one the check looked at: until the next check, its chapter is looked up in the list.
    const moved = { ...s, importUrl: 'https://example.org/s/tale-ch-13' }
    expect(currentChapter(moved, found)).toBe(1)
  })

  it('recognises a chapter link of a story already in the library', () => {
    expect(sameStory(story(), info, 'https://example.org/X/X4.html?page=2')).toBe(true)
    expect(sameStory(story(), info, 'https://example.org/Y/index.html')).toBe(false)
  })
})
