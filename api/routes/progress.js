'use strict';

const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate } = require('../middleware/auth');
const { calculateProgress, getThirtyDaysAgo } = require('../services/progress');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

/**
 * GET /api/progress/:userId
 *
 * Returns per-subject progress percentages for the given student, calculated
 * from their QuizAttempt records in the last 30 calendar days.
 *
 * Access rules (Requirement 3.6, 3.7, 8.5, 9.5):
 *   - The student themselves
 *   - A parent who has a confirmed ParentStudentLink to that student
 *   - Any Admin / Super_Admin
 */
router.get('/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const requestingUser = req.user;

    // ── 1. Resolve the target user ────────────────────────────
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!targetUser) {
      return res.status(404).json({
        message: 'User not found.',
        code: 'USER_NOT_FOUND',
      });
    }

    // ── 2. Authorisation check ────────────────────────────────
    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(requestingUser.role);
    const isSelf  = requestingUser.id === userId;

    let isLinkedParent = false;
    if (!isAdmin && !isSelf && requestingUser.role === 'PARENT') {
      const link = await prisma.parentStudentLink.findUnique({
        where: {
          parentId_studentId: {
            parentId: requestingUser.id,
            studentId: userId,
          },
        },
      });
      isLinkedParent = !!link;
    }

    if (!isAdmin && !isSelf && !isLinkedParent) {
      return res.status(403).json({
        message: 'Access denied. You do not have permission to view this progress report.',
        code: 'FORBIDDEN',
      });
    }

    // ── 3. Fetch last-30-day attempts ─────────────────────────
    const thirtyDaysAgo = getThirtyDaysAgo();

    const attempts = await prisma.quizAttempt.findMany({
      where: {
        userId,
        completedAt: { gte: thirtyDaysAgo },
      },
      include: {
        quiz: {
          include: {
            gradeSubject: {
              include: { subject: true },
            },
          },
        },
      },
      orderBy: { completedAt: 'desc' },
    });

    // ── 4. Calculate and return progress ──────────────────────
    const progress = calculateProgress(attempts);

    res.json({
      userId,
      windowDays: 30,
      progress,          // ProgressEntry[] — { subject, scored, total, percentage }
    });
  } catch (error) {
    console.error('Progress fetch error:', error);
    res.status(500).json({
      message: 'Failed to fetch progress report.',
      code: 'INTERNAL_ERROR',
    });
  }
});

module.exports = router;
