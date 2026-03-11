import { useState, useEffect } from 'react';
import { Download, FileText, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import api from '../../lib/api';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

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

function ExportCard({ title, description, icon: Icon, onExcelExport, onPdfExport, loading }) {
    return (
        <div className="card">
            <div className="card-header">
                <div>
                    <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Icon size={18} color="var(--primary)" />{title}
                    </div>
                    <div className="card-subtitle">{description}</div>
                </div>
            </div>
            <div className="card-body">
                <div style={{ display: 'flex', gap: 12 }}>
                    <button className="btn btn-success" onClick={onExcelExport} disabled={loading}>
                        <FileSpreadsheet size={15} /> Export Excel
                    </button>
                    <button className="btn btn-danger" onClick={onPdfExport} disabled={loading}>
                        <FileText size={15} /> Export PDF
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function ReportsPage() {
    const [cycles, setCycles] = useState([]);
    const [selectedCycle, setSelectedCycle] = useState('');
    const [loading, setLoading] = useState(false);
    const [alert, setAlert] = useState(null);

    useEffect(() => {
        api.get('/cycles').then(({ data }) => { setCycles(data); if (data.length) setSelectedCycle(data[0].id); });
    }, []);

    // ── Mentor-wise report ──────────────────────────────────────────────────────
    const fetchMentorData = async () => {
        setLoading(true);
        try {
            const { data: allocs } = await api.get(`/allocations?cycleId=${selectedCycle}`);
            return allocs.map((a) => ({
                'Mentor Name': a.mentor?.user?.name || '',
                'Department': a.mentor?.department || '',
                'Student Name': a.student?.name || '',
                'Roll Number': a.student?.rollNumber || '',
                'Branch': a.student?.branch || '',
                'Year': a.student?.year || '',
            }));
        } finally { setLoading(false); }
    };

    const exportMentorExcel = async () => {
        const rows = await fetchMentorData();
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Mentor Assignments');
        XLSX.writeFile(wb, `MentorReport_${selectedCycle}.xlsx`);
        setAlert({ type: 'success', msg: 'Mentor report exported!' });
    };

    const exportMentorPDF = async () => {
        const rows = await fetchMentorData();
        const doc = new jsPDF();
        doc.setFontSize(14);
        doc.text('VNR VJIET — Mentor-wise Report', 14, 18);
        autoTable(doc, {
            head: [Object.keys(rows[0] || {})],
            body: rows.map(Object.values),
            startY: 26, styles: { fontSize: 9 },
        });
        doc.save(`MentorReport_${selectedCycle}.pdf`);
        setAlert({ type: 'success', msg: 'PDF exported!' });
    };

    // ── At-Risk student list ────────────────────────────────────────────────────
    const fetchRiskData = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/analytics/risk${selectedCycle ? '?cycleId=' + selectedCycle : ''}`);
            return (data.summaries || []).map((s) => ({
                'Student Name': s.student?.name || '',
                'Roll Number': s.student?.rollNumber || '',
                'Branch': s.student?.branch || '',
                'Year': s.student?.year || '',
                'Risk Level': s.riskLevel,
                'Mentor': s.mentor?.user?.name || '',
            }));
        } finally { setLoading(false); }
    };

    const exportRiskExcel = async () => {
        const rows = await fetchRiskData();
        if (!rows.length) return setAlert({ type: 'error', msg: 'No at-risk data found' });
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'At-Risk Students');
        XLSX.writeFile(wb, `AtRisk_${selectedCycle}.xlsx`);
        setAlert({ type: 'success', msg: 'At-risk report exported!' });
    };

    const exportRiskPDF = async () => {
        const rows = await fetchRiskData();
        if (!rows.length) return setAlert({ type: 'error', msg: 'No at-risk data found' });
        const doc = new jsPDF();
        doc.setFontSize(14);
        doc.text('VNR VJIET — At-Risk Students Report', 14, 18);
        autoTable(doc, {
            head: [Object.keys(rows[0])],
            body: rows.map(Object.values),
            startY: 26, styles: { fontSize: 9 },
            didParseCell(data) {
                if (data.section === 'body' && data.column.index === 4) {
                    if (data.cell.text[0] === 'HIGH') data.cell.styles.textColor = [220, 38, 38];
                    if (data.cell.text[0] === 'MEDIUM') data.cell.styles.textColor = [217, 119, 6];
                }
            },
        });
        doc.save(`AtRisk_${selectedCycle}.pdf`);
        setAlert({ type: 'success', msg: 'PDF exported!' });
    };

    return (
        <>
            <PageHeader title="Reports & Exports" subtitle="Download mentor-wise and branch-wise reports" />
            <div className="main-content">
                {alert && (
                    <div className={`alert alert-${alert.type}`} style={{ marginBottom: 20 }}>
                        {alert.msg}
                        <button style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer' }}
                            onClick={() => setAlert(null)}>✕</button>
                    </div>
                )}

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

                <div className="grid-2">
                    <ExportCard
                        title="Mentor-wise Report"
                        description="All mentor–student assignments for selected cycle"
                        icon={FileSpreadsheet}
                        onExcelExport={exportMentorExcel}
                        onPdfExport={exportMentorPDF}
                        loading={loading}
                    />
                    <ExportCard
                        title="At-Risk Student List"
                        description="Students flagged as Medium or High risk"
                        icon={AlertTriangle}
                        onExcelExport={exportRiskExcel}
                        onPdfExport={exportRiskPDF}
                        loading={loading}
                    />
                </div>
            </div>
        </>
    );
}
