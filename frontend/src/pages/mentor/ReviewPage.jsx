import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { Save, Sparkles, AlertCircle, CheckCircle, ArrowLeft, User } from 'lucide-react';
import api from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

export default function ReviewPage() {
    const { studentId } = useParams();
    const [searchParams] = useSearchParams();
    const cycleId = searchParams.get('cycleId');
    const navigate = useNavigate();
    const { user } = useAuth();

    const [student, setStudent] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [answers, setAnswers] = useState({}); // questionId → { selectedOption, comment }
    const [mentorNote, setMentorNote] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [generatingAI, setGeneratingAI] = useState(false);
    const [summary, setSummary] = useState(null);
    const [errors, setErrors] = useState({});
    const [alert, setAlert] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [qRes, aRes, sumRes] = await Promise.all([
                    api.get('/questions'),
                    api.get(`/responses?studentId=${studentId}&cycleId=${cycleId}`),
                    api.get(`/ai/summaries?studentId=${studentId}&cycleId=${cycleId}`),
                ]);

                // Try to get student from allocations
                const allocRes = await api.get(`/allocations?cycleId=${cycleId}`);
                const alloc = allocRes.data.find((a) => String(a.studentId) === String(studentId));
                setStudent(alloc?.student || null);

                setQuestions(qRes.data);
                const pre = {};
                aRes.data.forEach((r) => {
                    pre[r.questionId] = { selectedOption: r.selectedOption, comment: r.comment || '' };
                });
                setAnswers(pre);
                if (sumRes.data.length) {
                    const s = sumRes.data[0];
                    if (s.summaryText) setSummary(s);
                }
            } catch { }
            finally { setLoading(false); }
        };
        fetchData();
    }, [studentId, cycleId]);

    const setAnswer = (qId, option) => {
        setAnswers((prev) => ({ ...prev, [qId]: { ...prev[qId], selectedOption: option, comment: prev[qId]?.comment || '' } }));
        setErrors((prev) => { const e = { ...prev }; delete e[qId]; return e; });
    };

    const setComment = (qId, comment) => {
        setAnswers((prev) => ({ ...prev, [qId]: { ...prev[qId], comment } }));
    };

    const validate = () => {
        const newErrors = {};
        questions.forEach((q) => {
            if (!answers[q.id]?.selectedOption) {
                newErrors[q.id] = 'This question is required';
            } else if (
                ['emotional', 'attendance'].includes(q.category) &&
                answers[q.id]?.selectedOption === 'D' &&
                !answers[q.id]?.comment?.trim()
            ) {
                newErrors[q.id] = 'A comment is required when selecting option D';
            }
        });
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) {
            setAlert({ type: 'error', msg: 'Please answer all questions and add required comments' });
            return;
        }
        setSubmitting(true);
        try {
            const responses = questions.map((q) => ({
                questionId: q.id,
                selectedOption: answers[q.id]?.selectedOption,
                comment: answers[q.id]?.comment || null,
            }));
            const { data } = await api.post('/responses', {
                studentId: parseInt(studentId), cycleId: parseInt(cycleId), responses, mentorNote,
            });
            setAlert({ type: 'success', msg: `Responses saved! Risk Level: ${data.riskLevel}` });
        } catch (err) {
            setAlert({ type: 'error', msg: err.response?.data?.error || 'Submission failed' });
        } finally { setSubmitting(false); }
    };

    const handleGenerateAI = async () => {
        setGeneratingAI(true);
        try {
            const { data } = await api.post('/ai/summary', {
                studentId: parseInt(studentId), cycleId: parseInt(cycleId),
            });
            setSummary(data);
            setAlert({ type: 'success', msg: 'AI summary generated!' });

            // Also generate interventions
            await api.post('/ai/interventions', {
                studentId: parseInt(studentId), cycleId: parseInt(cycleId),
            });
            // Refresh to get interventions
            const sumRes = await api.get(`/ai/summaries?studentId=${studentId}&cycleId=${cycleId}`);
            if (sumRes.data.length) setSummary(sumRes.data[0]);
        } catch (err) {
            setAlert({ type: 'error', msg: err.response?.data?.error || 'AI generation failed' });
        } finally { setGeneratingAI(false); }
    };

    const CATEGORY_LABELS = { attendance: 'Attendance', backlog: 'Academic Backlogs', emotional: 'Emotional Wellbeing', general: 'General Assessment' };
    const sortedQuestions = [...questions].sort((a, b) => a.id - b.id);
    
    // Create a map of question ID to its sequential number
    const questionNumbers = {};
    sortedQuestions.forEach((q, idx) => {
        questionNumbers[q.id] = idx + 1;
    });
    
    const grouped = sortedQuestions.reduce((acc, q) => {
        if (!acc[q.category]) acc[q.category] = [];
        acc[q.category].push(q);
        return acc;
    }, {});

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh', color: 'var(--text-muted)' }}>
            Loading review form...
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
                        <div className="page-title">{student?.name || 'Student Review'}</div>
                    </div>
                    <div className="page-subtitle">{student?.rollNumber} • {student?.branch} • Year {student?.year}</div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    <button className="btn btn-outline" onClick={handleGenerateAI} disabled={generatingAI}>
                        {generatingAI ? <span className="spinner" style={{ borderTopColor: 'var(--primary)' }} /> : <Sparkles size={16} />}
                        {generatingAI ? 'Generating...' : 'Generate AI Summary'}
                    </button>
                    <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
                        {submitting ? <span className="spinner" style={{ borderTopColor: 'white' }} /> : <Save size={16} />}
                        {submitting ? 'Saving...' : 'Save Responses'}
                    </button>
                </div>
            </div>

            <div className="main-content">
                {alert && (
                    <div className={`alert alert-${alert.type}`} style={{ marginBottom: 20 }}>
                        {alert.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                        {alert.msg}
                        <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer' }}
                            onClick={() => setAlert(null)}>✕</button>
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 22 }}>
                    {/* Left: Questionnaire */}
                    <div>
                        {Object.entries(grouped).map(([category, qs]) => (
                            <div key={category} style={{ marginBottom: 24 }}>
                                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 10 }}>
                                    {CATEGORY_LABELS[category] || category}
                                </div>
                                {qs.map((q, idx) => {
                                    const ans = answers[q.id];
                                    const hasError = errors[q.id];
                                    const needsComment = ['emotional', 'attendance'].includes(q.category) && ans?.selectedOption === 'D';
                                    const questionNumber = questionNumbers[q.id];
                                    return (
                                        <div key={q.id} className={`question-card ${ans?.selectedOption ? 'answered' : ''} ${hasError ? 'error-q' : ''}`}>
                                            <div className="question-header">
                                                <div className="question-num">Question {questionNumber}</div>
                                                <div className="question-text">{q.questionText}</div>
                                                {hasError && <div style={{ fontSize: 12, color: 'var(--danger)', marginTop: 4 }}>{errors[q.id]}</div>}
                                            </div>
                                            <div className="question-options">
                                                {['A', 'B', 'C', 'D'].map((opt) => {
                                                    const optText = q[`option${opt}`];
                                                    return (
                                                        <label key={opt} className={`option-label ${ans?.selectedOption === opt ? 'selected' : ''}`}>
                                                            <input type="radio" name={`q_${q.id}`} value={opt}
                                                                checked={ans?.selectedOption === opt}
                                                                onChange={() => setAnswer(q.id, opt)} />
                                                            <span className="option-letter">{opt}</span>
                                                            <span className="option-text">{optText}</span>
                                                        </label>
                                                    );
                                                })}
                                                {needsComment && (
                                                    <div style={{ marginTop: 8 }}>
                                                        <textarea
                                                            className="form-control"
                                                            rows={2}
                                                            placeholder="Comment required for option D — please describe the situation..."
                                                            value={ans?.comment || ''}
                                                            onChange={(e) => setComment(q.id, e.target.value)}
                                                            style={{ resize: 'vertical', fontSize: 13 }}
                                                        />
                                                        {errors[q.id] && <div className="form-error">{errors[q.id]}</div>}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>

                    {/* Right: Mentor Notes + AI Summary */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                        {/* Mentor Note */}
                        <div className="card">
                            <div className="card-header"><div className="card-title">Mentor Notes</div></div>
                            <div className="card-body">
                                <textarea
                                    className="form-control"
                                    rows={6}
                                    placeholder="Write your private observations about this student..."
                                    value={mentorNote}
                                    onChange={(e) => setMentorNote(e.target.value)}
                                    style={{ resize: 'vertical' }}
                                />
                                <p className="form-hint">These notes are used by the AI to generate the summary</p>
                            </div>
                        </div>

                        {/* AI Summary */}
                        {summary && (
                            <div>
                                <div className="ai-section">
                                    <div className="ai-header">
                                        <div className="ai-badge"><Sparkles size={12} /> AI Summary</div>
                                        {summary.riskLevel && (
                                            <span className={`badge ${summary.riskLevel === 'HIGH' ? 'badge-danger' : summary.riskLevel === 'MEDIUM' ? 'badge-warning' : 'badge-success'}`}>
                                                {summary.riskLevel} Risk
                                            </span>
                                        )}
                                    </div>
                                    <p className="ai-text">{summary.summaryText}</p>
                                </div>

                                {summary.aiSuggestions && (
                                    <div style={{ marginTop: 16, background: '#fefce8', border: '1px solid #fde68a', borderRadius: 'var(--radius)', padding: '18px 20px' }}>
                                        <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8, color: '#92400e' }}>
                                            🎯 AI-Suggested Interventions
                                        </div>
                                        <pre style={{ fontSize: 13, lineHeight: 1.75, whiteSpace: 'pre-wrap', fontFamily: 'inherit', color: 'var(--text-primary)' }}>
                                            {summary.aiSuggestions}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Progress indicator */}
                        <div className="card">
                            <div className="card-body" style={{ padding: 16 }}>
                                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Progress</div>
                                <div style={{ height: 8, background: 'var(--border)', borderRadius: 4, overflow: 'hidden' }}>
                                    <div style={{
                                        height: '100%',
                                        width: `${questions.length > 0 ? (Object.values(answers).filter(a => a?.selectedOption).length / questions.length) * 100 : 0}%`,
                                        background: 'var(--primary)', borderRadius: 4, transition: 'width 0.3s'
                                    }} />
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                                    {Object.values(answers).filter(a => a?.selectedOption).length} / {questions.length} answered
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
