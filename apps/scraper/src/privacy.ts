import { asciiDigits } from './contact.ts'
import type { Payload } from './types.ts'

const EMAIL = /[^\s@]+(?:@|\[at\])[^\s@]+/i
const MOBILE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/
const PERSON_TITLE = /\b(shri|smt|mr|mrs|ms|km|kumari)\b\.?\s+\S/i

/**
 * Last check before a row is written. Contact details may appear only in contactPoints, where a reviewer sees them,
 * so a changed page layout cannot leak a phone number or a person's name through a text field.
 * Villages and shops are often named after people, such as Shri Rampur, so the title check can be turned off.
 */
export function checkPrivacy(payload: Omit<Payload, 'provenance'>, { personTitles = payload.recordType !== 'LOCATION' } = {}): string[] {
  const { contactPoints: _, flags: _flags, key: _key, ...rest } = payload
  const errors = new Set<string>()
  const visit = (value: unknown): void => {
    if (typeof value === 'string') {
      const text = asciiDigits(value)
      if (EMAIL.test(text)) errors.add('email address outside contactPoints')
      if (MOBILE.test(text)) errors.add('mobile number outside contactPoints')
      if (personTitles && PERSON_TITLE.test(text)) errors.add('looks like a person\'s name')
    } else if (value && typeof value === 'object') Object.values(value).forEach(visit)
  }
  visit(rest)
  return [...errors]
}
