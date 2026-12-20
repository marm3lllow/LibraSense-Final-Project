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


/** Fictional personnel records for the browser-only registration demonstration.
 *  Production must use the university's authorized HR/library personnel roster.
 */
export interface CampusLibraryPersonnel {
    idNumber: string;
    fullName: string;
    email: string;
    role: 'librarian' | 'library_staff';
    eligible: boolean;
}

export const campusLibraryPersonnel: CampusLibraryPersonnel[] = [
    {
        idNumber: 'LIB-003',
        fullName: 'Sample Librarian',
        email: 'sample.librarian@mycampus.com',
        role: 'librarian',
        eligible: true
    },
    {
        idNumber: 'LIB-004',
        fullName: 'Sample Library Staff',
        email: 'sample.library.staff@mycampus.com',
        role: 'library_staff',
        eligible: true
    }
];
