import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, User, LogOut, ShieldCheck, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { ThemeToggle } from './ThemeToggle';
import { cn } from '../lib/utils';
import { toast } from 'sonner';

export const Navbar: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success('Logged out successfully');
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('Failed to logout');
    }
  };

  const navLinks = [
    { name: 'Home', path: '/', id: 'home-menu' },
    { name: 'Doctor Profile', path: '/profile' },
    { name: 'Book Appointment', path: '/booking' },
    { name: 'Contact', path: '/contact' },
  ];

  const goTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHomeClick = (e: React.MouseEvent) => {
    if (window.location.pathname === '/') {
      e.preventDefault();
      window.location.reload();
    } else {
      goTop();
    }
  };

  return (
    <nav className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <Link to="/" onClick={handleHomeClick} id="logo" className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">
              A
            </div>
            <span className="font-bold text-xl text-green-700 dark:text-green-500 hidden sm:block">
              Advanced Physio Care
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center space-x-8">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                id={link.id}
                onClick={link.path === '/' ? handleHomeClick : undefined}
                className="text-gray-600 dark:text-gray-300 hover:text-green-600 dark:hover:text-green-500 transition-all font-medium border-b-2 border-transparent hover:border-green-600 py-1"
              >
                {link.name}
              </Link>
            ))}
            <div className="flex items-center space-x-4">
              <ThemeToggle />
              {!user && (
                <Link
                  to="/auth?role=admin"
                  className="flex items-center space-x-1 text-gray-600 dark:text-gray-300 hover:text-green-600 font-medium group"
                >
                  <Lock size={18} className="group-hover:scale-110 transition-transform" />
                  <span className="border-b-2 border-transparent group-hover:border-green-600 transition-all">Admin</span>
                </Link>
              )}
              {user ? (
                <div className="flex items-center space-x-4">
                  {!isAdmin && (
                    <Link
                      to="/dashboard"
                      className="flex items-center space-x-1 text-gray-600 dark:text-gray-300 hover:text-green-600"
                    >
                      <User size={20} />
                      <span>Dashboard</span>
                    </Link>
                  )}
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="flex items-center space-x-1 text-gray-600 dark:text-gray-300 hover:text-green-600"
                    >
                      <ShieldCheck size={20} />
                      <span>Admin Panel</span>
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    className="flex items-center space-x-2 px-4 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all font-bold"
                  >
                    <LogOut size={20} />
                    <span>Logout</span>
                  </button>
                </div>
              ) : (
                <Link
                  to="/auth?role=patient"
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-xl transition-all shadow-lg shadow-green-500/30 font-bold active:scale-95"
                >
                  Login
                </Link>
              )}
            </div>
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center space-x-4">
            <ThemeToggle />
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="text-gray-600 dark:text-gray-300"
            >
              {isOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div
          className={cn(
            "md:hidden overflow-hidden transition-all duration-300 ease-in-out",
            isOpen ? "max-h-96 pb-4" : "max-h-0"
          )}
        >
          <div className="flex flex-col space-y-4">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => {
                  setIsOpen(false);
                  if (link.path === '/') handleHomeClick({ preventDefault: () => {} } as any);
                }}
                className="text-gray-600 dark:text-gray-300 hover:text-green-600"
              >
                {link.name}
              </Link>
            ))}
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setIsOpen(false)}
                  className="text-gray-600 dark:text-gray-300 hover:text-green-600"
                >
                  Dashboard
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setIsOpen(false)}
                    className="text-gray-600 dark:text-gray-300 hover:text-green-600"
                  >
                    Admin Panel
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="text-left text-red-500 hover:text-red-600"
                >
                  Logout
                </button>
              </>
            ) : (
              <Link
                to="/auth?role=patient"
                onClick={() => setIsOpen(false)}
                className="bg-green-600 text-white px-4 py-2 rounded-lg text-center font-bold"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};
