const express = require('express');
const multer = require('multer');
const { authenticateJWT, requireRole } = require('../middleware/auth');
const { parseFacultyExcel, parseStudentExcel, upsertFaculty, upsertStudents } = require('../services/excelService');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// POST /api/upload/faculty
router.post('/faculty', authenticateJWT, requireRole('ADMIN'), upload.single('file'), async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        const parsed = parseFacultyExcel(req.file.buffer);
        const results = await upsertFaculty(parsed);

        res.status(201).json({
            message: `${results.length} faculty records processed`,
            count: results.length,
            faculty: results.map((r) => ({ id: r.faculty.id, name: r.user.name, username: r.user.username, department: r.faculty.department })),

        });
    } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message });
        next(err);
    }
});

// POST /api/upload/students
router.post('/students', authenticateJWT, requireRole('ADMIN'), upload.single('file'), async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        const parsed = parseStudentExcel(req.file.buffer);
        const results = await upsertStudents(parsed);

        res.status(201).json({
            message: `${results.length} student records processed`,
            count: results.length,
            students: results,
        });
    } catch (err) {
        if (err.status) return res.status(err.status).json({ error: err.message });
        next(err);
    }
});

module.exports = router;
