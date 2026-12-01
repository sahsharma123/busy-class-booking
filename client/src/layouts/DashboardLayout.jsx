import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import Sidebar, { MobileMenuButton } from '../components/Sidebar';
import { clearAuth, getAuth } from '../utils/auth';

const titles = { dashboard: 'Dashboard', classes: 'Classes', sessions: 'Sessions', members: 'Members', bookings: 'Bookings', attendance: 'Attendance', alerts: 'Alerts' };

export default function DashboardLayout() {
  const [menuOpen, setMenuOpen] = useState(false); const navigate = useNavigate(); const location = useLocation(); const user = getAuth()?.user;
  const section = location.pathname.split('/')[1] || 'dashboard'; const title = titles[section] || 'BUSY';
  const logout = () => { clearAuth(); navigate('/login', { replace: true }); };
  return <div className="min-h-screen bg-slate-50"><Sidebar user={user} isOpen={menuOpen} onClose={() => setMenuOpen(false)} onLogout={logout} /><main className="min-h-screen lg:ml-72"><header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-8"><div className="flex items-center gap-3"><MobileMenuButton onClick={() => setMenuOpen(true)} /><div><div className="flex items-center gap-1 text-xs text-slate-400"><span>BUSY</span><ChevronRight size={13} /><span>{title}</span></div><h1 className="mt-0.5 text-xl font-bold text-slate-900">{title}</h1></div></div><div className="hidden items-center gap-3 sm:flex"><div className="text-right"><p className="text-sm font-semibold text-slate-800">{user?.name || 'User'}</p><p className="text-xs text-slate-500">{user?.role || 'Account'}</p></div><div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">{user?.name?.slice(0, 1)?.toUpperCase() || 'U'}</div></div></header><div className="mx-auto max-w-7xl p-4 sm:p-8"><Outlet /></div></main></div>;
}
