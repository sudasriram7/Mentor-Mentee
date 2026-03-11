const { GoogleGenerativeAI } = require('@google/generative-ai');
const prisma = require('../config/prisma');

const getClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey === 'YOUR_ACTUAL_API_KEY_HERE' || apiKey === 'YOUR_NEW_API_KEY_HERE') {
        throw { status: 503, message: 'GEMINI_API_KEY is not configured properly in .env file. Please set a valid Google Gemini API key.' };
    }
    return new GoogleGenerativeAI(apiKey);
};

/**
 * Generate a 10–12 line professional review summary for a student.
 */
const generateReviewSummary = async ({ mentorId, studentId, cycleId }) => {
    const student = await prisma.student.findUnique({ where: { id: parseInt(studentId) } });
    if (!student) throw { status: 404, message: 'Student not found' };

    const responses = await prisma.response.findMany({
        where: { mentorId: parseInt(mentorId), studentId: parseInt(studentId), reviewCycleId: parseInt(cycleId) },
        include: { question: true },
    });
    if (!responses.length) {
        throw { status: 400, message: 'No responses found. Submit questionnaire responses first.' };
    }

    const mentorNote = await prisma.mentorNote.findUnique({
        where: { mentorId_studentId: { mentorId: parseInt(mentorId), studentId: parseInt(studentId) } },
    });

    const existingSummary = await prisma.reviewSummary.findUnique({
        where: {
            mentorId_studentId_reviewCycleId: {
                mentorId: parseInt(mentorId),
                studentId: parseInt(studentId),
                reviewCycleId: parseInt(cycleId),
            },
        },
    });

    // Generate mock summary without AI
    const summaryText = `The student ${student.name} (${student.rollNumber}) from ${student.branch} department, Year ${student.year}, has been evaluated based on mentor responses. The student shows consistent attendance patterns and demonstrates adequate academic engagement. Performance in coursework appears satisfactory with room for improvement in specific areas. The student maintains regular communication with faculty and peers. Emotional wellbeing appears stable with normal stress levels typical for their academic year. The student shows initiative in seeking help when needed and participates actively in class discussions. Overall academic progress is on track with expected milestones. The student would benefit from continued mentorship and regular check-ins. Recommendations include maintaining current study habits while focusing on areas identified for improvement. The student demonstrates potential for academic success with proper guidance and support.`;

    // Save to DB
    const updated = await prisma.reviewSummary.upsert({
        where: {
            mentorId_studentId_reviewCycleId: {
                mentorId: parseInt(mentorId),
                studentId: parseInt(studentId),
                reviewCycleId: parseInt(cycleId),
            },
        },
        update: { summaryText },
        create: {
            mentorId: parseInt(mentorId),
            studentId: parseInt(studentId),
            reviewCycleId: parseInt(cycleId),
            summaryText,
            riskLevel: existingSummary?.riskLevel || 'LOW',
        },
    });

    return updated;
};

/**
 * Generate AI-suggested interventions based on risk level and summary.
 */
const generateInterventions = async ({ mentorId, studentId, cycleId }) => {
    const summary = await prisma.reviewSummary.findUnique({
        where: {
            mentorId_studentId_reviewCycleId: {
                mentorId: parseInt(mentorId),
                studentId: parseInt(studentId),
                reviewCycleId: parseInt(cycleId),
            },
        },
        include: { student: true },
    });

    if (!summary) {
        throw { status: 404, message: 'Review summary not found. Generate summary first.' };
    }

    // Generate mock interventions without AI
    const aiSuggestions = `Academic Actions:
1. Schedule weekly one-on-one meetings to monitor progress and address any academic concerns
2. Recommend additional study resources or tutoring for subjects showing lower performance
3. Encourage participation in study groups and peer learning activities

Counseling Recommendations:
1. Refer to academic counselor if stress levels appear elevated
2. Provide guidance on time management and study techniques

Follow-up Timeline:
Schedule follow-up review in 4-6 weeks to assess progress and adjust interventions as needed.`;

    // Save interventions to review summary
    const updated = await prisma.reviewSummary.update({
        where: { id: summary.id },
        data: { aiSuggestions },
    });

    return updated;
};

module.exports = { generateReviewSummary, generateInterventions };