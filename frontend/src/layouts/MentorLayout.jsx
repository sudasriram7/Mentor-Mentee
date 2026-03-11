import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Users, ClipboardList, History, LogOut } from 'lucide-react';

const navItems = [
    { section: 'My Mentees' },
    { to: '/mentor', icon: Users, label: 'Mentee List', end: true },
];

export default function MentorLayout() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => { logout(); navigate('/login'); };
    const initials = user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'MT';

    return (
        <div className="app-layout">
            <aside className="sidebar">
                <div className="sidebar-brand">
                    <div className="sidebar-logo">V</div>
                    <div className="sidebar-title">VNR VJIET</div>
                    <div className="sidebar-subtitle">Mentor Portal</div>
                </div>

                <nav className="sidebar-nav">
                    {navItems.map((item, i) =>
                        item.section ? (
                            <div key={i} className="sidebar-section-label">{item.section}</div>
                        ) : (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.end}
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
                            <div className="user-name">{user?.name || 'Mentor'}</div>
                            <div className="user-role">Faculty Mentor</div>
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
