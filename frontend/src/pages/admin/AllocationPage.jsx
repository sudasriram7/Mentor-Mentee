import { useState, useEffect } from 'react';
import { Users, Shuffle, ChevronDown, ChevronRight, AlertCircle, CheckCircle, X } from 'lucide-react';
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

function ReassignModal({ mapping, mentors, onClose, onSave }) {
    const [newMentorId, setNewMentorId] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSave = async () => {
        if (!newMentorId) return setError('Select a mentor');
        setLoading(true);
        try {
            await api.put(`/allocations/${mapping.id}/reassign`, { newMentorId: parseInt(newMentorId) });
            onSave();
            onClose();
        } catch (err) {
            setError(err.response?.data?.error || 'Reassignment failed');
        } finally { setLoading(false); }
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <span className="modal-title">Reassign Student</span>
                    <button className="btn btn-outline btn-sm" onClick={onClose}><X size={14} /></button>
                </div>
                <div className="modal-body">
                    {error && <div className="alert alert-error">{error}</div>}
                    <div style={{ marginBottom: 16, padding: '12px 14px', background: 'var(--surface-alt)', borderRadius: 'var(--radius-sm)', fontSize: 13 }}>
                        <strong>Student:</strong> {mapping.student?.name} ({mapping.student?.rollNumber})
                    </div>
                    <div className="form-group">
                        <label className="form-label">Assign to New Mentor</label>
                        <select className="form-control" value={newMentorId} onChange={(e) => setNewMentorId(e.target.value)}>
                            <option value="">Select mentor</option>
                            {mentors.map((m) => (
                                <option key={m.id} value={m.id}>{m.user?.name} — {m.department}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-outline" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
                        Confirm Reassignment
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function AllocationPage() {
    const [cycles, setCycles] = useState([]);
    const [selectedCycle, setSelectedCycle] = useState('');
    const [allocations, setAllocations] = useState([]);
    const [mentors, setMentors] = useState([]);
    const [loading, setLoading] = useState(false);
    const [allocating, setAllocating] = useState(false);
    const [expandedMentor, setExpandedMentor] = useState(null);
    const [reassign, setReassign] = useState(null);
    const [alert, setAlert] = useState(null);

    useEffect(() => {
        api.get('/cycles').then(({ data }) => { setCycles(data); if (data.length) setSelectedCycle(data[0].id); });
    }, []);

    useEffect(() => {
        if (!selectedCycle) return;
        fetchAllocations();
    }, [selectedCycle]);

    const fetchAllocations = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/allocations?cycleId=${selectedCycle}`);
            setAllocations(data);
            // extract unique mentors
            const mentorMap = {};
            data.forEach((a) => { if (a.mentor) mentorMap[a.mentorId] = a.mentor; });
            setMentors(Object.values(mentorMap));
        } catch (err) {
            setAlert({ type: 'error', msg: err.response?.data?.error || err.message || 'Failed to load allocations' });
        }
        finally { setLoading(false); }
    };

    const runAllocation = async () => {
        if (!selectedCycle) return setAlert({ type: 'error', msg: 'Select a review cycle first' });
        setAllocating(true);
        try {
            const { data } = await api.post('/allocate', { cycleId: parseInt(selectedCycle) });
            setAlert({ type: 'success', msg: `${data.message} — ${data.newAllocations} new allocations, ~${data.menteesPerMentor} mentees/mentor` });
            fetchAllocations();
        } catch (err) {
            setAlert({ type: 'error', msg: err.response?.data?.error || 'Allocation failed' });
        } finally { setAllocating(false); }
    };

    // Group allocations by mentor
    const byMentor = {};
    allocations.forEach((a) => {
        if (!byMentor[a.mentorId]) byMentor[a.mentorId] = { mentor: a.mentor, students: [] };
        byMentor[a.mentorId].students.push(a);
    });
    const mentorGroups = Object.values(byMentor);
    const allFaculty = [...new Set(allocations.map(a => a.mentor))].filter(Boolean);

    return (
        <>
            <PageHeader title="Mentor Allocation" subtitle="Assign students to mentors and manage mappings"
                action={
                    <div className="flex gap-3 items-center">
                        <select className="form-control" style={{ width: 220 }} value={selectedCycle}
                            onChange={(e) => setSelectedCycle(e.target.value)}>
                            {cycles.map((c) => <option key={c.id} value={c.id}>{c.academicYear} — {c.reviewType}</option>)}
                        </select>
                        <button className="btn btn-accent" onClick={runAllocation} disabled={allocating}>
                            {allocating ? <span className="spinner" style={{ borderTopColor: 'white' }} /> : <Shuffle size={16} />}
                            Generate Allocation
                        </button>
                    </div>
                }
            />
            <div className="main-content">
                {alert && (
                    <div className={`alert alert-${alert.type}`}>
                        {alert.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                        {alert.msg}
                        <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer' }}
                            onClick={() => setAlert(null)}><X size={14} /></button>
                    </div>
                )}

                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 24 }}>
                    {[
                        { label: 'Total Mentors', value: mentorGroups.length, cls: 'blue' },
                        { label: 'Total Students', value: allocations.length, cls: 'green' },
                        { label: 'Avg Mentees/Mentor', value: mentorGroups.length ? Math.round(allocations.length / mentorGroups.length) : 0, cls: 'amber' },
                    ].map((s) => (
                        <div className="stat-card" key={s.label}>
                            <div className={`stat-icon ${s.cls}`}><Users size={22} /></div>
                            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
                        </div>
                    ))}
                </div>

                <div className="card">
                    <div className="card-header">
                        <div className="card-title">Mentor–Mentee Mapping</div>
                        <div className="card-subtitle">Click a mentor row to expand and view assigned students</div>
                    </div>
                    {loading ? (
                        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading allocations...</div>
                    ) : mentorGroups.length === 0 ? (
                        <div className="empty-state">
                            <Users size={56} /><h3>No Allocations Yet</h3>
                            <p>Upload faculty and students, then click "Generate Allocation"</p>
                        </div>
                    ) : (
                        <div>
                            {mentorGroups.map(({ mentor, students }) => (
                                <div key={mentor?.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                                    <div
                                        style={{ padding: '14px 22px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                                        onClick={() => setExpandedMentor(expandedMentor === mentor?.id ? null : mentor?.id)}
                                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-alt)'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = ''}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                            <div className="user-avatar" style={{ background: 'var(--primary)' }}>
                                                {mentor?.user?.name?.[0] || 'M'}
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: 600, fontSize: 14 }}>{mentor?.user?.name}</div>
                                                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{mentor?.department} • {mentor?.user?.email}</div>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                            <span className="badge badge-primary">{students.length} students</span>
                                            {expandedMentor === mentor?.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                        </div>
                                    </div>

                                    {expandedMentor === mentor?.id && (
                                        <div style={{ padding: '0 22px 16px' }}>
                                            <table className="table" style={{ background: 'var(--surface-alt)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
                                                <thead>
                                                    <tr>
                                                        <th>Roll Number</th>
                                                        <th>Name</th>
                                                        <th>Branch</th>
                                                        <th>Year</th>
                                                        <th>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {students.map((s) => (
                                                        <tr key={s.id}>
                                                            <td><code style={{ fontSize: 12 }}>{s.student?.rollNumber}</code></td>
                                                            <td>{s.student?.name}</td>
                                                            <td><span className="badge badge-neutral">{s.student?.branch}</span></td>
                                                            <td>Year {s.student?.year}</td>
                                                            <td>
                                                                <button className="btn btn-outline btn-sm"
                                                                    onClick={() => setReassign({ ...s, allFaculty })}>
                                                                    <Shuffle size={12} /> Reassign
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {reassign && (
                <ReassignModal
                    mapping={reassign}
                    mentors={allFaculty}
                    onClose={() => setReassign(null)}
                    onSave={fetchAllocations}
                />
            )}
        </>
    );
}
