import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { currentChapter, displayTitle, newChapters } from '../lib/library'
import { updateStory, useLibrary } from '../lib/store'
import type { Infos, Story } from '../lib/types'
import { AddDialog } from './AddDialog'
import { applyFilters, loadFilters, progressLabel, saveFilters, SHELVES, shelfCount, SORTS, tagCounts, type Filters, type SortKey } from './filters'
import { Icon } from './Icon'
import { takeShared } from './share'
import { Stars } from './Stars'
import { SyncBadge } from './SyncBadge'

export function Library() {
  const { stories, infos } = useLibrary()
  const [filters, setFilters] = useState<Filters>(loadFilters)
  const [adding, setAdding] = useState<string | null>(() => takeShared())
  const [showTags, setShowTags] = useState(false)

  useEffect(() => saveFilters(filters), [filters])
  const visible = useMemo(() => applyFilters(stories, infos, filters), [stories, infos, filters])
  const tags = useMemo(() => tagCounts(stories, infos), [stories, infos])
  const live = stories.filter((s) => !s.deleted)
  const set = (change: Partial<Filters>) => setFilters((f) => ({ ...f, ...change }))
  const toggleTag = (tag: string) => set({ tags: filters.tags.includes(tag) ? filters.tags.filter((t) => t !== tag) : [...filters.tags, tag] })

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="brand">
          <Icon name="book" size={22} /> Reader
        </h1>
        <div className="topbar-actions">
          <SyncBadge />
          <Link to="/einstellungen" className="icon-link" aria-label="Einstellungen">
            <Icon name="settings" />
          </Link>
          <button className="primary add-button" onClick={() => setAdding('')}>
            <Icon name="plus" size={18} /> <span>Geschichte</span>
          </button>
        </div>
      </header>

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={18} />
          <input type="search" placeholder="Suchen nach Titel, Autor, Tag …" value={filters.query} onChange={(e) => set({ query: e.target.value })} aria-label="Suchen" />
        </label>
        <div className="toolbar-row">
          <button className={`chip-toggle ${showTags || filters.tags.length ? 'active' : ''}`} onClick={() => setShowTags((v) => !v)} aria-expanded={showTags}>
            <Icon name="tag" size={16} /> Tags{filters.tags.length ? ` (${filters.tags.length})` : ''}
          </button>
          <label className="sort">
            <Icon name="sort" size={16} />
            <select value={filters.sort} onChange={(e) => set({ sort: e.target.value as SortKey })} aria-label="Sortieren">
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <nav className="shelves" aria-label="Regale">
        {SHELVES.map((shelf) => {
          const count = shelfCount(stories, infos, shelf.id)
          if (count === 0 && shelf.id !== 'alle' && filters.shelf !== shelf.id) return null
          return (
            <button key={shelf.id} className={`shelf ${filters.shelf === shelf.id ? 'active' : ''} ${shelf.id === 'neu' ? 'shelf-new' : ''}`} onClick={() => set({ shelf: shelf.id })} aria-pressed={filters.shelf === shelf.id}>
              {shelf.label} <span className="count">{count}</span>
            </button>
          )
        })}
      </nav>

      {showTags && (
        <div className="tag-panel">
          {tags.length === 0 && <p className="muted small">Noch keine Tags.</p>}
          {tags.map(({ tag, count, own }) => (
            <button key={tag} className={`tag ${own ? 'own' : ''} ${filters.tags.includes(tag) ? 'selected' : ''}`} onClick={() => toggleTag(tag)} aria-pressed={filters.tags.includes(tag)}>
              {tag} <span className="count">{count}</span>
            </button>
          ))}
          {filters.tags.length > 0 && (
            <button className="ghost small" onClick={() => set({ tags: [] })}>
              Auswahl aufheben
            </button>
          )}
        </div>
      )}

      {live.length === 0 ? (
        <div className="empty-state">
          <Icon name="book" size={40} />
          <h2>Deine Bibliothek ist noch leer</h2>
          <p className="muted">Füge eine Geschichte über ihren Link hinzu. Der tägliche Update-Check liest Titel, Tags und Kapitel und meldet neue Kapitel.</p>
          <button className="primary" onClick={() => setAdding('')}>
            Erste Geschichte hinzufügen
          </button>
        </div>
      ) : visible.length === 0 ? (
        <p className="muted empty">Keine Geschichte passt zu dieser Auswahl.</p>
      ) : (
        <ul className="story-list">
          {visible.map((story) => (
            <StoryRow key={story.id} story={story} infos={infos} />
          ))}
        </ul>
      )}

      {adding !== null && <AddDialog initial={adding} onClose={() => setAdding(null)} />}
    </div>
  )
}

function StoryRow({ story, infos }: { story: Story; infos: Infos }) {
  const info = infos[story.id]
  const total = info?.chapters?.length ?? 0
  const chapter = Math.min(currentChapter(story, info), total || Infinity)
  const fresh = newChapters(story, info)
  const label = progressLabel(story, infos)
  return (
    <li className="story-row">
      <Link to={`/g/${story.id}`} className="story-link">
        <div className="story-head">
          <span className="story-title">{displayTitle(story, info)}</span>
          {fresh > 0 && <span className="badge-new">+{fresh} neu</span>}
        </div>
        <div className="story-meta muted small">
          {info?.author && <span>{info.author}</span>}
          <span className="site">{info?.siteName ?? story.site}</span>
          {!info && <span>wird gelesen …</span>}
          {info?.error && !info.chapters && <span className="negative">Nicht lesbar</span>}
        </div>
        {(label || story.rating > 0) && (
          <div className="story-progress">
            {total > 1 && (
              <span className="bar" aria-hidden="true">
                <span style={{ width: `${Math.round((chapter / total) * 100)}%` }} />
              </span>
            )}
            {label && <span className="small muted">{label}</span>}
            <Stars value={story.rating} size={14} />
          </div>
        )}
        {story.tags.length > 0 && (
          <div className="story-tags">
            {story.tags.map((t) => (
              <span key={t} className="tag own static">
                {t}
              </span>
            ))}
          </div>
        )}
      </Link>
      <button className={`fav ${story.favorite ? 'on' : ''}`} aria-pressed={story.favorite} aria-label={story.favorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten'} onClick={() => updateStory(story.id, { favorite: !story.favorite })}>
        <Icon name="heart" filled={story.favorite} />
      </button>
    </li>
  )
}
