const express = require('express');
const prisma = require('../config/prisma');
const { authenticateJWT, requireRole } = require('../middleware/auth');
const { runAllocation, reassignStudent } = require('../services/allocationService');

const router = express.Router();

// POST /api/allocate — Run allocation for a cycle (ADMIN)
router.post('/allocate', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { cycleId } = req.body;
        if (!cycleId) return res.status(400).json({ error: 'cycleId is required' });
        const result = await runAllocation(parseInt(cycleId));
        res.status(201).json(result);
    } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message });
        next(err);
    }
});

// GET /api/allocations — List allocations
router.get('/', authenticateJWT, async (req, res, next) => {
    try {
        const { cycleId, mentorId } = req.query;
        const where = {};
        if (cycleId) where.reviewCycleId = parseInt(cycleId);

        // If MENTOR role, restrict to their own allocations
        if (req.user.role === 'MENTOR') {
            where.mentorId = req.user.facultyId;
        } else if (mentorId) {
            where.mentorId = parseInt(mentorId);
        }

        const allocations = await prisma.mentorMenteeMapping.findMany({
            where,
            include: {
                mentor: { include: { user: { select: { name: true, username: true } } } },
                student: true,
                reviewCycle: true,
            },
            orderBy: { id: 'asc' },
        });
        res.json(allocations);
    } catch (err) {
        next(err);
    }
});

// PUT /api/allocations/:id/reassign — Reassign student (ADMIN)
router.put('/:id/reassign', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { newMentorId } = req.body;
        if (!newMentorId) return res.status(400).json({ error: 'newMentorId is required' });
        const result = await reassignStudent(parseInt(req.params.id), parseInt(newMentorId));
        res.json({ message: 'Reassignment successful', mapping: result });
    } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message });
        next(err);
    }
});

module.exports = router;
