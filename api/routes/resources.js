const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, requireTeacherOrAdmin } = require('../middleware/auth');
 
const router = express.Router();
 
// ─── Get All Resources (with filters) ────────────────────────
router.get('/', async (req, res) => {
  try {
    const {
      level, grade, subject, type,
      search, page = 1, limit = 12,
      sortBy = 'createdAt', order = 'desc'
    } = req.query;
 
    const where = { isActive: true };
 
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
 
    if (type) where.resourceType = type;
 
    if (grade || subject || level) {
      where.gradeSubject = {};
      if (grade) where.gradeSubject.grade = { slug: grade };
      if (subject) where.gradeSubject.subject = { slug: subject };
      if (level) where.gradeSubject.grade = {
        ...where.gradeSubject.grade,
        educationLevel: { slug: level }
      };
    }
 
    const skip = (parseInt(page) - 1) * parseInt(limit);
 
    const [resources, total] = await Promise.all([
      prisma.resource.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { [sortBy]: order },
        include: {
          gradeSubject: {
            include: {
              grade: { include: { educationLevel: true } },
              subject: true,
            }
          }
        }
      }),
      prisma.resource.count({ where })
    ]);
 
    res.json({
      resources,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get resources error:', error);
    res.status(500).json({ message: 'Failed to fetch resources.' });
  }
});
 
// ─── Get Single Resource ──────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const resource = await prisma.resource.findUnique({
      where: { id: req.params.id },
      include: {
        gradeSubject: {
          include: {
            grade: { include: { educationLevel: true } },
            subject: true,
          }
        }
      }
    });
 
    if (!resource || !resource.isActive) {
      return res.status(404).json({ message: 'Resource not found.' });
    }

    const related = await prisma.resource.findMany({
      where: {
        isActive: true,
        id: { not: resource.id },
        gradeSubjectId: resource.gradeSubjectId,
      },
      take: 6,
      include: {
        gradeSubject: {
          include: {
            grade: { include: { educationLevel: true } },
            subject: true,
          }
        }
      }
    });
 
    res.json({ resource, related });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch resource.' });
  }
});
 
// ─── Create Resource (Admin/Teacher only) ────────────────────
router.post('/', authenticate, requireTeacherOrAdmin, async (req, res) => {
  try {
    const {
      title, description, resourceType,
      gradeSubjectId, fileUrl, thumbnailUrl,
      priceKes, isFree, year, term
    } = req.body;
 
    if (!title || !resourceType || !gradeSubjectId) {
      return res.status(400).json({ message: 'Title, type and grade/subject are required.' });
    }
 
    const resource = await prisma.resource.create({
      data: {
        title,
        description,
        resourceType,
        gradeSubjectId,
        fileUrl,
        thumbnailUrl,
        priceKes: parseFloat(priceKes) || 0,
        isFree: isFree || false,
        year: year ? parseInt(year) : null,
        term: term ? parseInt(term) : null,
        createdById: req.user.id,
      }
    });
 
    res.status(201).json({ message: 'Resource created successfully!', resource });
  } catch (error) {
    console.error('Create resource error:', error);
    res.status(500).json({ message: 'Failed to create resource.' });
  }
});
 
// ─── Update Resource ──────────────────────────────────────────
router.put('/:id', authenticate, requireTeacherOrAdmin, async (req, res) => {
  try {
    const {
      title, description, resourceType,
      fileUrl, thumbnailUrl, priceKes,
      isFree, isActive, year, term
    } = req.body;
 
    const resource = await prisma.resource.update({
      where: { id: req.params.id },
      data: {
        title, description, resourceType,
        fileUrl, thumbnailUrl,
        priceKes: priceKes ? parseFloat(priceKes) : undefined,
        isFree, isActive,
        year: year ? parseInt(year) : undefined,
        term: term ? parseInt(term) : undefined,
      }
    });
 
    res.json({ message: 'Resource updated successfully!', resource });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update resource.' });
  }
});
 
// ─── Delete Resource ──────────────────────────────────────────
router.delete('/:id', authenticate, requireTeacherOrAdmin, async (req, res) => {
  try {
    await prisma.resource.update({
      where: { id: req.params.id },
      data: { isActive: false }
    });
    res.json({ message: 'Resource deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete resource.' });
  }
});
 
// ─── Get Education Levels ─────────────────────────────────────
router.get('/meta/levels', async (req, res) => {
  try {
    const levels = await prisma.educationLevel.findMany({
      include: { grades: true }
    });
    res.json({ levels });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch levels.' });
  }
});
 
// ─── Get Subjects ─────────────────────────────────────────────
router.get('/meta/subjects', async (req, res) => {
  try {
    const subjects = await prisma.subject.findMany();
    res.json({ subjects });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch subjects.' });
  }
});
 
module.exports = router;