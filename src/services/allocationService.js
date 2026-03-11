const prisma = require('../config/prisma');

/**
 * Main allocation algorithm for a given review cycle.
 *
 * Strategy:
 * 1. Load all faculty sorted by priorityOrder ASC.
 * 2. Load all students — year 1 first, then alphabetically.
 * 3. Skip students already allocated in this cycle.
 * 4. Distribute round-robin based on priority.
 */
const runAllocation = async (cycleId) => {
    const cycle = await prisma.reviewCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw { status: 404, message: 'Review cycle not found' };
    if (cycle.isLocked) throw { status: 423, message: 'Cycle is locked. Cannot modify allocations.' };

    const mentors = await prisma.faculty.findMany({ orderBy: { priorityOrder: 'asc' } });
    if (!mentors.length) throw { status: 400, message: 'No faculty records found. Upload faculty first.' };

    const allStudents = await prisma.student.findMany({
        orderBy: [{ year: 'asc' }, { rollNumber: 'asc' }],
    });
    if (!allStudents.length) throw { status: 400, message: 'No student records found. Upload students first.' };

    // Always recompute allocation for this cycle using current rules:
    // clear existing mappings, then allocate all students fresh.
    await prisma.mentorMenteeMapping.deleteMany({ where: { reviewCycleId: cycleId } });

    let unallocatedStudents = [...allStudents];
    if (!unallocatedStudents.length) {
        return {
            message: 'No students to allocate',
            totalStudents: 0,
            totalMentors: mentors.length,
            newAllocations: 0,
            menteesPerMentor: 0,
        };
    }

    // Helper: normalize department / branch names for comparison
    const norm = (str) => String(str || '').trim().toUpperCase();

    // Helper: year-aware allocation for a given mentor + student subset.
    const mappings = [];
    const allocateYearWise = (studentsSubset, mentorsSubset) => {
        if (!studentsSubset.length || !mentorsSubset.length) return;

        // Group students by year and sort by roll number within each year
        const year1 = studentsSubset.filter(s => s.year === 1).sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));
        const year2 = studentsSubset.filter(s => s.year === 2).sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));
        const year3 = studentsSubset.filter(s => s.year === 3).sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));
        const year4 = studentsSubset.filter(s => s.year === 4).sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));
        const others = studentsSubset.filter(s => s.year < 1 || s.year > 4).sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));

        // Allocate year by year: complete all year 1, then year 2, then year 3, then year 4
        const orderedStudents = [...year1, ...year2, ...year3, ...year4, ...others];
        
        const menteesPerMentor = Math.ceil(orderedStudents.length / mentorsSubset.length);
        let mentorIndex = 0;
        let countForCurrentMentor = 0;
        
        for (const student of orderedStudents) {
            const mentor = mentorsSubset[mentorIndex];
            mappings.push({
                mentorId: mentor.id,
                studentId: student.id,
                reviewCycleId: cycleId,
            });
            countForCurrentMentor++;
            
            if (countForCurrentMentor >= menteesPerMentor && mentorIndex < mentorsSubset.length - 1) {
                mentorIndex++;
                countForCurrentMentor = 0;
            }
        }
    };

    // 1) CSBS first: CSBS mentors ↔ CSBS students (1st year → 4th year)
    const csbsMentors = mentors.filter((m) => norm(m.department) === 'CSBS');
    const csbsStudents = unallocatedStudents.filter((s) => norm(s.branch) === 'CSBS');
    allocateYearWise(csbsStudents, csbsMentors);

    // Mark CSBS students as allocated in local list so we don't double-assign
    const csbsStudentIds = new Set(csbsStudents.map((s) => s.id));
    unallocatedStudents = unallocatedStudents.filter((s) => !csbsStudentIds.has(s.id));

    // 2) Next, allocate remaining students within their own department when possible (e.g., CSE)
    const remainingDeptNames = Array.from(
        new Set(
            mentors
                .map((m) => norm(m.department))
                .filter((d) => d && d !== 'CSBS')
        )
    );

    for (const dept of remainingDeptNames) {
        const deptMentors = mentors.filter((m) => norm(m.department) === dept);
        const deptStudents = unallocatedStudents.filter((s) => norm(s.branch) === dept);
        allocateYearWise(deptStudents, deptMentors);

        const deptStudentIds = new Set(deptStudents.map((s) => s.id));
        unallocatedStudents = unallocatedStudents.filter((s) => !deptStudentIds.has(s.id));
    }

    // 3) Finally, if any students remain (branch without matching department), allocate them across all mentors
    if (unallocatedStudents.length) {
        allocateYearWise(unallocatedStudents, mentors);
    }

    // Bulk create (dedupe for safety; Prisma client here doesn't support skipDuplicates)
    const uniqueMappings = [];
    const seen = new Set();
    for (const m of mappings) {
        const key = `${m.mentorId}:${m.studentId}:${m.reviewCycleId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        uniqueMappings.push(m);
    }
    await prisma.mentorMenteeMapping.createMany({ data: uniqueMappings });

    return {
        message: 'Allocation complete',
        totalStudents: allStudents.length,
        totalMentors: mentors.length,
        newAllocations: uniqueMappings.length,
        menteesPerMentor: Math.ceil(allStudents.length / mentors.length),
    };
};

/**
 * Reassign a student to a different mentor within the same cycle.
 */
const reassignStudent = async (mappingId, newMentorId) => {
    const mapping = await prisma.mentorMenteeMapping.findUnique({ where: { id: mappingId } });
    if (!mapping) throw { status: 404, message: 'Mapping not found' };

    const cycle = await prisma.reviewCycle.findUnique({ where: { id: mapping.reviewCycleId } });
    if (cycle?.isLocked) throw { status: 423, message: 'Cycle is locked. Cannot reassign.' };

    // Check new mentor exists
    const mentor = await prisma.faculty.findUnique({ where: { id: newMentorId } });
    if (!mentor) throw { status: 404, message: 'New mentor not found' };

    // Check for duplicate
    const duplicate = await prisma.mentorMenteeMapping.findFirst({
        where: { mentorId: newMentorId, studentId: mapping.studentId, reviewCycleId: mapping.reviewCycleId, NOT: { id: mappingId } },
    });
    if (duplicate) throw { status: 409, message: 'Student is already mapped to this mentor in this cycle' };

    return prisma.mentorMenteeMapping.update({
        where: { id: mappingId },
        data: { mentorId: newMentorId },
        include: { mentor: { include: { user: true } }, student: true },
    });
};

module.exports = { runAllocation, reassignStudent };
