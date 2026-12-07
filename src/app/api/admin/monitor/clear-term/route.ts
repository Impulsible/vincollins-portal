import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: Request) {
  try {
    const { action, term, session, before_date, confirmation } = await req.json()
    if (confirmation !== 'CLEAR_TERM_RECORDS')
      return NextResponse.json({ error: 'Invalid confirmation' }, { status: 400 })

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
    if (!url || !serviceKey)
      return NextResponse.json({ error: 'Server not configured (missing SERVICE_ROLE_KEY)' }, { status: 500 })

    const admin = createClient(url, serviceKey)

    // Find matching attempts (paginated)
    let query = admin.from('exam_attempts').select('id')
    if (before_date) query = query.lt('created_at', new Date(before_date).toISOString())
    query = query.limit(2000)
    const { data: targets, error: qErr } = await query
    if (qErr) throw qErr
    if (!targets || targets.length === 0)
      return NextResponse.json({ message: `No records found`, archived: 0, deleted: 0 })

    const ids = targets.map((r: any) => r.id)
    let archived = 0, deleted = 0

    if (action === 'archive' || action === 'archive_and_delete') {
      const { data: full } = await admin.from('exam_attempts').select('*').in('id', ids)
      if (full && full.length > 0) {
        const rows = full.map(({ id, ...rest }: any) => ({
          ...rest, original_attempt_id: id,
          archived_at: new Date().toISOString(), archived_term: term, archived_session: session
        }))
        const { error: archErr } = await admin.from('exam_attempts_archive').insert(rows)
        if (archErr) throw new Error('Archive failed: ' + archErr.message + ' (run SQL to create exam_attempts_archive)')
        archived = rows.length
      }
    }

    if (action === 'delete' || action === 'archive_and_delete') {
      for (let i = 0; i < ids.length; i += 200) {
        const chunk = ids.slice(i, i + 200)
        const { error: delErr } = await admin.from('exam_attempts').delete().in('id', chunk)
        if (delErr) throw delErr
        deleted += chunk.length
      }
    }

    return NextResponse.json({ message: `Cleared ${term} ${session}`, archived, deleted })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed' }, { status: 500 })
  }
}