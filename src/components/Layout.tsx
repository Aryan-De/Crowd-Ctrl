import { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogOut, LayoutDashboard, ShieldAlert, Video, Menu, X } from 'lucide-react';
import { cn } from '../lib/utils';

export default function Layout() {
  const { role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-900 flex overflow-hidden">
      {/* Mobile sidebar backdrop */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed lg:static inset-y-0 left-0 z-30 bg-white dark:bg-neutral-800 border-r border-neutral-200 dark:border-neutral-700 flex flex-col transition-all duration-300 ease-in-out",
          isSidebarOpen ? "w-64 translate-x-0" : "-translate-x-full lg:translate-x-0 lg:w-20"
        )}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center overflow-hidden">
            <Video className="w-6 h-6 text-blue-600 flex-shrink-0" />
            <span className={cn(
              "text-lg font-bold text-neutral-900 dark:text-white ml-2 transition-opacity duration-300",
              !isSidebarOpen && "lg:opacity-0 lg:w-0"
            )}>
              Crowd Control
            </span>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-1 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-500 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto overflow-x-hidden">
          <Link
            to="/dashboard"
            className={cn(
              "flex items-center px-3 py-2 text-sm font-medium rounded-md whitespace-nowrap",
              location.pathname === '/dashboard' 
                ? "bg-blue-50 text-blue-700 dark:bg-blue-900/50 dark:text-blue-200" 
                : "text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-700"
            )}
            title="Dashboard"
          >
            <LayoutDashboard className="w-5 h-5 flex-shrink-0" />
            <span className={cn("ml-3 transition-opacity duration-300", !isSidebarOpen && "lg:opacity-0 lg:w-0")}>Dashboard</span>
          </Link>
          
          {role === 'admin' && (
            <Link
              to="/admin"
              className={cn(
                "flex items-center px-3 py-2 text-sm font-medium rounded-md whitespace-nowrap",
                location.pathname === '/admin' 
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-900/50 dark:text-blue-200" 
                  : "text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-700"
              )}
              title="Admin Panel"
            >
              <ShieldAlert className="w-5 h-5 flex-shrink-0" />
              <span className={cn("ml-3 transition-opacity duration-300", !isSidebarOpen && "lg:opacity-0 lg:w-0")}>Admin Panel</span>
            </Link>
          )}
        </nav>

        <div className="p-4 border-t border-neutral-200 dark:border-neutral-700 overflow-hidden">
          <div className="flex items-center mb-4 px-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold uppercase flex-shrink-0">
              {role?.[0]}
            </div>
            <div className={cn("ml-3 transition-opacity duration-300", !isSidebarOpen && "lg:opacity-0 lg:w-0")}>
              <p className="text-sm font-medium text-neutral-900 dark:text-white capitalize whitespace-nowrap">{role} User</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className={cn(
              "flex items-center px-3 py-2 text-sm font-medium text-red-600 rounded-md hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 whitespace-nowrap",
              isSidebarOpen ? "w-full" : "w-auto justify-center"
            )}
            title="Logout"
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            <span className={cn("ml-3 transition-opacity duration-300", !isSidebarOpen && "lg:opacity-0 lg:w-0")}>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700 flex items-center px-4 lg:px-6">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-500 mr-4"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h2 className="text-lg font-semibold text-neutral-800 dark:text-neutral-200 capitalize">
            {location.pathname.substring(1) || 'Dashboard'}
          </h2>
        </header>
        <div className="flex-1 overflow-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
