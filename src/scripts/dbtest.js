require('dotenv').config();
const prisma = require('./src/config/prisma');

async function main() {
    // Test 1: can we read the faculty table with new schema?
    try {
        const fac = await prisma.faculty.findMany({ take: 1 });
        console.log('Faculty schema OK. Fields:', fac.length ? Object.keys(fac[0]).join(', ') : '(empty table)');
    } catch (e) {
        console.error('Faculty schema ERROR:', e.message);
    }

    // Test 2: can we read the user table with username field?
    try {
        const users = await prisma.user.findMany({ take: 3, select: { id: true, username: true, role: true } });
        console.log('Users:', JSON.stringify(users));
    } catch (e) {
        console.error('User schema ERROR:', e.message);
    }

    // Test 3: simulate a student upsert
    try {
        const s = await prisma.student.upsert({
            where: { rollNumber: '__TEST__' },
            update: { name: 'Test', branch: 'CSE', year: 1 },
            create: { name: 'Test', rollNumber: '__TEST__', branch: 'CSE', year: 1 },
        });
        console.log('Student upsert OK:', s.id);
        await prisma.student.delete({ where: { rollNumber: '__TEST__' } });
    } catch (e) {
        console.error('Student upsert ERROR:', e.message);
    }

    await prisma.$disconnect();
}

main();
