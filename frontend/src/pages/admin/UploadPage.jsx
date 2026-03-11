import { useState, useRef } from 'react';
import { Upload, Users, GraduationCap, CheckCircle, AlertCircle, FileSpreadsheet, X } from 'lucide-react';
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

/**
 * UploadCard — supports selecting multiple Excel files.
 * Each file is uploaded sequentially; per-file status shown in a list.
 */
function UploadCard({ title, subtitle, icon: Icon, endpoint, multiple = false }) {
    const [files, setFiles] = useState([]);   // Array of File objects
    const [results, setResults] = useState([]); // Array of { name, status, message }
    const [loading, setLoading] = useState(false);
    const [drag, setDrag] = useState(false);
    const inputRef = useRef();

    const addFiles = (newFiles) => {
        const valid = Array.from(newFiles).filter(f => /\.(xlsx|xls)$/i.test(f.name));
        setFiles(prev => {
            // Deduplicate by name
            const names = new Set(prev.map(f => f.name));
            return [...prev, ...valid.filter(f => !names.has(f.name))];
        });
        setResults([]);
    };

    const removeFile = (idx) => {
        setFiles(prev => prev.filter((_, i) => i !== idx));
        setResults([]);
    };

    const handleUpload = async () => {
        if (!files.length) return;
        setLoading(true);
        setResults([]);

        const res = [];
        for (const file of files) {
            const formData = new FormData();
            formData.append('file', file);
            try {
                const { data } = await api.post(endpoint, formData, {
                    // Let axios set Content-Type (multipart/form-data + boundary) for FormData
                });
                res.push({ name: file.name, status: 'ok', message: data.message });
            } catch (err) {
                const message = err.response?.data?.error
                    || (err.response?.status === 401 && 'Please log in again')
                    || (err.response?.status === 403 && 'You do not have permission to upload')
                    || (err.code === 'ECONNABORTED' && 'Request timed out')
                    || (err.code === 'ERR_NETWORK' && 'Network error – is the server running?')
                    || err.message
                    || 'Upload failed';
                res.push({ name: file.name, status: 'err', message });
            }
            // Update after each file so user can see progress
            setResults([...res]);
        }

        setLoading(false);
        // Clear only successfully uploaded files
        const failedNames = new Set(res.filter(r => r.status === 'err').map(r => r.name));
        setFiles(prev => prev.filter(f => failedNames.has(f.name)));
    };

    const handleDrop = (e) => {
        e.preventDefault(); setDrag(false);
        addFiles(e.dataTransfer.files);
    };

    const totalOk = results.filter(r => r.status === 'ok').length;
    const totalErr = results.filter(r => r.status === 'err').length;

    return (
        <div className="card">
            <div className="card-header">
                <div>
                    <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Icon size={18} color="var(--primary)" />{title}
                    </div>
                    <div className="card-subtitle">{subtitle}</div>
                </div>
            </div>
            <div className="card-body">

                {/* Summary alert after upload */}
                {results.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                        {results.map((r, i) => (
                            <div key={i} className={`alert alert-${r.status === 'ok' ? 'success' : 'error'}`}
                                style={{ marginBottom: 6, padding: '8px 12px', fontSize: 13 }}>
                                {r.status === 'ok' ? <CheckCircle size={13} /> : <AlertCircle size={13} />}
                                <strong>{r.name}:</strong> {r.message}
                            </div>
                        ))}
                    </div>
                )}

                {/* Drop zone */}
                <div
                    className={`upload-zone ${drag ? 'drag-over' : ''}`}
                    onClick={() => inputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={handleDrop}
                >
                    <FileSpreadsheet size={38} />
                    {files.length === 0 ? (
                        <>
                            <div className="upload-zone-title">
                                Drop Excel file{multiple ? 's' : ''} here or click to browse
                            </div>
                            <div className="upload-zone-hint">
                                Accepts .xlsx and .xls{multiple ? ' — multiple files supported' : ''}
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="upload-zone-title" style={{ color: 'var(--primary)' }}>
                                {files.length} file{files.length > 1 ? 's' : ''} selected
                            </div>
                            <div className="upload-zone-hint">Click to add more files</div>
                        </>
                    )}
                    <input
                        ref={inputRef}
                        type="file"
                        accept=".xlsx,.xls"
                        multiple={multiple}
                        style={{ display: 'none' }}
                        onChange={(e) => addFiles(e.target.files)}
                    />
                </div>

                {/* File list with remove buttons */}
                {files.length > 0 && (
                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {files.map((f, i) => {
                            const res = results.find(r => r.name === f.name);
                            return (
                                <div key={i} style={{
                                    display: 'flex', alignItems: 'center', gap: 8,
                                    padding: '6px 10px', background: 'var(--bg-secondary)',
                                    borderRadius: 6, fontSize: 13,
                                    border: `1px solid ${res?.status === 'ok' ? 'var(--success)' : res?.status === 'err' ? 'var(--danger)' : 'var(--border)'}`,
                                }}>
                                    <FileSpreadsheet size={14} color="var(--primary)" />
                                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {f.name}
                                    </span>
                                    <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                        {(f.size / 1024).toFixed(1)} KB
                                    </span>
                                    {res?.status === 'ok' && <CheckCircle size={13} color="var(--success)" />}
                                    {res?.status === 'err' && <AlertCircle size={13} color="var(--danger)" />}
                                    {!loading && (
                                        <button onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--text-muted)' }}>
                                            <X size={13} />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                <button
                    className="btn btn-primary w-full"
                    style={{ marginTop: 16 }}
                    onClick={handleUpload}
                    disabled={loading || files.length === 0}
                >
                    {loading
                        ? <><span className="spinner" style={{ borderTopColor: 'white' }} /> Uploading...</>
                        : <><Upload size={16} /> Upload {files.length > 1 ? `${files.length} Files` : title}</>
                    }
                </button>
            </div>
        </div>
    );
}

export default function UploadPage() {
    return (
        <>
            <PageHeader title="Upload Data" subtitle="Import faculty and student records from Excel" />
            <div className="main-content">

                <div className="alert alert-info" style={{ marginBottom: 24 }}>
                    <AlertCircle size={16} />
                    <div>
                        <strong>Excel Format Guide:</strong>
                        <div style={{ marginTop: 4, fontSize: 13 }}>
                            <strong>Faculty Columns:</strong> Name*, Department* &nbsp;|&nbsp; FacultyId (optional), PriorityOrder (optional)
                            <br />
                            <strong>Student Columns:</strong> Name*, RollNumber*, Branch*, Year*
                            <span style={{ marginLeft: 8, color: 'var(--text-muted)' }}>* = required &nbsp;·&nbsp; Multiple files can be uploaded at once</span>
                        </div>
                    </div>
                </div>

                <div style={{ marginBottom: 28 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
                        CSE Department
                    </div>
                    <div className="grid-2">
                        <UploadCard
                            title="CSE Faculty"
                            subtitle="Upload one or more faculty list files"
                            icon={Users}
                            endpoint="/upload/faculty"
                            multiple
                        />
                        <UploadCard
                            title="CSE Students"
                            subtitle="Upload one or more student roster files"
                            icon={GraduationCap}
                            endpoint="/upload/students"
                            multiple
                        />
                    </div>
                </div>

                <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
                        CSBS Department
                    </div>
                    <div className="grid-2">
                        <UploadCard
                            title="CSBS Faculty"
                            subtitle="Upload one or more faculty list files"
                            icon={Users}
                            endpoint="/upload/faculty"
                            multiple
                        />
                        <UploadCard
                            title="CSBS Students"
                            subtitle="Upload one or more student roster files"
                            icon={GraduationCap}
                            endpoint="/upload/students"
                            multiple
                        />
                    </div>
                </div>
            </div>
        </>
    );
}
