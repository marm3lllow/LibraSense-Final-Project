import type { DemoUser } from '../types/user';

export const sampleUsers: DemoUser[] = [
    {
        userId: 1,
        idNumber: '9000001',
        fullName: 'Demo Student',
        email: 'student@mycampus.com',
        password: 'Demo1234!',
        role: 'student',
        accessLevel: 1,
        status: 'active'
    },
    {
        userId: 2,
        idNumber: 'FAC-001',
        fullName: 'Demo Faculty',
        email: 'faculty@mycampus.com',
        password: 'Demo1234!',
        role: 'faculty',
        accessLevel: 1,
        status: 'active'
    },
    {
        userId: 3,
        idNumber: 'STF-001',
        fullName: 'Demo Staff',
        email: 'staff@mycampus.com',
        password: 'Demo1234!',
        role: 'staff',
        accessLevel: 1,
        status: 'active'
    },
    {
        userId: 4,
        idNumber: 'LIB-001',
        fullName: 'Demo Librarian',
        email: 'librarian@mycampus.com',
        password: 'Demo1234!',
        role: 'librarian',
        accessLevel: 2,
        status: 'active'
    },
    {
        userId: 5,
        idNumber: 'LIB-002',
        fullName: 'Demo Library Staff',
        email: 'library.staff@mycampus.com',
        password: 'Demo1234!',
        role: 'library_staff',
        accessLevel: 2,
        status: 'active'
    },
    {
        userId: 6,
        idNumber: 'HEAD-001',
        fullName: 'Demo Head Librarian',
        email: 'head@mycampus.com',
        password: 'Demo1234!',
        role: 'head_librarian',
        accessLevel: 3,
        status: 'active'
    },
    {
        userId: 7,
        idNumber: '9000002',
        fullName: 'Pending Student',
        email: 'pending@mycampus.com',
        password: 'Demo1234!',
        role: 'student',
        accessLevel: 1,
        status: 'pending'
    }
];