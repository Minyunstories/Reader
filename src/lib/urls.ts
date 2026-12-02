export interface ParsedUrl {
  /** Host name without www, e.g. "example.org". */
  site: string
  /** The link without its #fragment. */
  url: string
}

/** Finds the first web address in pasted or shared text. */
export function findUrl(text: string): string | null {
  const match = /https?:\/\/[^\s<>"']+/i.exec(text)
  return match ? match[0].replace(/[).,;!?]+$/, '') : null
}

/**
 * Reads a story link. The app knows no site; the update check in the data repository
 * works out the story behind the link, its chapters and where the link points to.
 */
export function parseStoryUrl(input: string): ParsedUrl | null {
  const raw = findUrl(input.trim())
  if (!raw) return null
  try {
    const u = new URL(raw)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    u.hash = ''
    return { site: u.hostname.toLowerCase().replace(/^www\./, ''), url: u.toString() }
  } catch {
    return null
  }
}

/** The address without scheme, www, query and trailing index page, for comparing links. */
export function comparable(url: string): string {
  return url
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/[?#].*$/, '')
    .replace(/\/(index\.html?)?$/i, '')
    .toLowerCase()
}

/** A short, readable title from an address, until the site has been read. */
export function titleFromUrl(url: string): string {
  try {
    const u = new URL(url)
    const parts = u.pathname.split('/').filter((p) => p && !/^index\.html?$/i.test(p) && !p.startsWith('@') && !/^\d+$/.test(p))
    const last = parts[parts.length - 1] ?? u.hostname
    const words = decodeURIComponent(last)
      .replace(/\.html?$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .trim()
    return words ? words.charAt(0).toUpperCase() + words.slice(1) : u.hostname
  } catch {
    return url
  }
}
