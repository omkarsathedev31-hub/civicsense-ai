import {
  Accessibility, BarChart3, Bell, Building2, ClipboardList, Clock, FilePlus2, HardHat, LayoutDashboard, LogOut, Map, Menu, Settings, UserRound, Users, X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from '../context/Auth.jsx';
import { ROLE } from '../lib/format.js';
import { useApi } from '../lib/hooks.js';

export const Logo = ({ to = '/', light }) => (
  <Link to={to} className={`flex items-center gap-2.5 text-lg font-extrabold ${light ? 'text-white' : 'text-ink'}`}><img src="/icon.svg" alt="" width="32" height="32" className={light ? 'rounded-lg ring-1 ring-white/40' : ''} />CivicSense AI</Link>
);
const SkipLink = () => <a href="#content" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50">Skip to content</a>;

export function DisplayMenu() {
  const { prefs, setPreference } = useAuth();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !box.current?.contains(e.target))) setOpen(false); };
    document.addEventListener('keydown', close); document.addEventListener('pointerdown', close);
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('pointerdown', close); };
  }, [open]);
  const toggle = async (key) => { setFailed(false); try { await setPreference({ [key]: !prefs[key] }); } catch { setFailed(true); } };
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} aria-label="Display and accessibility" onClick={() => setOpen(!open)} className="rounded-lg p-2 hover:bg-page"><Accessibility size={20} aria-hidden /></button>
      {open && (
        <div className="card absolute right-0 top-11 z-30 w-60 space-y-3 p-4 shadow-lg">
          {[['largeText', 'Large text'], ['highContrast', 'High contrast']].map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 text-sm font-semibold">{label}<input type="checkbox" className="size-5 accent-brand" checked={Boolean(prefs[key])} onChange={() => toggle(key)} /></label>
          ))}
          {failed && <p role="alert" className="text-xs text-danger">The setting could not be saved.</p>}
        </div>
      )}
    </div>
  );
}

export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  const links = [['/', 'Home'], ['/about', 'About the project'], ['/contact', 'Contact']];
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SkipLink />
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <Logo />
          <button type="button" className="ml-auto rounded-lg p-2 md:hidden" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X aria-hidden /> : <Menu aria-hidden />}</button>
          <nav aria-label="Main" className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-1 md:ml-auto md:flex md:w-auto md:flex-row md:items-center`}>
            {links.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold hover:bg-page ${isActive ? 'text-brand' : 'text-muted'}`}>{label}</NavLink>)}
            <DisplayMenu />
            {user ? <Link to={homeFor(user)} className="btn btn-primary">Open dashboard</Link> : <><Link to="/login" className="btn btn-ghost">Log in</Link><Link to="/register" className="btn btn-primary">Create account</Link></>}
          </nav>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="flex-1 outline-none"><Outlet /></main>
      <footer className="border-t border-line bg-page"><div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 text-sm text-muted"><span>CivicSense AI is an academic project, not an official government service. In an emergency, call 112.</span><Link to="/contact" className="link">Contact</Link></div></footer>
    </div>
  );
}

const NAV = {
  CITIZEN: [['', 'Overview', LayoutDashboard], ['report', 'Report a problem', FilePlus2], ['complaints', 'My complaints', ClipboardList], ['map', 'Issue map', Map], ['notifications', 'Notifications', Bell], ['profile', 'Profile and settings', UserRound]],
  OFFICER: [['', 'Overview', LayoutDashboard], ['complaints', 'Assigned complaints', ClipboardList], ['workers', 'Field workers', HardHat], ['analytics', 'Department analytics', BarChart3], ['map', 'Issue map', Map], ['notifications', 'Notifications', Bell], ['profile', 'Profile and settings', UserRound]],
  ADMIN: [['', 'System overview', LayoutDashboard], ['complaints', 'Complaints', ClipboardList], ['users', 'Users', Users], ['departments', 'Departments', Building2], ['analytics', 'Analytics', BarChart3], ['sla', 'SLA monitoring', Clock], ['map', 'Issue map', Map], ['settings', 'System settings', Settings], ['notifications', 'Notifications', Bell], ['profile', 'Profile', UserRound]],
};

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const unread = useApi('/notifications', { limit: 1 });
  const { reload } = unread;
  useEffect(() => { setOpen(false); reload(); window.scrollTo(0, 0); }, [pathname, reload]);
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) reload(); }, 60000);
    window.addEventListener('notifications-changed', reload);
    return () => { clearInterval(timer); window.removeEventListener('notifications-changed', reload); };
  }, [reload]);
  const base = homeFor(user);
  const count = unread.data?.unreadCount ?? 0;
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <SkipLink />
      {open && <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`on-dark fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-brand-strong text-white lg:sticky lg:top-0 lg:h-screen lg:w-auto ${open ? '' : 'max-lg:hidden'}`}>
        <div className="flex items-center justify-between p-4"><Logo to={base} light /><button type="button" aria-label="Close menu" className="p-1 lg:hidden" onClick={() => setOpen(false)}><X aria-hidden /></button></div>
        <nav aria-label="Dashboard" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {NAV[user.role].map(([path, label, Icon]) => (
            <NavLink key={path} to={path ? `${base}/${path}` : base} end={!path} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-white text-[#073a34]' : 'text-[#dcebe7] hover:bg-white/10'}`}>
              <Icon size={18} aria-hidden /><span className="flex-1">{label}</span>
              {path === 'notifications' && count > 0 && <span className="rounded-full bg-marigold px-2 text-xs font-bold text-[#14231f]">{count}<span className="sr-only"> unread</span></span>}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/15 p-4 text-sm"><p className="truncate font-semibold">{user.name}</p><p className="text-xs text-[#bcd3cd]">{user.department?.name ?? ROLE[user.role]}</p><button type="button" onClick={logout} className="mt-3 flex items-center gap-2 text-sm font-semibold hover:underline"><LogOut size={16} aria-hidden />Log out</button></div>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center gap-2 border-b border-line bg-surface px-4 py-2">
          <button type="button" aria-label="Open menu" className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)}><Menu aria-hidden /></button>
          <span className="font-bold lg:hidden">CivicSense AI</span>
          <div className="ml-auto flex items-center gap-1"><DisplayMenu /><Link to={`${base}/notifications`} aria-label={`Notifications, ${count} unread`} className="relative rounded-lg p-2 hover:bg-page"><Bell size={20} aria-hidden />{count > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 size-2.5 rounded-full border-2 border-white bg-danger" />}</Link></div>
        </header>
        <main id="content" tabIndex={-1} className="mx-auto max-w-7xl p-4 outline-none sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
