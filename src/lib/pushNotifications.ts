// src/lib/pushNotifications.ts
// Universal notification dispatcher for Assignments, Exams, CBT Results, Report Cards, and Announcements

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  type?: 'assignment' | 'exam' | 'exam_graded' | 'report_card' | 'announcement' | 'general';
  tag?: string;
  userId?: string;
}

export async function sendUniversalPushNotification(payload: PushNotificationPayload) {
  try {
    const res = await fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    return await res.json();
  } catch (err: any) {
    console.warn('[Push Notification Dispatch Warning]', err);
    return { success: false, error: err.message };
  }
}

// 1. Assignment Notification Helper
export async function sendAssignmentPush(assignment: {
  title: string;
  subject?: string;
  target_class?: string;
  due_date?: string;
  department?: string;
}) {
  const classInfo = assignment.target_class
    ? `${assignment.target_class}${assignment.department && assignment.department !== 'All Departments' ? ` (${assignment.department})` : ''}`
    : 'All Classes';

  const dueInfo = assignment.due_date
    ? ` • Due: ${new Date(assignment.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
    : '';

  return sendUniversalPushNotification({
    title: `📚 New Assignment: ${assignment.title}`,
    body: `[${assignment.subject || 'Coursework'}] ${classInfo}${dueInfo}`,
    url: '/student/assignments',
    type: 'assignment',
    tag: `assignment-${Date.now()}`,
  });
}

// 2. Exam Publication Helper
export async function sendExamPush(exam: {
  title: string;
  subject?: string;
  target_class?: string;
  duration_minutes?: number;
}) {
  const durationText = exam.duration_minutes ? ` • ${exam.duration_minutes} Mins` : '';
  return sendUniversalPushNotification({
    title: `📝 New Exam: ${exam.title}`,
    body: `[${exam.subject || 'Exam'}] ${exam.target_class || 'All Classes'}${durationText}. CBT is now scheduled.`,
    url: '/student/exams',
    type: 'exam',
    tag: `exam-${Date.now()}`,
  });
}

// 3. Exam Graded / Results Released Helper
export async function sendExamGradedPush(examTitle: string, scoreText?: string, studentUserId?: string) {
  return sendUniversalPushNotification({
    title: `📊 CBT Results Released: ${examTitle}`,
    body: scoreText ? `Your score: ${scoreText}. Tap to review feedback.` : 'Your CBT exam has been graded. Tap to review your results.',
    url: '/student/exams',
    type: 'exam_graded',
    tag: `exam-graded-${Date.now()}`,
    userId: studentUserId,
  });
}

// 4. Report Card Helper
export async function sendReportCardPush(term: string, session: string, studentUserId?: string) {
  return sendUniversalPushNotification({
    title: `🎓 Term Report Card Published`,
    body: `Your official ${term} (${session}) academic report card is now ready for viewing.`,
    url: '/student/report-card',
    type: 'report_card',
    tag: `report-card-${Date.now()}`,
    userId: studentUserId,
  });
}

// 5. School Announcement Helper
export async function sendAnnouncementPush(title: string, summary: string) {
  return sendUniversalPushNotification({
    title: `📢 Announcement: ${title}`,
    body: summary,
    url: '/student/announcements',
    type: 'announcement',
    tag: `announcement-${Date.now()}`,
  });
}