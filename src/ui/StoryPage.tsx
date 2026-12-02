import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { continueUrl, currentChapter, currentPage, displayTitle, newChapters, normaliseTag, now } from '../lib/library'
import { deleteStory, updateStory, useLibrary } from '../lib/store'
import { STATUS_LABEL, type Status, type Story, type StoryInfo } from '../lib/types'
import { tagCounts } from './filters'
import { Icon } from './Icon'
import { Stars } from './Stars'

function formatDate(value?: string): string {
  if (!value) return ''
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })
}

function safeLink(url?: string): string | undefined {
  return url && /^https?:\/\//i.test(url) ? url : undefined
}

export function StoryPage() {
  const { id } = useParams()
  const { stories, infos } = useLibrary()
  const navigate = useNavigate()
  const story = stories.find((s) => s.id === id && !s.deleted)
  const info = story ? infos[story.id] : undefined

  // Looking at a story counts as having seen its new chapters; they stay marked during this visit.
  const [seenAtOpen] = useState(() => story?.seenChapters ?? info?.baseline)
  const count = info?.chapters?.length
  useEffect(() => {
    if (!story || count === undefined) return
    if (story.seenChapters !== count) updateStory(story.id, { seenChapters: count })
  }, [story?.id, count])

  if (!story) {
    return (
      <div className="page narrow">
        <Link to="/" className="back-link">
          <Icon name="back" size={18} /> Bibliothek
        </Link>
        <p className="muted">Diese Geschichte gibt es nicht (mehr).</p>
      </div>
    )
  }

  return (
    <div className="page narrow">
      <Link to="/" className="back-link">
        <Icon name="back" size={18} /> Bibliothek
      </Link>
      <Header story={story} info={info} fresh={newChapters({ ...story, seenChapters: seenAtOpen }, info)} />
      <ReadingPanel story={story} info={info} />
      <section className="panel">
        <h2>Meine Einordnung</h2>
        <div className="rate-row">
          <Stars value={story.rating} onChange={(rating) => updateStory(story.id, { rating })} size={28} />
          <button className={`fav big ${story.favorite ? 'on' : ''}`} aria-pressed={story.favorite} onClick={() => updateStory(story.id, { favorite: !story.favorite })}>
            <Icon name="heart" filled={story.favorite} /> {story.favorite ? 'Favorit' : 'Als Favorit'}
          </button>
        </div>
        <label className="field">
          <span>Status</span>
          <select value={story.status} onChange={(e) => updateStory(story.id, { status: e.target.value as Status })}>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <TagEditor story={story} />
        <Notes story={story} />
      </section>
      {info?.siteTags && info.siteTags.length > 0 && (
        <section className="panel">
          <h2>Tags der Seite</h2>
          <div className="story-tags">
            {info.siteTags.map((t) => (
              <span key={t} className="tag static">
                {t}
              </span>
            ))}
          </div>
        </section>
      )}
      <Chapters story={story} info={info} seen={seenAtOpen} />
      <MoreSettings story={story} info={info} onDelete={() => navigate('/')} />
    </div>
  )
}

function Header({ story, info, fresh }: { story: Story; info?: StoryInfo; fresh: number }) {
  const authorUrl = safeLink(info?.authorUrl)
  return (
    <header className="story-header">
      <h1>{displayTitle(story, info)}</h1>
      <p className="muted">
        {info?.author && (authorUrl ? <a href={authorUrl} target="_blank" rel="noreferrer">von {info.author}</a> : <>von {info.author}</>)}
        {info?.author && ' · '}
        <a href={safeLink(info?.canonicalUrl) ?? story.url} target="_blank" rel="noreferrer">
          {info?.siteName ?? story.site} <Icon name="external" size={14} />
        </a>
        {info?.updated && <> · aktualisiert {formatDate(info.updated)}</>}
      </p>
      {fresh > 0 && <p className="badge-new inline">+{fresh} neue Kapitel seit deinem letzten Besuch</p>}
      {info?.summary && <p className="summary">{info.summary}</p>}
      {!info && <p className="muted small">Titel, Tags und Kapitel werden beim nächsten Abgleich von der Seite gelesen (meist nach ein, zwei Minuten).</p>}
      {info?.error && (
        <p className="status-error small">
          Letzte Prüfung am {formatDate(info.checkedAt)} fehlgeschlagen: {info.error}
        </p>
      )}
    </header>
  )
}

function ReadingPanel({ story, info }: { story: Story; info?: StoryInfo }) {
  const chapters = info?.chapters ?? []
  const total = chapters.length
  const chapter = currentChapter(story, info)
  const allRead = total > 0 && chapter > total
  const shown = Math.max(1, Math.min(chapter, total || chapter))
  const setChapter = (next: number) =>
    updateStory(story.id, (s) => ({
      progress: { chapter: Math.max(0, total ? Math.min(next, total + 1) : next) },
      lastReadAt: now(),
      status: s.status === 'geplant' ? 'lese' : s.status,
    }))

  return (
    <section className="panel reading">
      <h2>Lesestand</h2>
      {allRead ? (
        <p className="progress-text">Alle {total} Kapitel gelesen.</p>
      ) : (
        <p className="progress-text">
          {chapter === 0 ? 'Noch nicht angefangen' : total ? <>Kapitel {shown} von {total}</> : <>Kapitel {shown}</>}
          {chapters[shown - 1] && chapter > 0 && <span className="muted"> · {chapters[shown - 1].title}</span>}
          {(currentPage(story, info) ?? 1) > 1 && <span className="muted"> · Seite {currentPage(story, info)}</span>}
        </p>
      )}
      {total > 1 && (
        <span className="bar big" aria-hidden="true">
          <span style={{ width: `${Math.round((Math.min(allRead ? total : chapter - 1, total) / total) * 100)}%` }} />
        </span>
      )}
      <div className="reading-actions">
        <a className="button primary" href={continueUrl(story, info)} target="_blank" rel="noreferrer" onClick={() => updateStory(story.id, (s) => ({ lastReadAt: now(), status: s.status === 'geplant' ? 'lese' : s.status, progress: currentChapter(s, info) === 0 ? { chapter: 1 } : s.progress }))}>
          {chapter === 0 ? 'Anfangen' : allRead ? 'Letztes Kapitel öffnen' : 'Weiterlesen'} <Icon name="external" size={16} />
        </a>
        {!allRead && (total === 0 || chapter <= total) && (
          <button onClick={() => setChapter(Math.max(chapter, 1) + 1)}>
            <Icon name="check" size={18} /> {total && chapter >= total ? 'Letztes Kapitel gelesen' : 'Kapitel gelesen'}
          </button>
        )}
      </div>
      <div className="stepper-row">
        <span className="stepper">
        <span className="muted small">Kapitel</span>
        <button className="icon-button" aria-label="Ein Kapitel zurück" disabled={chapter <= 0} onClick={() => setChapter(chapter - 1)}>
          <Icon name="minus" size={18} />
        </button>
        <input
          className="number"
          type="number"
          min={0}
          max={total ? total + 1 : undefined}
          value={chapter}
          aria-label="Aktuelles Kapitel"
          onChange={(e) => {
            const value = Number(e.target.value)
            if (Number.isFinite(value)) setChapter(value)
          }}
        />
        <button className="icon-button" aria-label="Ein Kapitel weiter" disabled={total > 0 && chapter > total} onClick={() => setChapter(chapter + 1)}>
          <Icon name="plus" size={18} />
        </button>
        </span>
        <span className="stepper">
        <span className="muted small">Seite</span>
        <input
          className="number"
          type="number"
          min={1}
          value={currentPage(story, info) ?? 1}
          aria-label="Seite im Kapitel"
          onChange={(e) => {
            const page = Math.max(1, Number(e.target.value) || 1)
            updateStory(story.id, { progress: { chapter: Math.max(chapter, 1), page: page > 1 ? page : undefined } })
          }}
        />
        </span>
      </div>
    </section>
  )
}

function TagEditor({ story }: { story: Story }) {
  const { stories, infos } = useLibrary()
  const [draft, setDraft] = useState('')
  const known = tagCounts(stories, infos)
    .filter((t) => t.own && !story.tags.includes(t.tag))
    .map((t) => t.tag)
  const add = (raw: string) => {
    const tags = raw.split(',').map(normaliseTag).filter(Boolean)
    if (!tags.length) return
    updateStory(story.id, (s) => ({ tags: [...new Set([...s.tags, ...tags])] }))
    setDraft('')
  }
  const suggestions = draft.trim() ? known.filter((t) => t.includes(normaliseTag(draft))).slice(0, 6) : known.slice(0, 8)
  return (
    <div className="field">
      <span>Eigene Tags</span>
      <div className="story-tags">
        {story.tags.map((t) => (
          <span key={t} className="tag own">
            {t}
            <button className="tag-remove" aria-label={`Tag ${t} entfernen`} onClick={() => updateStory(story.id, (s) => ({ tags: s.tags.filter((x) => x !== t) }))}>
              <Icon name="close" size={12} />
            </button>
          </span>
        ))}
      </div>
      <form
        className="tag-input"
        onSubmit={(e) => {
          e.preventDefault()
          add(draft)
        }}
      >
        <input type="text" placeholder="Tag hinzufügen" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Neuer Tag" />
        <button type="submit" disabled={!draft.trim()}>
          Hinzufügen
        </button>
      </form>
      {suggestions.length > 0 && (
        <div className="story-tags suggestions">
          {suggestions.map((t) => (
            <button key={t} className="tag suggestion" onClick={() => add(t)}>
              + {t}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Notes({ story }: { story: Story }) {
  const [text, setText] = useState(story.notes ?? '')
  useEffect(() => setText(story.notes ?? ''), [story.notes])
  return (
    <label className="field">
      <span>Notizen</span>
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text !== (story.notes ?? '') && updateStory(story.id, { notes: text || undefined })} placeholder="Was du dir merken willst …" />
    </label>
  )
}

function Chapters({ story, info, seen }: { story: Story; info?: StoryInfo; seen?: number }) {
  const chapters = info?.chapters ?? []
  const [open, setOpen] = useState(chapters.length <= 12)
  if (chapters.length <= 1) return null
  const chapter = currentChapter(story, info)
  const baseline = seen ?? chapters.length
  return (
    <section className="panel">
      <button className="panel-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <h2>Kapitel ({chapters.length})</h2>
        <span className="muted small">{open ? 'Ausblenden' : 'Anzeigen'}</span>
      </button>
      {open && (
        <ol className="chapter-list">
          {chapters.map((c, index) => {
            const n = index + 1
            const state = n < chapter ? 'read' : n === chapter ? 'current' : 'unread'
            const href = safeLink(c.url)
            return (
              <li key={`${c.url}-${index}`} className={`chapter ${state}`}>
                <button className="chapter-mark" aria-label={`Lesestand auf Kapitel ${n} setzen`} title="Hier lese ich" onClick={() => updateStory(story.id, { progress: { chapter: n }, lastReadAt: now() })}>
                  {state === 'read' ? <Icon name="check" size={16} /> : n}
                </button>
                <a href={href} target="_blank" rel="noreferrer">
                  {c.title}
                </a>
                <span className="muted small">
                  {index >= baseline && <span className="badge-new">neu</span>} {formatDate(c.date)}
                  {c.words ? ` · ${c.words.toLocaleString('de-DE')} Wörter` : ''}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

function MoreSettings({ story, info, onDelete }: { story: Story; info?: StoryInfo; onDelete: () => void }) {
  const [title, setTitle] = useState(story.title ?? '')
  const [confirm, setConfirm] = useState(false)
  return (
    <details className="panel more">
      <summary>Weitere Einstellungen</summary>
      <label className="field">
        <span>Eigener Titel</span>
        <input type="text" value={title} placeholder={info?.title ?? displayTitle(story)} onChange={(e) => setTitle(e.target.value)} onBlur={() => title !== (story.title ?? '') && updateStory(story.id, { title: title.trim() || undefined })} />
      </label>
      <p className="muted small">
        Hinzugefügt am {formatDate(story.addedAt)}
        {info?.checkedAt && <> · zuletzt geprüft {formatDate(info.checkedAt)}</>}
      </p>
      {confirm ? (
        <div className="dialog-actions wrap">
          <span className="small">Wirklich aus der Bibliothek entfernen?</span>
          <button className="ghost" onClick={() => setConfirm(false)}>
            Behalten
          </button>
          <button
            className="danger"
            onClick={() => {
              deleteStory(story.id)
              onDelete()
            }}
          >
            Entfernen
          </button>
        </div>
      ) : (
        <button className="danger" onClick={() => setConfirm(true)}>
          <Icon name="trash" size={18} /> Aus der Bibliothek entfernen
        </button>
      )}
    </details>
  )
}
