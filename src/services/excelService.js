const xlsx = require('xlsx');
const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');

// Only name, department are required.
// facultyId is optional — if the column exists it is used as the login username;
// if absent (or blank), a slug is generated from the faculty name.
const REQUIRED_FACULTY_COLS = ['name', 'department'];
const REQUIRED_STUDENT_COLS = ['name', 'rollnumber', 'branch', 'year'];

const normalizeHeaders = (row) => {
    const normalized = {};
    for (const [k, v] of Object.entries(row)) {
        // Normalize header: lowercase, strip spaces & punctuation
        const compact = String(k).trim().toLowerCase().replace(/[^a-z0-9]/g, '');

        let key = compact;

        // Canonical names used elsewhere in this file
        if (compact === 'name') key = 'name';
        else if (compact === 'studentname' || compact === 'fullname' || compact === 'nameofstudent' || compact === 'candidatename') key = 'name';
        // Handle variants like "Name of the Student" -> "nameofthestudent"
        else if (compact.includes('name') && (compact.includes('student') || compact.includes('candidate') || compact.includes('full')) && !compact.includes('username')) key = 'name';
        else if ((compact.endsWith('name')) && !['username', 'surname', 'facultyid'].includes(compact)) key = 'name';
        else if (compact === 'department') key = 'department';
        else if (compact === 'branch') key = 'branch';
        else if (compact === 'year') key = 'year';
        else if (compact === 'facultyid') key = 'facultyid';
        else if (compact === 'priorityorder') key = 'priorityorder';

        // Student roll number synonyms:
        // - Roll No / Roll Number / Roll.No / Roll_No
        // - H.T.NO / HT No / Hall Ticket No, etc.
        else if (compact.includes('roll') && (compact.includes('no') || compact.includes('number'))) {
            key = 'rollnumber';
        } else if (compact.includes('hallticket') || compact.includes('htno')) {
            key = 'rollnumber';
        }

        normalized[key] = v;
    }
    return normalized;
};

/**
 * Parse faculty Excel.
 * Required  : Name, Department
 * Optional  : FacultyId (becomes the login username), PriorityOrder
 */
const parseFacultyExcel = (buffer) => {
    const workbook = xlsx.read(buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

    if (!rows.length) throw { status: 400, message: 'Faculty Excel is empty' };

    const firstRow = normalizeHeaders(rows[0]);
    const missingCols = REQUIRED_FACULTY_COLS.filter((col) => !(col in firstRow));
    if (missingCols.length) {
        throw { status: 400, message: `Faculty Excel missing columns: ${missingCols.join(', ')}` };
    }

    const hasFacultyIdCol = 'facultyid' in firstRow;
    const seen = new Set();
    const result = [];

    rows.forEach((rawRow, idx) => {
        const row = normalizeHeaders(rawRow);
        const name = String(row['name'] || '').trim();
        const department = String(row['department'] || '').trim();
        const priorityOrder = parseInt(row['priorityorder']) || idx + 1;
        const facultyId = hasFacultyIdCol
            ? String(row['facultyid'] || '').trim()
            : null;

        if (!name || !department) {
            throw { status: 400, message: `Row ${idx + 2}: name and department are required` };
        }

        // Username = facultyId if present, else slugify name (lowercased, dots for spaces)
        const username = facultyId
            ? facultyId.toLowerCase()
            : name.toLowerCase().replace(/\s+/g, '.');

        if (seen.has(username)) {
            throw { status: 400, message: `Duplicate entry in faculty Excel (row ${idx + 2}): ${username}` };
        }
        seen.add(username);

        result.push({ name, username, department, priorityOrder, facultyId: facultyId || null });
    });

    return result;
};

/**
 * Parse student Excel. Unchanged.
 */
const parseStudentExcel = (buffer) => {
    const workbook = xlsx.read(buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

    if (!rows.length) throw { status: 400, message: 'Student Excel is empty' };

    const firstRow = normalizeHeaders(rows[0]);
    const missingCols = REQUIRED_STUDENT_COLS.filter((col) => !(col in firstRow));
    if (missingCols.length) {
        throw { status: 400, message: `Student Excel missing columns: ${missingCols.join(', ')}. Use first row as headers, e.g. Name (or Student Name), Roll No / H.T.No / Hall Ticket No, Branch, Year` };
    }

    const rollNumbers = new Set();
    const result = [];

    rows.forEach((rawRow, idx) => {
        const row = normalizeHeaders(rawRow);
        const name = String(row['name'] || '').trim();
        const rollNumber = String(row['rollnumber'] || '').trim().toUpperCase();
        const branch = String(row['branch'] || '').trim().toUpperCase();
        const year = parseInt(row['year']);

        if (!name || !rollNumber || !branch || !year) {
            throw { status: 400, message: `Row ${idx + 2}: name, rollNumber, branch, and year are required` };
        }
        if (isNaN(year) || year < 1 || year > 4) {
            throw { status: 400, message: `Row ${idx + 2}: year must be 1–4` };
        }
        if (rollNumbers.has(rollNumber)) {
            throw { status: 400, message: `Duplicate roll number: ${rollNumber}` };
        }
        rollNumbers.add(rollNumber);
        result.push({ name, rollNumber, branch, year });
    });

    return result;
};

/**
 * Upsert faculty. Default password: vnrvjiet
 */
const upsertFaculty = async (facultyData) => {
    const DEFAULT_PASSWORD = 'vnrvjiet';
    const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

    const results = [];
    for (const item of facultyData) {
        // Upsert User by username
        let user = await prisma.user.findUnique({ where: { username: item.username } });
        if (!user) {
            user = await prisma.user.create({
                data: { name: item.name, username: item.username, passwordHash, role: 'MENTOR' },
            });
        } else {
            // Update name in case it changed
            user = await prisma.user.update({
                where: { username: item.username },
                data: { name: item.name },
            });
        }

        // Upsert Faculty record
        const faculty = await prisma.faculty.upsert({
            where: { userId: user.id },
            update: {
                department: item.department,
                priorityOrder: item.priorityOrder,
                facultyId: item.facultyId || null,
            },
            create: {
                userId: user.id,
                department: item.department,
                priorityOrder: item.priorityOrder,
                facultyId: item.facultyId || null,
            },
        });
        results.push({ user, faculty });
    }
    return results;
};

const upsertStudents = async (studentData) => {
    const results = [];
    for (const item of studentData) {
        const student = await prisma.student.upsert({
            where: { rollNumber: item.rollNumber },
            update: { name: item.name, branch: item.branch, year: item.year },
            create: item,
        });
        results.push(student);
    }
    return results;
};

module.exports = { parseFacultyExcel, parseStudentExcel, upsertFaculty, upsertStudents };
