import { describe, expect, it } from 'vitest'
import { comparable, findUrl, parseStoryUrl, titleFromUrl } from './urls'

describe('parseStoryUrl', () => {
  it('keeps the link and notes the site', () => {
    expect(parseStoryUrl('https://www.example.org/s/a-story-ch-04?page=2#top')).toEqual({
      site: 'example.org',
      url: 'https://www.example.org/s/a-story-ch-04?page=2',
    })
  })

  it('refuses text without a link', () => {
    expect(parseStoryUrl('keine Adresse')).toBeNull()
    expect(parseStoryUrl('ftp://example.org/x')).toBeNull()
  })
})

describe('findUrl', () => {
  it('finds the link in shared text', () => {
    expect(findUrl('Schau mal: https://example.org/X/index.html.')).toBe('https://example.org/X/index.html')
  })
})

describe('comparable', () => {
  it('ignores scheme, www, query and index page', () => {
    expect(comparable('https://www.example.org/X/index.html?page=2')).toBe(comparable('http://example.org/X/'))
  })
})

describe('titleFromUrl', () => {
  it('makes a readable title', () => {
    expect(titleFromUrl('https://example.org/s/a-long-story')).toBe('A long story')
    expect(titleFromUrl('https://example.org/LongStory/index.html')).toBe('Long Story')
    expect(titleFromUrl('https://example.org/@a/SomeTale/3/')).toBe('Some Tale')
  })
})
