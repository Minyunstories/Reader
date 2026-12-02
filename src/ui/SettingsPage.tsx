import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { isStory, mergeStories } from '../lib/library'
import { getState, replaceAll, useLibrary } from '../lib/store'
import { parseRepository, type GitHubErrorKind } from '../sync/github'
import { syncLabel, useSync } from '../sync/SyncProvider'
import { Icon } from './Icon'

const ERRORS: Record<GitHubErrorKind, string> = {
  auth: 'GitHub lehnt den Zugangsschlüssel ab. Prüfe, ob er noch gilt und Zugriff auf das Repository hat.',
  'not-found': 'Das Repository wurde nicht gefunden, oder der Schlüssel darf es nicht sehen.',
  offline: 'GitHub ist gerade nicht erreichbar.',
  'rate-limit': 'GitHub bremst gerade. Versuch es in ein paar Minuten noch einmal.',
  conflict: 'Das Repository wurde gleichzeitig geändert. Versuch es noch einmal.',
  other: 'Das hat nicht geklappt.',
}

function formatTime(ms: number | null): string {
  return ms ? new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''
}

export function SettingsPage() {
  const sync = useSync()
  const { stories } = useLibrary()
  const [repo, setRepo] = useState(sync?.connection ? `${sync.connection.owner}/${sync.connection.repo}` : '')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [backupNote, setBackupNote] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)

  async function connect(event: React.FormEvent) {
    event.preventDefault()
    if (!sync) return
    const parsed = parseRepository(repo)
    if (!parsed) return setMessage('Gib das Repository als „Name/Repository“ an.')
    const key = token.trim() || sync.connection?.token
    if (!key) return setMessage('Der Zugangsschlüssel fehlt.')
    setBusy(true)
    setMessage(null)
    const result = await sync.connect({ ...parsed, token: key })
    setBusy(false)
    if (result === 'ok') {
      setToken('')
      setMessage('Verbunden.')
    } else setMessage(ERRORS[result])
  }

  function exportBackup() {
    const data = JSON.stringify(getState(), null, 1)
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `reader-sicherung-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function importBackup(f: File) {
    try {
      const parsed = JSON.parse(await f.text()) as { stories?: unknown[]; infos?: Record<string, never> }
      const incoming = (parsed.stories ?? []).filter(isStory)
      const state = getState()
      replaceAll({ stories: mergeStories(state.stories, incoming), infos: { ...(parsed.infos ?? {}), ...state.infos } })
      setBackupNote(`${incoming.length} Geschichten aus der Sicherung übernommen.`)
    } catch {
      setBackupNote('Diese Datei ist keine lesbare Sicherung.')
    }
  }

  return (
    <div className="page narrow">
      <Link to="/" className="back-link">
        <Icon name="back" size={18} /> Bibliothek
      </Link>
      <h1>Einstellungen</h1>

      <section className="panel">
        <h2>Synchronisation</h2>
        <p className="muted small">
          Deine Bibliothek liegt in einem privaten GitHub-Repository. So ist sie am PC und am Handy gleich, und der tägliche Update-Check findet dort neue Kapitel. Der Zugangsschlüssel bleibt nur in diesem Browser.
        </p>
        {sync?.connection && (
          <p className="small">
            Status: <strong>{syncLabel(sync.state, sync.errorKind)}</strong>
            {sync.lastSync && <span className="muted"> · zuletzt {formatTime(sync.lastSync)}</span>}
          </p>
        )}
        <form className="settings-form" onSubmit={connect}>
          <label className="field">
            <span>Repository</span>
            <input type="text" value={repo} onChange={(e) => setRepo(e.target.value)} autoComplete="off" placeholder="Name/Repository" />
          </label>
          <label className="field">
            <span>Zugangsschlüssel (Fine-grained token)</span>
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder={sync?.connection ? 'gespeichert, nur zum Ändern ausfüllen' : 'github_pat_…'} autoComplete="off" />
          </label>
          {message && <p className={message === 'Verbunden.' ? 'small ok' : 'status-error'}>{message}</p>}
          <div className="dialog-actions wrap">
            {sync?.connection && (
              <>
                <button type="button" className="ghost" onClick={sync.disconnect}>
                  Trennen
                </button>
                <button type="button" onClick={sync.syncNow}>
                  <Icon name="sync" size={18} /> Jetzt synchronisieren
                </button>
              </>
            )}
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Prüfe …' : sync?.connection ? 'Speichern' : 'Verbinden'}
            </button>
          </div>
        </form>
        <details className="help">
          <summary>So bekommst du einen Zugangsschlüssel</summary>
          <ol className="small">
            <li>
              Öffne auf GitHub <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Settings → Developer settings → Fine-grained tokens → Generate new token</a>.
            </li>
            <li>Name z. B. „Reader“, Ablaufdatum nach Wunsch.</li>
            <li>Repository access: „Only select repositories“ und nur dein privates Daten-Repository wählen.</li>
            <li>Permissions → Repository permissions → Contents: „Read and write“.</li>
            <li>Token erzeugen, kopieren und hier einfügen. Auf jedem Gerät einmal.</li>
          </ol>
        </details>
      </section>

      <section className="panel">
        <h2>Sicherung</h2>
        <p className="muted small">{stories.filter((s) => !s.deleted).length} Geschichten auf diesem Gerät.</p>
        <div className="dialog-actions wrap start">
          <button onClick={exportBackup}>
            <Icon name="download" size={18} /> Sicherung herunterladen
          </button>
          <button onClick={() => file.current?.click()}>Sicherung einlesen</button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importBackup(f)
              e.target.value = ''
            }}
          />
        </div>
        {backupNote && <p className="small">{backupNote}</p>}
      </section>
    </div>
  )
}
