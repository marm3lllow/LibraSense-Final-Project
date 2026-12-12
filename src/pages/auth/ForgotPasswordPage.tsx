import { useState } from 'react';
import type { FormEvent } from 'react';

import campus from '../../assets/campus.png';
import logo from '../../assets/msun-logo.png';

import {
    requestPasswordReset,
    resetPassword
} from '../../services/auth.service';

import '../../styles/login.css';

interface ForgotPasswordPageProps {
    onBack: () => void;
}

type ResetStep =
    | 'request'
    | 'email'
    | 'reset'
    | 'success';

export default function ForgotPasswordPage({
    onBack
}: ForgotPasswordPageProps) {
    const [step, setStep] =
        useState<ResetStep>('request');

    const [email, setEmail] = useState('');
    const [token, setToken] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] =
        useState('');

    const [showPassword, setShowPassword] =
        useState(false);

    const [message, setMessage] = useState('');

    function handleRequest(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();
        setMessage('');

        if (!/^[^\s@]+@mycampus\.com$/i.test(email.trim())) {
            setMessage('Email must end with @myCampus.com.');
            return;
        }

        const resetToken = requestPasswordReset(email);

        setToken(resetToken ?? '');
        setStep('email');
    }

    function handleReset(
        event: FormEvent<HTMLFormElement>
    ) {
        event.preventDefault();
        setMessage('');

        if (password !== confirmPassword) {
            setMessage('Passwords do not match.');
            return;
        }

        const error = resetPassword(token, password);

        if (error) {
            setMessage(error);
            return;
        }

        setPassword('');
        setConfirmPassword('');
        setStep('success');
    }

    function restartRequest() {
        setToken('');
        setPassword('');
        setConfirmPassword('');
        setShowPassword(false);
        setMessage('');
        setStep('request');
    }

    return (
        <main className="login-page">
            <section className="login-panel">
                <img
                    src={logo}
                    alt="MSU Naawan University Seal"
                    className="university-logo"
                />

                <div className="login-card">
                    <h1>LibraSense</h1>

                    <p className="login-subtitle">
                        {step === 'reset'
                            ? 'Create a new password'
                            : 'Password Recovery'}
                    </p>

                    {step === 'request' && (
                        <form onSubmit={handleRequest}>
                            <p className="reset-description">
                                Enter your registered institutional
                                email address to reset your password.
                            </p>

                            <div className="form-group">
                                <label htmlFor="resetEmail">
                                    Institutional Email
                                </label>

                                <input
                                    id="resetEmail"
                                    type="email"
                                    placeholder="student@myCampus.com"
                                    value={email}
                                    onChange={(e) =>
                                        setEmail(e.target.value)
                                    }
                                    autoComplete="email"
                                    required
                                />
                            </div>

                            <button
                                type="submit"
                                className="login-button"
                            >
                                Send Reset Link
                            </button>
                        </form>
                    )}

                    {step === 'email' && (
                        <div className="reset-email-preview">
                            <h2>Reset Request Submitted</h2>

                            <p>
                                If an active account matches
                                this email, a reset link will
                                be generated.
                            </p>

                            {token && (
                                <div className="demo-email">
                                    <strong>
                                        Simulated Email
                                    </strong>

                                    <p>
                                        To: {email}
                                    </p>

                                    <p>
                                        Use the link below to
                                        reset your password.
                                        It is valid for 30 minutes.
                                    </p>

                                    <a
                                        href="#reset-password"
                                        onClick={(event) => {
                                            event.preventDefault();
                                            setStep('reset');
                                        }}
                                    >
                                        Reset My Password
                                    </a>

                                    <p className="demo-note">
                                        Demo only. No actual
                                        email has been sent.
                                    </p>
                                </div>
                            )}

                            <button
                                type="button"
                                className="login-button"
                                onClick={restartRequest}
                            >
                                Request Another Link
                            </button>
                        </div>
                    )}

                    {step === 'reset' && (
                        <form onSubmit={handleReset}>
                            <div className="form-group">
                                <label htmlFor="newPassword">
                                    New Password
                                </label>

                                <input
                                    id="newPassword"
                                    type={
                                        showPassword
                                            ? 'text'
                                            : 'password'
                                    }
                                    placeholder="At least 8 characters"
                                    value={password}
                                    onChange={(e) =>
                                        setPassword(e.target.value)
                                    }
                                    autoComplete="new-password"
                                    minLength={8}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="confirmNewPassword">
                                    Confirm Password
                                </label>

                                <input
                                    id="confirmNewPassword"
                                    type={
                                        showPassword
                                            ? 'text'
                                            : 'password'
                                    }
                                    placeholder="Confirm your password"
                                    value={confirmPassword}
                                    onChange={(e) =>
                                        setConfirmPassword(
                                            e.target.value
                                        )
                                    }
                                    autoComplete="new-password"
                                    required
                                />
                            </div>

                            <label className="show-password">
                                <input
                                    type="checkbox"
                                    checked={showPassword}
                                    onChange={(e) =>
                                        setShowPassword(
                                            e.target.checked
                                        )
                                    }
                                />

                                Show password
                            </label>

                            <button
                                type="submit"
                                className="login-button"
                            >
                                Reset Password
                            </button>

                            <div className="auth-links register-links">
                                <button
                                    type="button"
                                    onClick={restartRequest}
                                >
                                    Request a new link
                                </button>
                            </div>
                        </form>
                    )}

                    {step === 'success' && (
                        <div className="registration-success">
                            <h2>
                                Password Reset Successful!
                            </h2>

                            <p>
                                You can now log in using
                                your new password.
                            </p>
                        </div>
                    )}

                    {message && (
                        <p
                            className="login-message"
                            role="alert"
                        >
                            {message}
                        </p>
                    )}

                    <div className="auth-links register-links">
                        <button
                            type="button"
                            onClick={onBack}
                        >
                            Back to Login
                        </button>
                    </div>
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