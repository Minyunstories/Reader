import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { onLocalChange } from '../lib/store'
import { createGitHubApi, GitHubError, type Connection, type GitHubErrorKind, type RemoteApi } from './github'
import { runSync } from './sync'

export type SyncState = 'unconfigured' | 'idle' | 'pending' | 'running' | 'offline' | 'error'

const KEY = 'rd.sync'

export function loadConnection(): Connection | null {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Connection> | null
    if (stored?.owner && stored.repo && stored.token) return { owner: stored.owner, repo: stored.repo, token: stored.token }
  } catch {
    // Unreadable settings count as none.
  }
  return null
}

interface SyncValue {
  state: SyncState
  errorKind: GitHubErrorKind | null
  connection: Connection | null
  lastSync: number | null
  syncNow(): void
  connect(connection: Connection): Promise<'ok' | GitHubErrorKind>
  disconnect(): void
}

const SyncContext = createContext<SyncValue | null>(null)

export function useSync(): SyncValue | null {
  return useContext(SyncContext)
}

interface Props {
  children: ReactNode
  createApi?: (connection: Connection) => RemoteApi
  changeDelay?: number
}

/** Runs at start, a few seconds after each change, when the app comes back into view, and every 10 minutes. */
const defaultCreate = (c: Connection) => createGitHubApi(c)

export function SyncProvider({ children, createApi = defaultCreate, changeDelay = 3_000 }: Props) {
  const [connection, setConnection] = useState<Connection | null>(() => loadConnection())
  const [state, setState] = useState<SyncState>(() => (loadConnection() ? 'pending' : 'unconfigured'))
  const [errorKind, setErrorKind] = useState<GitHubErrorKind | null>(null)
  const [lastSync, setLastSync] = useState<number | null>(null)
  const connectionRef = useRef(connection)
  connectionRef.current = connection
  const running = useRef(false)
  const again = useRef(false)
  const blocked = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const run = useCallback(
    async (manual: boolean) => {
      const current = connectionRef.current
      if (!current) return
      if (running.current) {
        again.current = true
        return
      }
      if (blocked.current && !manual) return
      clearTimeout(timer.current)
      running.current = true
      again.current = false
      setState('running')
      let next: SyncState = 'idle'
      try {
        await runSync(createApi(current))
        blocked.current = false
        setErrorKind(null)
        setLastSync(Date.now())
      } catch (error) {
        const kind = error instanceof GitHubError ? error.kind : 'other'
        next = kind === 'offline' ? 'offline' : 'error'
        if (kind === 'auth' || kind === 'not-found') blocked.current = true
        setErrorKind(kind)
      } finally {
        running.current = false
      }
      setState(next)
      if (again.current) timer.current = setTimeout(() => void run(false), changeDelay)
    },
    [createApi, changeDelay],
  )

  useEffect(() => {
    if (connectionRef.current) void run(false)
    const stop = onLocalChange(() => {
      if (!connectionRef.current) return
      if (running.current) {
        again.current = true
        return
      }
      setState((s) => (s === 'error' || s === 'offline' ? s : 'pending'))
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void run(false), changeDelay)
    })
    const onOnline = () => void run(false)
    const onVisibility = () => void run(false)
    const interval = setInterval(() => void run(false), 10 * 60_000)
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      clearTimeout(timer.current)
      clearInterval(interval)
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [run, changeDelay])

  const value = useMemo<SyncValue>(
    () => ({
      state,
      errorKind,
      connection,
      lastSync,
      syncNow: () => void run(true),
      async connect(next) {
        try {
          await createApi(next).read('reader/geschichten.json')
        } catch (error) {
          return error instanceof GitHubError ? error.kind : 'other'
        }
        localStorage.setItem(KEY, JSON.stringify(next))
        connectionRef.current = next
        blocked.current = false
        setConnection(next)
        await run(true)
        return 'ok'
      },
      disconnect() {
        clearTimeout(timer.current)
        localStorage.removeItem(KEY)
        connectionRef.current = null
        setConnection(null)
        setErrorKind(null)
        setState('unconfigured')
      },
    }),
    [state, errorKind, connection, lastSync, run, createApi],
  )

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}

export function syncLabel(state: SyncState, errorKind: GitHubErrorKind | null): string {
  if (state === 'unconfigured') return 'Nur auf diesem Gerät'
  if (state === 'running') return 'Synchronisiert …'
  if (state === 'pending') return 'Änderungen warten'
  if (state === 'offline') return 'Offline'
  if (state === 'error') {
    if (errorKind === 'auth') return 'Zugangsschlüssel abgelehnt'
    if (errorKind === 'not-found') return 'Repository nicht gefunden'
    if (errorKind === 'rate-limit') return 'GitHub bremst, später erneut'
    return 'Synchronisation fehlgeschlagen'
  }
  return 'Synchronisiert'
}
