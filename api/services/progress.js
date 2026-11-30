'use strict';

/**
 * Calculates per-subject progress percentages from quiz attempts.
 *
 * Accepts Prisma QuizAttempt records that include the nested
 * `quiz.gradeSubject.subject.name` relation (populated when the quiz relation
 * is included with gradeSubject + subject in the Prisma query).
 *
 * @param {Array<{
 *   score: number,
 *   totalQ: number,
 *   quiz?: { gradeSubject?: { subject?: { name: string } } }
 * }>} attempts  — array of QuizAttempt records from the last 30 calendar days
 *
 * @returns {Array<{
 *   subject: string,
 *   scored: number,
 *   total: number,
 *   percentage: number
 * }>}  — one entry per unique subject; percentage clamped to [0, 100]
 */
function calculateProgress(attempts) {
  const acc = new Map();

  for (const attempt of attempts) {
    const subjectName =
      attempt.quiz?.gradeSubject?.subject?.name || 'Unknown';

    if (!acc.has(subjectName)) {
      acc.set(subjectName, { scored: 0, total: 0 });
    }

    const entry = acc.get(subjectName);
    entry.scored += attempt.score;
    entry.total += attempt.totalQ;
  }

  const result = [];
  for (const [subject, { scored, total }] of acc) {
    const raw = total === 0 ? 0 : Math.round((scored / total) * 100);
    const percentage = Math.min(100, Math.max(0, raw));
    result.push({ subject, scored, total, percentage });
  }

  return result;
}

/**
 * Returns the start of the 30-day rolling window for progress calculation.
 * Used in Prisma queries to filter QuizAttempt records:
 *   `where: { completedAt: { gte: getThirtyDaysAgo() } }`
 *
 * @returns {Date}
 */
function getThirtyDaysAgo() {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d;
}

module.exports = { calculateProgress, getThirtyDaysAgo };
