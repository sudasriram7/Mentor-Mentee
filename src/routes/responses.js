const express = require('express');
const prisma = require('../config/prisma');
const { authenticateJWT, requireRole } = require('../middleware/auth');
const { checkCycleNotLocked } = require('../middleware/cycleLock');
const { computeRiskLevel, isCommentRequired } = require('../services/riskService');

const router = express.Router();

// POST /api/responses — Submit questionnaire responses for one student (MENTOR)
router.post('/', authenticateJWT, requireRole('MENTOR'), checkCycleNotLocked, async (req, res, next) => {
    try {
        const { studentId, cycleId, responses, mentorNote } = req.body;
        const mentorId = req.user.facultyId;

        if (!studentId || !cycleId || !Array.isArray(responses)) {
            return res.status(400).json({ error: 'studentId, cycleId, and responses[] are required' });
        }
        if (!mentorId) {
            return res.status(403).json({ error: 'Only mentors with faculty records can submit responses' });
        }

        // Verify this mentor is mapped to this student in this cycle
        const mapping = await prisma.mentorMenteeMapping.findFirst({
            where: { mentorId, studentId: parseInt(studentId), reviewCycleId: parseInt(cycleId) },
        });
        if (!mapping) {
            return res.status(403).json({ error: 'You are not assigned to this student in this cycle' });
        }

        // Load all 10 questions
        const allQuestions = await prisma.question.findMany({ orderBy: { id: 'asc' } });
        if (allQuestions.length < 10) {
            return res.status(500).json({ error: 'Questions not seeded. Run POST /api/questions/seed first.' });
        }

        // Validate: all 10 questions must be answered
        if (responses.length !== allQuestions.length) {
            return res.status(400).json({
                error: `All ${allQuestions.length} questions must be answered. Got ${responses.length}.`,
            });
        }

        const questionMap = new Map(allQuestions.map((q) => [q.id, q]));
        const validOptions = ['A', 'B', 'C', 'D'];

        for (const r of responses) {
            if (!r.questionId || !r.selectedOption) {
                return res.status(400).json({ error: 'Each response needs questionId and selectedOption' });
            }
            if (!validOptions.includes(r.selectedOption.toUpperCase())) {
                return res.status(400).json({ error: `Invalid option "${r.selectedOption}" for question ${r.questionId}` });
            }
            const question = questionMap.get(parseInt(r.questionId));
            if (!question) {
                return res.status(400).json({ error: `Question ID ${r.questionId} not found` });
            }
            // Enforce comment for low-rating sensitive questions
            if (isCommentRequired(question.category, r.selectedOption) && !r.comment?.trim()) {
                return res.status(400).json({
                    error: `A comment is required for question "${question.questionText}" when rating is D`,
                });
            }
        }

        // Upsert responses
        for (const r of responses) {
            await prisma.response.upsert({
                where: {
                    mentorId_studentId_questionId_reviewCycleId: {
                        mentorId: mentorId,
                        studentId: parseInt(studentId),
                        questionId: parseInt(r.questionId),
                        reviewCycleId: parseInt(cycleId),
                    },
                },
                update: { selectedOption: r.selectedOption.toUpperCase(), comment: r.comment || null },
                create: {
                    mentorId,
                    studentId: parseInt(studentId),
                    questionId: parseInt(r.questionId),
                    selectedOption: r.selectedOption.toUpperCase(),
                    comment: r.comment || null,
                    reviewCycleId: parseInt(cycleId),
                },
            });
        }

        // Upsert mentor note
        if (mentorNote?.trim()) {
            await prisma.mentorNote.upsert({
                where: { mentorId_studentId: { mentorId, studentId: parseInt(studentId) } },
                update: { noteText: mentorNote.trim() },
                create: { mentorId, studentId: parseInt(studentId), noteText: mentorNote.trim() },
            });
        }

        // Compute risk level
        const responsesWithQuestions = responses.map((r) => ({
            selectedOption: r.selectedOption,
            question: questionMap.get(parseInt(r.questionId)),
        }));
        const riskLevel = computeRiskLevel(responsesWithQuestions);

        // Upsert review summary with risk level (placeholder text — AI will fill summaryText)
        await prisma.reviewSummary.upsert({
            where: {
                mentorId_studentId_reviewCycleId: {
                    mentorId,
                    studentId: parseInt(studentId),
                    reviewCycleId: parseInt(cycleId),
                },
            },
            update: { riskLevel },
            create: {
                mentorId,
                studentId: parseInt(studentId),
                reviewCycleId: parseInt(cycleId),
                summaryText: '',
                riskLevel,
            },
        });

        res.status(201).json({
            message: 'Responses submitted successfully',
            riskLevel,
            studentId: parseInt(studentId),
            cycleId: parseInt(cycleId),
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/responses — Get responses
router.get('/', authenticateJWT, async (req, res, next) => {
    try {
        const { studentId, cycleId, mentorId } = req.query;
        const where = {};
        if (studentId) where.studentId = parseInt(studentId);
        if (cycleId) where.reviewCycleId = parseInt(cycleId);

        if (req.user.role === 'MENTOR') {
            where.mentorId = req.user.facultyId;
        } else if (mentorId) {
            where.mentorId = parseInt(mentorId);
        }

        const responses = await prisma.response.findMany({
            where,
            include: { question: true, student: true },
            orderBy: { submittedAt: 'desc' },
        });
        res.json(responses);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
