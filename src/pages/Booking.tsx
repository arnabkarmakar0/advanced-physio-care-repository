import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, addDays, isSunday, startOfToday, isSameDay } from 'date-fns';
import { Calendar, Clock, CheckCircle, ArrowRight, ArrowLeft, ShieldCheck, MapPin, Activity, User, Phone, LogIn, Download, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDoctor } from '../context/DoctorContext';
import { collection, addDoc, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export const Booking: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { doctor } = useDoctor();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedShift, setSelectedShift] = useState<'morning' | 'evening' | null>(null);
  
  // Patient Details
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientSex, setPatientSex] = useState<'male' | 'female' | 'other' | ''>('');
  const [mobileNumber, setMobileNumber] = useState('+91 ');
  const [patientPlace, setPatientPlace] = useState('');
  
  const [serialNumber, setSerialNumber] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [availableDates, setAvailableDates] = useState<Date[]>([]);

  // Admin Login Bug Fix: Block admin from booking or force manual input
  useEffect(() => {
    const role = localStorage.getItem("userRole");
    if (role === "admin" || isAdmin) {
      toast.error("Admin cannot book appointments. Please use user mode.");
      navigate('/');
    }
  }, [isAdmin, navigate, user]);

  const downloadReceipt = async () => {
    const element = document.getElementById('booking-receipt');
    
    setIsDownloading(true);
    try {
      if (!element) throw new Error('Receipt element not found');

      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        allowTaint: true,
        windowWidth: 800
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Booking_Receipt_${serialNumber}.pdf`);
      toast.success('Receipt downloaded successfully!');
    } catch (error) {
      console.error('Download error:', error);
      // Fallback to text download if styled fails
      try {
        const content = `
          Appointment Receipt
          -------------------
          Serial Number: #${serialNumber}
          Name: ${patientName}
          Age: ${patientAge}
          Sex: ${patientSex}
          Phone: ${mobileNumber}
          Place: ${patientPlace}
          Date: ${selectedDate ? format(selectedDate, 'PPP') : ''}
          Shift: ${selectedShift}
          
          Doctor: ${doctor?.name}
          Clinic: ${doctor?.place}
          
          Thank you for booking!
        `;
        const blob = new Blob([content], { type: "text/plain" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Receipt_${serialNumber}.txt`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('Text receipt downloaded as fallback');
      } catch (fallbackError) {
        toast.error('Failed to download receipt');
      }
    } finally {
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    // Admin Login Bug Fix: Do not auto-fill if admin
    const role = localStorage.getItem("userRole");
    if (user && !patientName && role !== "admin" && !isAdmin) {
      setPatientName(user.displayName || '');
    }
  }, [user, isAdmin]);

  // Restore state from sessionStorage
  useEffect(() => {
    const savedState = sessionStorage.getItem('booking_state');
    if (savedState) {
      const state = JSON.parse(savedState);
      if (state.selectedDate) setSelectedDate(new Date(state.selectedDate));
      if (state.selectedShift) setSelectedShift(state.selectedShift);
      if (state.patientName) setPatientName(state.patientName);
      if (state.patientAge) setPatientAge(state.patientAge);
      if (state.patientSex) setPatientSex(state.patientSex);
      if (state.mobileNumber) setMobileNumber(state.mobileNumber);
      if (state.patientPlace) setPatientPlace(state.patientPlace);
      if (state.step) setStep(state.step);
      sessionStorage.removeItem('booking_state');
    }
  }, []);

  // Save state to sessionStorage
  const saveState = (targetStep: number) => {
    const state = {
      selectedDate,
      selectedShift,
      patientName,
      patientAge,
      patientSex,
      mobileNumber,
      patientPlace,
      step: targetStep
    };
    sessionStorage.setItem('booking_state', JSON.stringify(state));
  };

  useEffect(() => {
    const dates: Date[] = [];
    let current = startOfToday();
    let count = 0;
    while (count < 14) { // Show 2 weeks
      dates.push(current);
      count++;
      current = addDays(current, 1);
    }
    setAvailableDates(dates);
  }, []);

  const handleBooking = async () => {
    if (!user || !selectedDate || !selectedShift) return;

    const role = localStorage.getItem("userRole");
    if (role === "admin" || isAdmin) {
      toast.error("Admin cannot book appointments.");
      navigate('/');
      return;
    }

    setLoading(true);
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const q = query(
        collection(db, 'appointments'),
        where('date', '==', dateStr),
        where('status', 'in', ['pending', 'accepted'])
      );
      
      const snapshot = await getDocs(q);
      
      if (snapshot.size >= (doctor?.maxAppointmentsPerDay || 15)) {
        toast.error('Sorry, this date is fully booked. Please select another date.');
        setStep(1);
        window.scrollTo(0, 0);
        return;
      }

      const newSerialNumber = snapshot.size + 1;
      setSerialNumber(newSerialNumber);

      await addDoc(collection(db, 'appointments'), {
        patientId: user.uid,
        patientName,
        patientAge,
        patientSex,
        patientPlace,
        mobileNumber,
        serialNumber: newSerialNumber,
        date: dateStr,
        shift: selectedShift,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      setStep(6);
      window.scrollTo(0, 0);
      toast.success('Appointment booked successfully!');
    } catch (error) {
      console.error('Booking error:', error);
      handleFirestoreError(error, OperationType.CREATE, 'appointments');
    } finally {
      setLoading(false);
    }
  };

  const nextStep = () => {
    window.scrollTo(0, 0);
    if (step === 3 && !user) {
      saveState(5); // Save state to return to step 5 (review) after login
      setStep(4); // Go to login
    } else if (step === 3 && user) {
      setStep(5); // Go to review
    } else {
      setStep(step + 1);
    }
  };

  const prevStep = () => {
    window.scrollTo(0, 0);
    if (step === 5 && !user) {
      setStep(3); // Skip login step if going back
    } else {
      setStep(step - 1);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      {/* Quickobook-style Header */}
      <div className="bg-white dark:bg-gray-800 rounded-3xl p-8 border border-gray-100 dark:border-gray-700 shadow-xl mb-8 flex flex-col md:flex-row items-center space-y-6 md:space-y-0 md:space-x-8">
        <div className="w-32 h-32 rounded-2xl overflow-hidden border-4 border-green-50 dark:border-green-900/30 shadow-lg">
          <img 
            src={doctor?.image || "https://picsum.photos/seed/doctor/400/400"} 
            alt="Doctor" 
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="flex-1 text-center md:text-left space-y-2">
          <p className="text-green-600 dark:text-green-400 font-bold uppercase tracking-widest text-xs">Consult with Expert</p>
          <h1 className="text-3xl font-black text-gray-900 dark:text-gray-100">{doctor?.name}</h1>
          <p className="text-gray-600 dark:text-gray-400 font-medium">{doctor?.qualifications}</p>
          <div className="flex flex-wrap justify-center md:justify-start gap-4 pt-2">
            <div className="flex items-center space-x-1 text-sm bg-gray-50 dark:bg-gray-900 px-3 py-1 rounded-full border border-gray-100 dark:border-gray-700">
              <MapPin size={14} className="text-green-600" />
              <span>{doctor?.place}</span>
            </div>
            <div className="flex items-center space-x-1 text-sm bg-gray-50 dark:bg-gray-900 px-3 py-1 rounded-full border border-gray-100 dark:border-gray-700">
              <Activity size={14} className="text-green-600" />
              <span>{doctor?.experience}</span>
            </div>
          </div>
        </div>
        <div className="bg-green-600 text-white p-6 rounded-3xl text-center shadow-lg shadow-green-500/20">
          <p className="text-xs font-bold uppercase opacity-80">Consultation Fee</p>
          <p className="text-3xl font-black">₹{doctor?.consultationFee || 350}</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-12 max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          {[1, 2, 3, 5].map((i, index) => (
            <div
              key={i}
              className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all",
                step === i ? "bg-green-600 text-white scale-110 shadow-lg" : 
                step > i ? "bg-green-100 text-green-600 dark:bg-green-900/30" : 
                "bg-gray-100 text-gray-400 dark:bg-gray-800"
              )}
            >
              {step > i ? <CheckCircle size={20} /> : index + 1}
            </div>
          ))}
        </div>
        <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-green-600 transition-all duration-500" 
            style={{ width: `${((step - 1) / 5) * 100}%` }}
          ></div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === 6 && (
          <div className="fixed -left-[9999px] top-0 pointer-events-none">
            <div 
              id="booking-receipt" 
              className="p-12 bg-white text-gray-900 w-[800px] space-y-8 border-2 border-green-600 rounded-[2rem]"
            >
              <div className="flex justify-between items-start border-b-2 border-green-100 pb-8">
                <div className="space-y-2">
                  <h1 className="text-4xl font-black text-green-700">Advanced Physio Care</h1>
                  <p className="text-xl font-bold text-gray-600">Appointment Confirmation Receipt</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Serial Number</p>
                  <p className="text-5xl font-black text-green-600">#{serialNumber}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-12">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Patient Details</h3>
                    <p className="text-2xl font-black">{patientName}</p>
                    <p className="text-lg font-bold text-gray-600">{patientAge} Years, {patientSex}</p>
                    <p className="text-lg font-bold text-gray-600">{mobileNumber}</p>
                    <p className="text-lg font-bold text-gray-600">{patientPlace}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Appointment Timing</h3>
                    <p className="text-xl font-black">{selectedDate && format(selectedDate, 'EEEE, MMMM do, yyyy')}</p>
                    <p className="text-lg font-bold text-green-600 capitalize">{selectedShift} Shift</p>
                  </div>
                </div>
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Doctor Details</h3>
                    <p className="text-2xl font-black">{doctor?.name}</p>
                    <p className="text-lg font-bold text-gray-600">{doctor?.qualifications}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Clinic Address</h3>
                    <p className="text-xl font-black">{doctor?.place}</p>
                    <p className="text-lg font-bold text-gray-600">Advanced Physiotherapy & Rehabilitation Center</p>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 p-6 rounded-2xl border border-green-100">
                <p className="text-sm font-bold text-green-800 text-center">
                  Please arrive at least 15 minutes before your scheduled shift. 
                  Show this receipt at the reception desk.
                </p>
              </div>

              <div className="pt-8 border-t border-gray-100 text-center">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Generated on {format(new Date(), 'PPP p')}</p>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            <div className="bg-blue-600 text-white p-4 rounded-2xl flex items-center justify-center space-x-2 shadow-lg">
              <Calendar size={20} />
              <span className="font-bold uppercase tracking-wider">Select Your Date</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
              {availableDates.map((date) => {
                const isSun = isSunday(date);
                return (
                  <button
                    key={date.toISOString()}
                    disabled={isSun}
                    onClick={() => setSelectedDate(date)}
                    className={cn(
                      "p-4 rounded-2xl border-2 transition-all text-center space-y-1",
                      selectedDate && isSameDay(selectedDate, date)
                        ? "border-green-600 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 shadow-md"
                        : isSun
                          ? "border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 opacity-40 cursor-not-allowed"
                          : "border-gray-100 dark:border-gray-800 hover:border-green-200 dark:hover:border-green-800 bg-white dark:bg-gray-800"
                    )}
                  >
                    <p className="text-[10px] font-bold uppercase text-gray-500">{format(date, 'EEE')}</p>
                    <p className="text-xl font-black">{format(date, 'd')}</p>
                    <p className="text-[10px] font-medium">{format(date, 'MMM')}</p>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end">
              <button
                disabled={!selectedDate}
                onClick={() => setStep(2)}
                className="bg-green-600 hover:bg-green-700 text-white px-10 py-4 rounded-2xl font-bold flex items-center space-x-2 disabled:opacity-50 transition-all shadow-lg"
              >
                <span>Next: Select Shift</span>
                <ArrowRight size={20} />
              </button>
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            <div className="bg-blue-600 text-white p-4 rounded-2xl flex items-center justify-center space-x-2 shadow-lg">
              <Clock size={20} />
              <span className="font-bold uppercase tracking-wider">Select Your Shift</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <button
                onClick={() => setSelectedShift('morning')}
                className={cn(
                  "p-8 rounded-3xl border-2 transition-all text-left space-y-4 group relative overflow-hidden",
                  selectedShift === 'morning'
                    ? "border-green-600 bg-green-50 dark:bg-green-900/20 shadow-md"
                    : "border-gray-100 dark:border-gray-800 hover:border-green-200 dark:hover:border-green-800 bg-white dark:bg-gray-800"
                )}
              >
                <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center text-green-600 shadow-sm group-hover:scale-110 transition-transform">
                  <Clock size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black">Morning Shift</h3>
                  <p className="text-gray-600 dark:text-gray-400 font-bold">
                    {doctor?.shifts?.morning?.start} - {doctor?.shifts?.morning?.end}
                  </p>
                </div>
                {selectedShift === 'morning' && (
                  <div className="absolute top-4 right-4 text-green-600">
                    <CheckCircle size={24} />
                  </div>
                )}
              </button>
              <button
                onClick={() => setSelectedShift('evening')}
                className={cn(
                  "p-8 rounded-3xl border-2 transition-all text-left space-y-4 group relative overflow-hidden",
                  selectedShift === 'evening'
                    ? "border-green-600 bg-green-50 dark:bg-green-900/20 shadow-md"
                    : "border-gray-100 dark:border-gray-800 hover:border-green-200 dark:hover:border-green-800 bg-white dark:bg-gray-800"
                )}
              >
                <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center text-green-600 shadow-sm group-hover:scale-110 transition-transform">
                  <Clock size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black">Evening Shift</h3>
                  <p className="text-gray-600 dark:text-gray-400 font-bold">
                    {doctor?.shifts?.evening?.start} - {doctor?.shifts?.evening?.end}
                  </p>
                </div>
                {selectedShift === 'evening' && (
                  <div className="absolute top-4 right-4 text-green-600">
                    <CheckCircle size={24} />
                  </div>
                )}
              </button>
            </div>
            <div className="flex justify-between">
              <button
                onClick={() => setStep(1)}
                className="text-gray-600 dark:text-gray-400 font-bold flex items-center space-x-2 hover:text-green-600 transition-colors"
              >
                <ArrowLeft size={20} />
                <span>Back</span>
              </button>
              <button
                disabled={!selectedShift}
                onClick={() => setStep(3)}
                className="bg-green-600 hover:bg-green-700 text-white px-10 py-4 rounded-2xl font-bold flex items-center space-x-2 disabled:opacity-50 transition-all shadow-lg"
              >
                <span>Next: Patient Details</span>
                <ArrowRight size={20} />
              </button>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            <div className="bg-blue-600 text-white p-4 rounded-2xl flex items-center justify-center space-x-2 shadow-lg">
              <User size={20} />
              <span className="font-bold uppercase tracking-wider">Patient Details</span>
            </div>
            <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-xl grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Full Name</label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Enter patient's full name"
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Age</label>
                <input
                  type="number"
                  required
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  placeholder="Age"
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Gender</label>
                <select
                  value={patientSex}
                  onChange={(e) => setPatientSex(e.target.value as any)}
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
                >
                  <option value="">Select Gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Place / Address</label>
                <input
                  type="text"
                  required
                  value={patientPlace}
                  onChange={(e) => setPatientPlace(e.target.value)}
                  placeholder="City or Area"
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith('+91 ')) {
                      const digits = val.slice(4).replace(/\D/g, '');
                      if (digits.length <= 10) {
                        setMobileNumber('+91 ' + digits);
                      }
                    } else if (val.length < 4) {
                      setMobileNumber('+91 ');
                    }
                  }}
                  placeholder="9876543210"
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
                />
                <p className="text-[10px] text-red-500 font-bold mt-1">
                  * You will receive SMS to this number after successful booking, which you must show to chamber.
                </p>
              </div>
            </div>
            <div className="flex justify-between">
              <button
                onClick={() => setStep(2)}
                className="text-gray-600 dark:text-gray-400 font-bold flex items-center space-x-2 hover:text-green-600 transition-colors"
              >
                <ArrowLeft size={20} />
                <span>Back</span>
              </button>
              <button
                disabled={!patientName || !patientAge || !patientSex || !mobileNumber || !patientPlace}
                onClick={nextStep}
                className="bg-green-600 hover:bg-green-700 text-white px-10 py-4 rounded-2xl font-bold flex items-center space-x-2 disabled:opacity-50 transition-all shadow-lg"
              >
                <span>Next: Review</span>
                <ArrowRight size={20} />
              </button>
            </div>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="max-w-md mx-auto py-12 text-center space-y-8"
          >
            <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center text-green-600 mx-auto shadow-inner">
              <ShieldCheck size={40} />
            </div>
            <div className="space-y-4">
              <h2 className="text-3xl font-black">Login to Continue</h2>
              <p className="text-gray-600 dark:text-gray-400">
                Please login with your Google account to secure your appointment and access your dashboard.
              </p>
            </div>
            <button
              onClick={() => navigate('/auth?redirect=/booking')}
              className="w-full bg-green-600 hover:bg-green-700 text-white px-8 py-4 rounded-2xl font-black transition-all shadow-lg shadow-green-500/20 flex items-center justify-center space-x-3"
            >
              <LogIn size={24} />
              <span>Login & Continue Booking</span>
            </button>
            <button
              onClick={() => setStep(3)}
              className="text-gray-500 font-bold hover:text-green-600 transition-colors"
            >
              Go Back
            </button>
          </motion.div>
        )}

        {step === 5 && (
          <motion.div
            key="step5"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            <div className="bg-blue-600 text-white p-4 rounded-2xl flex items-center justify-center space-x-2 shadow-lg">
              <CheckCircle size={20} />
              <span className="font-bold uppercase tracking-wider">Review & Confirm</span>
            </div>
            <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-xl space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex items-center space-x-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center text-green-600">
                    <Calendar size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-gray-500">Date</p>
                    <p className="text-lg font-black">{selectedDate && format(selectedDate, 'EEEE, MMM do')}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center text-green-600">
                    <Clock size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-gray-500">Shift</p>
                    <p className="text-lg font-black capitalize">{selectedShift} Shift</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center text-green-600">
                    <User size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-gray-500">Patient</p>
                    <p className="text-lg font-black">{patientName}, {patientAge}y ({patientSex})</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center text-green-600">
                    <Phone size={24} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-gray-500">Contact</p>
                    <p className="text-lg font-black">{mobileNumber}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-between">
              <button
                onClick={prevStep}
                className="text-gray-600 dark:text-gray-400 font-bold flex items-center space-x-2 hover:text-green-600 transition-colors"
              >
                <ArrowLeft size={20} />
                <span>Back</span>
              </button>
              <button
                disabled={loading}
                onClick={handleBooking}
                className="bg-green-600 hover:bg-green-700 text-white px-12 py-5 rounded-2xl font-black shadow-xl shadow-green-500/20 transition-all disabled:opacity-50"
              >
                {loading ? 'Confirming...' : 'Confirm Appointment'}
              </button>
            </div>
          </motion.div>
        )}

        {step === 6 && (
          <motion.div
            key="step6"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-8 py-12"
          >
            <div className="w-24 h-24 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center text-green-600 mx-auto shadow-inner">
              <CheckCircle size={60} />
            </div>
            <div className="space-y-4">
              <h2 className="text-4xl font-black">Booking Confirmed!</h2>
              <div className="bg-green-50 dark:bg-green-900/20 p-8 rounded-3xl border-2 border-green-100 dark:border-green-800 inline-block shadow-lg">
                <p className="text-xs text-green-600 dark:text-green-400 font-black uppercase tracking-widest mb-2">Your Serial Number</p>
                <p className="text-6xl font-black text-green-700 dark:text-green-300">#{serialNumber}</p>
              </div>
              <p className="text-gray-600 dark:text-gray-400 max-w-md mx-auto font-medium">
                Your appointment has been successfully scheduled. Please show this serial number at the clinic.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row justify-center items-center space-y-4 sm:space-y-0 sm:space-x-4">
              <button
                onClick={downloadReceipt}
                disabled={isDownloading}
                className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-2xl font-black transition-all shadow-lg flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                {isDownloading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Download size={20} />
                )}
                <span>{isDownloading ? 'Generating...' : 'Download Receipt'}</span>
              </button>
              <button
                onClick={() => navigate('/dashboard')}
                className="w-full sm:w-auto bg-green-600 hover:bg-green-700 text-white px-8 py-4 rounded-2xl font-black transition-all shadow-lg"
              >
                Go to Dashboard
              </button>
              <button
                onClick={() => navigate('/')}
                className="w-full sm:w-auto text-gray-600 dark:text-gray-400 font-bold hover:text-green-600 transition-colors"
              >
                Return Home
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
