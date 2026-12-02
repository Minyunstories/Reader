import { beforeEach, describe, expect, it } from 'vitest'
import { createStory } from '../lib/library'
import { addStory, getState, resetStore, updateStory } from '../lib/store'
import { GitHubError, type RemoteApi } from './github'
import { INFOS_PATH, runSync, STORIES_PATH, storiesToText } from './sync'

function fakeRepo(files: Record<string, string> = {}) {
  const store = new Map(Object.entries(files).map(([path, text]) => [path, { text, sha: String(Math.random()) }]))
  let raceOnce: (() => void) | null = null
  const api: RemoteApi = {
    id: 'me/data',
    async read(path) {
      return store.get(path) ?? null
    },
    async write(path, text, sha) {
      if (raceOnce) {
        const race = raceOnce
        raceOnce = null
        race()
      }
      const current = store.get(path)
      if ((current?.sha ?? null) !== sha) throw new GitHubError('conflict', 'changed', 409)
      const next = { text, sha: String(Math.random()) }
      store.set(path, next)
      return next.sha
    },
  }
  return { api, store, race: (fn: () => void) => (raceOnce = fn) }
}

beforeEach(() => {
  localStorage.clear()
  resetStore()
})

describe('runSync', () => {
  it('sends new stories and takes in the infos', async () => {
    const repo = fakeRepo({ [INFOS_PATH]: '{"x":{"checkedAt":"2026-01-01"}}' })
    const story = createStory('https://example.org/X/index.html')!
    addStory(story)
    await runSync(repo.api)
    expect(JSON.parse(repo.store.get(STORIES_PATH)!.text)).toEqual([story])
    expect(getState().infos).toEqual({ x: { checkedAt: '2026-01-01' } })
  })

  it('merges stories from another device', async () => {
    const other = createStory('https://example.org/Y/index.html')!
    const repo = fakeRepo({ [STORIES_PATH]: storiesToText([other]) })
    const mine = createStory('https://example.org/X/index.html')!
    addStory(mine)
    await runSync(repo.api)
    expect(getState().stories.map((s) => s.id).sort()).toEqual([mine.id, other.id].sort())
    expect(JSON.parse(repo.store.get(STORIES_PATH)!.text)).toHaveLength(2)
  })

  it('does not write when nothing changed', async () => {
    const story = createStory('https://example.org/X/index.html')!
    const repo = fakeRepo({ [STORIES_PATH]: storiesToText([story]) })
    const before = repo.store.get(STORIES_PATH)!.sha
    expect(await runSync(repo.api)).toEqual({ sent: false })
    expect(repo.store.get(STORIES_PATH)!.sha).toBe(before)
  })

  it('starts over when another device wrote in the same moment', async () => {
    const story = createStory('https://example.org/X/index.html')!
    const repo = fakeRepo({ [STORIES_PATH]: storiesToText([story]) })
    await runSync(repo.api)
    updateStory(story.id, { rating: 4 })
    const other = createStory('https://example.org/Z/index.html')!
    repo.race(() => repo.store.set(STORIES_PATH, { text: storiesToText([story, other]), sha: 'race' }))
    await runSync(repo.api)
    const saved = JSON.parse(repo.store.get(STORIES_PATH)!.text) as { id: string; rating: number }[]
    expect(saved).toHaveLength(2)
    expect(saved.find((s) => s.id === story.id)?.rating).toBe(4)
  })
})
