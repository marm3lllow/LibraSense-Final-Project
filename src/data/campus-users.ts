/* ========================================
   SIMULATED CAMPUS ELIGIBILITY RECORDS
======================================== */

export interface CampusUser {
    idNumber: string;
    fullName: string;
    email: string;
    role: 'student' | 'faculty' | 'staff';
    eligible: boolean;
}

export const campusUsers: CampusUser[] = [
    {
        idNumber: '9000003',
        fullName: 'Sample Student',
        email: 'sample.student@mycampus.com',
        role: 'student',
        eligible: true
    },
    {
        idNumber: 'FAC-003',
        fullName: 'Sample Faculty',
        email: 'sample.faculty@mycampus.com',
        role: 'faculty',
        eligible: true
    },
    {
        idNumber: 'STF-003',
        fullName: 'Sample Staff',
        email: 'sample.staff@mycampus.com',
        role: 'staff',
        eligible: true
    },
    {
        idNumber: '9000004',
        fullName: 'Sample Inactive Student',
        email: 'inactive.student@mycampus.com',
        role: 'student',
        eligible: false
    },
    {
        idNumber: '9000002',
        fullName: 'Pending Student',
        email: 'pending@mycampus.com',
        role: 'student',
        eligible: true
    }
];