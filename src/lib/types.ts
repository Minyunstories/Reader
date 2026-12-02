export type Status = 'lese' | 'geplant' | 'pausiert' | 'fertig' | 'abgebrochen'

export interface Progress {
  /** 1-based chapter being read; 0 means not started, one past the last means all read. */
  chapter: number
  /** Page within the chapter, for sites that split chapters into pages. */
  page?: number
  /** True while the app derives the chapter from the imported link; any manual change ends it. */
  auto?: boolean
}

/** One story in the library. Written only by the app (reader/geschichten.json). */
export interface Story {
  id: string
  /** Canonical address of the story, used by the update check. */
  url: string
  /** The link as it was imported, e.g. a chapter page. */
  importUrl: string
  /** Host name of the link, e.g. "example.org". */
  site: string
  addedAt: string
  updatedAt: string
  deleted?: boolean
  /** Own title, overrides the one from the site. */
  title?: string
  status: Status
  progress: Progress
  rating: number
  favorite: boolean
  tags: string[]
  notes?: string
  /** Number of chapters the reader last acknowledged; more chapters than this are „neu“. */
  seenChapters?: number
  lastReadAt?: string
}

export interface Chapter {
  title: string
  url: string
  date?: string
  words?: number
  /** Number of pages, when the site splits a chapter into pages. */
  pages?: number
}

/** What the update check found on the site (reader/infos.json, written only by the checker). */
export interface StoryInfo {
  title?: string
  author?: string
  authorUrl?: string
  summary?: string
  siteTags?: string[]
  chapters?: Chapter[]
  /** Date of the newest chapter or the site's own „updated“ date (YYYY-MM-DD). */
  updated?: string
  checkedAt: string
  /** Number of chapters when the story was first read; more than this count as new until the reader looks. */
  baseline?: number
  /** When the chapter count last grew. */
  changedAt?: string
  error?: string
  /** Name of the site, as the update check knows it. */
  siteName?: string
  /** Main address of the story, as the update check works it out from the link. */
  canonicalUrl?: string
  /** The imported link the update check looked at, and where it points to. */
  importUrl?: string
  start?: { chapter: number; page?: number }
  /** Query parameter for a page within a chapter. */
  pageParam?: string
}

export type Infos = Record<string, StoryInfo>

export const STATUS_LABEL: Record<Status, string> = {
  lese: 'Lese ich',
  geplant: 'Geplant',
  pausiert: 'Pausiert',
  fertig: 'Fertig gelesen',
  abgebrochen: 'Abgebrochen',
}
