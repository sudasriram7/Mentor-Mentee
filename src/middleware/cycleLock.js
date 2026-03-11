const prisma = require('../config/prisma');

/**
 * Middleware: checks that the review cycle referenced in req.body.cycleId (or req.params.cycleId)
 * is not locked. Call AFTER authenticateJWT.
 */
const checkCycleNotLocked = async (req, res, next) => {
    const cycleId = parseInt(req.body.cycleId || req.params.cycleId);
    if (!cycleId) return res.status(400).json({ error: 'cycleId is required' });

    try {
        const cycle = await prisma.reviewCycle.findUnique({ where: { id: cycleId } });
        if (!cycle) return res.status(404).json({ error: 'Review cycle not found' });
        if (cycle.isLocked) {
            return res.status(423).json({ error: 'This review cycle is locked. Submissions are no longer accepted.' });
        }

        const now = new Date();
        if (now > new Date(cycle.endDate)) {
            return res.status(423).json({ error: 'Submission deadline has passed for this review cycle.' });
        }

        req.reviewCycle = cycle;
        next();
    } catch (err) {
        next(err);
    }
};

module.exports = { checkCycleNotLocked };
