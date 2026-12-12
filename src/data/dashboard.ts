export const recommendedBooks = [
    {
        id: 1,
        title: 'Introduction to IT',
        category: 'Computing',
        status: 'E-book',
        color: '#5267a9',
        digital: true
    },
    {
        id: 2,
        title: 'Research Methods',
        category: 'Academic',
        status: 'Available',
        color: '#218b83',
        digital: false
    },
    {
        id: 3,
        title: 'Basic Statistics',
        category: 'Mathematics',
        status: 'Available',
        color: '#bd805c',
        digital: false
    }
];

export const librarianStats = [
    { label: 'Total Books', value: 142 },
    { label: 'Total Members', value: 44 },
    { label: 'Loaned Books', value: 28 },
    { label: 'Reserved Books', value: 13 },
    { label: 'Due and Overdue Books', value: 27 }
];

export const executiveStats = [
    { label: 'Total Copies', value: 1284 },
    { label: 'Active Loans', value: 86 },
    { label: 'Overdue', value: 12 },
    { label: 'Archive Requests', value: 7 }
];

export const circulationSnapshot = [
    { label: 'Borrowed', value: 71 },
    { label: 'Returned', value: 88 },
    { label: 'Reserved', value: 43 },
    { label: 'Overdue', value: 17 }
];

export const attentionItems = [
    { count: 7, label: 'Archive requests to review', type: 'warning' },
    { count: 12, label: 'Overdue books recorded', type: 'danger' },
    { count: 4, label: 'Inventory discrepancies', type: 'info' }
];

export const weeklyUsage = [
    { day: 'Mon', value: 32 },
    { day: 'Tue', value: 65 },
    { day: 'Wed', value: 25 },
    { day: 'Thu', value: 45 },
    { day: 'Fri', value: 58 },
    { day: 'Sat', value: 31 },
    { day: 'Sun', value: 49 }
];

export const issuedBooks = [
    {
        title: 'A Journey Through Time',
        id: 'D5216',
        issues: 102,
        color: '#ad2839'
    },
    {
        title: '365 Verses',
        id: 'D5217',
        issues: 82,
        color: '#995126'
    }
];

export const topAuthors = [
    { name: 'Maria Santos', books: 8, loans: 110 },
    { name: 'Daniel Reyes', books: 7, loans: 104 },
    { name: 'Anna Cruz', books: 6, loans: 96 },
    { name: 'James Lim', books: 5, loans: 82 }
];

export const libraryActivity = [
    {
        book: 'Introduction to IT',
        member: 'Aira Mendoza',
        loan: '10 Dec 2026',
        due: '11 Dec 2026',
        returned: '11 Dec 2026',
        status: 'Returned'
    },
    {
        book: 'Research Methods',
        member: 'Bryan Santos',
        loan: '11 Dec 2026',
        due: '14 Dec 2026',
        returned: '—',
        status: 'Issued'
    },
    {
        book: 'Basic Statistics',
        member: 'Carla Reyes',
        loan: '10 Dec 2026',
        due: '11 Dec 2026',
        returned: '—',
        status: 'Overdue'
    }
];