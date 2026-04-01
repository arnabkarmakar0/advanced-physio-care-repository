import React, { useState } from 'react';
import { Phone, Mail, MapPin, Clock, Send, MessageSquare, X, ArrowRight } from 'lucide-react';
import { useDoctor } from '../context/DoctorContext';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { auth, db, RecaptchaVerifier, signInWithPhoneNumber, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ConfirmationResult } from 'firebase/auth';

export const Contact: React.FC = () => {
  const { doctor } = useDoctor();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    message: ''
  });
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  const setupRecaptcha = () => {
    if (!(window as any).recaptchaVerifier) {
      (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container-contact', {
        size: 'invisible',
      });
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const cleanPhone = formData.phone.replace(/\s/g, '');
    if (!cleanPhone.startsWith('+91')) {
      toast.error('Please enter phone number starting with +91');
      return;
    }
    if (cleanPhone.length !== 13) {
      toast.error('Please enter a valid 10-digit phone number after +91');
      return;
    }

    setLoading(true);
    try {
      setupRecaptcha();
      const appVerifier = (window as any).recaptchaVerifier;
      const result = await signInWithPhoneNumber(auth, cleanPhone, appVerifier);
      setConfirmationResult(result);
      (window as any).confirmationResult = result;
      setShowOtpModal(true);
      toast.success('OTP sent to verify your contact request!');
    } catch (error: any) {
      console.error('Phone auth error:', error);
      if ((window as any).recaptchaVerifier) {
        (window as any).recaptchaVerifier.render().then((widgetId: any) => {
          (window as any).grecaptcha.reset(widgetId);
        });
      }
      toast.error('OTP failed: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    
    setLoading(true);
    try {
      await confirmationResult.confirm(otp);
      
      // Verification successful, now save to Firestore
      await addDoc(collection(db, 'messages'), {
        ...formData,
        createdAt: serverTimestamp(),
      });

      toast.success('Message sent successfully!');
      setFormData({ name: '', phone: '', email: '', message: '' });
      setShowOtpModal(false);
      setConfirmationResult(null);
      setOtp('');
    } catch (error: any) {
      console.error('OTP verification error:', error);
      toast.error('Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!doctor) return null;

  return (
    <div className="max-w-6xl mx-auto space-y-16">
      <header className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold">Get in Touch</h1>
        <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
          Have questions about our services or your recovery? Reach out to us and we'll be happy to assist you.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Contact Info */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-8"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <a
              href={`tel:${doctor.phone}`}
              className="p-8 bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-all group"
            >
              <div className="w-12 h-12 bg-green-50 dark:bg-green-900/20 rounded-xl flex items-center justify-center text-green-600 mb-4 group-hover:scale-110 transition-transform">
                <Phone size={24} />
              </div>
              <h3 className="font-bold text-lg mb-1">Call Us</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">{doctor.phone}</p>
            </a>

            <a
              href={`mailto:${doctor.email}`}
              className="p-8 bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-all group"
            >
              <div className="w-12 h-12 bg-green-50 dark:bg-green-900/20 rounded-xl flex items-center justify-center text-green-600 mb-4 group-hover:scale-110 transition-transform">
                <Mail size={24} />
              </div>
              <h3 className="font-bold text-lg mb-1">Email Us</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">{doctor.email}</p>
            </a>
          </div>

          <div className="p-8 bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-6">
            <div className="flex items-start space-x-4">
              <div className="w-12 h-12 bg-green-50 dark:bg-green-900/20 rounded-xl flex items-center justify-center text-green-600 shrink-0">
                <MapPin size={24} />
              </div>
              <div>
                <h3 className="font-bold text-lg mb-2">Clinic Location</h3>
                <p className="text-gray-600 dark:text-gray-400 mb-4">{doctor.address}</p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(doctor.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-2 text-green-600 font-bold hover:underline"
                >
                  <span>Open in Google Maps</span>
                  <Send size={16} />
                </a>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 dark:border-gray-700 flex items-start space-x-4">
              <div className="w-12 h-12 bg-green-50 dark:bg-green-900/20 rounded-xl flex items-center justify-center text-green-600 shrink-0">
                <Clock size={24} />
              </div>
              <div>
                <h3 className="font-bold text-lg mb-2">Clinic Timings</h3>
                <p className="text-gray-600 dark:text-gray-400 text-sm">{doctor.timings}</p>
                <div className="mt-2 grid grid-cols-2 gap-4 text-xs font-medium text-gray-500">
                  <p>Morning: {doctor.shifts.morning.start} - {doctor.shifts.morning.end}</p>
                  <p>Evening: {doctor.shifts.evening.start} - {doctor.shifts.evening.end}</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Contact Form */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white dark:bg-gray-800 p-8 md:p-12 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-xl space-y-8"
        >
          <div className="space-y-2">
            <h2 className="text-3xl font-bold">Send a Message</h2>
            <p className="text-gray-600 dark:text-gray-400">Fill out the form below and we'll get back to you within 24 hours.</p>
          </div>

          <form onSubmit={handleSendMessage} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-500 uppercase">Full Name</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="John Doe"
                className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    if (val.length <= 10) {
                      setFormData({ ...formData, phone: '+91' + val });
                    }
                  }}
                  placeholder="+91 98765 43210"
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Email (Optional)</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="john@example.com"
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-500 uppercase">Message</label>
              <textarea
                required
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                placeholder="How can we help you?"
                className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all min-h-[150px] resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-xl font-bold shadow-lg transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              {loading ? (
                <span>Processing...</span>
              ) : (
                <>
                  <MessageSquare size={20} />
                  <span>Send Message</span>
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>

      <div id="recaptcha-container-contact"></div>

      {/* OTP Modal */}
      <AnimatePresence>
        {showOtpModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white dark:bg-gray-800 w-full modal-compact p-8 shadow-2xl space-y-6 border border-gray-100 dark:border-gray-700"
            >
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold">Verify Phone</h2>
                <button onClick={() => setShowOtpModal(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={24} />
                </button>
              </div>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                We've sent a 6-digit OTP to <span className="font-bold text-green-600">{formData.phone}</span>. Please enter it below to send your message.
              </p>
              <form onSubmit={handleVerifyAndSubmit} className="space-y-6">
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border-2 border-transparent focus:border-green-500 outline-none transition-all font-bold text-center tracking-[0.5em] text-xl"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-2xl font-bold shadow-lg shadow-green-500/30 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
                >
                  <span>{loading ? 'Verifying...' : 'Verify & Send Message'}</span>
                  <ArrowRight size={20} />
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
