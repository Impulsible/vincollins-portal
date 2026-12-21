/**
 * Dynamic academic session utilities.
 * Never hardcode a session year again.
 */

/** Current session, e.g. "2024/2025". School year starts Aug/Sep. */
export function getDynamicCurrentSession(): string {
  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()

  if (month >= 8) return `${year}/${year + 1}`
  return `${year - 1}/${year}`
}

/** Historical + upcoming session dropdown options. */
export function getSessionOptions(yearsBack = 5, yearsAhead = 1): string[] {
  const [startYear] = getDynamicCurrentSession().split('/').map(Number)
  const sessions: string[] = []

  for (let i = -yearsAhead; i <= yearsBack; i++) {
    const y = startYear - i
    sessions.push(`${y}/${y + 1}`)
  }
  return sessions
}

/** Current term based on the Nigerian school calendar. */
export function getCurrentTerm(): 'first' | 'second' | 'third' {
  const m = new Date().getMonth() + 1
  if (m >= 9 && m <= 12) return 'first'  // Sep–Dec
  if (m >= 1 && m <= 4) return 'second'  // Jan–Apr
  return 'third'                          // May–Aug
}