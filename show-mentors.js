const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function showMentors() {
    const users = await prisma.user.findMany({
        where: { role: 'MENTOR' },
        include: { faculty: true },
        orderBy: { id: 'asc' }
    });

    console.log('\n=== MENTOR LOGIN CREDENTIALS ===\n');
    console.log('Default Password for all mentors: vnrvjiet\n');
    
    users.forEach(user => {
        console.log(`Username: ${user.username}`);
        console.log(`Name: ${user.name}`);
        console.log(`Faculty ID: ${user.faculty?.facultyId || 'N/A'}`);
        console.log(`Department: ${user.faculty?.department || 'N/A'}`);
        console.log(`Priority: ${user.faculty?.priorityOrder || 'N/A'}`);
        console.log('---');
    });

    await prisma.$disconnect();
}

showMentors().catch(console.error);
