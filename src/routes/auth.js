const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

const router = express.Router();

// POST /api/auth/login
// Body: { username, password }
//   username = Faculty ID (e.g. VNR001) for mentors, 'admin' for admin
router.post('/login', async (req, res, next) => {
    try {
        const { username, identifier, password } = req.body;
        const login = (username || identifier || '').trim();

        if (!login || !password) {
            return res.status(400).json({ error: 'Faculty ID and password are required' });
        }

        // Look up user directly by username
        const user = await prisma.user.findUnique({ where: { username: login } });
        if (!user) return res.status(401).json({ error: 'Invalid credentials' });

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

        const token = jwt.sign(
            { userId: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            token,
            user: { id: user.id, name: user.name, username: user.username, role: user.role },
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
