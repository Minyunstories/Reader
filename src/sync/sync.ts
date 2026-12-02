import { isStory, mergeStories, stableJson } from '../lib/library'
import { applyRemote, getState } from '../lib/store'
import type { Infos, Story } from '../lib/types'
import { GitHubError, type RemoteApi } from './github'

export const STORIES_PATH = 'reader/geschichten.json'
export const INFOS_PATH = 'reader/infos.json'

const MAX_ATTEMPTS = 3

export function storiesToText(stories: Story[]): string {
  if (stories.length === 0) return '[]\n'
  return `[\n${stories.map((s) => `  ${stableJson(s)}`).join(',\n')}\n]\n`
}

export function parseStories(text: string): Story[] {
  const parsed: unknown = JSON.parse(text)
  if (!Array.isArray(parsed)) throw new GitHubError('other', 'Die Datei mit den Geschichten ist nicht lesbar')
  return parsed.filter(isStory)
}

export function parseInfos(text: string): Infos | null {
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Infos) : null
  } catch {
    return null
  }
}

export interface SyncResult {
  sent: boolean
}

async function once(api: RemoteApi): Promise<SyncResult> {
  const [remote, infoFile] = await Promise.all([api.read(STORIES_PATH), api.read(INFOS_PATH)])
  const theirs = remote ? parseStories(remote.text) : []
  applyRemote(theirs, infoFile ? parseInfos(infoFile.text) : null)
  const merged = mergeStories(getState().stories, [])
  const text = storiesToText(merged)
  if (remote && text === storiesToText(mergeStories(theirs, []))) return { sent: false }
  if (!remote && merged.length === 0) return { sent: false }
  await api.write(STORIES_PATH, text, remote?.sha ?? null, 'Reader: Bibliothek')
  return { sent: true }
}

/**
 * Brings the library here and there to the same state. Each story is merged on its own
 * (newer change wins), so it does not matter which device changed what.
 */
export async function runSync(api: RemoteApi): Promise<SyncResult> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await once(api)
    } catch (error) {
      if (!(error instanceof GitHubError) || error.kind !== 'conflict' || attempt >= MAX_ATTEMPTS) throw error
    }
  }
}
