// components/staff/AssignmentsTab.tsx or wherever AssignmentsTab is located
'use client'

import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { AssignmentsList } from '@/components/staff/AssignmentsList'
import { Assignment, TermInfo } from '@/lib/staff/types'
import { toast } from 'sonner'
import {
  Upload, Search, Plus, Loader2, BookOpen, Users,
  Paperclip, CheckCircle, Save, Send, Trash2, FileText, ExternalLink
} from 'lucide-react'

const STANDARD_CLASSES = [
  'JSS1', 'JSS2', 'JSS3',
  'SS1 Science', 'SS1 Arts', 'SS1 Commercial',
  'SS2 Science', 'SS2 Arts', 'SS2 Commercial',
  'SS3 Science', 'SS3 Arts', 'SS3 Commercial',
]

const STANDARD_SUBJECTS = [
  'Mathematics', 'English Language', 'Physics', 'Chemistry',
  'Biology', 'Agricultural Science', 'Economics', 'Government',
  'Literature in English', 'Civic Education', 'Computer Studies',
  'Further Mathematics', 'Commerce', 'Financial Accounting',
  'Geography', 'CRK / IRK', 'Technical Drawing',
]

interface AssignmentsTabProps {
  assignments: Assignment[]
  termInfo: TermInfo
  onRefresh: () => void
  onUploadAssignment?: () => void
}

interface SelectedFile {
  file: File
  name: string
  size: number
}

export function AssignmentsTab({ assignments, termInfo, onRefresh, onUploadAssignment }: AssignmentsTabProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Quick Form State
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [selectedClasses, setSelectedClasses] = useState<string[]>([])
  const [dueDate, setDueDate] = useState('')
  const [totalPoints, setTotalPoints] = useState('100')
  const [instructions, setInstructions] = useState('')
  const [files, setFiles] = useState<SelectedFile[]>([])

  const filteredAssignments = assignments.filter(a => 
    a.title?.toLowerCase().includes(searchQuery.toLowerCase()) || 
    a.subject?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const toggleClass = (cls: string) => {
    setSelectedClasses(prev =>
      prev.includes(cls) ? prev.filter(c => c !== cls) : [...prev, cls]
    )
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files
    if (!selected) return

    const newFiles: SelectedFile[] = []
    for (let i = 0; i < selected.length; i++) {
      const file = selected[i]
      if (file.size > 50 * 1024 * 1024) {
        toast.error(`"${file.name}" exceeds 50MB`)
        continue
      }
      newFiles.push({ file, name: file.name, size: file.size })
    }
    setFiles(prev => [...prev, ...newFiles])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSave = async (status: 'published' | 'draft') => {
    if (!title.trim()) {
      toast.error('Please enter an assignment title')
      return
    }
    if (!subject) {
      toast.error('Please choose a subject')
      return
    }
    if (selectedClasses.length === 0) {
      toast.error('Please select at least one class')
      return
    }
    if (!dueDate) {
      toast.error('Please choose a due date')
      return
    }

    setIsSubmitting(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      // Upload files
      const attachmentUrls: string[] = []
      const attachmentNames: string[] = []

      for (const item of files) {
        const safeName = item.name.replace(/[^a-zA-Z0-9.-]/g, '_')
        const path = `assignments/${user.id}/${Date.now()}_${safeName}`
        const { error: upErr } = await supabase.storage.from('assignment-files').upload(path, item.file)
        if (upErr) throw upErr

        const { data: { publicUrl } } = supabase.storage.from('assignment-files').getPublicUrl(path)
        attachmentUrls.push(publicUrl)
        attachmentNames.push(item.name)
      }

      const points = parseFloat(totalPoints) || 100

      const { error: insErr } = await supabase.from('assignments').insert({
        title: title.trim(),
        subject,
        classes: selectedClasses,
        class: selectedClasses[0] || 'All',
        due_date: new Date(dueDate).toISOString(),
        total_points: points,
        total_marks: points,
        instructions: instructions.trim() || null,
        status,
        created_by: user.id,
        created_by_name: user.user_metadata?.full_name || 'Staff',
        attachment_urls: attachmentUrls,
        attachment_names: attachmentNames,
        file_count: attachmentUrls.length,
        created_at: new Date().toISOString()
      })

      if (insErr) throw insErr

      toast.success(status === 'published' ? 'Assignment published!' : 'Draft saved!')
      setIsModalOpen(false)
      // Reset
      setTitle('')
      setSubject('')
      setSelectedClasses([])
      setDueDate('')
      setInstructions('')
      setFiles([])
      onRefresh()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Failed to create assignment')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <motion.div 
      key="assignments" 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6 sm:space-y-8 transition-colors duration-300"
    >
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-800 dark:text-white">
            Assignments
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 mt-1">
            {termInfo.termName} {termInfo.sessionYear}
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Quick Modal Trigger */}
          <Button 
            onClick={() => onUploadAssignment ? onUploadAssignment() : setIsModalOpen(true)} 
            size="sm" 
            className="bg-emerald-600 hover:bg-emerald-700 text-white h-10 flex-1 sm:flex-initial"
          >
            <Upload className="mr-2 h-4 w-4" />
            Upload Assignment
          </Button>

          {/* Full Page Link */}
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-slate-200 dark:border-slate-800 h-10 text-slate-700 dark:text-slate-300"
          >
            <Link href="/staff/assignments/create">
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
              Full Editor
            </Link>
          </Button>
        </div>
      </div>
      
      <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
        <CardContent className="p-4 sm:p-5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-slate-500" />
            <Input
              placeholder="Search assignments by title or subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10 text-sm bg-gray-50 dark:bg-slate-950 border-0 dark:border dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </CardContent>
      </Card>
      
      <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900 overflow-hidden">
        <CardContent className="p-0">
          <AssignmentsList assignments={filteredAssignments} onRefresh={onRefresh} />
        </CardContent>
      </Card>

      {/* Quick Upload Assignment Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-emerald-600" />
              Upload New Assignment
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Create and publish coursework with attached worksheets for your classes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Assignment Title *</Label>
              <Input
                placeholder="e.g. Physics Lab Report: Simple Harmonic Motion"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="mt-1 h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Subject *</Label>
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger className="mt-1 h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    {STANDARD_SUBJECTS.map(s => (
                      <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Total Marks *</Label>
                <Input
                  type="number"
                  min={1}
                  max={1000}
                  value={totalPoints}
                  onChange={e => setTotalPoints(e.target.value)}
                  className="mt-1 h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Due Date & Time *</Label>
              <Input
                type="datetime-local"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="mt-1 h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Target Classes *</Label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedClasses(STANDARD_CLASSES)}
                    className="h-6 text-[10px] px-1.5"
                  >
                    All
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedClasses(['JSS1', 'JSS2', 'JSS3'])}
                    className="h-6 text-[10px] px-1.5"
                  >
                    JSS
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedClasses(STANDARD_CLASSES.filter(c => c.startsWith('SS')))}
                    className="h-6 text-[10px] px-1.5"
                  >
                    SSS
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {STANDARD_CLASSES.map(cls => {
                  const isSel = selectedClasses.includes(cls)
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleClass(cls)}
                      className={`p-2 rounded-lg border text-[11px] font-medium text-left flex items-center justify-between transition-colors ${
                        isSel
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{cls}</span>
                      {isSel && <CheckCircle className="h-3 w-3 text-emerald-600 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Instructions (Optional)</Label>
              <Textarea
                rows={3}
                placeholder="Specific submission directions, expected answer format, etc..."
                value={instructions}
                onChange={e => setInstructions(e.target.value)}
                className="mt-1 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 resize-none"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Attachments (Max 50MB each)</Label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-4 text-center cursor-pointer hover:border-emerald-500 bg-slate-50 dark:bg-slate-950/50"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.jpg,.jpeg,.png,.zip"
                />
                <Paperclip className="h-5 w-5 text-slate-400 mx-auto mb-1" />
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Click to attach question papers or materials</p>
              </div>

              {files.length > 0 && (
                <div className="space-y-1.5 mt-2">
                  {files.map((f, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs">
                      <span className="truncate max-w-[280px] font-mono">{f.name}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setFiles(prev => prev.filter((_, i) => i !== idx))}
                        className="h-6 w-6 p-0 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              disabled={isSubmitting}
              className="text-xs border-slate-200 dark:border-slate-800"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSave('draft')}
              disabled={isSubmitting}
              className="text-xs border-slate-200 dark:border-slate-800"
            >
              <Save className="h-3.5 w-3.5 mr-1" />
              Save Draft
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => handleSave('published')}
              disabled={isSubmitting}
              className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Send className="h-3.5 w-3.5 mr-1" />}
              Publish
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}