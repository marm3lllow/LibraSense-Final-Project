export type UserRole =
    | 'student'
    | 'faculty'
    | 'staff'
    | 'librarian'
    | 'library_staff'
    | 'head_librarian';

export type AccountStatus =
    | 'pending'
    | 'active'
    | 'rejected'
    | 'deactivated';

export interface User {
    userId: number;
    idNumber: string;
    fullName: string;
    email: string;
    role: UserRole;
    accessLevel: 1 | 2 | 3;
    status: AccountStatus;
}

export interface DemoUser extends User {
    password: string;
}