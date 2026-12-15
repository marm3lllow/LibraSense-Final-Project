import { useState } from 'react';
import type { FormEvent } from 'react';

import campus from '../../assets/campus.png';
import logo from '../../assets/msun-logo.png';

import { register } from '../../services/auth.service';

import '../../styles/login.css';

interface RegisterPageProps {
    onBack: () => void;
}

export default function RegisterPage({
    onBack
}: RegisterPageProps) {
    const [message, setMessage] = useState('');
    const [success, setSuccess] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    function handleRegister(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();

        setMessage('');

        const form = new FormData(event.currentTarget);

        const password = String(form.get('password'));
        const confirmPassword = String(
            form.get('confirmPassword')
        );

        if (password !== confirmPassword) {
            setMessage('Passwords do not match.');
            return;
        }

        const error = register({
            idNumber: String(form.get('idNumber')),
            fullName: String(form.get('fullName')),
            email: String(form.get('email')),
            password,
            role: String(form.get('role')) as
                'student' | 'faculty' | 'staff',
            acceptedPrivacy: form.has('privacy')
        });

        if (error) {
            setMessage(error);
            return;
        }

        setSuccess(true);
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

                            <h2>Registration Successful!</h2>

                            <p>
                                Your account has been successfully
                                verified and activated.
                            </p>

                            <p>
                                You may now log in and access
                                LibraSense library services.
                            </p>

                            <button
                                type="button"
                                className="login-button"
                                onClick={onBack}
                            >
                                Back to Login
                            </button>

                        </div>
                    ) : (
                        <form onSubmit={handleRegister}>
                            <div className="form-group">
                                <label htmlFor="role">
                                    Account Type
                                </label>

                                <select id="role" name="role" required>
                                    <option value="student">
                                        Student
                                    </option>
                                    <option value="faculty">
                                        Faculty
                                    </option>
                                    <option value="staff">
                                        Staff
                                    </option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="registerId">
                                    ID Number
                                </label>

                                <input
                                    id="registerId"
                                    name="idNumber"
                                    type="text"
                                    placeholder="Enter your ID number"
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
                            >
                                Sign Up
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