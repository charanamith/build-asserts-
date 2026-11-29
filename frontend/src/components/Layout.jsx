import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  HardHat,
  Truck,
  CalendarRange,
  Route,
  LogOut,
  Zap,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.jsx';
import { isMock, resetDatabase } from '../api/index.js';
import { useToast } from '../context/ToastContext.jsx';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/contractors', label: 'Contractors', icon: HardHat },
  { to: '/equipment', label: 'Equipment', icon: Truck },
  { to: '/rentals', label: 'Rentals', icon: CalendarRange },
  { to: '/dispatch', label: 'Dispatch', icon: Route },
];

const TITLES = {
  '/dashboard': ['Dashboard', 'Fleet overview and live operational metrics'],
  '/contractors': ['Contractor Management', 'contractor-service · CRUD and verification'],
  '/equipment': ['Equipment Management', 'equipment-service · Fleet, pricing and availability'],
  '/rentals': ['Rental Bookings', 'rental-service · Bookings, duration and cost'],
  '/dispatch': ['Dispatch Management', 'dispatch-service · Assignment, transit and returns'],
};

export default function Layout() {
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [title, subtitle] = TITLES[location.pathname] || ['BuildAsset', ''];

  const hidden = !user || !can('ADMIN', 'CONTRACTOR', 'STAFF');

  function handleLogout() {
    logout();
    toast.info('Signed out');
    navigate('/login', { replace: true });
  }

  function handleReset() {
    resetDatabase();
    toast.success('Demo data reset to its original state');
    navigate('/dashboard');
    window.location.reload();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Zap size={19} strokeWidth={2.6} />
          </div>
          <div>
            <div className="brand-name">BuildAsset</div>
            <div className="brand-sub">Logistics</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-label">Operations</div>
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="mode-pill">
            <span className={`mode-dot ${isMock ? '' : 'live'}`}></span>
            <span>{isMock ? 'Mock data mode' : 'Live gateway mode'}</span>
          </div>
          {isMock && (
            <button
              className="btn btn-ghost btn-sm btn-block"
              style={{ marginTop: 9 }}
              onClick={handleReset}
            >
              Reset demo data
            </button>
          )}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{title}</h1>
            {subtitle && <div className="topbar-sub">{subtitle}</div>}
          </div>

          <div className="topbar-right">
            {!hidden && (
              <div className="user-chip">
                <div className="avatar">
                  {(user?.username || '?').slice(0, 2).toUpperCase()}
                </div>
                <div className="user-meta">
                  <div className="user-name">{user?.username}</div>
                  <div className="user-role">{user?.role}</div>
                </div>
              </div>
            )}
            <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
              <LogOut size={15} />
              Sign out
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
