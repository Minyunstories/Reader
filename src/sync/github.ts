export type GitHubErrorKind = 'auth' | 'not-found' | 'offline' | 'rate-limit' | 'conflict' | 'other'

export class GitHubError extends Error {
  constructor(
    readonly kind: GitHubErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'GitHubError'
  }
}

export interface RemoteFile {
  text: string
  sha: string
}

export interface RemoteApi {
  readonly id: string
  /** The file's text and version, or null when it does not exist yet. */
  read(path: string): Promise<RemoteFile | null>
  /** Writes the file. Rejects with kind 'conflict' when it changed since `sha` was read. */
  write(path: string, text: string, sha: string | null, message: string): Promise<string>
}

export interface Connection {
  owner: string
  repo: string
  token: string
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  return btoa(binary)
}

function fromBase64(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

export function createGitHubApi(config: Connection, doFetch: typeof fetch = (i, init) => fetch(i, init)): RemoteApi {
  const root = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}`

  async function request(method: string, path: string, body?: unknown, accept = 'application/vnd.github+json'): Promise<Response> {
    let response: Response
    try {
      response = await doFetch(`${root}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${config.token}`,
          Accept: accept,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
      })
    } catch {
      throw new GitHubError('offline', 'GitHub ist nicht erreichbar')
    }
    return response
  }

  async function fail(response: Response): Promise<never> {
    const { status } = response
    const detail = (await response.json().catch(() => null)) as { message?: string } | null
    const limited =
      status === 429 ||
      (status === 403 && (response.headers.get('x-ratelimit-remaining') === '0' || /rate limit|abuse/i.test(detail?.message ?? '')))
    const kind: GitHubErrorKind = limited
      ? 'rate-limit'
      : status === 409 || status === 422
        ? 'conflict'
        : status === 401 || status === 403
          ? 'auth'
          : status === 404
            ? 'not-found'
            : 'other'
    throw new GitHubError(kind, `GitHub antwortet mit ${status}`, status)
  }

  return {
    id: `${config.owner}/${config.repo}`.toLowerCase(),

    async read(path) {
      const response = await request('GET', `/contents/${path}`)
      if (response.status === 404) {
        // Distinguish a missing file from a missing repository or a token without access.
        const repo = await request('GET', '')
        if (!repo.ok) await fail(repo)
        return null
      }
      if (!response.ok) await fail(response)
      const data = (await response.json()) as { sha: string; content?: string; encoding?: string; size?: number }
      if (data.encoding === 'base64' && data.content) return { sha: data.sha, text: fromBase64(data.content) }
      // Files over 1 MB come without content; fetch them raw.
      const raw = await request('GET', `/contents/${path}`, undefined, 'application/vnd.github.raw+json')
      if (!raw.ok) await fail(raw)
      return { sha: data.sha, text: await raw.text() }
    },

    async write(path, text, sha, message) {
      const response = await request('PUT', `/contents/${path}`, { message, content: toBase64(text), ...(sha ? { sha } : {}) })
      if (!response.ok) await fail(response)
      const data = (await response.json()) as { content: { sha: string } }
      return data.content.sha
    },
  }
}

/** Reads "owner/name" or a GitHub link. */
export function parseRepository(input: string): { owner: string; repo: string } | null {
  const cleaned = input
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^github\.com\//i, '')
  const [owner, rawRepo] = cleaned.split('/')
  const repo = rawRepo?.replace(/\.git$/i, '')
  const valid = /^[A-Za-z0-9._-]+$/
  if (!owner || !repo || !valid.test(owner) || !valid.test(repo)) return null
  return { owner, repo }
}
