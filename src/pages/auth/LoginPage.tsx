
import { useState } from 'react';
import type { FormEvent } from 'react';

import campus from '../../assets/campus.png';
import logo from '../../assets/msun-logo.png';

import { login } from '../../services/auth.service';
import type { User } from '../../types/user';

import RegisterPage from './RegisterPage';
import ForgotPasswordPage from './ForgotPasswordPage';

import '../../styles/login.css';

interface LoginPageProps {
    onLogin: (user: User) => void;
    initialMessage?: string;
}

export default function LoginPage({ onLogin, initialMessage = '' }: LoginPageProps) {
    const [idNumber, setIdNumber] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [message, setMessage] = useState(initialMessage);
    const [showRegistration, setShowRegistration] = useState(false);

    const [showForgotPassword, setShowForgotPassword] = useState(false);

    function handleLogin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setMessage('');

        const user = login(idNumber, password);

        if (!user) {
            setMessage(
                'Invalid credentials or unavailable account.'
            );
            return;
        }

        onLogin(user);
    }

    if (showForgotPassword) {
        return (
            <ForgotPasswordPage
                onBack={() => setShowForgotPassword(false)}
            />
        );
    }

    if (showRegistration) {
        return (
            <RegisterPage
                onBack={() => setShowRegistration(false)}
            />
        );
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
                        Sign in to your account
                    </p>

                    <form onSubmit={handleLogin}>
                        <div className="form-group">
                            <label htmlFor="idNumber">
                                ID Number
                            </label>

                            <input
                                id="idNumber"
                                type="text"
                                placeholder="Enter your ID number"
                                value={idNumber}
                                onChange={(e) =>
                                    setIdNumber(e.target.value)
                                }
                                autoComplete="username"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="password">
                                Password
                            </label>

                            <input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) =>
                                    setPassword(e.target.value)
                                }
                                autoComplete="current-password"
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

                        <button
                            type="submit"
                            className="login-button"
                        >
                            Log In
                        </button>

                        {message && (
                            <p
                                className="login-message"
                                role="alert"
                            >
                                {message}
                            </p>
                        )}
                    </form>

                    <div className="auth-links">
                        <button
                            type="button"
                            onClick={() => {
                                setMessage('');
                                setPassword('');
                                setShowForgotPassword(true);
                            }}
                        >
                            Forgot password?
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setMessage('');
                                setPassword('');
                                setShowRegistration(true);
                            }}
                        >
                            Sign Up
                        </button>
                    </div>
                </div>
            </section>

            <section className="campus-panel">
                <img
                    src={campus}
                    alt="Mindanao State University at Naawan entrance"
                />

                <div className="elibrary-brand">
                    <h2>E-Library</h2>
                    <p>Your gateway to campus resources.</p>
                </div>
            </section>
        </main>
    );
}
