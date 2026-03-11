import { useState, useEffect } from 'react';
import { CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import api from '../../lib/api';

function PageHeader({ title, subtitle }) {
    return (
        <div className="main-header">
            <div>
                <div className="page-title">{title}</div>
                <div className="page-subtitle">{subtitle}</div>
            </div>
        </div>
    );
}

export default function AuditPage() {
    const [cycles, setCycles] = useState([]);
    const [selectedCycle, setSelectedCycle] = useState('');
    const [allocations, setAllocations] = useState([]);
    const [summaries, setSummaries] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        api.get('/cycles').then(({ data }) => { setCycles(data); if (data.length) setSelectedCycle(data[0].id); });
    }, []);

    useEffect(() => {
        if (!selectedCycle) return;
        setLoading(true);
        Promise.all([
            api.get(`/allocations?cycleId=${selectedCycle}`),
            api.get(`/ai/summaries?cycleId=${selectedCycle}`),
        ]).then(([aRes, sRes]) => {
            setAllocations(aRes.data);
            setSummaries(sRes.data);
        }).catch(() => { }).finally(() => setLoading(false));
    }, [selectedCycle]);

    // Compute completion: if a review summary exists for a mentor-student pair, it's reviewed
    const summarySet = new Set(summaries.map((s) => `${s.mentorId}_${s.studentId}`));

    const mentorStats = {};
    allocations.forEach((a) => {
        if (!mentorStats[a.mentorId]) {
            mentorStats[a.mentorId] = { mentor: a.mentor, total: 0, reviewed: 0 };
        }
        mentorStats[a.mentorId].total++;
        if (summarySet.has(`${a.mentorId}_${a.studentId}`)) {
            mentorStats[a.mentorId].reviewed++;
        }
    });

    const rows = Object.values(mentorStats);
    const totalPending = rows.reduce((acc, r) => acc + (r.total - r.reviewed), 0);
    const completed = rows.filter((r) => r.reviewed === r.total && r.total > 0).length;

    return (
        <>
            <PageHeader title="Audit & Progress" subtitle="Monitor mentor review completion status" />
            <div className="main-content">

                <div className="card" style={{ marginBottom: 22 }}>
                    <div className="card-body" style={{ padding: '14px 22px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                            <label className="form-label" style={{ marginBottom: 0, minWidth: 100 }}>Review Cycle:</label>
                            <select className="form-control" style={{ width: 240, marginBottom: 0 }} value={selectedCycle}
                                onChange={(e) => setSelectedCycle(e.target.value)}>
                                {cycles.map((c) => <option key={c.id} value={c.id}>{c.academicYear} — {c.reviewType}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 24 }}>
                    {[
                        { label: 'Mentors Completed', value: completed, cls: 'green', icon: CheckCircle },
                        { label: 'Pending Reviews', value: totalPending, cls: 'amber', icon: Clock },
                        { label: 'Incomplete Mentors', value: rows.filter(r => r.reviewed < r.total).length, cls: 'red', icon: AlertTriangle },
                    ].map((s) => (
                        <div className="stat-card" key={s.label}>
                            <div className={`stat-icon ${s.cls}`}><s.icon size={22} /></div>
                            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
                        </div>
                    ))}
                </div>

                <div className="card">
                    <div className="card-header">
                        <div className="card-title">Mentor Completion Status</div>
                        <div className="card-subtitle">Read-only audit view — progress per mentor</div>
                    </div>
                    {loading ? (
                        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>
                    ) : rows.length === 0 ? (
                        <div className="empty-state">
                            <Clock size={48} /><h3>No Allocation Data</h3>
                            <p>Run allocation for the selected cycle first</p>
                        </div>
                    ) : (
                        <div className="table-wrap">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Mentor</th>
                                        <th>Department</th>
                                        <th>Total Students</th>
                                        <th>Reviewed</th>
                                        <th>Pending</th>
                                        <th>Progress</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => {
                                        const pct = r.total > 0 ? Math.round((r.reviewed / r.total) * 100) : 0;
                                        const pending = r.total - r.reviewed;
                                        return (
                                            <tr key={r.mentor?.id}>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                        <div className="user-avatar" style={{ width: 30, height: 30, fontSize: 12, background: 'var(--primary)' }}>
                                                            {r.mentor?.user?.name?.[0] || 'M'}
                                                        </div>
                                                        <span style={{ fontWeight: 500 }}>{r.mentor?.user?.name}</span>
                                                    </div>
                                                </td>
                                                <td>{r.mentor?.department}</td>
                                                <td>{r.total}</td>
                                                <td style={{ color: 'var(--success)', fontWeight: 600 }}>{r.reviewed}</td>
                                                <td style={{ color: pending > 0 ? 'var(--warning)' : 'var(--success)', fontWeight: 600 }}>{pending}</td>
                                                <td style={{ minWidth: 140 }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                        <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                                                            <div style={{ height: '100%', width: `${pct}%`, background: pct === 100 ? 'var(--success)' : pct > 50 ? 'var(--accent)' : 'var(--warning)', borderRadius: 3, transition: 'width 0.3s' }} />
                                                        </div>
                                                        <span style={{ fontSize: 12, fontWeight: 600, minWidth: 32 }}>{pct}%</span>
                                                    </div>
                                                </td>
                                                <td>
                                                    {pct === 100 ? (
                                                        <span className="badge badge-success"><CheckCircle size={10} /> Complete</span>
                                                    ) : pct === 0 ? (
                                                        <span className="badge badge-danger">Not Started</span>
                                                    ) : (
                                                        <span className="badge badge-warning"><Clock size={10} /> In Progress</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
