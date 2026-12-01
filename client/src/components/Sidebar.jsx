import { Bell, BookOpen, CalendarDays, CalendarRange, ClipboardCheck, LayoutDashboard, LogOut, Menu, UserRoundCog, Users, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const staffNavigation = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard }, { label: 'Classes', to: '/classes', icon: BookOpen },
  { label: 'Sessions', to: '/sessions', icon: CalendarDays }, { label: 'Members', to: '/members', icon: Users },
  { label: 'Instructors', to: '/instructors', icon: UserRoundCog },
  { label: 'Bookings', to: '/bookings', icon: CalendarRange }, { label: 'Attendance', to: '/attendance', icon: ClipboardCheck },
  { label: 'Alerts', to: '/alerts', icon: Bell },
];

export default function Sidebar({ user, isOpen, onClose, onLogout }) {
  const navigation = user?.role === 'STAFF' ? staffNavigation : staffNavigation.filter((item) => ['Dashboard', 'Sessions', 'Attendance'].includes(item.label));
  return <>
    {isOpen && <button aria-label="Close menu overlay" onClick={onClose} className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white px-4 py-5 transition-transform lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex items-center justify-between px-2"><div><div className="text-2xl font-black tracking-tight text-blue-600">BUSY</div><div className="text-xs font-medium tracking-wide text-slate-400">Class Booking</div></div><button onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><X size={20} /></button></div>
      <nav className="mt-10 space-y-1">{navigation.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} onClick={onClose} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}><Icon size={19} />{label}</NavLink>)}</nav>
      <div className="mt-auto rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">{user?.name?.slice(0, 1)?.toUpperCase() || 'U'}</div><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{user?.name || 'User'}</p><p className="text-xs text-slate-500">{user?.role || 'Account'}</p></div></div><button onClick={onLogout} className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-red-600"><LogOut size={16} />Log out</button></div>
    </aside>
  </>;
}

export function MobileMenuButton({ onClick }) { return <button onClick={onClick} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"><Menu size={21} /></button>; }
