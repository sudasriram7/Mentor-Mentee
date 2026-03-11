import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, AlertTriangle, CheckCircle, Clock, User } from 'lucide-react';
import api from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const RISK_CONFIG = {
    LOW: { cls: 'badge-success', label: 'Low Risk', dotCls: 'low' },
    MEDIUM: { cls: 'badge-warning', label: 'Medium Risk', dotCls: 'medium' },
    HIGH: { cls: 'badge-danger', label: 'High Risk', dotCls: 'high' },
};

export default function MentorHome() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [cycles, setCycles] = useState([]);
    const [selectedCycle, setSelectedCycle] = useState('');
    const [allocations, setAllocations] = useState([]);
    const [summaries, setSummaries] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/cycles').then(({ data }) => {
            const active = data.filter(c => !c.isLocked && new Date(c.endDate) >= new Date());
            setCycles(active.length ? active : data);
            if (data.length) setSelectedCycle((active.length ? active : data)[0].id);
        });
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

    const summaryMap = {};
    summaries.forEach((s) => { summaryMap[s.studentId] = s; });

    const reviewed = allocations.filter((a) => summaryMap[a.studentId]?.summaryText);
    const pending = allocations.filter((a) => !summaryMap[a.studentId]?.summaryText);
    const highRisk = allocations.filter((a) => summaryMap[a.studentId]?.riskLevel === 'HIGH');

    return (
        <>
            <div className="main-header">
                <div>
                    <div className="page-title">My Mentees</div>
                    <div className="page-subtitle">Review and track your assigned students</div>
                </div>
                <select className="form-control" style={{ width: 240 }} value={selectedCycle}
                    onChange={(e) => setSelectedCycle(e.target.value)}>
                    {cycles.map((c) => <option key={c.id} value={c.id}>{c.academicYear} — {c.reviewType}</option>)}
                </select>
            </div>

            <div className="main-content">
                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4,1fr)', marginBottom: 24 }}>
                    {[
                        { label: 'Total Mentees', value: allocations.length, cls: 'blue', icon: User },
                        { label: 'Reviewed', value: reviewed.length, cls: 'green', icon: CheckCircle },
                        { label: 'Pending', value: pending.length, cls: 'amber', icon: Clock },
                        { label: 'High Risk', value: highRisk.length, cls: 'red', icon: AlertTriangle },
                    ].map((s) => (
                        <div className="stat-card" key={s.label}>
                            <div className={`stat-icon ${s.cls}`}><s.icon size={22} /></div>
                            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
                        </div>
                    ))}
                </div>

                {highRisk.length > 0 && (
                    <div className="alert alert-error" style={{ marginBottom: 18 }}>
                        <AlertTriangle size={16} />
                        <strong>{highRisk.length} student(s) flagged as High Risk</strong>
                        {' '}— Please review them urgently.
                    </div>
                )}

                <div className="card">
                    <div className="card-header">
                        <div className="card-title">Assigned Students</div>
                        <div className="card-subtitle">Click a student to start or continue their review</div>
                    </div>
                    {loading ? (
                        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>
                    ) : allocations.length === 0 ? (
                        <div className="empty-state">
                            <User size={56} /><h3>No Students Assigned</h3>
                            <p>Contact the admin to run the allocation for this cycle</p>
                        </div>
                    ) : (
                        <div className="table-wrap">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Student</th>
                                        <th>Roll Number</th>
                                        <th>Branch</th>
                                        <th>Year</th>
                                        <th>Risk Level</th>
                                        <th>Status</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {allocations.map((a) => {
                                        const sum = summaryMap[a.studentId];
                                        const isDone = sum?.summaryText;
                                        const riskLevel = sum?.riskLevel || null;
                                        const rc = riskLevel && RISK_CONFIG[riskLevel];
                                        return (
                                            <tr key={a.id} style={riskLevel === 'HIGH' ? { background: '#fff5f5' } : {}}>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                        {riskLevel === 'HIGH' && <AlertTriangle size={14} color="var(--danger)" />}
                                                        <span style={{ fontWeight: 500 }}>{a.student?.name}</span>
                                                    </div>
                                                </td>
                                                <td><code style={{ fontSize: 12 }}>{a.student?.rollNumber}</code></td>
                                                <td><span className="badge badge-neutral">{a.student?.branch}</span></td>
                                                <td>Year {a.student?.year}</td>
                                                <td>
                                                    {rc ? (
                                                        <span className={`badge ${rc.cls}`}>{rc.label}</span>
                                                    ) : <span className="badge badge-neutral">—</span>}
                                                </td>
                                                <td>
                                                    {isDone ? (
                                                        <span className="badge badge-success"><CheckCircle size={10} />Reviewed</span>
                                                    ) : (
                                                        <span className="badge badge-warning"><Clock size={10} />Pending</span>
                                                    )}
                                                </td>
                                                <td>
                                                    <div style={{ display: 'flex', gap: 8 }}>
                                                        <button className="btn btn-primary btn-sm"
                                                            onClick={() => navigate(`/mentor/review/${a.student?.id}?cycleId=${selectedCycle}`)}>
                                                            <ClipboardList size={13} /> {isDone ? 'Re-review' : 'Review'}
                                                        </button>
                                                        {isDone && (
                                                            <button className="btn btn-outline btn-sm"
                                                                onClick={() => navigate(`/mentor/history/${a.student?.id}?cycleId=${selectedCycle}`)}>
                                                                History
                                                            </button>
                                                        )}
                                                    </div>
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
