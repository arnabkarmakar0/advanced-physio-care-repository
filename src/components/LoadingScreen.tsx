import React from 'react';
import { motion } from 'motion/react';

export const LoadingScreen: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900 overflow-hidden">
      <div className="relative w-full max-w-md h-40 flex items-center justify-center">
        {/* ECG Line Background */}
        <svg
          viewBox="0 0 1000 200"
          className="w-full h-full text-green-100 dark:text-green-900/20 stroke-current fill-none"
          strokeWidth="2"
        >
          <path d="M0,100 L200,100 L220,80 L240,120 L260,40 L280,160 L300,100 L500,100 L520,80 L540,120 L560,40 L580,160 L600,100 L800,100 L820,80 L840,120 L860,40 L880,160 L900,100 L1000,100" />
        </svg>

        {/* Animated ECG Line */}
        <motion.svg
          viewBox="0 0 1000 200"
          className="absolute inset-0 w-full h-full text-green-600 stroke-current fill-none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ 
            pathLength: [0, 1],
            opacity: [0, 1, 1, 0],
            transition: {
              duration: 2,
              repeat: Infinity,
              ease: "linear"
            }
          }}
        >
          <path d="M0,100 L200,100 L220,80 L240,120 L260,40 L280,160 L300,100 L500,100 L520,80 L540,120 L560,40 L580,160 L600,100 L800,100 L820,80 L840,120 L860,40 L880,160 L900,100 L1000,100" />
        </motion.svg>

        {/* Pulsing Heart Icon */}
        <motion.div
          className="absolute flex items-center justify-center"
          animate={{
            scale: [1, 1.2, 1],
          }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center shadow-lg shadow-green-500/50">
            <svg
              className="w-6 h-6 text-white"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </div>
        </motion.div>
      </div>

      <div className="mt-8 text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
          Advanced Physio Care
        </h2>
        <p className="text-gray-500 dark:text-gray-400 font-medium animate-pulse">
          Your Health, Our Priority...
        </p>
      </div>
    </div>
  );
};
