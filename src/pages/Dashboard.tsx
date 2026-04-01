import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { collection, query, where, onSnapshot, orderBy, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Appointment, Report } from '../types';
import { Calendar, FileText, Clock, CheckCircle, XCircle, AlertCircle, Upload, Plus, X, Activity } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

export const Dashboard: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [reportTitle, setReportTitle] = useState('');
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (isAdmin) {
      navigate('/admin');
    }
  }, [isAdmin, navigate]);

  useEffect(() => {
    if (!user || isAdmin) return;

    const qAppts = query(
      collection(db, 'appointments'),
      where('patientId', '==', user.uid)
    );
    const unsubscribeAppts = onSnapshot(qAppts, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Appointment[];
      // Sort in memory to handle null serverTimestamp()
      docs.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || Date.now();
        const timeB = b.createdAt?.toMillis?.() || Date.now();
        return timeB - timeA;
      });
      setAppointments(docs);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'appointments');
    });

    const qReports = query(
      collection(db, 'reports'),
      where('patientId', '==', user.uid)
    );
    const unsubscribeReports = onSnapshot(qReports, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Report[];
      // Sort in memory to handle null serverTimestamp()
      docs.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || Date.now();
        const timeB = b.createdAt?.toMillis?.() || Date.now();
        return timeB - timeA;
      });
      setReports(docs);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'reports');
      setLoading(false);
    });

    return () => {
      unsubscribeAppts();
      unsubscribeReports();
    };
  }, [user]);

  const handleCancelAppointment = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    
    try {
      await deleteDoc(doc(db, 'appointments', id));
      toast.success('Appointment cancelled successfully');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'appointments');
    }
  };

  const handleUploadReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reportTitle || !reportFile) return;

    if (reportFile.size > 800 * 1024) {
      toast.error('File size too large. Please upload a file smaller than 800KB.');
      return;
    }

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(reportFile);
      reader.onload = async () => {
        try {
          const base64String = reader.result as string;
          
          await addDoc(collection(db, 'reports'), {
            patientId: user.uid,
            title: reportTitle,
            fileUrl: base64String,
            createdAt: serverTimestamp(),
          });
          
          setReportTitle('');
          setReportFile(null);
          setShowUpload(false);
          toast.success('Report uploaded successfully!');
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'reports');
        } finally {
          setIsUploading(false);
        }
      };
      reader.onerror = () => {
        setIsUploading(false);
        toast.error('Failed to read file');
      };
    } catch (error) {
      setIsUploading(false);
      toast.error('Failed to upload report');
    }
  };

  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'accepted': return <CheckCircle className="text-green-500" size={18} />;
      case 'rejected': return <XCircle className="text-red-500" size={18} />;
      case 'rescheduled': return <AlertCircle className="text-yellow-500" size={18} />;
      default: return <Clock className="text-blue-500" size={18} />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return 'bg-green-50 text-green-700 border-green-100';
      case 'rejected': return 'bg-red-50 text-red-700 border-red-100';
      case 'rescheduled': return 'bg-yellow-50 text-yellow-700 border-yellow-100';
      default: return 'bg-blue-50 text-blue-700 border-blue-100';
    }
  };

  return (
    <div className="space-y-12">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Patient Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">Welcome, {user?.displayName}. Manage your health journey here.</p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="flex items-center space-x-2 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg"
        >
          <Plus size={20} />
          <span>Upload Report</span>
        </button>
      </header>

      {/* Appointment Details Modal */}
      <AnimatePresence>
        {selectedAppointment && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedAppointment(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-gray-800 rounded-[2rem] overflow-hidden shadow-2xl border border-gray-100 dark:border-gray-700 p-8"
            >
              <button
                onClick={() => setSelectedAppointment(null)}
                className="absolute top-6 right-6 p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
              >
                <X size={20} />
              </button>

              <div className="text-center space-y-6">
                <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center ${getStatusColor(selectedAppointment.status)}`}>
                  {getStatusIcon(selectedAppointment.status)}
                </div>
                
                <div>
                  <h2 className="text-2xl font-bold capitalize">{selectedAppointment.status} Appointment</h2>
                  <p className="text-gray-500">Booking Receipt</p>
                </div>

                <div className="bg-gray-50 dark:bg-gray-900 rounded-2xl p-6 space-y-4 text-left border border-gray-100 dark:border-gray-700 font-mono relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-16 h-16 bg-green-500/10 rounded-bl-full flex items-center justify-center -mr-4 -mt-4">
                    <Activity size={24} className="text-green-500/20" />
                  </div>
                  
                  <div className="flex justify-between border-b border-dashed border-gray-200 dark:border-gray-700 pb-2">
                    <span className="text-gray-500 uppercase text-[10px] font-bold">Ticket No:</span>
                    <span className="font-bold text-sm">#{selectedAppointment.serialNumber || selectedAppointment.id?.slice(-6).toUpperCase()}</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-gray-200 dark:border-gray-700 pb-2">
                    <span className="text-gray-500 uppercase text-[10px] font-bold">Date:</span>
                    <span className="font-bold text-sm">{format(new Date(selectedAppointment.date), 'MMM do, yyyy')}</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-gray-200 dark:border-gray-700 pb-2">
                    <span className="text-gray-500 uppercase text-[10px] font-bold">Shift:</span>
                    <span className="font-bold text-sm capitalize">{selectedAppointment.shift}</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-gray-200 dark:border-gray-700 pb-2">
                    <span className="text-gray-500 uppercase text-[10px] font-bold">Patient:</span>
                    <span className="font-bold text-sm truncate ml-4">{selectedAppointment.patientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 uppercase text-[10px] font-bold">Status:</span>
                    <span className={`font-bold text-sm capitalize ${
                      selectedAppointment.status === 'accepted' ? 'text-green-600' : 
                      selectedAppointment.status === 'rejected' ? 'text-red-600' : 
                      selectedAppointment.status === 'rescheduled' ? 'text-yellow-600' : 
                      'text-blue-600'
                    }`}>
                      {selectedAppointment.status}
                    </span>
                  </div>

                  {selectedAppointment.status === 'accepted' && selectedAppointment.serialNumber && (
                    <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 text-center">
                      <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Your Serial Number</p>
                      <p className="text-4xl font-black text-green-600 tracking-tighter">
                        {selectedAppointment.serialNumber.toString().padStart(2, '0')}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-2 italic">Please arrive 15 mins early</p>
                    </div>
                  )}
                </div>

                <div className="pt-4">
                  <button
                    onClick={() => setSelectedAppointment(null)}
                    className="w-full bg-gray-900 dark:bg-white dark:text-gray-900 text-white py-4 rounded-xl font-bold hover:opacity-90 transition-opacity"
                  >
                    Close Receipt
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showUpload && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-xl"
        >
          <h2 className="text-xl font-bold mb-6 flex items-center space-x-2">
            <Upload size={24} className="text-green-600" />
            <span>Upload Medical Report</span>
          </h2>
          <form onSubmit={handleUploadReport} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-bold text-gray-500 uppercase">Report Title</label>
              <input
                type="text"
                required
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="e.g., X-Ray Report, Blood Test"
                className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-gray-500 uppercase">Select Report File (PDF/Image)</label>
              <div className="relative">
                <input
                  type="file"
                  required
                  accept=".pdf,image/*"
                  onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="report-file"
                />
                <label
                  htmlFor="report-file"
                  className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center space-x-2 cursor-pointer hover:border-green-500 hover:bg-green-50 dark:hover:bg-green-900/10 transition-all"
                >
                  <Upload size={20} className="text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-400 font-medium">
                    {reportFile ? reportFile.name : 'Click to select file (Max 800KB)'}
                  </span>
                </label>
              </div>
            </div>
            <div className="md:col-span-2 flex justify-end space-x-4">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => setShowUpload(false)}
                className="px-6 py-3 text-gray-500 font-bold hover:text-gray-700 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUploading}
                className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-xl font-bold transition-all disabled:opacity-50 flex items-center space-x-2"
              >
                {isUploading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <span>Upload Now</span>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Appointments List */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold flex items-center space-x-2">
              <Calendar className="text-green-600" size={24} />
              <span>Your Appointments</span>
            </h2>
            <span className="text-sm text-gray-500">{appointments.length} Total</span>
          </div>
          
          <div className="space-y-4">
            {appointments.length === 0 && !loading ? (
              <div className="bg-white dark:bg-gray-800 p-12 rounded-3xl border border-dashed border-gray-200 dark:border-gray-700 text-center">
                <p className="text-gray-500">No appointments found. Book your first consultation today!</p>
              </div>
            ) : (
              appointments.map((appt) => (
                <motion.div
                  key={appt.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  onClick={() => setSelectedAppointment(appt)}
                  className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 cursor-pointer hover:border-green-500 hover:shadow-md transition-all"
                >
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-green-50 dark:bg-green-900/20 rounded-xl flex items-center justify-center text-green-600">
                      <Calendar size={24} />
                    </div>
                    <div>
                      <p className="font-bold text-lg">{format(new Date(appt.date), 'EEEE, MMM do')}</p>
                      <p className="text-sm text-gray-500 capitalize">{appt.shift} Shift</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-6 w-full sm:w-auto justify-between sm:justify-end">
                    <div className="flex items-center space-x-2 px-4 py-2 bg-gray-50 dark:bg-gray-900 rounded-full border border-gray-100 dark:border-gray-700">
                      {getStatusIcon(appt.status)}
                      <span className="text-sm font-bold capitalize">{appt.status}</span>
                    </div>
                    {appt.status === 'pending' && (
                      <button
                        onClick={() => handleCancelAppointment(appt.id!)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        title="Cancel Appointment"
                      >
                        <XCircle size={20} />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* Reports List */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold flex items-center space-x-2">
              <FileText className="text-green-600" size={24} />
              <span>Medical Reports</span>
            </h2>
          </div>

          <div className="space-y-4">
            {reports.length === 0 && !loading ? (
              <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-dashed border-gray-200 dark:border-gray-700 text-center">
                <p className="text-gray-500 text-sm">No reports uploaded yet.</p>
              </div>
            ) : (
              reports.map((report) => (
                <motion.div
                  key={report.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-all group"
                >
                  <a href={report.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center space-x-4">
                    <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                      <FileText size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm truncate">{report.title}</p>
                      <p className="text-xs text-gray-500">
                        {report.createdAt?.toDate ? format(report.createdAt.toDate(), 'MMM d, yyyy') : 'Recently'}
                      </p>
                    </div>
                  </a>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
