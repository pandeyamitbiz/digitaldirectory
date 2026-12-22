import glossary from '../config/up-designations.json' with { type: 'json' }

export interface PostSuggestion {
  id?: string
  title?: string
  department?: string
  areaType?: string
  areaName?: string
}

/** Suggests the full title and department for a post as printed on the site. Null when we do not recognise it. */
export function suggestPost(printed: string): PostSuggestion | null {
  const text = printed.trim()
  for (const post of glossary.areaPosts) {
    if (text.startsWith(`${post.prefix} `)) {
      const { prefix, ...rest } = post
      return { ...rest, areaName: text.slice(prefix.length).trim() }
    }
  }
  const hit = glossary.posts.find((p) => new RegExp(p.match, 'i').test(text))
  if (!hit) return null
  const { match: _, ...rest } = hit
  return rest
}
