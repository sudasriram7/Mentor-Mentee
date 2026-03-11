import { useState, useEffect } from 'react';
import {
    BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { BarChart3, Users, AlertTriangle, HeartHandshake } from 'lucide-react';
import api from '../../lib/api';

const COLORS = ['#1a3a6b', '#c8972b', '#16a34a', '#dc2626', '#7c3aed', '#0ea5e9'];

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

function FilterBar({ cycles, filters, setFilters }) {
    return (
        <div className="card" style={{ marginBottom: 22 }}>
            <div className="card-body" style={{ padding: '14px 22px' }}>
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 13, color: 'var(--text-secondary)', minWidth: 60 }}>Filters:</strong>
                    <select className="form-control" style={{ width: 220, marginBottom: 0 }} value={filters.cycleId}
                        onChange={(e) => setFilters({ ...filters, cycleId: e.target.value })}>
                        <option value="">All Cycles</option>
                        {cycles.map((c) => <option key={c.id} value={c.id}>{c.academicYear} — {c.reviewType}</option>)}
                    </select>
                    <select className="form-control" style={{ width: 140, marginBottom: 0 }} value={filters.branch}
                        onChange={(e) => setFilters({ ...filters, branch: e.target.value })}>
                        <option value="">All Branches</option>
                        <option value="CSE">CSE</option>
                        <option value="CSBS">CSBS</option>
                    </select>
                    <select className="form-control" style={{ width: 120, marginBottom: 0 }} value={filters.year}
                        onChange={(e) => setFilters({ ...filters, year: e.target.value })}>
                        <option value="">All Years</option>
                        <option value="1">Year 1</option>
                        <option value="2">Year 2</option>
                        <option value="3">Year 3</option>
                        <option value="4">Year 4</option>
                    </select>
                </div>
            </div>
        </div>
    );
}

export default function AnalyticsPage() {
    const [cycles, setCycles] = useState([]);
    const [filters, setFilters] = useState({ cycleId: '', branch: '', year: '' });
    const [overview, setOverview] = useState(null);
    const [attendance, setAttendance] = useState([]);
    const [backlogs, setBacklogs] = useState(null);
    const [counseling, setCounseling] = useState(null);
    const [risk, setRisk] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get('/cycles').then(({ data }) => setCycles(data));
    }, []);

    useEffect(() => {
        fetchAll();
    }, [filters]);

    const buildQuery = () => {
        const params = new URLSearchParams();
        if (filters.cycleId) params.append('cycleId', filters.cycleId);
        if (filters.branch) params.append('branch', filters.branch);
        if (filters.year) params.append('year', filters.year);
        return params.toString();
    };

    const fetchAll = async () => {
        setLoading(true);
        const q = buildQuery();
        try {
            const [ov, att, blg, cns, rsk] = await Promise.all([
                api.get('/analytics/overview'),
                api.get(`/analytics/attendance${q ? '?' + q : ''}`),
                api.get(`/analytics/backlogs${q ? '?' + q : ''}`),
                api.get(`/analytics/counseling${q ? '?' + q : ''}`),
                api.get(`/analytics/risk${q ? '?' + q : ''}`),
            ]);
            setOverview(ov.data);
            setAttendance(att.data.slice(0, 15).map((a) => ({
                name: a.student?.rollNumber || 'N/A',
                score: a.avgAttendanceScore,
            })));
            setBacklogs(blg.data);
            setCounseling(cns.data);
            setRisk(rsk.data);
        } catch { }
        finally { setLoading(false); }
    };

    const backlogChartData = backlogs
        ? Object.entries(backlogs.distribution).map(([opt, val]) => ({
            name: backlogs.labels?.[opt] || opt, value: val,
        }))
        : [];

    const riskChartData = risk
        ? [
            { name: 'Low Risk', value: risk.distribution.LOW, color: '#16a34a' },
            { name: 'Medium Risk', value: risk.distribution.MEDIUM, color: '#d97706' },
            { name: 'High Risk', value: risk.distribution.HIGH, color: '#dc2626' },
        ]
        : [];

    return (
        <>
            <PageHeader title="Analytics & Insights" subtitle="Visual analysis of student performance data" />
            <div className="main-content">
                <FilterBar cycles={cycles} filters={filters} setFilters={setFilters} />

                {/* Overview Stats */}
                {overview && (
                    <div className="stats-grid" style={{ marginBottom: 24 }}>
                        {[
                            { label: 'Total Students', value: overview.totalStudents, cls: 'blue', icon: Users },
                            { label: 'Total Faculty', value: overview.totalFaculty, cls: 'green', icon: Users },
                            { label: 'Review Cycles', value: overview.totalCycles, cls: 'amber', icon: BarChart3 },
                            { label: 'High Risk Students', value: overview.riskDistribution?.HIGH || 0, cls: 'red', icon: AlertTriangle },
                            { label: 'Need Counseling', value: counseling?.studentsNeedingCounseling || 0, cls: 'purple', icon: HeartHandshake },
                        ].map((s) => (
                            <div className="stat-card" key={s.label}>
                                <div className={`stat-icon ${s.cls}`}><s.icon size={22} /></div>
                                <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
                            </div>
                        ))}
                    </div>
                )}

                {loading ? (
                    <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>Loading analytics...</div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                        {/* Attendance Chart */}
                        <div className="card">
                            <div className="card-header">
                                <div className="card-title">Attendance Score by Student</div>
                                <div className="card-subtitle">Score 0–3 per questionnaire (higher = better)</div>
                            </div>
                            <div className="card-body">
                                {attendance.length === 0 ? (
                                    <div className="empty-state" style={{ padding: 40 }}>
                                        <BarChart3 size={40} /><h3>No Attendance Data</h3>
                                        <p>Submit mentor reviews to see attendance analytics</p>
                                    </div>
                                ) : (
                                    <ResponsiveContainer width="100%" height={260}>
                                        <BarChart data={attendance} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                                            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                            <YAxis domain={[0, 3]} tick={{ fontSize: 11 }} />
                                            <Tooltip />
                                            <Bar dataKey="score" fill="var(--primary)" radius={[4, 4, 0, 0]} name="Avg Score" />
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        </div>

                        <div className="grid-2">
                            {/* Backlog Distribution */}
                            <div className="card">
                                <div className="card-header">
                                    <div className="card-title">Backlog Distribution</div>
                                    <div className="card-subtitle">Across all reviewed students</div>
                                </div>
                                <div className="card-body">
                                    {backlogChartData.every(d => d.value === 0) ? (
                                        <div className="empty-state" style={{ padding: 30 }}>
                                            <AlertTriangle size={32} /><h3>No Data</h3>
                                        </div>
                                    ) : (
                                        <ResponsiveContainer width="100%" height={220}>
                                            <PieChart>
                                                <Pie data={backlogChartData} cx="50%" cy="50%" outerRadius={80}
                                                    dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                                    labelLine={false}>
                                                    {backlogChartData.map((_, idx) => (
                                                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                                                    ))}
                                                </Pie>
                                                <Tooltip />
                                                <Legend />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>
                            </div>

                            {/* Risk Distribution */}
                            <div className="card">
                                <div className="card-header">
                                    <div className="card-title">At-Risk Distribution</div>
                                    <div className="card-subtitle">Student risk level breakdown</div>
                                </div>
                                <div className="card-body">
                                    {riskChartData.every(d => d.value === 0) ? (
                                        <div className="empty-state" style={{ padding: 30 }}>
                                            <AlertTriangle size={32} /><h3>No Data</h3>
                                        </div>
                                    ) : (
                                        <ResponsiveContainer width="100%" height={220}>
                                            <PieChart>
                                                <Pie data={riskChartData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                                                    {riskChartData.map((d, i) => <Cell key={i} fill={d.color} />)}
                                                </Pie>
                                                <Tooltip />
                                                <Legend />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Counseling Needs */}
                        {counseling && counseling.students?.length > 0 && (
                            <div className="card">
                                <div className="card-header">
                                    <div className="card-title" style={{ color: 'var(--danger)' }}>
                                        ⚠ Students Needing Counseling ({counseling.studentsNeedingCounseling})
                                    </div>
                                    <div className="card-subtitle">Scored "D" on emotional support questions</div>
                                </div>
                                <div className="table-wrap">
                                    <table className="table">
                                        <thead>
                                            <tr><th>Roll Number</th><th>Name</th><th>Branch</th><th>Year</th></tr>
                                        </thead>
                                        <tbody>
                                            {counseling.students.map((s) => (
                                                <tr key={s.id}>
                                                    <td><code>{s.rollNumber}</code></td>
                                                    <td>{s.name}</td>
                                                    <td>{s.branch}</td>
                                                    <td>Year {s.year}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
