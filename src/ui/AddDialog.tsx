import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createStory, displayTitle, sameStory } from '../lib/library'
import { addStory, updateStory, useLibrary } from '../lib/store'
import { parseStoryUrl } from '../lib/urls'

export function AddDialog({ initial, onClose }: { initial: string; onClose: () => void }) {
  const { stories, infos } = useLibrary()
  const navigate = useNavigate()
  const [text, setText] = useState(initial)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    input.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const parsed = text.trim() ? parseStoryUrl(text) : null
  const existing = parsed ? stories.find((s) => !s.deleted && sameStory(s, infos[s.id], parsed.url)) : undefined
  const isNewLink = !!existing && existing.importUrl !== parsed?.url && existing.url !== parsed?.url

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!parsed) return
    if (existing) {
      // The same story with another link (e.g. a later chapter): the reading position follows the link.
      if (isNewLink) updateStory(existing.id, { importUrl: parsed.url, progress: { ...existing.progress, auto: true } })
      onClose()
      navigate(`/g/${existing.id}`)
      return
    }
    const story = createStory(text)
    if (!story) return
    addStory(story)
    onClose()
    navigate(`/g/${story.id}`)
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="add-title" onSubmit={submit}>
        <h2 id="add-title">Geschichte hinzufügen</h2>
        <label className="field">
          <span>Link zur Geschichte oder zu einem Kapitel</span>
          <input ref={input} type="text" inputMode="url" autoComplete="off" placeholder="https://…" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {text.trim() && !parsed && <p className="status-error">Das ist kein gültiger Link.</p>}
        {parsed && (
          <p className="muted small">
            {existing ? (
              <>Schon in deiner Bibliothek: „{displayTitle(existing, infos[existing.id])}“. {isNewLink ? 'Der Lesestand wird auf diesen Link gesetzt.' : ''}</>
            ) : (
              <>{parsed.site}. Titel, Tags, Kapitel und dein Lesestand werden gleich von der Seite gelesen.</>
            )}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="primary" disabled={!parsed}>
            {existing ? 'Öffnen' : 'Hinzufügen'}
          </button>
        </div>
      </form>
    </div>
  )
}
