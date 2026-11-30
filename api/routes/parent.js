'use strict';

const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate } = require('../middleware/auth');
const { requireTier } = require('../middleware/tier');
const { calculateProgress, getThirtyDaysAgo } = require('../services/progress');

const router = express.Router();

// ─── Role guard: PARENT only ──────────────────────────────────
const requireParent = (req, res, next) => {
  if (req.user.role !== 'PARENT') {
    return res.status(403).json({
      message: 'Access denied. This section is for parents only.',
      code: 'ROLE_INSUFFICIENT',
    });
  }
  next();
};

// ─── Notification helper ──────────────────────────────────────
// TODO: Replace with real email service (e.g. SendGrid/Resend) when configured.
// Should send within 60 seconds of linkage (Requirement 9.4).
const sendStudentLinkNotification = (studentEmail, parentName) => {
  console.log(
    `[TODO] Send notification email to ${studentEmail}: ` +
      `Your account has been linked to parent "${parentName}". ` +
      `If this was not you, please contact support.`
  );
};

// ─── Shared resource include helper ──────────────────────────
const RESOURCE_INCLUDE = {
  gradeSubject: {
    include: {
      grade: { include: { educationLevel: true } },
      subject: true,
    },
  },
  strand: true,
  subStrand: true,
};

// ════════════════════════════════════════════════════════════════
// GET /api/parent/students
// Returns all students linked to the authenticated parent.
// Requirements: 9.1, 9.8
// ════════════════════════════════════════════════════════════════
router.get('/students', authenticate, requireParent, async (req, res) => {
  try {
    const links = await prisma.parentStudentLink.findMany({
      where: { parentId: req.user.id },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            academyTier: true,
            academyTierExpiresAt: true,
            createdAt: true,
          },
        },
      },
      orderBy: { linkedAt: 'desc' },
    });

    const students = links.map((link) => ({
      linkId: link.id,
      linkedAt: link.linkedAt,
      ...link.student,
    }));

    res.json({ students });
  } catch (error) {
    console.error('Get parent students error:', error);
    res.status(500).json({ message: 'Failed to fetch linked students.' });
  }
});

// ════════════════════════════════════════════════════════════════
// POST /api/parent/students/link
// Body: { studentEmail: string }
// Links a student account to the authenticated parent.
// Enforces max 5 links per parent (Requirement 9.2).
// Sends notification email to student within 60 s (Requirement 9.4).
// Requirements: 9.1, 9.2, 9.3, 9.4
// ════════════════════════════════════════════════════════════════
router.post('/students/link', authenticate, requireParent, async (req, res) => {
  try {
    const { studentEmail } = req.body;

    if (!studentEmail || typeof studentEmail !== 'string' || !studentEmail.trim()) {
      return res.status(400).json({
        message: 'studentEmail is required.',
        code: 'VALIDATION_ERROR',
        field: 'studentEmail',
      });
    }

    const email = studentEmail.trim().toLowerCase();

    // 1. Verify the email belongs to a registered STUDENT
    const student = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!student || student.role !== 'STUDENT') {
      return res.status(404).json({
        message: 'No student account found with that email address.',
        code: 'STUDENT_NOT_FOUND',
        field: 'studentEmail',
      });
    }

    // 2. Prevent a parent from linking to themselves
    if (student.id === req.user.id) {
      return res.status(400).json({
        message: 'You cannot link your own account.',
        code: 'SELF_LINK_NOT_ALLOWED',
        field: 'studentEmail',
      });
    }

    // 3. Enforce max 5 linked students per parent (Requirement 9.2)
    const existingLinkCount = await prisma.parentStudentLink.count({
      where: { parentId: req.user.id },
    });

    if (existingLinkCount >= 5) {
      return res.status(422).json({
        message: 'You have reached the maximum of 5 linked student accounts.',
        code: 'LINK_LIMIT_REACHED',
      });
    }

    // 4. Check if the link already exists
    const existingLink = await prisma.parentStudentLink.findUnique({
      where: {
        parentId_studentId: {
          parentId: req.user.id,
          studentId: student.id,
        },
      },
    });

    if (existingLink) {
      return res.status(409).json({
        message: 'This student account is already linked to your profile.',
        code: 'ALREADY_LINKED',
        field: 'studentEmail',
      });
    }

    // 5. Create the link
    const link = await prisma.parentStudentLink.create({
      data: {
        parentId: req.user.id,
        studentId: student.id,
      },
    });

    // 6. Fire-and-forget notification to the student (Requirement 9.4)
    setImmediate(() => {
      sendStudentLinkNotification(student.email, req.user.name);
    });

    res.status(201).json({
      message: `Successfully linked to ${student.name}'s account.`,
      link: {
        id: link.id,
        linkedAt: link.linkedAt,
        student: {
          id: student.id,
          name: student.name,
          email: student.email,
        },
      },
    });
  } catch (error) {
    console.error('Link student error:', error);

    // Prisma unique constraint fallback (should be caught above, but kept for safety)
    if (error.code === 'P2002') {
      return res.status(409).json({
        message: 'This student account is already linked to your profile.',
        code: 'ALREADY_LINKED',
      });
    }

    res.status(500).json({ message: 'Failed to link student account.' });
  }
});

// ════════════════════════════════════════════════════════════════
// GET /api/parent/students/:studentId/progress
// Returns calculateProgress results + download history for a
// linked student over the last 30 calendar days.
// Requirements: 9.5
// ════════════════════════════════════════════════════════════════
router.get('/students/:studentId/progress', authenticate, requireParent, async (req, res) => {
  try {
    const { studentId } = req.params;

    // 1. Verify the student is actually linked to this parent
    const link = await prisma.parentStudentLink.findUnique({
      where: {
        parentId_studentId: {
          parentId: req.user.id,
          studentId,
        },
      },
    });

    if (!link) {
      return res.status(403).json({
        message: 'You do not have access to this student\'s progress.',
        code: 'NOT_LINKED',
      });
    }

    const thirtyDaysAgo = getThirtyDaysAgo();

    // 2. Fetch quiz attempts and download history in parallel
    const [attempts, downloads] = await Promise.all([
      prisma.quizAttempt.findMany({
        where: {
          userId: studentId,
          completedAt: { gte: thirtyDaysAgo },
        },
        include: {
          quiz: {
            include: {
              gradeSubject: { include: { subject: true } },
            },
          },
        },
        orderBy: { completedAt: 'desc' },
      }),
      prisma.userDownload.findMany({
        where: {
          userId: studentId,
          downloadedAt: { gte: thirtyDaysAgo },
        },
        include: {
          resource: {
            include: {
              gradeSubject: { include: { grade: true, subject: true } },
            },
          },
        },
        orderBy: { downloadedAt: 'desc' },
      }),
    ]);

    // 3. Calculate per-subject progress percentages
    const progress = calculateProgress(attempts);

    res.json({
      studentId,
      periodDays: 30,
      progress,
      quizAttempts: attempts.map((a) => ({
        id: a.id,
        quizTitle: a.quiz?.title || 'Unknown Quiz',
        completedAt: a.completedAt,
        score: a.score,
        totalQ: a.totalQ,
        percentage: a.totalQ > 0 ? Math.round((a.score / a.totalQ) * 100) : 0,
      })),
      downloadHistory: downloads.map((d) => ({
        id: d.id,
        resourceTitle: d.resource?.title || 'Unknown Resource',
        resourceType: d.resource?.resourceType || null,
        subject: d.resource?.gradeSubject?.subject?.name || null,
        grade: d.resource?.gradeSubject?.grade?.name || null,
        downloadedAt: d.downloadedAt,
      })),
    });
  } catch (error) {
    console.error('Get student progress error:', error);
    res.status(500).json({ message: 'Failed to fetch student progress.' });
  }
});

// ════════════════════════════════════════════════════════════════
// GET /api/parent/resources
// Returns home-learning resources filtered by grade/subject,
// gated by the parent's active academy tier.
// Requirements: 9.6, 9.7
// ════════════════════════════════════════════════════════════════
router.get('/resources', authenticate, requireParent, async (req, res) => {
  try {
    const {
      grade,
      subject,
      page = 1,
      limit = 12,
    } = req.query;

    // Determine which resources the parent's tier allows
    const { academyTier, academyTierExpiresAt } = req.user;
    const now = new Date();
    const isExpired =
      academyTierExpiresAt !== null &&
      academyTierExpiresAt !== undefined &&
      new Date(academyTierExpiresAt) < now;

    const effectiveTier = isExpired ? 'FREE' : academyTier;

    const TIER_RANK = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 };
    const tierRank = TIER_RANK[effectiveTier] ?? 0;

    // Build base resource filter
    const where = { isActive: true };

    if (grade || subject) {
      where.gradeSubject = {};
      if (grade) where.gradeSubject.grade = { slug: grade };
      if (subject) where.gradeSubject.subject = { slug: subject };
    }

    // Tier gating: FREE users only see isFree resources;
    // higher tiers unlock progressively more content.
    if (tierRank === 0) {
      // FREE — only explicitly free resources
      where.isFree = true;
    } else if (tierRank === 1) {
      // BASIC — free resources + revision papers, notes, markings schemes
      where.OR = [
        { isFree: true },
        { resourceType: { in: ['NOTES', 'REVISION', 'PAST_PAPER', 'MARKING_SCHEME'] } },
      ];
    }
    // TEACHER / PREMIUM — all resources (no extra filter)

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [resources, total] = await Promise.all([
      prisma.resource.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: RESOURCE_INCLUDE,
      }),
      prisma.resource.count({ where }),
    ]);

    // Annotate each resource with the tier required to access it
    const annotated = resources.map((r) => ({
      ...r,
      accessStatus: r.isFree ? 'FREE' : (effectiveTier === 'FREE' ? 'UPGRADE_REQUIRED' : 'ACCESSIBLE'),
    }));

    res.json({
      resources: annotated,
      currentTier: effectiveTier,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error('Parent resources error:', error);
    res.status(500).json({ message: 'Failed to fetch resources.' });
  }
});

module.exports = router;
