/**
 * Risk Computation Service
 *
 * Categories and weights:
 * - attendance (questions category='attendance'): Option D = 3pts, C = 2pts, B = 1pt, A = 0pt
 * - backlog (category='backlog'):                 Option D = 3pts, C = 2pts, B = 1pt, A = 0pt
 * - emotional (category='emotional'):             Option D = 4pts, C = 2pts, B = 1pt, A = 0pt
 * - general (category='general'):                 Option D = 2pts, C = 1pt, B = 0pt, A = 0pt
 *
 * Total score → riskLevel:
 *   0–5   → LOW
 *   6–12  → MEDIUM
 *   13+   → HIGH
 */

const OPTION_SCORES = { A: 0, B: 1, C: 2, D: 3 };
const EMOTIONAL_SCORES = { A: 0, B: 1, C: 2, D: 4 };

/**
 * @param {Array<{ question: { category: string }, selectedOption: string }>} responsesWithQuestions
 * @returns {'LOW' | 'MEDIUM' | 'HIGH'}
 */
const computeRiskLevel = (responsesWithQuestions) => {
    let totalScore = 0;

    for (const { question, selectedOption } of responsesWithQuestions) {
        const option = (selectedOption || '').toUpperCase();
        if (question.category === 'emotional') {
            totalScore += EMOTIONAL_SCORES[option] ?? 0;
        } else {
            totalScore += OPTION_SCORES[option] ?? 0;
        }
    }

    if (totalScore <= 5) return 'LOW';
    if (totalScore <= 12) return 'MEDIUM';
    return 'HIGH';
};

/**
 * Returns true if a comment is required for the given response.
 * Rule: emotional or attendance category + option D = comment required.
 */
const isCommentRequired = (category, selectedOption) => {
    return ['emotional', 'attendance'].includes(category) && selectedOption.toUpperCase() === 'D';
};

module.exports = { computeRiskLevel, isCommentRequired };
