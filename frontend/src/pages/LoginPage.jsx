import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

export default function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({ username: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!form.username.trim()) return setError('Faculty ID is required');
        if (!form.password) return setError('Password is required');

        setLoading(true);
        try {
            const { data } = await api.post('/auth/login', form);
            login(data.user, data.token);
            navigate(data.user.role === 'ADMIN' ? '/admin/cycles' : '/mentor');
        } catch (err) {
            setError(err.response?.data?.error || 'Login failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-card">
                <div className="login-header">
                    <div className="login-logo">V</div>
                    <h1>VNR VJIET</h1>
                    <p>Mentor-Mentee Management System</p>
                </div>
                <div className="login-body">
                    <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Welcome Back</h2>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 24 }}>
                        Sign in with your Faculty ID to access your dashboard
                    </p>

                    {error && (
                        <div className="alert alert-error" style={{ marginBottom: 16 }}>
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label className="form-label">Faculty ID</label>
                            <input
                                className="form-control"
                                type="text"
                                placeholder="e.g. VNR001"
                                value={form.username}
                                onChange={(e) => setForm({ ...form, username: e.target.value })}
                                autoComplete="username"
                                autoFocus
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Password</label>
                            <input
                                className="form-control"
                                type="password"
                                placeholder="Enter your password"
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                                autoComplete="current-password"
                            />
                            <p className="form-hint">Default mentor password: <strong>vnrvjiet</strong></p>
                        </div>
                        <button
                            className="btn btn-primary btn-lg w-full"
                            type="submit"
                            disabled={loading}
                            style={{ marginTop: 8 }}
                        >
                            {loading ? <span className="spinner" /> : null}
                            {loading ? 'Signing In...' : 'Sign In'}
                        </button>
                    </form>
                </div>
                <div className="login-footer">
                    Vallurupalli Nageswara Rao Vignana Jyothi Institute of Engineering &amp; Technology
                </div>
            </div>
        </div>
    );
}
