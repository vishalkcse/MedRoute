import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  Building2,
  ClipboardList,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { loginUser, logout, openLogin } from '../../redux/slices/authSlice';

const DEMO_ROLES = [
  { role: 'caller', label: 'Caller', email: 'caller@medroute.in' },
  { role: 'driver', label: 'Driver', email: 'driver@medroute.in' },
  { role: 'hospital_er', label: 'Hospital ER', email: 'er@aiims.medroute.in' },
  { role: 'admin', label: 'Admin', email: 'admin@medroute.in' },
];

export function Sidebar({ isOpen, onClose, unackCount = 0 }) {
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);

  const navItems = [
    { icon: Activity, label: 'Emergency Dispatch', path: '/' },
    { icon: Ambulance, label: 'Driver Console', path: '/driver' },
    { icon: Building2, label: 'Hospital ER Desk', path: '/hospital', badge: unackCount },
    { icon: ClipboardList, label: 'Operations Admin', path: '/admin' },
  ];

  const handleQuickSwitch = (email) => {
    dispatch(loginUser({ email, password: 'Demo@123' }));
    onClose();
  };

  return (
    <aside
      className={`
        bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800
        fixed lg:static inset-y-0 left-0 z-[1200]
        transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        w-64 flex flex-col shrink-0
      `}
    >
      <div className="p-5 border-b border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-red-600 text-white shadow-sm">
            <Ambulance className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
              MedRoute
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
              ER &amp; Bed Router
            </p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 overflow-y-auto">
        <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest mb-2.5 px-2">
          Command Views
        </p>
        <ul className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  end={item.path === '/'}
                  onClick={onClose}
                  className={({ isActive }) => `
                    w-full flex items-center justify-between px-4 py-3 rounded-xl
                    transition-all duration-200 font-medium text-sm
                    ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-200 dark:shadow-none'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
                    }
                  `}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4.5 h-4.5" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-red-600 text-white">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50/30 dark:bg-gray-900/40 space-y-3">
        <div>
          <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest mb-2 px-2">
            Quick Demo Role Switch
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {DEMO_ROLES.map((item) => {
              const isSelected = isAuthenticated && user?.role === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => handleQuickSwitch(item.email)}
                  className={`
                    px-2.5 py-2 rounded-lg text-xs border text-left transition-all
                    flex items-center gap-1.5
                    ${
                      isSelected
                        ? 'bg-white dark:bg-gray-800 border-blue-200 dark:border-blue-500/40 text-blue-600 dark:text-blue-400 font-bold shadow-sm'
                        : 'bg-transparent border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 font-medium'
                    }
                  `}
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between px-1">
          {isAuthenticated && user ? (
            <>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">
                  {user.name}
                </p>
                <p className="text-[10px] text-gray-500 uppercase">{user.role.replace('_', ' ')}</p>
              </div>
              <button
                type="button"
                onClick={() => dispatch(logout())}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Sign out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => dispatch(openLogin())}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Sign In / Register</span>
            </button>
          )}
        </div>

        <p className="text-[11px] text-gray-400 dark:text-gray-500 px-1">
          Developed by Vishal Kumar
        </p>
      </div>
    </aside>
  );
}
