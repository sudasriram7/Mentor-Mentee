import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Sparkles, AlertTriangle } from 'lucide-react';
import api from '../../lib/api';

export default function ReviewHistory() {
    const { studentId } = useParams();
    const [searchParams] = useSearchParams();
    const cycleId = searchParams.get('cycleId');
    const navigate = useNavigate();

    const [summaries, setSummaries] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(true);
    const [responses, setResponses] = useState([]);

    useEffect(() => {
        Promise.all([
            api.get(`/ai/summaries?studentId=${studentId}`),
            api.get(`/responses?studentId=${studentId}`),
        ]).then(([sRes, rRes]) => {
            setSummaries(sRes.data);
            setResponses(rRes.data);
            if (sRes.data.length) setSelected(sRes.data[0]);
        }).catch(() => { }).finally(() => setLoading(false));
    }, [studentId]);

    const relatedResponses = responses.filter(
        (r) => selected && r.reviewCycleId === selected.reviewCycleId
    );

    const RISK_COLORS = { LOW: 'var(--success)', MEDIUM: 'var(--warning)', HIGH: 'var(--danger)' };

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh', color: 'var(--text-muted)' }}>
            Loading history...
        </div>
    );

    return (
        <>
            <div className="main-header">
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => navigate('/mentor')}>
                            <ArrowLeft size={14} /> Back
                        </button>
                        <div className="page-title">Review History</div>
                    </div>
                    <div className="page-subtitle">All past reviews for this student</div>
                </div>
            </div>

            <div className="main-content">
                {summaries.length === 0 ? (
                    <div className="empty-state card" style={{ padding: 60 }}>
                        <Sparkles size={56} /><h3>No Review History</h3>
                        <p>Complete a review to see the history here</p>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 22 }}>
                        {/* Cycle list */}
                        <div className="card" style={{ height: 'fit-content' }}>
                            <div className="card-header"><div className="card-title">Cycles</div></div>
                            <div>
                                {summaries.map((s) => (
                                    <div
                                        key={s.id}
                                        onClick={() => setSelected(s)}
                                        style={{
                                            padding: '12px 18px', cursor: 'pointer', borderBottom: '1px solid var(--border-light)',
                                            background: selected?.id === s.id ? '#f0f4f8' : '',
                                            borderLeft: selected?.id === s.id ? `3px solid var(--primary)` : '3px solid transparent',
                                        }}
                                    >
                                        <div style={{ fontWeight: 600, fontSize: 13 }}>{s.reviewCycle?.academicYear || 'Cycle'}</div>
                                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.reviewCycle?.reviewType}</div>
                                        <div style={{ marginTop: 4 }}>
                                            <span style={{ fontSize: 11.5, fontWeight: 700, color: RISK_COLORS[s.riskLevel] }}>
                                                ● {s.riskLevel} Risk
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Selected summary */}
                        {selected && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                                {selected.summaryText && (
                                    <div className="ai-section">
                                        <div className="ai-header">
                                            <div className="ai-badge"><Sparkles size={12} /> AI Review Summary</div>
                                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                                {new Date(selected.generatedAt).toLocaleDateString('en-IN')}
                                            </span>
                                        </div>
                                        <p className="ai-text">{selected.summaryText}</p>
                                    </div>
                                )}

                                {selected.aiSuggestions && (
                                    <div style={{ background: '#fefce8', border: '1px solid #fde68a', borderRadius: 'var(--radius)', padding: '18px 20px' }}>
                                        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8, color: '#92400e' }}>
                                            🎯 AI-Suggested Interventions
                                        </div>
                                        <pre style={{ fontSize: 13, lineHeight: 1.75, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                                            {selected.aiSuggestions}
                                        </pre>
                                    </div>
                                )}

                                {relatedResponses.length > 0 && (
                                    <div className="card">
                                        <div className="card-header"><div className="card-title">Questionnaire Responses (Read-only)</div></div>
                                        <div className="table-wrap">
                                            <table className="table">
                                                <thead>
                                                    <tr><th>Question</th><th>Selected</th><th>Comment</th></tr>
                                                </thead>
                                                <tbody>
                                                    {relatedResponses.map((r) => (
                                                        <tr key={r.id}>
                                                            <td style={{ maxWidth: 320, fontSize: 13 }}>{r.question?.questionText}</td>
                                                            <td>
                                                                <span className={`badge ${r.selectedOption === 'D' ? 'badge-danger' : r.selectedOption === 'C' ? 'badge-warning' : 'badge-success'}`}>
                                                                    {r.selectedOption}
                                                                </span>
                                                            </td>
                                                            <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                                                                {r.comment || '—'}
                                                            </td>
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
                )}
            </div>
        </>
    );
}
