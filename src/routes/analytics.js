const express = require('express');
const prisma = require('../config/prisma');
const { authenticateJWT, requireRole } = require('../middleware/auth');

const router = express.Router();

// Helper: build student filter
const buildStudentFilter = (branch, year) => {
    const filter = {};
    if (branch) filter.branch = branch.toUpperCase();
    if (year) filter.year = parseInt(year);
    return filter;
};

// GET /api/analytics/overview
router.get('/overview', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const [totalStudents, totalFaculty, totalCycles, riskCounts] = await Promise.all([
            prisma.student.count(),
            prisma.faculty.count(),
            prisma.reviewCycle.count(),
            prisma.reviewSummary.groupBy({ by: ['riskLevel'], _count: { riskLevel: true } }),
        ]);

        const riskDistribution = { LOW: 0, MEDIUM: 0, HIGH: 0 };
        for (const r of riskCounts) {
            riskDistribution[r.riskLevel] = r._count.riskLevel;
        }

        res.json({ totalStudents, totalFaculty, totalCycles, riskDistribution });
    } catch (err) {
        next(err);
    }
});

// GET /api/analytics/attendance
router.get('/attendance', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { branch, year, cycleId } = req.query;

        // Get attendance-category questions
        const attQs = await prisma.question.findMany({ where: { category: 'attendance' }, select: { id: true } });
        const attQIds = attQs.map((q) => q.id);

        const responses = await prisma.response.findMany({
            where: {
                questionId: { in: attQIds },
                ...(cycleId && { reviewCycleId: parseInt(cycleId) }),
                student: buildStudentFilter(branch, year),
            },
            include: { student: { select: { branch: true, year: true, name: true, rollNumber: true } } },
        });

        // Compute score per student: A=3, B=2, C=1, D=0
        const scoreMap = { A: 3, B: 2, C: 1, D: 0 };
        const studentScores = {};
        for (const r of responses) {
            const key = r.studentId;
            if (!studentScores[key]) {
                studentScores[key] = { student: r.student, total: 0, count: 0 };
            }
            studentScores[key].total += scoreMap[r.selectedOption] ?? 0;
            studentScores[key].count += 1;
        }

        const result = Object.values(studentScores).map((s) => ({
            student: s.student,
            avgAttendanceScore: s.count > 0 ? +(s.total / s.count).toFixed(2) : 0,
            maxScore: 3,
        }));

        res.json(result);
    } catch (err) {
        next(err);
    }
});

// GET /api/analytics/backlogs
router.get('/backlogs', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { branch, year, cycleId } = req.query;

        const backlogQs = await prisma.question.findMany({ where: { category: 'backlog' }, select: { id: true } });
        const qIds = backlogQs.map((q) => q.id);

        const responses = await prisma.response.findMany({
            where: {
                questionId: { in: qIds },
                ...(cycleId && { reviewCycleId: parseInt(cycleId) }),
                student: buildStudentFilter(branch, year),
            },
            select: { selectedOption: true, studentId: true, student: { select: { branch: true, year: true } } },
        });

        // Distribution of backlog severity
        const distribution = { A: 0, B: 0, C: 0, D: 0 };
        const optionLabels = {
            A: 'No backlogs',
            B: '1-2 backlogs',
            C: '3-4 backlogs',
            D: 'More than 4 backlogs',
        };

        for (const r of responses) {
            if (r.selectedOption in distribution) distribution[r.selectedOption]++;
        }

        res.json({
            distribution,
            labels: optionLabels,
            total: responses.length,
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/analytics/counseling
router.get('/counseling', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { branch, year, cycleId } = req.query;

        const emotionalQs = await prisma.question.findMany({ where: { category: 'emotional' }, select: { id: true } });
        const qIds = emotionalQs.map((q) => q.id);

        // Students who answered D on at least one emotional question = counseling needed
        const responses = await prisma.response.findMany({
            where: {
                questionId: { in: qIds },
                selectedOption: 'D',
                ...(cycleId && { reviewCycleId: parseInt(cycleId) }),
                student: buildStudentFilter(branch, year),
            },
            include: { student: true },
            distinct: ['studentId'],
        });

        res.json({
            studentsNeedingCounseling: responses.length,
            students: responses.map((r) => r.student),
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/analytics/risk
router.get('/risk', authenticateJWT, requireRole('ADMIN'), async (req, res, next) => {
    try {
        const { branch, year, cycleId, mentorId } = req.query;

        const where = {};
        if (cycleId) where.reviewCycleId = parseInt(cycleId);
        if (mentorId) where.mentorId = parseInt(mentorId);
        if (branch || year) where.student = buildStudentFilter(branch, year);

        const summaries = await prisma.reviewSummary.findMany({
            where,
            include: {
                student: { select: { name: true, rollNumber: true, branch: true, year: true } },
                mentor: { include: { user: { select: { name: true } } } },
            },
            orderBy: { riskLevel: 'desc' },
        });

        const distribution = { LOW: 0, MEDIUM: 0, HIGH: 0 };
        for (const s of summaries) {
            if (s.riskLevel in distribution) distribution[s.riskLevel]++;
        }

        res.json({ distribution, summaries });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
