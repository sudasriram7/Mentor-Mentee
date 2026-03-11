const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function showQuestions() {
    const questions = await prisma.question.findMany({
        orderBy: { id: 'asc' }
    });

    console.log('\n=== QUESTIONS IN DATABASE ===\n');
    questions.forEach(q => {
        console.log(`ID: ${q.id} | Category: ${q.category} | Question: ${q.questionText.substring(0, 50)}...`);
    });

    await prisma.$disconnect();
}

showQuestions().catch(console.error);
