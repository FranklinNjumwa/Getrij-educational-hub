const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, requireTeacherOrAdmin } = require('../middleware/auth');
const { requireTier } = require('../middleware/tier');

const router = express.Router();

// All teacher routes require authentication + TEACHER tier minimum
router.use(authenticate, requireTier('TEACHER'));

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

// Fire-and-forget download log helper
const logDownload = (userId, resourceId) => {
  prisma.userDownload
    .create({ data: { userId, resourceId } })
    .catch(() => {});
};

// ─── GET /api/teacher/packs ───────────────────────────────────
router.get('/packs', async (req, res) => {
  try {
    const { grade, subject } = req.query;
    const where = { isActive: true, packType: 'TEACHER_PACK' };

    if (grade || subject) {
      where.gradeSubject = {};
      if (grade) where.gradeSubject.grade = { slug: grade };
      if (subject) where.gradeSubject.subject = { slug: subject };
    }

    const packs = await prisma.resourcePack.findMany({
      where,
      include: {
        gradeSubject: {
          include: {
            grade: { include: { educationLevel: true } },
            subject: true,
          },
        },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ packs });
  } catch (error) {
    console.error('Teacher packs error:', error);
    res.status(500).json({ message: 'Failed to fetch teacher packs.' });
  }
});

// ─── GET /api/teacher/schemes ─────────────────────────────────
router.get('/schemes', async (req, res) => {
  try {
    const { grade, subject, term } = req.query;
    const where = { isActive: true };

    if (grade || subject) {
      where.gradeSubject = {};
      if (grade) where.gradeSubject.grade = { slug: grade };
      if (subject) where.gradeSubject.subject = { slug: subject };
    }
    if (term) where.term = parseInt(term);

    const resources = await prisma.resource.findMany({
      where,
      include: RESOURCE_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ resources });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch schemes.' });
  }
});

// ─── GET /api/teacher/assessments ────────────────────────────
router.get('/assessments', async (req, res) => {
  try {
    const { grade, subject, type, term } = req.query;
    const where = {
      isActive: true,
      resourceType: { in: ['CAT', 'EXAM', 'PAST_PAPER', 'MARKING_SCHEME'] },
    };

    if (type && ['CAT', 'EXAM', 'PAST_PAPER', 'MARKING_SCHEME'].includes(type)) {
      where.resourceType = type;
    }
    if (grade || subject) {
      where.gradeSubject = {};
      if (grade) where.gradeSubject.grade = { slug: grade };
      if (subject) where.gradeSubject.subject = { slug: subject };
    }
    if (term) where.term = parseInt(term);

    const resources = await prisma.resource.findMany({
      where,
      include: RESOURCE_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ resources });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch assessments.' });
  }
});

// ─── POST /api/teacher/download/:resourceId ───────────────────
// Log a download event when teacher accesses a resource
router.post('/download/:resourceId', async (req, res) => {
  try {
    const resource = await prisma.resource.findUnique({
      where: { id: req.params.resourceId },
    });
    if (!resource || !resource.isActive) {
      return res.status(404).json({ message: 'Resource not found.' });
    }
    logDownload(req.user.id, req.params.resourceId);
    res.json({ fileUrl: resource.fileUrl, fileName: resource.fileName });
  } catch (error) {
    res.status(500).json({ message: 'Download failed.' });
  }
});

module.exports = router;
