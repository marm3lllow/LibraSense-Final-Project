import { sampleUsers } from '../data/users';
import type { User } from '../types/user';

export function login(
    idNumber: string,
    password: string
): User | null {
    const account = sampleUsers.find(
        (user) =>
            user.idNumber === idNumber.trim() &&
            user.password === password
    );

    if (!account || account.status !== 'active') {
        return null;
    }

    return {
        userId: account.userId,
        idNumber: account.idNumber,
        fullName: account.fullName,
        email: account.email,
        role: account.role,
        accessLevel: account.accessLevel,
        status: account.status
    };
}