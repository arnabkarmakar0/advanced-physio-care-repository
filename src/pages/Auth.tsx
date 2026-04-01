import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { LogIn, ShieldCheck, Mail, ArrowRight, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

export const Auth: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const role = searchParams.get('role') || 'patient';
  const redirect = searchParams.get('redirect') || (role === 'admin' ? '/admin' : '/dashboard');
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const authMethod = 'google';

  useEffect(() => {
    if (!authLoading && user) {
      navigate(redirect);
    }
  }, [user, authLoading, navigate, redirect]);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      // Use signInWithPopup directly as it's more reliable in most modern browsers
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        toast.success('Successfully logged in!');
        // Small delay to allow AuthContext to update
        setTimeout(() => navigate(redirect), 500);
      }
    } catch (error: any) {
      console.error('Auth error:', error);
      if (error.code === 'auth/popup-closed-by-user') {
        toast.error('Login popup was closed. Please try again.');
      } else if (error.code === 'auth/cancelled-popup-request') {
        // Ignore this one as it's usually a double click
      } else {
        toast.error('Failed to login. Please ensure popups are allowed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] border border-gray-100 dark:border-gray-700 shadow-2xl text-center space-y-8 relative overflow-hidden"
      >
        {/* Decorative Background */}
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-green-400 to-blue-500"></div>
        
        <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-3xl flex items-center justify-center text-green-600 mx-auto transform rotate-12 hover:rotate-0 transition-transform duration-500">
          {role === 'admin' ? <ShieldCheck size={40} /> : <Activity size={40} />}
        </div>
        
        <div className="space-y-2">
          <h1 className="text-3xl font-black tracking-tight">
            {role === 'admin' ? 'Welcome DOCTOR OR ADMIN' : 'WELCOME TO BOOK YOUR DOCTOR TODAY'}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 font-medium">
            {role === 'admin' 
              ? 'Access your clinic management dashboard.' 
              : 'Sign in to book appointments and access your patient records.'}
          </p>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key="google"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-4"
          >
            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center space-x-3 bg-white dark:bg-gray-700 border-2 border-gray-100 dark:border-gray-600 hover:border-green-500 dark:hover:border-green-500 px-6 py-4 rounded-2xl font-bold transition-all shadow-sm disabled:opacity-50 group"
            >
              <img
                src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                alt="Google"
                className="w-6 h-6 group-hover:scale-110 transition-transform"
              />
              <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
            </button>
          </motion.div>
        </AnimatePresence>

        <p className="text-xs text-gray-500 font-medium">
          By continuing, you agree to our <span className="text-green-600">Terms of Service</span> and <span className="text-green-600">Privacy Policy</span>.
        </p>
      </motion.div>
    </div>
  );
};
