import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    LayoutDashboard, CalendarDays, Upload, Users, BarChart3,
    FileText, ClipboardList, LogOut, GraduationCap
} from 'lucide-react';

const navItems = [
    { section: 'Management' },
    { to: '/admin/cycles', icon: CalendarDays, label: 'Review Cycles' },
    { to: '/admin/upload', icon: Upload, label: 'Upload Data' },
    { to: '/admin/allocation', icon: Users, label: 'Mentor Allocation' },
    { section: 'Insights' },
    { to: '/admin/analytics', icon: BarChart3, label: 'Analytics' },
    { to: '/admin/reports', icon: FileText, label: 'Reports & Exports' },
    { section: 'System' },
    { to: '/admin/audit', icon: ClipboardList, label: 'Audit & Progress' },
];

export default function AdminLayout() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => { logout(); navigate('/login'); };
    const initials = user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'AD';

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="sidebar-brand">
                    <div className="sidebar-logo">V</div>
                    <div className="sidebar-title">VNR VJIET</div>
                    <div className="sidebar-subtitle">Mentor Management System</div>
                </div>

                <nav className="sidebar-nav">
                    {navItems.map((item, i) =>
                        item.section ? (
                            <div key={i} className="sidebar-section-label">{item.section}</div>
                        ) : (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                            >
                                <item.icon size={18} />
                                {item.label}
                            </NavLink>
                        )
                    )}
                </nav>

                <div className="sidebar-footer">
                    <div className="user-info">
                        <div className="user-avatar">{initials}</div>
                        <div>
                            <div className="user-name">{user?.name || 'Admin'}</div>
                            <div className="user-role">Administrator</div>
                        </div>
                    </div>
                    <button className="btn-logout" onClick={handleLogout}>
                        <LogOut size={14} /> Sign Out
                    </button>
                </div>
            </aside>

            <div className="main-area">
                <Outlet />
            </div>
        </div>
    );
}
