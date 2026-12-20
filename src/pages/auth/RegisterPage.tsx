import { useState } from 'react';
import type { FormEvent } from 'react';

import campus from '../../assets/campus.png';
import logo from '../../assets/msun-logo.png';

import { register, beginRegistrationVerification, cancelRegistrationVerification } from '../../services/auth.service';
import type { RegistrationData, RegistrationRole } from '../../services/auth.service';

import '../../styles/login.css';

interface RegisterPageProps {
    onBack: () => void;
}

export default function RegisterPage({
    onBack
}: RegisterPageProps) {
    const [message, setMessage] = useState('');
    const [success, setSuccess] = useState<'account' | 'request' | null>(null);
    const [role, setRole] = useState<RegistrationRole>('student');
    const [pending, setPending] = useState<RegistrationData | null>(null);
    const [demoCode, setDemoCode] = useState('');
    const [enteredCode, setEnteredCode] = useState('');
    const libraryRequest = role === 'librarian' || role === 'library_staff';
    const [showPassword, setShowPassword] = useState(false);
    const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);

    function handleRegister(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        setMessage('');
        if (!acceptedPrivacy) return;

        const form = new FormData(event.currentTarget);

        const password = String(form.get('password'));
        const confirmPassword = String(
            form.get('confirmPassword')
        );

        if (password !== confirmPassword) {
            setMessage('Passwords do not match.');
            return;
        }

        const data: RegistrationData = {
            idNumber: String(form.get('idNumber')),
            fullName: String(form.get('fullName')),
            email: String(form.get('email')),
            password,
            role,
            acceptedPrivacy: form.has('privacy')
        };

        const result = beginRegistrationVerification(data);
        if (!result.success) {
            setMessage(result.message);
            return;
        }
        setPending(data);
        setDemoCode(result.code);
        setEnteredCode('');
    }

    function verifyAndRegister(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!pending) return;
        setMessage('');
        const error = register(pending, enteredCode);
        if (error) {
            setMessage(error);
            return;
        }
        setSuccess(pending.role === 'librarian' || pending.role === 'library_staff' ? 'request' : 'account');
        setPending(null);
        setDemoCode('');
        setEnteredCode('');
    }

    function renewDemoCode() {
        if (!pending) return;
        const result = beginRegistrationVerification(pending);
        if (!result.success) { setMessage(result.message); return; }
        setDemoCode(result.code);
        setEnteredCode('');
        setMessage('');
    }

    function backToDetails() {
        cancelRegistrationVerification();
        setAcceptedPrivacy(false);
        setPending(null);
        setDemoCode('');
        setEnteredCode('');
        setMessage('');
    }

    return (
        <main className="login-page">
            <section className="login-panel register-panel">
                <img
                    src={logo}
                    alt="MSU Naawan University Seal"
                    className="university-logo"
                />

                <div className="login-card register-card">
                    <h1>LibraSense</h1>

                    <p className="login-subtitle">
                        Create your account
                    </p>

                    {success ? (
                        <div className="registration-success">

                            <h2>{success === 'request' ? 'Verification Request Submitted' : 'Registration Successful!'}</h2>

                            <p>
                                {success === 'request'
                                    ? 'Your request is pending Head Librarian review.'
                                    : 'Your account has been created successfully.'}
                            </p>

                            <p>
                                {success === 'request'
                                    ? 'You cannot log in as library personnel until the Head Librarian approves your request.'
                                    : 'You may now log in and access LibraSense library services.'}
                            </p>

                            <button
                                type="button"
                                className="login-button"
                                onClick={onBack}
                            >
                                Back to Login
                            </button>

                        </div>
                    ) : pending ? (
                        <form onSubmit={verifyAndRegister}>
                            <div className="privacy-notice">
                                <strong>Confirm institutional email (Demo)</strong>
                                <p>Account: {pending.email}</p>
                                <p>This prototype does not send a real email. Use the displayed code to simulate email verification.</p>
                                <p><strong>Demo code: {demoCode}</strong> · expires in 5 minutes.</p>
                            </div>
                            <div className="form-group">
                                <label htmlFor="registrationCode">Verification Code</label>
                                <input id="registrationCode" inputMode="numeric" autoComplete="one-time-code"
                                    value={enteredCode} onChange={event => setEnteredCode(event.target.value)}
                                    pattern="[0-9]{6}" maxLength={6} placeholder="Enter the 6-digit code" required />
                            </div>
                            {message && <p className="login-message" role="alert">{message}</p>}
                            <button type="submit" className="login-button">
                                {pending.role === 'librarian' || pending.role === 'library_staff' ? 'Verify & Submit Request' : 'Verify & Create Account'}
                            </button>
                            <div className="auth-links register-links">
                                <button type="button" onClick={renewDemoCode}>Get New Demo Code</button>
                                <button type="button" onClick={backToDetails}>Back to Registration</button>
                            </div>
                        </form>
                    ) : (
                        <form onSubmit={handleRegister}>
                            <div className="form-group">
                                <label htmlFor="role">
                                    Account Type
                                </label>

                                <select id="role" name="role" required value={role} onChange={event => { setRole(event.target.value as RegistrationRole); setMessage(''); }}>
                                    <option value="student">
                                        Student
                                    </option>
                                    <option value="faculty">
                                        Faculty
                                    </option>
                                    <option value="staff">
                                        University Staff
                                    </option>
                                    <option value="librarian">Librarian</option>
                                    <option value="library_staff">Library Staff</option>
                                </select>
                                <p className="registration-role-hint">
                                    {libraryRequest
                                        ? 'Access Level 2 · Requires Head Librarian verification and approval.'
                                        : 'Access Level 1 · Your ID, name, email, and account type must match an eligible campus record.'}
                                </p>
                            </div>

                            <div className="form-group">
                                <label htmlFor="registerId">
                                    ID Number
                                </label>

                                <input
                                    id="registerId"
                                    name="idNumber"
                                    type="text"
                                    placeholder={role === 'student' ? 'Enter your 7-digit student ID' : 'Enter your employee ID'}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="fullName">
                                    Full Name
                                </label>

                                <input
                                    id="fullName"
                                    name="fullName"
                                    type="text"
                                    placeholder="Enter your full name"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="email">
                                    Institutional Email
                                </label>

                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="student@myCampus.com"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="registerPassword">
                                    Password
                                </label>

                                <input
                                    id="registerPassword"
                                    name="password"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="At least 8 characters"
                                    autoComplete="new-password"
                                    minLength={8}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="confirmPassword">
                                    Confirm Password
                                </label>

                                <input
                                    id="confirmPassword"
                                    name="confirmPassword"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="Confirm your password"
                                    autoComplete="new-password"
                                    required
                                />
                            </div>

                            <label className="show-password">
                                <input
                                    type="checkbox"
                                    checked={showPassword}
                                    onChange={(e) =>
                                        setShowPassword(e.target.checked)
                                    }
                                />
                                Show password
                            </label>

                            <div className="privacy-notice">
                                <strong>Privacy Notice</strong>

                                <p>
                                    This demonstration stores fictional
                                    account details in your browser for
                                    account management and library
                                    service testing. Do not enter real
                                    personal information or passwords.
                                </p>
                            </div>

                            <label className="show-password">
                                <input
                                    type="checkbox"
                                    name="privacy"
                                    checked={acceptedPrivacy}
                                    onChange={event => setAcceptedPrivacy(event.target.checked)}
                                    required
                                />
                                I accept the privacy notice.
                            </label>

                            {message && (
                                <p
                                    className="login-message"
                                    role="alert"
                                >
                                    {message}
                                </p>
                            )}

                            <button
                                type="submit"
                                className="login-button"
                                disabled={!acceptedPrivacy}
                            >
                                Continue to Verification
                            </button>

                            <div className="auth-links register-links">
                                <button
                                    type="button"
                                    onClick={onBack}
                                >
                                    Already have an account? Log In
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </section>

            <section className="campus-panel">
                <img
                    src={campus}
                    alt="Mindanao State University at Naawan entrance"
                />
            </section>
        </main>
    );
}
