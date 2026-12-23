import type { ContactPoint, Flag } from './types.ts'

export type PhoneClass = 'SHORT_CODE' | 'TOLL_FREE' | 'LANDLINE' | 'MOBILE'

export interface Phone {
  value: string
  class: PhoneClass
  /** True when the page printed a local number and we put the district's STD code in front. */
  stdAdded: boolean
}

const DEVANAGARI_ZERO = 0x0966

export function asciiDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - DEVANAGARI_ZERO))
}

/** Returns null when the text is not a complete, plausible Indian number. It never guesses missing digits. */
export function parsePhone(text: string, stdCode?: string): Phone | null {
  const cleaned = asciiDigits(text).trim()
  if (!/^\+?[\d\s().-]+$/.test(cleaned)) return null
  let digits = cleaned.replace(/\D/g, '')
  const phone = (value: string, cls: PhoneClass, stdAdded = false): Phone => ({ value, class: cls, stdAdded })

  if (/^1\d{2,4}$/.test(digits)) return phone(digits, 'SHORT_CODE')
  // Datasets often put +91 in front of toll-free numbers, which cannot be dialled that way.
  const tollFree = /^(?:91)?(18[06]0\d{6,7})$/.exec(digits)
  if (tollFree) return phone(tollFree[1]!, 'TOLL_FREE')
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  else if (/^[2-7]\d{5,7}$/.test(digits) && stdCode) {
    const full = stdCode.replace(/^0/, '') + digits
    return full.length === 10 ? phone(`+91${full}`, 'LANDLINE', true) : null
  }
  if (digits.length !== 10 || digits.startsWith('0')) return null
  const std = stdCode?.replace(/^0/, '')
  const isMobile = /^[6-9]/.test(digits) && !(std && digits.startsWith(std))
  return phone(`+91${digits}`, isMobile ? 'MOBILE' : 'LANDLINE')
}

/** Splits a cell such as "260666, 220444" or "102 & 108". */
export function splitNumbers(text: string): string[] {
  return asciiDigits(text).split(/[,/&;]|\band\b/i).map((s) => s.trim()).filter((s) => /\d/.test(s))
}

export interface ParsedContacts { points: ContactPoint[]; flags: Flag[]; errors: string[] }

export function phonesFrom(text: string, label: string, stdCode?: string): ParsedContacts {
  const out: ParsedContacts = { points: [], flags: [], errors: [] }
  for (const part of splitNumbers(text)) {
    const phone = parsePhone(part, stdCode)
    if (!phone) {
      out.errors.push(`"${part}" (${label}) is not a complete phone number`)
      continue
    }
    if (out.points.some((p) => p.value === phone.value)) continue
    out.points.push({ kind: 'PHONE', value: phone.value, label })
    if (phone.class === 'MOBILE') out.flags.push('MOBILE_NUMBER')
    if (phone.stdAdded) out.flags.push('STD_CODE_ADDED')
  }
  out.flags = [...new Set(out.flags)]
  return out
}

export function parseEmail(text: string): { value: string; official: boolean } | null {
  const value = text.replace(/\[at\]/gi, '@').replace(/\[dot\]/gi, '.').replace(/\s/g, '').toLowerCase()
  if (!/^[^@]+@[^@]+\.[a-z]{2,}$/.test(value)) return null
  return { value, official: /[@.](gov|nic)\.in$/.test(value) }
}

export function parseWebsite(text: string): string | null {
  try {
    const url = new URL(text.trim())
    return /^https?:$/.test(url.protocol) ? url.href : null
  } catch {
    return null
  }
}
