const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

/**
 * Verifies the Bearer JWT and attaches req.user = { id, email, role, facultyId }
 */
const authenticateJWT = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        // Attach fresh user data
        const user = await prisma.user.findUnique({ where: { id: payload.userId }, include: { faculty: true } });
        if (!user) return res.status(401).json({ error: 'User not found' });
        req.user = {
            id: user.id,
            username: user.username,
            role: user.role,
            name: user.name,
            facultyId: user.faculty?.id || null,
        };

        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
};

/**
 * Restricts route to specified roles.
 * Usage: requireRole('ADMIN') or requireRole('ADMIN', 'MENTOR')
 */
const requireRole = (...roles) => (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!roles.includes(req.user.role)) {
        return res.status(403).json({ error: `Access denied. Required role: ${roles.join(' or ')}` });
    }
    next();
};

module.exports = { authenticateJWT, requireRole };
