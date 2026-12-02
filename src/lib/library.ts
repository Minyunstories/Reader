import type { Chapter, Story, StoryInfo } from './types'
import { comparable, parseStoryUrl, titleFromUrl } from './urls'

export function newId(): string {
  return crypto.randomUUID()
}

export function now(): string {
  return new Date().toISOString()
}

/** JSON with sorted keys: the same record always gives the same text. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined)
    entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/** Per story, the newer change wins; on equal time the larger text, so every device decides alike. */
export function mergeStories(mine: Story[], theirs: Story[]): Story[] {
  const result = new Map<string, Story>()
  for (const story of [...mine, ...theirs]) {
    const other = result.get(story.id)
    if (!other) result.set(story.id, story)
    else if (story.updatedAt !== other.updatedAt) result.set(story.id, story.updatedAt > other.updatedAt ? story : other)
    else result.set(story.id, stableJson(story) >= stableJson(other) ? story : other)
  }
  return [...result.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

export function isStory(value: unknown): value is Story {
  const s = value as Story | null
  return (
    !!s &&
    typeof s === 'object' &&
    typeof s.id === 'string' &&
    typeof s.url === 'string' &&
    typeof s.updatedAt === 'string' &&
    !!s.progress &&
    typeof s.progress.chapter === 'number' &&
    Array.isArray(s.tags)
  )
}

export function createStory(input: string): Story | null {
  const parsed = parseStoryUrl(input)
  if (!parsed) return null
  const time = now()
  return {
    id: newId(),
    url: parsed.url,
    importUrl: parsed.url,
    site: parsed.site,
    addedAt: time,
    updatedAt: time,
    status: 'lese',
    progress: { chapter: 0, auto: true },
    rating: 0,
    favorite: false,
    tags: [],
  }
}

export function displayTitle(story: Story, info?: StoryInfo): string {
  return story.title?.trim() || info?.title || titleFromUrl(story.url)
}

/** Same story: the same link, its main address, or one of its chapters. */
export function sameStory(story: Story, info: StoryInfo | undefined, url: string): boolean {
  const wanted = comparable(url)
  if (comparable(story.url) === wanted || comparable(story.importUrl) === wanted) return true
  if (info?.canonicalUrl && comparable(info.canonicalUrl) === wanted) return true
  return (info?.chapters ?? []).some((c) => comparable(c.url) === wanted)
}

/** What the update check found about the imported link, if it looked at this very link. */
function start(story: Story, info?: StoryInfo) {
  return info?.start && info.importUrl === story.importUrl ? info.start : undefined
}

/**
 * The chapter the reader is in. While the progress is still derived from the imported link,
 * the update check tells where the link points to, or the link is found in the chapter list.
 */
export function currentChapter(story: Story, info?: StoryInfo): number {
  if (story.progress.auto) {
    const found = start(story, info)
    if (found?.chapter) return found.chapter
    const index = (info?.chapters ?? []).findIndex((c) => comparable(c.url) === comparable(story.importUrl))
    if (index >= 0) return index + 1
  }
  return story.progress.chapter
}

export function currentPage(story: Story, info?: StoryInfo): number | undefined {
  return story.progress.auto ? start(story, info)?.page ?? story.progress.page : story.progress.page
}

/** Chapters that came in since the reader last looked (or since the story was first read). */
export function newChapters(story: Story, info?: StoryInfo): number {
  const count = info?.chapters?.length ?? 0
  const seen = story.seenChapters ?? info?.baseline
  if (seen === undefined) return 0
  return Math.max(0, count - seen)
}

/** Chapters still to read, the current one included. A chapter past the last means: all read. */
export function unreadChapters(story: Story, info?: StoryInfo): number {
  const count = info?.chapters?.length ?? 0
  return Math.max(0, count - Math.max(1, currentChapter(story, info)) + 1)
}

/** Where „Weiterlesen“ leads: the current chapter (and page), else the first, else the story. */
export function continueUrl(story: Story, info?: StoryInfo): string {
  const chapters: Chapter[] = info?.chapters ?? []
  const index = Math.min(Math.max(1, currentChapter(story, info)), chapters.length)
  const chapter = chapters[index - 1]
  if (!chapter) return story.progress.auto ? story.importUrl : story.url
  const page = currentPage(story, info)
  if (page && page > 1 && info?.pageParam) {
    const u = new URL(chapter.url)
    u.searchParams.set(info.pageParam, String(page))
    return u.toString()
  }
  return chapter.url
}

/** All tags of a story, own first; site tags without a leading #. */
export function allTags(story: Story, info?: StoryInfo): string[] {
  const own = story.tags
  const site = (info?.siteTags ?? []).filter((t) => !own.includes(t))
  return [...own, ...site]
}

export function normaliseTag(tag: string): string {
  return tag.trim().replace(/^#/, '').replace(/\s+/g, ' ').toLowerCase()
}
