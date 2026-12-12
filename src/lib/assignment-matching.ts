// lib/assignment-matching.ts
//
// Single source of truth for "is this assignment for this student?"
// Used by:
//   - app/student/assignments/page.tsx   (list rendering)
//   - components/student/StudentSidebar.tsx (red pending badge)
//   - mirrors the SQL RLS policy on public.assignments
//
// Class vocabulary supported:
//   Junior:   JSS 1, JSS 2, JSS 3               (also JSS1 / JS1)
//   Senior:   SSS 1, SSS 2, SSS 3               (also SS1 / SS 1)
//   Streams:  Science, Arts/Art, Commercial      (for senior classes)
//   Cohorts:  "JSS" -> all juniors, "SSS" -> all seniors
//   Everyone: "All" / "All Classes" / "Everyone"

export type Stream = 'SCIENCE' | 'ART' | 'COMMERCIAL' | 'ALL'
export type Grade =
  | 'JSS1' | 'JSS2' | 'JSS3'
  | 'SSS1' | 'SSS2' | 'SSS3'

export const JUNIOR_GRADES: Grade[] = ['JSS1', 'JSS2', 'JSS3']
export const SENIOR_GRADES: Grade[] = ['SSS1', 'SSS2', 'SSS3']
export const ALL_GRADES: Grade[]    = [...JUNIOR_GRADES, ...SENIOR_GRADES]

// ---------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------
export function normalizeClassString(raw: string | null | undefined): string {
  const clean = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  // Collapse SS1/SS 1/SSS1 -> SSS1 (and SS2, SS3) so both spellings match
  return clean.replace(/^SS([0-9])/, 'SSS$1').replace(/^JS([0-9])/, 'JSS$1')
}

export function extractGradeToken(normalized: string): Grade | '' {
  const m = normalized.match(/^(JSS[0-9]|SSS[0-9])/)
  return (m ? m[1] : '') as Grade | ''
}

export function extractStream(raw: string | null | undefined): Stream {
  const clean = String(raw ?? '').toUpperCase()
  if (clean.includes('SCIENCE') || clean.includes('SCI')) return 'SCIENCE'
  if (clean.includes('COMMERCIAL') || clean.includes('COMM')) return 'COMMERCIAL'
  if (clean.includes('ART')) return 'ART'
  return 'ALL'
}

// ---------------------------------------------------------------
// Parse a single class string into { grade, stream, cohort }
//   cohort: 'JUNIOR' | 'SENIOR' | 'ALL' | null
// ---------------------------------------------------------------
export type ParsedClass = {
  grade: Grade | 'ALL' | 'JUNIOR' | 'SENIOR' | string
  stream: Stream
  cohort: 'JUNIOR' | 'SENIOR' | 'ALL' | null
}

export function parseClassDetails(rawClass: string | null | undefined): ParsedClass {
  if (!rawClass) return { grade: 'ALL', stream: 'ALL', cohort: 'ALL' }
  const clean = String(rawClass).toUpperCase().replace(/\s+/g, ' ').trim()

  if (clean === 'ALL' || clean === 'ALL CLASSES' || clean === 'EVERYONE') {
    return { grade: 'ALL', stream: 'ALL', cohort: 'ALL' }
  }

  const normalized = normalizeClassString(clean)

  // Cohort catch-alls: bare "SSS"/"SS"/"SENIOR" and bare "JSS"/"JS"/"JUNIOR"
  if (
    /^SSS?$/.test(normalized) ||
    normalized === 'SENIOR' ||
    normalized === 'SENIORSECONDARY' ||
    normalized === 'SENIORSEC'
  ) {
    return { grade: 'SENIOR', stream: extractStream(clean), cohort: 'SENIOR' }
  }
  if (
    /^JSS?$/.test(normalized) ||
    normalized === 'JUNIOR' ||
    normalized === 'JUNIORSECONDARY' ||
    normalized === 'JUNIORSEC'
  ) {
    return { grade: 'JUNIOR', stream: extractStream(clean), cohort: 'JUNIOR' }
  }

  const token = extractGradeToken(normalized)
  return {
    grade: token || normalized,
    stream: extractStream(clean),
    cohort: null,
  }
}

// ---------------------------------------------------------------
// Expand a grade/cohort into the concrete grades it covers
// ---------------------------------------------------------------
export function expandGrade(grade: string): Grade[] {
  if (grade === 'ALL') return ALL_GRADES
  if (grade === 'SENIOR') return SENIOR_GRADES
  if (grade === 'JUNIOR') return JUNIOR_GRADES
  return ALL_GRADES.includes(grade as Grade) ? [grade as Grade] : []
}

// ---------------------------------------------------------------
// Read every class/audience field on an assignment row
// ---------------------------------------------------------------
export function extractTargetClasses(a: any): string[] {
  const result: string[] = []

  const add = (val: any) => {
    if (!val) return
    if (typeof val === 'string') {
      const trimmed = val.trim()
      if (!trimmed) return
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
          const parsed = JSON.parse(trimmed)
          if (Array.isArray(parsed)) { parsed.forEach(add); return }
        } catch {}
      }
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        trimmed.slice(1, -1).split(',').forEach(item => add(item.replace(/^["']|["']$/g, '').trim()))
        return
      }
      if (trimmed.includes(',') || trimmed.includes(';')) {
        trimmed.split(/[,;]/).forEach(item => add(item.trim()))
        return
      }
      result.push(trimmed)
    } else if (Array.isArray(val)) {
      val.forEach(add)
    } else if (typeof val === 'object') {
      add(val.name || val.value || val.label || val.class || val.class_name)
    }
  }

  add(a.classes)
  add(a.class)
  add(a.target_class)
  add(a.target_classes)
  add(a.target_audience)
  return [...new Set(result.filter(Boolean))]
}

// ---------------------------------------------------------------
// The matcher — mirror of the SQL RLS policy
// ---------------------------------------------------------------
export function isAssignmentForStudent(
  assignment: any,
  studentClassRaw: string | null | undefined
): boolean {
  if (!assignment) return false

  const st = String(assignment.status || '').toLowerCase().trim()
  if (st === 'draft' || st === 'archived') return false

  const student = parseClassDetails(studentClassRaw)
  // Student with no class / class "ALL" sees everything published
  if (!student.grade || student.grade === 'ALL' || student.cohort === 'ALL') return true

  const targetStrings = extractTargetClasses(assignment)
  // Assignment with no class targeting → treat as "everyone"
  if (targetStrings.length === 0) return true

  return targetStrings.some(targetStr => {
    const target = parseClassDetails(targetStr)
    if (!target.grade || target.grade === 'ALL' || target.cohort === 'ALL') return true

    const allowedGrades = expandGrade(target.grade)
    if (allowedGrades.length === 0) return false
    if (!allowedGrades.includes(student.grade as Grade)) return false

    // If the assignment names a stream, the student's stream must match.
    // If assignment stream is ALL, any stream of that grade is OK.
    if (target.stream === 'ALL') return true
    return target.stream === student.stream
  })
}