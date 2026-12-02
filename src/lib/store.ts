import { useSyncExternalStore } from 'react'
import { isStory, mergeStories, now } from './library'
import type { Infos, Story } from './types'

const STORIES_KEY = 'rd.stories'
const INFOS_KEY = 'rd.infos'

export interface State {
  stories: Story[]
  infos: Infos
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function load(): State {
  const stories = read<unknown[]>(STORIES_KEY, [])
  return { stories: Array.isArray(stories) ? stories.filter(isStory) : [], infos: read<Infos>(INFOS_KEY, {}) }
}

let state: State = load()
const listeners = new Set<() => void>()
const changeListeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function save(next: State, local: boolean) {
  state = next
  try {
    localStorage.setItem(STORIES_KEY, JSON.stringify(next.stories))
    localStorage.setItem(INFOS_KEY, JSON.stringify(next.infos))
  } catch {
    // Full storage: the data stays in memory and in the repository.
  }
  emit()
  if (local) for (const listener of changeListeners) listener()
}

export function getState(): State {
  return state
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Called after every change made on this device (the sync uses it to send soon). */
export function onLocalChange(listener: () => void): () => void {
  changeListeners.add(listener)
  return () => void changeListeners.delete(listener)
}

export function useLibrary(): State {
  return useSyncExternalStore(subscribe, getState)
}

export function addStory(story: Story): void {
  save({ ...state, stories: [...state.stories, story] }, true)
}

export function updateStory(id: string, change: Partial<Story> | ((story: Story) => Partial<Story>)): void {
  const stories = state.stories.map((s) => {
    if (s.id !== id) return s
    const patch = typeof change === 'function' ? change(s) : change
    return { ...s, ...patch, updatedAt: now() }
  })
  save({ ...state, stories }, true)
}

/** A deleted story stays as a marker, so other devices learn about it. */
export function deleteStory(id: string): void {
  const stories = state.stories.map((s) => (s.id === id ? { id: s.id, url: s.url, importUrl: s.url, site: s.site, addedAt: s.addedAt, updatedAt: now(), deleted: true, status: s.status, progress: { chapter: 0 }, rating: 0, favorite: false, tags: [] } : s))
  save({ ...state, stories }, true)
}

/** Takes in what the repository holds. */
export function applyRemote(stories: Story[], infos: Infos | null): void {
  save({ stories: mergeStories(state.stories, stories), infos: infos ?? state.infos }, false)
}

export function replaceAll(next: State): void {
  save(next, true)
}

/** For tests. */
export function resetStore(): void {
  state = load()
  emit()
}
