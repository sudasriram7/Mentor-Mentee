const express = require('express');
const prisma = require('../config/prisma');
const { authenticateJWT, requireRole } = require('../middleware/auth');
const { generateReviewSummary, generateInterventions } = require('../services/aiService');

const router = express.Router();

// POST /api/ai/summary — Generate AI review summary
router.post('/summary', authenticateJWT, requireRole('MENTOR', 'ADMIN'), async (req, res, next) => {
    try {
        const { studentId, cycleId } = req.body;
        if (!studentId || !cycleId) {
            return res.status(400).json({ error: 'studentId and cycleId are required' });
        }

        const mentorId = req.user.role === 'ADMIN'
            ? req.body.mentorId
            : req.user.facultyId;

        if (!mentorId) return res.status(400).json({ error: 'mentorId required for ADMIN' });

        const result = await generateReviewSummary({ mentorId, studentId, cycleId });
        res.json(result);
    } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message });
        next(err);
    }
});

// POST /api/ai/interventions — Generate AI intervention suggestions
router.post('/interventions', authenticateJWT, requireRole('MENTOR', 'ADMIN'), async (req, res, next) => {
    try {
        const { studentId, cycleId } = req.body;
        if (!studentId || !cycleId) {
            return res.status(400).json({ error: 'studentId and cycleId are required' });
        }

        const mentorId = req.user.role === 'ADMIN'
            ? req.body.mentorId
            : req.user.facultyId;

        if (!mentorId) return res.status(400).json({ error: 'mentorId required for ADMIN' });

        const result = await generateInterventions({ mentorId, studentId, cycleId });
        res.json(result);
    } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message });
        next(err);
    }
});

// GET /api/ai/summaries — List all review summaries with filters
router.get('/summaries', authenticateJWT, async (req, res, next) => {
    try {
        const { cycleId, mentorId, studentId, riskLevel } = req.query;
        const where = {};

        if (cycleId) where.reviewCycleId = parseInt(cycleId);
        if (riskLevel) where.riskLevel = riskLevel.toUpperCase();
        if (studentId) where.studentId = parseInt(studentId);

        if (req.user.role === 'MENTOR') {
            where.mentorId = req.user.facultyId;
        } else if (mentorId) {
            where.mentorId = parseInt(mentorId);
        }

        const summaries = await prisma.reviewSummary.findMany({
            where,
            include: { student: true, mentor: { include: { user: { select: { name: true } } } } },
            orderBy: { generatedAt: 'desc' },
        });
        res.json(summaries);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
