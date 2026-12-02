import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { applyRemote, getState, resetStore } from '../lib/store'

beforeEach(() => {
  localStorage.clear()
  resetStore()
})

function app(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

describe('Reader', () => {
  it('adds a story by its link and tracks reading', async () => {
    const user = userEvent.setup()
    app()
    await user.click(screen.getByRole('button', { name: 'Erste Geschichte hinzufügen' }))
    await user.type(screen.getByLabelText(/Link zur Geschichte/), 'https://example.org/LongTale/LongTale2.html')
    expect(screen.getByText(/^example\.org\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }))

    expect(await screen.findByRole('heading', { name: 'Long Tale2' })).toBeInTheDocument()
    const [story] = getState().stories
    expect(story.url).toBe('https://example.org/LongTale/LongTale2.html')

    // The update check finds the chapters; the link pointed to chapter 2.
    applyRemote(getState().stories, {
      [story.id]: {
        checkedAt: '2026-12-01T00:00:00Z',
        title: 'LongTale',
        author: 'Someone',
        siteTags: ['romance', 'slow burn'],
        siteName: 'Example',
        chapters: [1, 2, 3].map((n) => ({ title: `Chapter ${n}`, url: `https://example.org/LongTale/LongTale${n}.html` })),
      },
    })
    expect(await screen.findByText('Kapitel 2 von 3')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Weiterlesen/ })).toHaveAttribute('href', 'https://example.org/LongTale/LongTale2.html')

    await user.click(screen.getByRole('button', { name: /Kapitel gelesen/ }))
    expect(screen.getByText('Kapitel 3 von 3')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: '4 Sterne' }))
    await user.type(screen.getByLabelText('Neuer Tag'), 'Lieblingsautorin{Enter}')
    expect(getState().stories[0]).toMatchObject({ rating: 4, tags: ['lieblingsautorin'], progress: { chapter: 3 } })
  })

  it('filters the library by shelf and tag', async () => {
    const user = userEvent.setup()
    const base = { site: 'example.org' as const, addedAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', rating: 0, favorite: false, progress: { chapter: 0 } }
    applyRemote(
      [
        { ...base, id: 'a', url: 'https://example.org/A/index.html', importUrl: 'https://example.org/A/index.html', status: 'lese', tags: ['gut'], title: 'Alpha' },
        { ...base, id: 'b', url: 'https://example.org/B/index.html', importUrl: 'https://example.org/B/index.html', status: 'fertig', tags: [], title: 'Beta', favorite: true },
      ],
      { a: { checkedAt: 'x', chapters: [{ title: '1', url: 'u1' }, { title: '2', url: 'u2' }], baseline: 1 } },
    )
    app()
    const list = screen.getByRole('list')
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('+1 neu')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Favoriten/ }))
    expect(within(screen.getByRole('list')).getByText('Beta')).toBeInTheDocument()
    expect(screen.queryByText('Alpha')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Alle/ }))
    await user.click(screen.getByRole('button', { name: /Tags/ }))
    await user.click(screen.getByRole('button', { name: /^gut/ }))
    expect(screen.queryByText('Beta')).not.toBeInTheDocument()
    expect(screen.getByText('Alpha')).toBeInTheDocument()
  })
})
