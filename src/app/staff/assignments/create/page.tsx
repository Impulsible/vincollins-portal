'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Upload,
  FileText,
  Calendar,
  Layers,
  BookOpen,
  Trash2,
  Loader2,
  Award,
  Clock,
  ClipboardPaste,
  Sparkles,
  Check,
  GraduationCap,
  Beaker,
  Palette,
  Briefcase,
  Users
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface ClassOption {
  id: string
  name: string
}

interface SubjectOption {
  id: string
  name: string
}

const DEFAULT_CLASSES = [
  'JSS 1', 'JSS 2', 'JSS 3',
  'SSS 1', 'SSS 2', 'SSS 3',
]

const DEFAULT_SUBJECTS = [
  // General / Core
  'Mathematics', 'English Language', 'Civic Education', 'Computer Studies', 'Data Processing', 'Economics',

  // Junior Secondary (JSS) Specific
  'Basic Science', 'Basic Technology', 'Business Studies', 'Social Studies',
  'Home Economics', 'Agricultural Science', 'Physical and Health Education',
  'Creative Arts', 'French', 'Yoruba', 'Igbo', 'Hausa',
  'Christian Religious Studies', 'Islamic Religious Studies',
  'National Values Education', 'Pre-Vocational Studies',
  'Cultural and Creative Arts', 'Religious and National Values',
  'Computer Studies/ICT', 'Handwriting',

  // National Values Education (separated components)
  'Social Studies (NVE)', 'Civic Education (NVE)', 'Security Education',
  'Religious Studies (NVE)', 'National Values',

  // Pre-Vocational Studies (separated components)
  'Agricultural Science (Pre-Voc)', 'Home Economics (Pre-Voc)',
  'Business Studies (Pre-Voc)', 'Basic Technology (Pre-Voc)',
  'Entrepreneurship', 'Technical Drawing (Pre-Voc)',

  // Science
  'Physics', 'Chemistry', 'Biology', 'Further Mathematics', 'Technical Drawing',

  // Commercial
  'Commerce', 'Financial Accounting', 'Book Keeping', 'Store Management', 'Office Practice',

  // Arts / Humanities
  'Literature in English', 'Government', 'History', 'Visual Arts',
  'Music', 'Christian Religious Studies (CRS)', 'Security Education',

  // Additional JSS Creative & Religious
  'Music (JSS)', 'History (JSS)', 'CRS (JSS)', 'Security Education (JSS)',
]

// Subject to Department heuristic mapping
const SUBJECT_DEPARTMENT_MAP: Record<string, 'Science' | 'Commercial' | 'Art' | 'General'> = {
  // Science
  'Physics': 'Science',
  'Chemistry': 'Science',
  'Biology': 'Science',
  'Further Mathematics': 'Science',
  'Agricultural Science': 'Science',
  'Technical Drawing': 'Science',
  'Basic Science': 'Science',
  'Basic Technology': 'Science',

  // Commercial
  'Commerce': 'Commercial',
  'Financial Accounting': 'Commercial',
  'Book Keeping': 'Commercial',
  'Store Management': 'Commercial',
  'Office Practice': 'Commercial',
  'Business Studies': 'Commercial',

  // Arts / Humanities
  'Literature in English': 'Art',
  'Government': 'Art',
  'Christian Religious Studies': 'Art',
  'Islamic Religious Studies': 'Art',
  'History': 'Art',
  'Visual Arts': 'Art',
  'Creative Arts': 'Art',
  'Cultural and Creative Arts': 'Art',
  'French': 'Art',
  'Yoruba': 'Art',
  'Igbo': 'Art',
  'Hausa': 'Art',
  'Music': 'Art',
  'Christian Religious Studies (CRS)': 'Art',
  'Music (JSS)': 'Art',
  'History (JSS)': 'Art',
  'CRS (JSS)': 'Art',

  // General
  'Mathematics': 'General',
  'English Language': 'General',
  'Civic Education': 'General',
  'Economics': 'General',
  'Computer Studies': 'General',
  'Data Processing': 'General',
  'Social Studies': 'General',
  'Home Economics': 'General',
  'Physical and Health Education': 'General',
  'National Values Education': 'General',
  'Pre-Vocational Studies': 'General',
  'Religious and National Values': 'General',
  'Computer Studies/ICT': 'General',
  'Handwriting': 'General',

  // National Values Education components
  'Social Studies (NVE)': 'General',
  'Civic Education (NVE)': 'General',
  'Security Education': 'General',
  'Religious Studies (NVE)': 'General',
  'National Values': 'General',
  'Security Education (JSS)': 'General',

  // Pre-Vocational Studies components
  'Agricultural Science (Pre-Voc)': 'Science',
  'Home Economics (Pre-Voc)': 'General',
  'Business Studies (Pre-Voc)': 'Commercial',
  'Basic Technology (Pre-Voc)': 'Science',
  'Entrepreneurship': 'Commercial',
  'Technical Drawing (Pre-Voc)': 'Science',
}

const DEPARTMENTS = [
  { id: 'General', label: 'General / All Streams', icon: Users, desc: 'All students in class take this' },
  { id: 'Science', label: 'Science', icon: Beaker, desc: 'Physics, Chemistry, Biology, etc.' },
  { id: 'Art', label: 'Art / Humanities', icon: Palette, desc: 'Literature, Government, CRS/IRS, etc.' },
  { id: 'Commercial', label: 'Commercial', icon: Briefcase, desc: 'Accounting, Commerce, Office Practice, etc.' },
]

function isValidUUID(str: string | null | undefined): boolean {
  if (!str) return false
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str)
}

export default function CreateAssignmentPage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(false)
  const [classes, setClasses] = useState<ClassOption[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [currentUserName, setCurrentUserName] = useState<string>('')

  // Form State
  const [title, setTitle] = useState('')
  const [selectedClasses, setSelectedClasses] = useState<string[]>([])
  const [department, setDepartment] = useState<'General' | 'Science' | 'Art' | 'Commercial'>('General')
  const [subject, setSubject] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [totalPoints, setTotalPoints] = useState('20')
  const [term, setTerm] = useState('FIRST')
  const [sessionYear, setSessionYear] = useState('2024/2025')

  // Assignment Body & Pasted Content
  const [instructions, setInstructions] = useState('')
  const [assignmentContent, setAssignmentContent] = useState('')

  // File Upload State
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isUploading, setIsUploading] = useState(false)

  // Determines if any selected class is Senior Secondary (SSS)
  const hasSeniorSecondary = selectedClasses.some((cls) => {
    const upper = cls.toUpperCase()
    return upper.includes('SSS') || upper.includes('SS ') || upper.startsWith('SS')
  })

  useEffect(() => {
    async function init() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          setCurrentUserId(user.id)
          const metaName =
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            (user.user_metadata?.first_name
              ? `${user.user_metadata.first_name} ${user.user_metadata.last_name || ''}`.trim()
              : '') ||
            user.email?.split('@')[0] ||
            ''
          setCurrentUserName(metaName)

          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, name')
            .eq('id', user.id)
            .maybeSingle()

          if (profile) {
            const pName = profile.full_name || profile.name
            if (pName) setCurrentUserName(pName)
          }
        }

        // Fetch classes
        const { data: classData } = await supabase
          .from('classes')
          .select('id, name')
          .order('name')

        if (classData && classData.length > 0) {
          setClasses(classData)
        } else {
          setClasses(DEFAULT_CLASSES.map((name, i) => ({ id: `c-${i}`, name })))
        }

        // Fetch subjects
        const { data: subjectData } = await supabase
          .from('subjects')
          .select('id, name')
          .order('name')

        if (subjectData && subjectData.length > 0) {
          setSubjects(subjectData)
        } else {
          setSubjects(DEFAULT_SUBJECTS.map((name, i) => ({ id: `s-${i}`, name })))
        }

        // Fetch current term settings
        const { data: settings } = await supabase
          .from('school_settings')
          .select('current_term, current_session')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (settings) {
          if (settings.current_term) setTerm(settings.current_term)
          if (settings.current_session) setSessionYear(settings.current_session)
        }
      } catch (err) {
        console.error('Initialization error:', err)
      }
    }
    init()
  }, [])

  // Auto-set department when subject changes
  const handleSubjectChange = (val: string) => {
    setSubject(val)
    const suggestedDept = SUBJECT_DEPARTMENT_MAP[val]
    if (suggestedDept) {
      setDepartment(suggestedDept)
    }
  }

  // Class Toggle Helper
  const toggleClass = (className: string) => {
    setSelectedClasses((prev) =>
      prev.includes(className)
        ? prev.filter((c) => c !== className)
        : [...prev, className]
    )
  }

  // Quick Content Insertion Templates
  const applyTemplate = (type: 'questions' | 'essay' | 'instructions') => {
    if (type === 'questions') {
      setAssignmentContent((prev) =>
        (prev ? prev + '\n\n' : '') +
        `INSTRUCTIONS: Answer all questions carefully.\n\n1. Explain the primary principles of ...\n2. Differentiate between ... and ...\n3. Calculate the following ...\n4. Briefly summarize your findings.`
      )
    } else if (type === 'essay') {
      setAssignmentContent((prev) =>
        (prev ? prev + '\n\n' : '') +
        `ESSAY TOPIC:\nIn not more than 350 words, discuss the impact of ... on modern society.\n\nKey Grading Criteria:\n- Organization & Clarity (5 marks)\n- Depth of Argument (10 marks)\n- Proper Grammar & References (5 marks)`
      )
    } else if (type === 'instructions') {
      setInstructions(
        `Please submit your completed solutions before the stated deadline. You may write your answers directly or attach a clear handwritten snapshot or PDF document.`
      )
    }
    toast.success('Template applied')
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 50 * 1024 * 1024) {
      toast.error('File size cannot exceed 50MB')
      return
    }

    setSelectedFile(file)
  }

  const removeFile = () => {
    setSelectedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Resilient Insert: Strips missing columns dynamically if PostgREST schema cache warns
  const executeResilientInsert = async (initialPayload: Record<string, any>) => {
    const payload = { ...initialPayload }

    for (let attempt = 0; attempt < 8; attempt++) {
      const { data, error } = await supabase
        .from('assignments')
        .insert([payload])
        .select()
        .single()

      if (!error) return { data, error: null }

      console.warn(`[Assignment Insert Attempt ${attempt + 1}] Error:`, error)
      const errMsg = error.message || ''

      // 1. PostgREST column missing
      const postgrestMatch = errMsg.match(/Could not find the '([^']+)' column/)
      if (postgrestMatch && postgrestMatch[1]) {
        delete payload[postgrestMatch[1]]
        continue
      }

      // 2. PostgreSQL column missing
      const pgMatch =
        errMsg.match(/column "([^"]+)" of relation/) ||
        errMsg.match(/column "([^"]+)" does not exist/)
      if (pgMatch && pgMatch[1]) {
        delete payload[pgMatch[1]]
        continue
      }

      // 3. Array type mismatch on 'classes' column
      if (
        errMsg.toLowerCase().includes('classes') &&
        (errMsg.includes('array') || errMsg.includes('type') || errMsg.includes('malformed'))
      ) {
        if (Array.isArray(payload.classes)) {
          payload.classes = payload.classes.join(', ')
          continue
        } else {
          delete payload.classes
          continue
        }
      }

      // 4. Invalid UUID syntax (for class_id or subject_id)
      if (errMsg.toLowerCase().includes('invalid input syntax for type uuid')) {
        if (payload.class_id) {
          delete payload.class_id
          continue
        }
        if (payload.subject_id) {
          delete payload.subject_id
          continue
        }
      }

      // 5. Array column error on attachment arrays
      if (
        errMsg.toLowerCase().includes('attachment_urls') ||
        errMsg.toLowerCase().includes('attachment_names')
      ) {
        delete payload.attachment_urls
        delete payload.attachment_names
        continue
      }

      return { data: null, error }
    }

    return { data: null, error: new Error('Failed to insert assignment after retry attempts') }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!title.trim()) {
      toast.error('Please enter an assignment title')
      return
    }
    if (selectedClasses.length === 0) {
      toast.error('Please select at least one target class')
      return
    }
    if (!subject) {
      toast.error('Please select a subject')
      return
    }
    if (!dueDate) {
      toast.error('Please specify a due date and time')
      return
    }
    if (!assignmentContent.trim() && !selectedFile && !instructions.trim()) {
      toast.error('Please paste assignment questions or attach a coursework file')
      return
    }

    let isoDueDate: string
    try {
      isoDueDate = new Date(dueDate).toISOString()
    } catch {
      toast.error('Invalid due date provided')
      return
    }

    setLoading(true)

    try {
      let userId = currentUserId
      if (!userId) {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          userId = user.id
          setCurrentUserId(user.id)
        }
      }

      let uploadedFileUrl: string | null = null
      let uploadedFileName: string | null = null

      // Upload file to Supabase Storage if attached
      if (selectedFile) {
        setIsUploading(true)
        setUploadProgress(25)

        const safeFileName = selectedFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')
        const filePath = `assignments/${userId || 'staff'}/${Date.now()}_${safeFileName}`

        let uploadError: any = null
        let bucketName = 'assignment-files'

        const { error: err1 } = await supabase.storage
          .from(bucketName)
          .upload(filePath, selectedFile, {
            cacheControl: '3600',
            upsert: false,
          })

        if (err1) {
          console.warn(`Upload to ${bucketName} failed, falling back to 'assignments':`, err1)
          bucketName = 'assignments'
          const { error: err2 } = await supabase.storage
            .from(bucketName)
            .upload(filePath, selectedFile, {
              cacheControl: '3600',
              upsert: false,
            })
          uploadError = err2
        }

        if (uploadError) {
          console.error('File upload failed:', uploadError)
          toast.error(`File upload failed: ${uploadError.message || 'Storage error'}`)
          setLoading(false)
          setIsUploading(false)
          return
        }

        setUploadProgress(85)
        const { data: publicUrlData } = supabase.storage
          .from(bucketName)
          .getPublicUrl(filePath)

        uploadedFileUrl = publicUrlData.publicUrl
        uploadedFileName = selectedFile.name
      }

      setUploadProgress(95)

      // Merge questions into description
      const descriptionParts: string[] = []
      if (instructions.trim()) {
        descriptionParts.push(instructions.trim())
      }
      if (assignmentContent.trim()) {
        descriptionParts.push(
          instructions.trim()
            ? `--- ASSIGNMENT CONTENT / QUESTIONS ---\n${assignmentContent.trim()}`
            : assignmentContent.trim()
        )
      }
      const combinedDescription = descriptionParts.join('\n\n')

      const primaryClass = selectedClasses[0] || ''
      const matchedClass = classes.find((c) => c.name === primaryClass)
      const matchedSubject = subjects.find((s) => s.name === subject)

      // Final Department to save (Department applies to Senior Secondary, otherwise 'General')
      const targetDepartment = hasSeniorSecondary ? department : 'General'

      // STRICT PAYLOAD MATCHING DATABASE SCHEMA
      const payload: Record<string, any> = {
        title: title.trim(),
        description: combinedDescription,
        instructions: instructions.trim() || combinedDescription,
        subject: subject,
        class: primaryClass,
        classes: selectedClasses,
        department: targetDepartment,
        due_date: isoDueDate,
        total_points: parseInt(totalPoints, 10) || 20,
        term: term,
        session_year: sessionYear,
        status: 'published',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      if (userId) {
        payload.created_by = userId
      }

      if (currentUserName) {
        payload.created_by_name = currentUserName
      }

      if (matchedClass && isValidUUID(matchedClass.id)) {
        payload.class_id = matchedClass.id
      }

      if (matchedSubject && isValidUUID(matchedSubject.id)) {
        payload.subject_id = matchedSubject.id
      }

      if (uploadedFileUrl) {
        payload.file_url = uploadedFileUrl
        payload.file_count = 1
        payload.attachment_urls = [uploadedFileUrl]
        payload.attachment_names = uploadedFileName ? [uploadedFileName] : []
      } else {
        payload.file_count = 0
        payload.attachment_urls = []
        payload.attachment_names = []
      }

      const { error: insertErr } = await executeResilientInsert(payload)

      if (insertErr) {
        throw insertErr
      }

      // ==============================================================
      // 🚀 DISPATCH REAL LIVE PUSH NOTIFICATION TO ALL SUBSCRIBED DEVICES
      // ==============================================================
      let pushDevicesCount = 0
      try {
        const formattedDue = new Date(dueDate).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })
        const deptText = hasSeniorSecondary && department !== 'General' ? ` (${department} Dept)` : ''

        const pushRes = await fetch('/api/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: `📚 New Assignment: ${title.trim()}`,
            body: `${subject ? `[${subject}] ` : ''}${selectedClasses.join(', ')}${deptText} • Due: ${formattedDue}`,
            url: '/student/assignments',
            tag: `assignment-${Date.now()}`,
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            data: { url: '/student/assignments' }
          }),
        })

        if (pushRes.ok) {
          const pushData = await pushRes.json().catch(() => ({}))
          pushDevicesCount = pushData.deliveredTo || 0
        }
      } catch (pushErr) {
        console.warn('[Push Notification] Failed to broadcast to students:', pushErr)
      }

      const deptLabel = hasSeniorSecondary && department !== 'General' ? ` (${department} Dept)` : ''
      const deviceMsg = pushDevicesCount > 0 ? ` & sent to ${pushDevicesCount} device(s)!` : '!'
      toast.success(`Assignment published to ${selectedClasses.join(', ')}${deptLabel}${deviceMsg}`)
      router.push('/staff/assignments')
    } catch (err: any) {
      console.error('Assignment creation failed:', err)
      toast.error(err.message || 'Failed to publish assignment')
    } finally {
      setLoading(false)
      setIsUploading(false)
    }
  }

  // Split classes into Junior and Senior sets for cleaner selection
  const juniorClasses = classes.filter(
    (c) => c.name.toUpperCase().startsWith('JSS') || c.name.toUpperCase().startsWith('JS')
  )
  const seniorClasses = classes.filter(
    (c) => c.name.toUpperCase().startsWith('SSS') || c.name.toUpperCase().startsWith('SS')
  )
  const otherClasses = classes.filter(
    (c) => !juniorClasses.some((jc) => jc.id === c.id) && !seniorClasses.some((sc) => sc.id === c.id)
  )

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      {/* Top Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Link href="/staff/assignments">
              <ArrowLeft className="h-5 w-5 text-slate-700 dark:text-slate-300" />
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Create & Publish Assignment
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Paste questions or attach documents to distribute coursework to target classes
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Assignment Overview & Subject */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
              General Information
            </h2>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title" className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Assignment Title <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              placeholder="e.g. Week 4: Quadratic Equations & Graph Plotting"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="dark:bg-slate-950 dark:border-slate-800 focus-visible:ring-emerald-500"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Subject <span className="text-red-500">*</span>
                </Label>
                {subject && SUBJECT_DEPARTMENT_MAP[subject] && (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded">
                    {SUBJECT_DEPARTMENT_MAP[subject]} Subject
                  </span>
                )}
              </div>
              <Select value={subject} onValueChange={handleSubjectChange}>
                <SelectTrigger className="dark:bg-slate-950 dark:border-slate-800">
                  <SelectValue placeholder="Select subject..." />
                </SelectTrigger>
                <SelectContent className="dark:bg-slate-900 dark:border-slate-800 max-h-60">
                  {subjects.map((sub) => (
                    <SelectItem key={sub.id} value={sub.name}>
                      {sub.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Academic Term & Session
              </Label>
              <div className="flex gap-2">
                <Input
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="Term (e.g. FIRST)"
                  className="dark:bg-slate-950 dark:border-slate-800 text-xs uppercase"
                />
                <Input
                  value={sessionYear}
                  onChange={(e) => setSessionYear(e.target.value)}
                  placeholder="Session (e.g. 2024/2025)"
                  className="dark:bg-slate-950 dark:border-slate-800 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Step 2: Target Classes & SS Department Mapping */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
                Target Class(es) <span className="text-red-500">*</span>
              </h2>
            </div>
            {selectedClasses.length > 0 && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {selectedClasses.length} class{selectedClasses.length > 1 ? 'es' : ''} chosen
              </span>
            )}
          </div>

          <div className="space-y-4">
            {/* Junior Classes */}
            {juniorClasses.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Junior Secondary (General Curriculum)
                </p>
                <div className="flex flex-wrap gap-2">
                  {juniorClasses.map((cls) => {
                    const isSelected = selectedClasses.includes(cls.name)
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => toggleClass(cls.name)}
                        className={cn(
                          'px-3.5 py-2 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5',
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-500'
                        )}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                        {cls.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Senior Classes */}
            {seniorClasses.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <GraduationCap className="h-3.5 w-3.5 text-blue-500" />
                  <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Senior Secondary (Departmental / Stream Based)
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {seniorClasses.map((cls) => {
                    const isSelected = selectedClasses.includes(cls.name)
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => toggleClass(cls.name)}
                        className={cn(
                          'px-3.5 py-2 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5',
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-500'
                        )}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                        {cls.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Any uncategorized classes */}
            {otherClasses.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Other Classes
                </p>
                <div className="flex flex-wrap gap-2">
                  {otherClasses.map((cls) => {
                    const isSelected = selectedClasses.includes(cls.name)
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => toggleClass(cls.name)}
                        className={cn(
                          'px-3.5 py-2 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5',
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-500'
                        )}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                        {cls.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Departmental Filter: Visible whenever an SSS class is selected */}
          {hasSeniorSecondary && (
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-950/40 p-4 rounded-xl border">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                    Target Department for Senior Class
                  </Label>
                </div>
                <span className="text-[11px] text-slate-400">
                  Select which department receives this task
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {DEPARTMENTS.map((dept) => {
                  const Icon = dept.icon
                  const isSelected = department === dept.id
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => setDepartment(dept.id as any)}
                      className={cn(
                        'p-3 rounded-lg border text-left transition-all flex flex-col justify-between gap-2',
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 ring-1 ring-emerald-500 text-emerald-900 dark:text-emerald-200'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                      )}
                    >
                      <div className="flex items-center justify-between w-full">
                        <Icon className={cn('h-4 w-4', isSelected ? 'text-emerald-600' : 'text-slate-400')} />
                        {isSelected && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                      </div>
                      <div>
                        <p className="text-xs font-semibold leading-tight">{dept.label}</p>
                        <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{dept.desc}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Step 3: Paste Assignment Questions / Tasks */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <ClipboardPaste className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
                Paste Assignment Content / Questions
              </h2>
            </div>

            {/* Quick Templates */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-amber-500" /> Insert:
              </span>
              <button
                type="button"
                onClick={() => applyTemplate('questions')}
                className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
              >
                + Numbered Qs
              </button>
              <button
                type="button"
                onClick={() => applyTemplate('essay')}
                className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
              >
                + Essay Prompt
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assignmentContent" className="text-xs text-slate-500 dark:text-slate-400">
              Paste your homework tasks, numbered questions, or problem sets below:
            </Label>
            <Textarea
              id="assignmentContent"
              rows={8}
              placeholder={`Paste questions directly from your notes, Word document, or syllabus...\n\nExample:\n1. State Newton's Second Law of Motion.\n2. Calculate the force exerted when a mass of 15kg accelerates at 4m/s².\n3. Outline two everyday applications of momentum conservation.`}
              value={assignmentContent}
              onChange={(e) => setAssignmentContent(e.target.value)}
              className="dark:bg-slate-950 dark:border-slate-800 font-mono text-xs sm:text-sm focus-visible:ring-emerald-500"
            />
          </div>

          <div className="space-y-1.5 pt-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="instructions" className="text-xs text-slate-500 dark:text-slate-400">
                General Instructions or Reference Pages (Optional)
              </Label>
              <button
                type="button"
                onClick={() => applyTemplate('instructions')}
                className="text-[11px] text-emerald-600 hover:underline"
              >
                Auto-fill guideline
              </button>
            </div>
            <Textarea
              id="instructions"
              rows={2}
              placeholder="e.g. Read Chapter 5 in Essential Mathematics before attempting. Hand in answers by Thursday morning."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="dark:bg-slate-950 dark:border-slate-800 text-xs sm:text-sm resize-none focus-visible:ring-emerald-500"
            />
          </div>
        </div>

        {/* Step 4: Due Date & Grading Points */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
              Deadline & Marks
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="dueDate" className="text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Due Date & Time <span className="text-red-500">*</span>
              </Label>
              <Input
                id="dueDate"
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="dark:bg-slate-950 dark:border-slate-800 focus-visible:ring-emerald-500"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="points" className="text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Total Marks / Points <span className="text-red-500">*</span>
              </Label>
              <Input
                id="points"
                type="number"
                min="1"
                max="100"
                value={totalPoints}
                onChange={(e) => setTotalPoints(e.target.value)}
                className="dark:bg-slate-950 dark:border-slate-800 focus-visible:ring-emerald-500"
                required
              />
            </div>
          </div>
        </div>

        {/* Step 5: File Attachment Upload */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <Upload className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
              Upload Material / Worksheet (Optional)
            </h2>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileChange}
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.png,.jpg,.jpeg"
            className="hidden"
          />

          {!selectedFile ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6',
                'flex flex-col items-center justify-center text-center cursor-pointer',
                'hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20',
                'transition-all duration-200'
              )}
            >
              <div className="h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-2">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Click to attach PDF, Word, or image file
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Max file size: 50MB
              </p>
            </div>
          ) : (
            <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={removeFile}
                className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 h-8 w-8"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}

          {isUploading && (
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Uploading coursework file...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-emerald-600 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            asChild
            className="dark:border-slate-800 dark:text-slate-300"
          >
            <Link href="/staff/assignments">Cancel</Link>
          </Button>

          <Button
            type="submit"
            disabled={loading}
            className="bg-emerald-600 hover:bg-emerald-700 text-white min-w-[170px]"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Publishing to Class...
              </>
            ) : (
              'Publish Assignment'
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}