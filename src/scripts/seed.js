require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');

async function main() {
    console.log('🌱 Seeding database...');

    // 1. Create admin account (username: 'admin', password: 'admin123')
    const existing = await prisma.user.findUnique({ where: { username: 'admin' } });
    if (!existing) {
        const passwordHash = await bcrypt.hash('admin123', 10);
        await prisma.user.create({
            data: { name: 'Admin', username: 'admin', passwordHash, role: 'ADMIN' },
        });
        console.log('✅ Admin account created: username=admin / password=admin123');
    } else {
        console.log('ℹ️  Admin account already exists');
    }

    // 2. Seed 10 fixed questions
    const count = await prisma.question.count();
    if (count >= 10) {
        console.log('ℹ️  Questions already seeded');
    } else {
        const questions = [
            {
                category: 'attendance',
                questionText: "How is the student's attendance in the current semester?",
                optionA: 'Above 90% – Excellent',
                optionB: '75–90% – Satisfactory',
                optionC: '60–75% – Needs improvement',
                optionD: 'Below 60% – Critical',
            },
            {
                category: 'attendance',
                questionText: 'Does the student inform in advance about their absence?',
                optionA: 'Always informs and provides valid reasons',
                optionB: 'Usually informs',
                optionC: 'Rarely informs',
                optionD: 'Never informs',
            },
            {
                category: 'backlog',
                questionText: 'How many active backlogs does the student currently have?',
                optionA: 'No backlogs',
                optionB: '1–2 backlogs',
                optionC: '3–4 backlogs',
                optionD: 'More than 4 backlogs',
            },
            {
                category: 'backlog',
                questionText: 'Is the student taking active steps to clear backlogs?',
                optionA: 'Yes, proactively attending extra classes',
                optionB: 'Somewhat – attending when reminded',
                optionC: 'Rarely making effort',
                optionD: 'No effort observed',
            },
            {
                category: 'general',
                questionText: "How is the student's academic performance in current semester tests?",
                optionA: 'Above 75% consistently',
                optionB: '60–75%',
                optionC: '50–60%',
                optionD: 'Below 50%',
            },
            {
                category: 'general',
                questionText: 'Is the student engaged in co-curricular or extracurricular activities?',
                optionA: 'Highly active – leads or participates frequently',
                optionB: 'Moderately active',
                optionC: 'Rarely participates',
                optionD: 'Not involved at all',
            },
            {
                category: 'emotional',
                questionText: 'How does the student appear emotionally during mentor meetings?',
                optionA: 'Confident and positive',
                optionB: 'Generally stable with occasional stress',
                optionC: 'Frequently stressed or anxious',
                optionD: 'Appears withdrawn or distressed',
            },
            {
                category: 'emotional',
                questionText: 'Has the student expressed personal or family challenges affecting academics?',
                optionA: 'No challenges reported',
                optionB: 'Minor challenges, manageable',
                optionC: 'Moderate challenges affecting focus',
                optionD: 'Severe challenges needing counseling',
            },
            {
                category: 'emotional',
                questionText: 'Does the student seek help from the mentor or faculty when needed?',
                optionA: 'Proactively seeks help',
                optionB: 'Seeks help when prompted',
                optionC: 'Hesitant to seek help',
                optionD: 'Avoids interaction and help',
            },
            {
                category: 'general',
                questionText: "What is your overall assessment of this student's progress this semester?",
                optionA: 'Excellent – on track and growing',
                optionB: 'Good – meeting expectations',
                optionC: 'Average – needs closer monitoring',
                optionD: 'Poor – requires immediate intervention',
            },
        ];
        await prisma.question.createMany({ data: questions });
        console.log('✅ 10 questions seeded');
    }

    console.log('🎉 Seeding complete!');
}

main()
    .catch((e) => {
        console.error('❌ Seed failed:', e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
