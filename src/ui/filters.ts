import { allTags, currentChapter, displayTitle, newChapters } from '../lib/library'
import type { Infos, Status, Story } from '../lib/types'

export type Shelf = 'alle' | 'neu' | 'favoriten' | Status
export type SortKey = 'aktualisiert' | 'gelesen' | 'bewertung' | 'titel' | 'hinzugefuegt'

export interface Filters {
  shelf: Shelf
  sort: SortKey
  tags: string[]
  query: string
}

export const SHELVES: { id: Shelf; label: string }[] = [
  { id: 'alle', label: 'Alle' },
  { id: 'neu', label: 'Neue Kapitel' },
  { id: 'lese', label: 'Lese ich' },
  { id: 'geplant', label: 'Geplant' },
  { id: 'pausiert', label: 'Pausiert' },
  { id: 'fertig', label: 'Fertig' },
  { id: 'favoriten', label: 'Favoriten' },
  { id: 'abgebrochen', label: 'Abgebrochen' },
]

export const SORTS: { id: SortKey; label: string }[] = [
  { id: 'aktualisiert', label: 'Zuletzt aktualisiert' },
  { id: 'gelesen', label: 'Zuletzt gelesen' },
  { id: 'bewertung', label: 'Bewertung' },
  { id: 'titel', label: 'Titel' },
  { id: 'hinzugefuegt', label: 'Hinzugefügt' },
]

const KEY = 'rd.filters'

export function loadFilters(): Filters {
  const fallback: Filters = { shelf: 'alle', sort: 'aktualisiert', tags: [], query: '' }
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Filters> | null
    return { ...fallback, ...stored, query: '' }
  } catch {
    return fallback
  }
}

export function saveFilters(filters: Filters): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...filters, query: '' }))
  } catch {
    // Only a convenience.
  }
}

function inShelf(story: Story, infos: Infos, shelf: Shelf): boolean {
  if (shelf === 'alle') return true
  if (shelf === 'favoriten') return story.favorite
  if (shelf === 'neu') return newChapters(story, infos[story.id]) > 0
  return story.status === shelf
}

function updatedOf(story: Story, infos: Infos): string {
  const info = infos[story.id]
  return info?.updated ?? info?.changedAt?.slice(0, 10) ?? story.addedAt.slice(0, 10)
}

export function applyFilters(stories: Story[], infos: Infos, filters: Filters): Story[] {
  const words = filters.query.toLowerCase().split(/\s+/).filter(Boolean)
  const list = stories.filter((story) => {
    if (story.deleted) return false
    if (!inShelf(story, infos, filters.shelf)) return false
    const info = infos[story.id]
    const tags = allTags(story, info).map((t) => t.toLowerCase())
    if (filters.tags.some((t) => !tags.includes(t.toLowerCase()))) return false
    if (words.length) {
      const haystack = [displayTitle(story, info), info?.author, info?.summary, story.notes, ...tags].join(' ').toLowerCase()
      if (words.some((w) => !haystack.includes(w))) return false
    }
    return true
  })
  const title = (s: Story) => displayTitle(s, infos[s.id]).toLowerCase()
  const compare: Record<SortKey, (a: Story, b: Story) => number> = {
    aktualisiert: (a, b) => updatedOf(b, infos).localeCompare(updatedOf(a, infos)) || newChapters(b, infos[b.id]) - newChapters(a, infos[a.id]),
    gelesen: (a, b) => (b.lastReadAt ?? '').localeCompare(a.lastReadAt ?? ''),
    bewertung: (a, b) => b.rating - a.rating || Number(b.favorite) - Number(a.favorite),
    titel: (a, b) => title(a).localeCompare(title(b), 'de'),
    hinzugefuegt: (a, b) => b.addedAt.localeCompare(a.addedAt),
  }
  return list.sort((a, b) => compare[filters.sort](a, b) || title(a).localeCompare(title(b), 'de'))
}

/** Every tag in the library with its count, own tags first. */
export function tagCounts(stories: Story[], infos: Infos): { tag: string; count: number; own: boolean }[] {
  const counts = new Map<string, { count: number; own: boolean }>()
  for (const story of stories) {
    if (story.deleted) continue
    for (const tag of allTags(story, infos[story.id])) {
      const entry = counts.get(tag) ?? { count: 0, own: false }
      entry.count++
      if (story.tags.includes(tag)) entry.own = true
      counts.set(tag, entry)
    }
  }
  return [...counts]
    .map(([tag, v]) => ({ tag, ...v }))
    .sort((a, b) => Number(b.own) - Number(a.own) || b.count - a.count || a.tag.localeCompare(b.tag, 'de'))
}

export function shelfCount(stories: Story[], infos: Infos, shelf: Shelf): number {
  return stories.filter((s) => !s.deleted && inShelf(s, infos, shelf)).length
}

export function progressLabel(story: Story, infos: Infos): string {
  const info = infos[story.id]
  const total = info?.chapters?.length ?? 0
  const chapter = currentChapter(story, info)
  if (total <= 1 && chapter <= 1) return story.status === 'fertig' ? 'Gelesen' : total === 1 ? 'Ein Teil' : ''
  if (total && chapter > total) return `Alle ${total} Kapitel gelesen`
  if (total) return `Kapitel ${chapter || 1} von ${total}`
  return chapter ? `Kapitel ${chapter}` : ''
}
