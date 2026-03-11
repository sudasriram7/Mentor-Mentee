import { useState, useEffect } from 'react';
import { CalendarDays, Lock, Unlock, Plus, X, CheckCircle } from 'lucide-react';
import api from '../../lib/api';

function PageHeader({ title, subtitle, action }) {
    return (
        <div className="main-header">
            <div>
                <div className="page-title">{title}</div>
                <div className="page-subtitle">{subtitle}</div>
            </div>
            {action}
        </div>
    );
}

function CycleModal({ onClose, onSave }) {
    const [form, setForm] = useState({ academicYear: '', reviewType: '', startDate: '', endDate: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSave = async () => {
        setError('');
        if (!form.academicYear || !form.reviewType || !form.startDate || !form.endDate)
            return setError('All fields are required');
        setLoading(true);
        try {
            await api.post('/cycles', form);
            onSave();
            onClose();
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to create cycle');
        } finally { setLoading(false); }
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <span className="modal-title">Create Review Cycle</span>
                    <button className="btn btn-outline btn-sm" onClick={onClose}><X size={14} /></button>
                </div>
                <div className="modal-body">
                    {error && <div className="alert alert-error">{error}</div>}
                    <div className="form-group">
                        <label className="form-label">Academic Year</label>
                        <input className="form-control" placeholder="e.g. 2025-26" value={form.academicYear}
                            onChange={(e) => setForm({ ...form, academicYear: e.target.value })} />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Review Type</label>
                        <select className="form-control" value={form.reviewType}
                            onChange={(e) => setForm({ ...form, reviewType: e.target.value })}>
                            <option value="">Select type</option>
                            <option value="Mid-Sem">Mid-Semester</option>
                            <option value="End-Sem">End-Semester</option>
                            <option value="Special">Special Review</option>
                        </select>
                    </div>
                    <div className="grid-2">
                        <div className="form-group">
                            <label className="form-label">Start Date</label>
                            <input className="form-control" type="date" value={form.startDate}
                                onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">End Date</label>
                            <input className="form-control" type="date" value={form.endDate}
                                onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                        </div>
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-outline" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
                        {loading ? <span className="spinner" style={{ borderTopColor: 'white' }} /> : null}
                        Create Cycle
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function CyclesPage() {
    const [cycles, setCycles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [alert, setAlert] = useState(null);

    const fetchCycles = async () => {
        setLoading(true);
        try { const { data } = await api.get('/cycles'); setCycles(data); }
        catch { setAlert({ type: 'error', msg: 'Failed to load cycles' }); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchCycles(); }, []);

    const toggleLock = async (cycle) => {
        try {
            await api.put(`/cycles/${cycle.id}/lock`, { isLocked: !cycle.isLocked });
            setAlert({ type: 'success', msg: `Cycle ${cycle.isLocked ? 'unlocked' : 'locked'} successfully` });
            fetchCycles();
        } catch (err) { setAlert({ type: 'error', msg: err.response?.data?.error || 'Failed' }); }
    };

    return (
        <>
            <PageHeader title="Review Cycles" subtitle="Manage academic review periods"
                action={<button className="btn btn-primary" onClick={() => setShowModal(true)}><Plus size={16} />New Cycle</button>} />
            <div className="main-content">
                {alert && (
                    <div className={`alert alert-${alert.type}`}>
                        {alert.type === 'success' && <CheckCircle size={16} />}
                        {alert.msg}
                        <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer' }}
                            onClick={() => setAlert(null)}><X size={14} /></button>
                    </div>
                )}

                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 24 }}>
                    {[
                        { label: 'Total Cycles', value: cycles.length, icon: CalendarDays, cls: 'blue' },
                        { label: 'Active', value: cycles.filter(c => !c.isLocked && new Date(c.endDate) >= new Date()).length, icon: CheckCircle, cls: 'green' },
                        { label: 'Locked', value: cycles.filter(c => c.isLocked).length, icon: Lock, cls: 'red' },
                    ].map((s) => (
                        <div className="stat-card" key={s.label}>
                            <div className={`stat-icon ${s.cls}`}><s.icon size={22} /></div>
                            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
                        </div>
                    ))}
                </div>

                <div className="card">
                    <div className="card-header">
                        <div>
                            <div className="card-title">All Review Cycles</div>
                            <div className="card-subtitle">Click the lock button to control submissions</div>
                        </div>
                    </div>
                    <div className="table-wrap">
                        {loading ? (
                            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>
                        ) : cycles.length === 0 ? (
                            <div className="empty-state">
                                <CalendarDays size={56} />
                                <h3>No Review Cycles</h3>
                                <p>Create your first review cycle to get started</p>
                            </div>
                        ) : (
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Academic Year</th>
                                        <th>Review Type</th>
                                        <th>Start Date</th>
                                        <th>End Date</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {cycles.map((c) => {
                                        const isExpired = new Date(c.endDate) < new Date();
                                        return (
                                            <tr key={c.id}>
                                                <td><strong>{c.academicYear}</strong></td>
                                                <td><span className="badge badge-primary">{c.reviewType}</span></td>
                                                <td>{new Date(c.startDate).toLocaleDateString('en-IN')}</td>
                                                <td>{new Date(c.endDate).toLocaleDateString('en-IN')}</td>
                                                <td>
                                                    {c.isLocked ? (
                                                        <span className="badge badge-danger"><Lock size={10} />Locked</span>
                                                    ) : isExpired ? (
                                                        <span className="badge badge-warning">Expired</span>
                                                    ) : (
                                                        <span className="badge badge-success">Active</span>
                                                    )}
                                                </td>
                                                <td>
                                                    <button className={`btn btn-sm ${c.isLocked ? 'btn-success' : 'btn-danger'}`}
                                                        onClick={() => toggleLock(c)}>
                                                        {c.isLocked ? <><Unlock size={13} /> Unlock</> : <><Lock size={13} /> Lock</>}
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
            {showModal && <CycleModal onClose={() => setShowModal(false)} onSave={fetchCycles} />}
        </>
    );
}
