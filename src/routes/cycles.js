const express = require('express');
const prisma = require('../config/prisma');
const { authenticateJWT, requireRole } = require('../middleware/auth');

const router = express.Router();

// POST /api/cycles — Create review cycle (ADMIN)
router.post('/', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { academicYear, reviewType, startDate, endDate } = req.body;
        if (!academicYear || !reviewType || !startDate || !endDate) {
            return res.status(400).json({ error: 'academicYear, reviewType, startDate, and endDate are required' });
        }
        const cycle = await prisma.reviewCycle.create({
            data: {
                academicYear,
                reviewType,
                startDate: new Date(startDate),
                endDate: new Date(endDate),
            },
        });
        res.status(201).json(cycle);
    } catch (err) {
        next(err);
    }
});

// GET /api/cycles — List all cycles
router.get('/', authenticateJWT, async (req, res, next) => {
    try {
        const cycles = await prisma.reviewCycle.findMany({ orderBy: { createdAt: 'desc' } });
        res.json(cycles);
    } catch (err) {
        next(err);
    }
});

// GET /api/cycles/:id
router.get('/:id', authenticateJWT, async (req, res, next) => {
    try {
        const cycle = await prisma.reviewCycle.findUnique({ where: { id: parseInt(req.params.id) } });
        if (!cycle) return res.status(404).json({ error: 'Cycle not found' });
        res.json(cycle);
    } catch (err) {
        next(err);
    }
});

// PUT /api/cycles/:id — Update cycle (ADMIN)
router.put('/:id', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { academicYear, reviewType, startDate, endDate } = req.body;
        const cycle = await prisma.reviewCycle.update({
            where: { id: parseInt(req.params.id) },
            data: {
                ...(academicYear && { academicYear }),
                ...(reviewType && { reviewType }),
                ...(startDate && { startDate: new Date(startDate) }),
                ...(endDate && { endDate: new Date(endDate) }),
            },
        });
        res.json(cycle);
    } catch (err) {
        next(err);
    }
});

// PUT /api/cycles/:id/lock — Lock/unlock cycle (ADMIN)
router.put('/:id/lock', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { isLocked } = req.body;
        const cycle = await prisma.reviewCycle.update({
            where: { id: parseInt(req.params.id) },
            data: { isLocked: isLocked !== undefined ? Boolean(isLocked) : true },
        });
        res.json({ message: `Cycle ${cycle.isLocked ? 'locked' : 'unlocked'} successfully`, cycle });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
