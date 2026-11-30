import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useTaskContext } from '../../context/TaskContext';
import type { Task } from '../../types';
import toast from 'react-hot-toast';

export const Header = () => {
    const { theme, toggleTheme } = useTheme();
    const { allTasks, role, setFilters, setSelectedTask, user, logout, changeRole, isAdmin, canManageLeaves, adminNeedsConfirm, resendVerification, refreshVerification } = useTaskContext();
    const location = useLocation();
    const navigate = useNavigate();
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const isDashboardActive = location.pathname === '/dashboard';

    const pendingApprovals = allTasks.filter(t => t.status === 'Pending Approval');
    const pendingCount = pendingApprovals.length;

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsNotificationOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleReviewTask = (task: Task) => {
        setIsNotificationOpen(false);
        setFilters({
            status: [],
            dateRange: { start: null, end: null },
            searchQuery: ''
        });
        setSelectedTask(task);
        if (location.pathname !== '/') {
            navigate('/');
        }
    };

    return (
        <header className="flex-none flex items-center justify-between whitespace-nowrap border-b-2 border-solid border-primary bg-surface-light dark:bg-surface-dark px-6 py-3 z-20 transition-colors duration-300">
            <div className="flex items-center gap-4">
                <Link to="/" className="flex items-center gap-4 hover:opacity-80 transition-opacity">
                    <div className="size-8 flex items-center justify-center rounded bg-primary text-slate-900 shadow-sm shadow-primary/20">
                        <span className="material-symbols-outlined font-bold">grid_view</span>
                    </div>
                    <h2 className="text-text-main dark:text-text-main-dark text-lg font-bold leading-tight tracking-wide">Designer Task Tracker</h2>
                </Link>
            </div>
            <div className="flex items-center gap-6">
                <nav className="hidden md:flex items-center gap-6">
                    {role === 'Manager' && (
                        <div className="relative" ref={dropdownRef}>
                            <button
                                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                                className="relative p-1.5 rounded-lg text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark hover:bg-surface-dark/10 dark:hover:bg-surface-light/10 transition-all flex items-center justify-center group"
                                title={`${pendingCount} tasks in review`}
                            >
                                <span className={`material-symbols-outlined text-[24px] transition-colors ${pendingCount > 0 ? 'text-red-500 animate-pulse' : ''}`}>
                                    notifications
                                </span>
                                {pendingCount > 0 && (
                                    <span className="absolute -top-1 -right-1 size-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-surface-light dark:border-surface-dark shadow-sm">
                                        {pendingCount}
                                    </span>
                                )}
                            </button>

                            {/* Notifications Dropdown */}
                            {isNotificationOpen && (
                                <div className="absolute right-0 mt-2 w-80 bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                                    <div className="px-4 py-3 border-b border-border-light dark:border-border-dark bg-gray-50 dark:bg-slate-800/50 flex items-center justify-between">
                                        <span className="text-xs font-bold text-text-main dark:text-text-main-dark uppercase tracking-wider">In Review</span>
                                        <span className="px-2 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full">{pendingCount}</span>
                                    </div>
                                    <div className="max-h-96 overflow-y-auto">
                                        {pendingApprovals.length > 0 ? (
                                            pendingApprovals.map((task) => (
                                                <button
                                                    key={task.id}
                                                    onClick={() => handleReviewTask(task)}
                                                    className="w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-slate-800/50 border-b border-border-light/50 dark:border-border-dark/50 last:border-0 transition-colors group"
                                                >
                                                    <div className="flex flex-col gap-1">
                                                        <div className="text-sm font-bold text-text-main dark:text-text-main-dark group-hover:text-primary-dark dark:group-hover:text-primary transition-colors flex items-center justify-between">
                                                            {task.title}
                                                            <span className="material-symbols-outlined text-xs">arrow_forward</span>
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <span className="px-1.5 py-0.5 bg-black/10 text-black dark:bg-white/10 dark:text-white text-[9px] font-bold uppercase rounded">
                                                                {task.brand || 'No Brand'}
                                                            </span>
                                                            <span className="text-[10px] text-text-muted dark:text-text-muted-dark font-medium uppercase tracking-tight italic">
                                                                By Designer #{task.designerId}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-4 py-8 text-center bg-white dark:bg-slate-800/30">
                                                <span className="material-symbols-outlined text-3xl text-slate-300 mb-2">check_circle</span>
                                                <p className="text-xs font-bold text-text-muted dark:text-text-muted-dark">No tasks in review</p>
                                            </div>
                                        )}
                                    </div>
                                    {pendingCount > 0 && (
                                        <div className="px-4 py-2 bg-gray-50 dark:bg-slate-800/30 border-t border-border-light dark:border-border-dark text-center">
                                            <button
                                                onClick={() => {
                                                    setIsNotificationOpen(false);
                                                    navigate('/dashboard', { state: { tab: 'pending' } });
                                                }}
                                                className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest hover:text-primary-dark dark:hover:text-primary underline transition-colors"
                                            >
                                                View All in Dashboard
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    <Link
                        to="/dashboard"
                        className={`text-l font-bold tracking-wide transition-colors ${isDashboardActive ? 'text-text-main dark:text-text-main-dark' : 'text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark'}`}
                    >
                        Dashboard
                    </Link>

                    <Link
                        to="/"
                        className={`text-l font-bold tracking-wide transition-colors ${location.pathname === '/' ? 'text-text-main dark:text-text-main-dark' : 'text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark'}`}
                    >
                        Board
                    </Link>

                    <Link
                        to="/log"
                        className={`text-l font-bold tracking-wide transition-colors ${location.pathname === '/log' ? 'text-text-main dark:text-text-main-dark' : 'text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark'}`}
                    >
                        Daily Log
                    </Link>

                    {canManageLeaves && (
                        <Link
                            to="/leaves"
                            className={`text-l font-bold tracking-wide transition-colors ${location.pathname === '/leaves' ? 'text-text-main dark:text-text-main-dark' : 'text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark'}`}
                        >
                            Leaves
                        </Link>
                    )}

                    {isAdmin && (
                        <Link
                            to="/team"
                            className={`text-l font-bold tracking-wide transition-colors ${location.pathname === '/team' ? 'text-text-main dark:text-text-main-dark' : 'text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark'}`}
                        >
                            Team
                        </Link>
                    )}

                    <Link
                        to="/categories"
                        className={`text-l font-bold  tracking-wide transition-colors ${location.pathname === '/categories' ? 'text-text-main dark:text-text-main-dark' : 'text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark'}`}
                    >
                        Onboarding
                    </Link>
                    <div className="h-4 w-px bg-border-light dark:border-border-dark mx-2"></div>
                    {adminNeedsConfirm && (
                        <div className="flex items-center gap-2 rounded-lg bg-amber-100 dark:bg-amber-900/30 px-3 py-1.5 text-xs font-bold text-amber-900 dark:text-amber-200" role="status">
                            Confirm your email for admin access
                            <button onClick={() => resendVerification().then(() => toast.success(`Link sent to ${user?.email}. Click it, then press "I confirmed".`)).catch(e => toast.error(e.message))} className="underline">Send link</button>
                            <button onClick={() => refreshVerification().then(ok => ok ? toast.success('Confirmed. You now have admin access.') : toast.error('Not confirmed yet.'))} className="underline">I confirmed</button>
                        </div>
                    )}
                    {user && (
                        <div className="flex items-center gap-2 text-sm">
                            {user.photo && <img src={user.photo} alt="" referrerPolicy="no-referrer" className="size-7 rounded-full" />}
                            <div className="leading-tight">
                                <div className="font-bold text-text-main dark:text-text-main-dark" title={user.email}>{user.name}</div>
                                <div className="text-[10px] uppercase tracking-wider text-text-muted dark:text-text-muted-dark">{user.isAdmin ? 'Admin' : user.kind === 'designer' ? 'Designer' : 'Account manager'}</div>
                            </div>
                            {!user.isAdmin && <button onClick={changeRole} className="text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark transition-colors">Change role</button>}
                            <button onClick={logout} className="text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-muted-dark hover:text-red-600 transition-colors">Sign out</button>
                        </div>
                    )}
                    <button
                        onClick={toggleTheme}
                        className="p-1.5 rounded-lg text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark hover:bg-surface-dark/10 dark:hover:bg-surface-light/10 transition-all flex items-center justify-center"
                        title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                    >
                        <span className="material-symbols-outlined text-[20px]">
                            {theme === 'light' ? 'dark_mode' : 'light_mode'}
                        </span>
                    </button>
                </nav>
            </div>
        </header>
    );
};
