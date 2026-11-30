const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, requireTeacherOrAdmin } = require('../middleware/auth');

const router = express.Router();

// ─── Get All Quizzes (public, filtered) ──────────────────────
router.get('/', async (req, res) => {
  try {
    const { level, grade, subject, page = 1, limit = 12 } = req.query;
    const where = { isActive: true };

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
    const [quizzes, total] = await Promise.all([
      prisma.quiz.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          gradeSubject: {
            include: {
              grade: { include: { educationLevel: true } },
              subject: true,
            }
          },
          createdBy: { select: { name: true } },
          _count: { select: { questions: true, attempts: true } }
        }
      }),
      prisma.quiz.count({ where })
    ]);

    res.json({ quizzes, pagination: { total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) } });
  } catch (error) {
    console.error('Get quizzes error:', error);
    res.status(500).json({ message: 'Failed to fetch quizzes.' });
  }
});

// ─── Get Single Quiz (with questions) ────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id: req.params.id },
      include: {
        questions: { orderBy: { order: 'asc' } },
        gradeSubject: {
          include: {
            grade: { include: { educationLevel: true } },
            subject: true,
          }
        },
        createdBy: { select: { name: true } },
        _count: { select: { attempts: true } }
      }
    });

    if (!quiz || !quiz.isActive) {
      return res.status(404).json({ message: 'Quiz not found.' });
    }

    // Strip correct answers before sending to student
    const sanitized = {
      ...quiz,
      questions: quiz.questions.map(q => ({
        id: q.id, text: q.text,
        optionA: q.optionA, optionB: q.optionB,
        optionC: q.optionC, optionD: q.optionD,
        order: q.order
        // correctOption and explanation excluded intentionally
      }))
    };

    res.json({ quiz: sanitized });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch quiz.' });
  }
});

// ─── Create Quiz (Teacher/Admin) ──────────────────────────────
router.post('/', authenticate, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { title, description, gradeSubjectId, durationMins, questions } = req.body;

    if (!title || !gradeSubjectId || !questions?.length) {
      return res.status(400).json({ message: 'Title, grade/subject and at least one question are required.' });
    }

    const quiz = await prisma.quiz.create({
      data: {
        title,
        description,
        gradeSubjectId,
        durationMins: durationMins || 30,
        createdById: req.user.id,
        questions: {
          create: questions.map((q, i) => ({
            text: q.text,
            optionA: q.optionA,
            optionB: q.optionB,
            optionC: q.optionC,
            optionD: q.optionD,
            correctOption: q.correctOption,
            explanation: q.explanation || null,
            order: i,
          }))
        }
      },
      include: { questions: true, _count: { select: { questions: true } } }
    });

    res.status(201).json({ message: 'Quiz created successfully!', quiz });
  } catch (error) {
    console.error('Create quiz error:', error);
    res.status(500).json({ message: 'Failed to create quiz.' });
  }
});

// ─── Update Quiz ──────────────────────────────────────────────
router.put('/:id', authenticate, requireTeacherOrAdmin, async (req, res) => {
  try {
    const { title, description, durationMins, isActive } = req.body;
    const quiz = await prisma.quiz.findUnique({ where: { id: req.params.id } });

    if (!quiz) return res.status(404).json({ message: 'Quiz not found.' });

    // Teachers can only edit their own quizzes; admins can edit any
    if (req.user.role === 'TEACHER' && quiz.createdById !== req.user.id) {
      return res.status(403).json({ message: 'You can only edit your own quizzes.' });
    }

    const updated = await prisma.quiz.update({
      where: { id: req.params.id },
      data: { title, description, durationMins, isActive }
    });

    res.json({ message: 'Quiz updated successfully!', quiz: updated });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update quiz.' });
  }
});

// ─── Delete Quiz ──────────────────────────────────────────────
router.delete('/:id', authenticate, requireTeacherOrAdmin, async (req, res) => {
  try {
    const quiz = await prisma.quiz.findUnique({ where: { id: req.params.id } });
    if (!quiz) return res.status(404).json({ message: 'Quiz not found.' });

    if (req.user.role === 'TEACHER' && quiz.createdById !== req.user.id) {
      return res.status(403).json({ message: 'You can only delete your own quizzes.' });
    }

    await prisma.quiz.update({ where: { id: req.params.id }, data: { isActive: false } });
    res.json({ message: 'Quiz deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete quiz.' });
  }
});

// ─── Submit Quiz Attempt ──────────────────────────────────────
router.post('/:id/attempt', authenticate, async (req, res) => {
  try {
    const { answers } = req.body; // { questionId: "A"|"B"|"C"|"D" }

    const quiz = await prisma.quiz.findUnique({
      where: { id: req.params.id },
      include: { questions: true }
    });

    if (!quiz || !quiz.isActive) {
      return res.status(404).json({ message: 'Quiz not found.' });
    }

    // Calculate score
    let score = 0;
    const results = quiz.questions.map(q => {
      const selected = answers[q.id];
      const correct = selected === q.correctOption;
      if (correct) score++;
      return {
        questionId: q.id,
        text: q.text,
        selected,
        correct: q.correctOption,
        isCorrect: correct,
        explanation: q.explanation
      };
    });

    const attempt = await prisma.quizAttempt.create({
      data: {
        quizId: quiz.id,
        userId: req.user.id,
        score,
        totalQ: quiz.questions.length,
        answers,
      }
    });

    res.json({
      message: 'Quiz submitted!',
      score,
      totalQ: quiz.questions.length,
      percentage: Math.round((score / quiz.questions.length) * 100),
      results,
      attemptId: attempt.id,
    });
  } catch (error) {
    console.error('Submit quiz error:', error);
    res.status(500).json({ message: 'Failed to submit quiz.' });
  }
});

// ─── Get User's Quiz Attempts ─────────────────────────────────
router.get('/my/attempts', authenticate, async (req, res) => {
  try {
    const attempts = await prisma.quizAttempt.findMany({
      where: { userId: req.user.id },
      include: { quiz: { select: { title: true, gradeSubject: { include: { subject: true } } } } },
      orderBy: { completedAt: 'desc' }
    });
    res.json({ attempts });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch attempts.' });
  }
});

module.exports = router;
