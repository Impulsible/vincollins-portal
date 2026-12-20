// src/lib/exam-document-generator.ts

export interface ExportQuestionItem {
  id: string
  subject: string
  class_level: string
  term: string
  session_year: string
  question_type: 'objective' | 'theory'
  question_text: string
  options?: any[]
  correct_answer?: string
  explanation?: string
  marks?: number
  sub_questions?: any[]
  image_url?: string
}

export interface DocumentExportConfig {
  subject: string
  classLevel: string
  term: string
  sessionYear: string
  title?: string
  includeAnswers: boolean
  includeExplanations: boolean
  questions: ExportQuestionItem[]
  schoolName?: string
  location?: string
}

const normTermDisplay = (term: string) => {
  const t = (term || '').toLowerCase()
  if (t.includes('1') || t.includes('first')) return 'FIRST TERM'
  if (t.includes('2') || t.includes('second')) return 'SECOND TERM'
  if (t.includes('3') || t.includes('third')) return 'THIRD TERM'
  return term.toUpperCase()
}

/**
 * Builds standard academic document HTML with Vincollins Schools letterhead
 */
export function buildAcademicDocumentHtml(config: DocumentExportConfig): string {
  const schoolName = config.schoolName || 'VINCOLLINS SCHOOLS'
  const location = config.location || 'Lagos, Nigeria'
  const termDisplay = normTermDisplay(config.term)
  const sessionYear = config.sessionYear || '2024/2025'
  const objectives = config.questions.filter(q => q.question_type === 'objective')
  const theories = config.questions.filter(q => q.question_type === 'theory')

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${config.subject} - ${config.classLevel} (${termDisplay})</title>
  <style>
    @page {
      size: A4;
      margin: 20mm 15mm 20mm 15mm;
    }
    body {
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      color: #111827;
      line-height: 1.5;
      margin: 0;
      padding: 0;
      background: #fff;
    }
    .header-box {
      text-align: center;
      border-bottom: 2px solid #111827;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .school-title {
      font-size: 20pt;
      font-weight: 800;
      letter-spacing: 1px;
      margin: 0;
      text-transform: uppercase;
      color: #0f172a;
    }
    .school-subtitle {
      font-size: 9pt;
      color: #475569;
      margin: 2px 0 8px 0;
    }
    .exam-title-badge {
      display: inline-block;
      font-size: 11pt;
      font-weight: bold;
      text-transform: uppercase;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 4px 16px;
      border-radius: 4px;
      margin-top: 4px;
    }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
      font-size: 10pt;
      font-weight: 600;
    }
    .meta-table td {
      padding: 4px 8px;
    }
    .student-info-box {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      padding: 8px 12px;
      margin-bottom: 18px;
      font-size: 9.5pt;
    }
    .info-line {
      display: flex;
      justify-content: space-between;
      margin-bottom: 4px;
    }
    .section-header {
      background: #0f172a;
      color: #fff;
      font-size: 10pt;
      font-weight: bold;
      padding: 6px 10px;
      text-transform: uppercase;
      margin-top: 20px;
      margin-bottom: 12px;
      border-radius: 2px;
    }
    .question-item {
      margin-bottom: 14px;
      page-break-inside: avoid;
    }
    .q-number {
      font-weight: bold;
      margin-right: 6px;
    }
    .q-text {
      font-size: 10pt;
      color: #1e293b;
    }
    .q-image {
      max-width: 280px;
      max-height: 180px;
      display: block;
      margin: 8px 0;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
    }
    .options-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px 16px;
      margin-top: 6px;
      padding-left: 20px;
      font-size: 9.5pt;
    }
    .option-row {
      display: flex;
      align-items: baseline;
      gap: 4px;
    }
    .opt-letter {
      font-weight: bold;
      color: #475569;
    }
    .theory-sub-question {
      margin-left: 20px;
      margin-top: 6px;
      font-size: 9.5pt;
    }
    .answer-key-box {
      margin-top: 30px;
      border-top: 2px dashed #64748b;
      padding-top: 16px;
      page-break-before: always;
    }
    .answer-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9pt;
      margin-top: 8px;
    }
    .answer-table th, .answer-table td {
      border: 1px solid #cbd5e1;
      padding: 5px 8px;
      text-align: left;
    }
    .answer-table th {
      background: #f1f5f9;
      font-weight: bold;
    }
    .footer-note {
      text-align: center;
      font-size: 8pt;
      color: #94a3b8;
      margin-top: 24px;
      border-top: 1px solid #e2e8f0;
      padding-top: 8px;
    }
  </style>
</head>
<body>
  <!-- HEADER -->
  <div class="header-box">
    <div class="school-title">${schoolName}</div>
    <div class="school-subtitle">${location} &bull; Official Academic Examination & Past Question Archive</div>
    <div class="exam-title-badge">${config.title || `${config.subject} Examination & Revision Document`}</div>
    
    <table class="meta-table">
      <tr>
        <td style="text-align: left;">CLASS: <u>${config.classLevel}</u></td>
        <td style="text-align: center;">TERM: <u>${termDisplay}</u></td>
        <td style="text-align: right;">SESSION: <u>${sessionYear}</u></td>
      </tr>
      <tr>
        <td style="text-align: left;">SUBJECT: <u>${config.subject.toUpperCase()}</u></td>
        <td style="text-align: center;">TOTAL QUESTIONS: <u>${config.questions.length}</u></td>
        <td style="text-align: right;">TIME ALLOWED: <u>Standard Session</u></td>
      </tr>
    </table>
  </div>

  <!-- CANDIDATE FILL BOX -->
  <div class="student-info-box">
    <table style="width: 100%; border: none; font-size: 9pt;">
      <tr>
        <td style="width: 50%;"><strong>STUDENT NAME:</strong> ____________________________________________</td>
        <td style="width: 50%;"><strong>ADMISSION NO:</strong> ________________________</td>
      </tr>
      <tr>
        <td style="padding-top: 6px;"><strong>CLASS / ARM:</strong> ____________________________________________</td>
        <td style="padding-top: 6px;"><strong>DATE:</strong> ________________________________</td>
      </tr>
    </table>
  </div>

  <!-- SECTION A: OBJECTIVE QUESTIONS -->
  ${objectives.length > 0 ? `
    <div class="section-header">SECTION A: OBJECTIVE QUESTIONS (Answer All Questions)</div>
    <div class="questions-list">
      ${objectives.map((q, idx) => `
        <div class="question-item">
          <div>
            <span class="q-number">${idx + 1}.</span>
            <span class="q-text">${q.question_text}</span>
          </div>
          ${q.image_url ? `<img class="q-image" src="${q.image_url}" alt="Diagram" />` : ''}
          ${Array.isArray(q.options) && q.options.length > 0 ? `
            <div class="options-grid">
              ${q.options.map((opt, optIdx) => {
                const letter = String.fromCharCode(65 + optIdx)
                const optText = typeof opt === 'string' ? opt : opt.text || ''
                return `
                  <div class="option-row">
                    <span class="opt-letter">(${letter})</span>
                    <span>${optText}</span>
                  </div>
                `
              }).join('')}
            </div>
          ` : ''}
        </div>
      `).join('')}
    </div>
  ` : ''}

  <!-- SECTION B: THEORY / ESSAY QUESTIONS -->
  ${theories.length > 0 ? `
    <div class="section-header">SECTION B: THEORY & PRACTICAL QUESTIONS</div>
    <div class="questions-list">
      ${theories.map((q, idx) => `
        <div class="question-item">
          <div>
            <span class="q-number">${objectives.length + idx + 1}.</span>
            <span class="q-text"><strong>${q.question_text}</strong></span>
            ${q.marks ? `<span style="float: right; font-size: 8.5pt; font-weight: bold; color: #475569;">[${q.marks} Marks]</span>` : ''}
          </div>
          ${q.image_url ? `<img class="q-image" src="${q.image_url}" alt="Diagram" />` : ''}
          ${Array.isArray(q.sub_questions) && q.sub_questions.length > 0 ? `
            <div>
              ${q.sub_questions.map((sub, sIdx) => `
                <div class="theory-sub-question">
                  <strong>(${String.fromCharCode(97 + sIdx)})</strong> ${sub.text || sub.question_text}
                  ${sub.marks ? `<span style="float: right; font-size: 8.5pt; font-style: italic;">(${sub.marks} marks)</span>` : ''}
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `).join('')}
    </div>
  ` : ''}

  <!-- OPTIONAL MARKING SCHEME / SOLUTION APPENDIX -->
  ${config.includeAnswers ? `
    <div class="answer-key-box">
      <div class="section-header" style="background: #047857;">VINCOLLINS MARKING GUIDE & ANSWER KEY (APPENDIX)</div>
      <table class="answer-table">
        <thead>
          <tr>
            <th style="width: 10%;">Q#</th>
            <th style="width: 20%;">Key Answer</th>
            <th style="width: 70%;">Model Explanation / Marking Criteria</th>
          </tr>
        </thead>
        <tbody>
          ${config.questions.map((q, idx) => `
            <tr>
              <td><strong>#${idx + 1}</strong></td>
              <td><strong style="color: #047857;">${q.correct_answer || 'Theory Working'}</strong></td>
              <td>${q.explanation || (q.question_type === 'theory' ? 'Award full marks for logical working and correct final answer.' : 'N/A')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  ` : ''}

  <div class="footer-note">
    Printed from Vincollins Schools Academic Portal &bull; Official Student & Teacher Question Archive &bull; &copy; ${new Date().getFullYear()} Vincollins Schools
  </div>
</body>
</html>
  `
}

/**
 * 1. Download directly as a Microsoft Word (.doc) file
 */
export function downloadAsWordDocument(config: DocumentExportConfig) {
  const htmlContent = buildAcademicDocumentHtml(config)
  const fullHtml = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' 
          xmlns:w='urn:schemas-microsoft-com:office:word' 
          xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
            <w:DoNotOptimizeForBrowser/>
          </w:WordDocument>
        </xml>
        <![endif]-->
      </head>
      <body>
        ${htmlContent}
      </body>
    </html>
  `
  const blob = new Blob(['\ufeff', fullHtml], {
    type: 'application/msword;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const downloadLink = document.createElement('a')
  const fileName = `${config.subject}_${config.classLevel.replace(/\s+/g, '_')}_${config.term}_term.doc`

  downloadLink.href = url
  downloadLink.download = fileName
  document.body.appendChild(downloadLink)
  downloadLink.click()
  document.body.removeChild(downloadLink)
  URL.revokeObjectURL(url)
}

/**
 * 2. Instant Print / Save as PDF via native browser dialog
 */
export function printExamDocument(config: DocumentExportConfig) {
  const htmlContent = buildAcademicDocumentHtml(config)
  const printWindow = window.open('', '_blank', 'width=900,height=800')
  if (!printWindow) {
    alert('Please allow popups to print or save the document as PDF.')
    return
  }
  printWindow.document.open()
  printWindow.document.write(htmlContent)
  printWindow.document.close()
  printWindow.focus()
  setTimeout(() => {
    printWindow.print()
  }, 400)
}