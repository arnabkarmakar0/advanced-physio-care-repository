import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDoctor } from '../context/DoctorContext';
import { collection, query, onSnapshot, orderBy, updateDoc, doc, setDoc, getDocs, getDoc, where, addDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Appointment, DoctorProfile, UserProfile, Report, Message } from '../types';
import { Settings, Users, Calendar, FileText, Check, X, Edit2, Save, Trash2, Plus, Search, Filter, Clock, MapPin, Phone, Mail, Activity, Award, Upload, Image, Facebook, Instagram, Twitter } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { cn } from '../lib/utils';

export const AdminPanel: React.FC = () => {
  const { doctor, faqs } = useDoctor();
  const [activeTab, setActiveTab] = useState<'appointments' | 'accepted_appointments' | 'patients' | 'profile' | 'gallery' | 'faqs' | 'settings' | 'messages'>('appointments');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<UserProfile[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingProfile, setEditingProfile] = useState<DoctorProfile | null>(null);
  const [showReportModal, setShowReportModal] = useState<{ patientId: string; patientName: string } | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [reportTitle, setReportTitle] = useState('');
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [editingFaq, setEditingFaq] = useState<{ id?: string; question: string; answer: string; order: number } | null>(null);

  useEffect(() => {
    if (doctor) setEditingProfile({ ...doctor });

    const qAppts = query(collection(db, 'appointments'));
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

    const qPatients = query(collection(db, 'users'), where('role', '==', 'patient'));
    const unsubscribePatients = onSnapshot(qPatients, (snapshot) => {
      setPatients(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() })) as unknown as UserProfile[]);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'users');
      setLoading(false);
    });

    const qMessages = query(collection(db, 'messages'), orderBy('createdAt', 'desc'));
    const unsubscribeMessages = onSnapshot(qMessages, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Message[]);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'messages');
    });

    return () => {
      unsubscribeAppts();
      unsubscribePatients();
      unsubscribeMessages();
    };
  }, [doctor]);

  const handleUpdateStatus = async (id: string, status: Appointment['status']) => {
    try {
      const updateData: any = { status };
      
      // If accepting, generate a serial number based on existing accepted appointments for that date
      if (status === 'accepted') {
        const apptRef = doc(db, 'appointments', id);
        const apptSnap = await getDoc(apptRef);
        if (apptSnap.exists()) {
          const apptData = apptSnap.data() as Appointment;
          const date = apptData.date;
          const shift = apptData.shift;
          
          // Count existing accepted appointments for this date and shift
          const q = query(
            collection(db, 'appointments'),
            where('date', '==', date),
            where('shift', '==', shift),
            where('status', '==', 'accepted')
          );
          const snapshot = await getDocs(q);
          updateData.serialNumber = snapshot.size + 1;
        }
      }

      await updateDoc(doc(db, 'appointments', id), updateData);
      toast.success(`Appointment ${status}`);
    } catch (error) {
      console.error('Failed to update status:', error);
      toast.error('Failed to update status');
    }
  };

  const handleSaveProfile = async () => {
    if (!editingProfile) return;
    try {
      await setDoc(doc(db, 'doctorProfile', 'main'), editingProfile);
      toast.success('Profile updated successfully!');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'doctorProfile');
    }
  };

  const handleImageUpload = async (file: File, type: 'profile' | 'service' | 'gallery', serviceIndex?: number) => {
    if (file.size > 800 * 1024) {
      toast.error('Image size too large. Max 800KB allowed.');
      return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      const base64String = reader.result as string;
      if (type === 'profile' && editingProfile) {
        setEditingProfile({ ...editingProfile, image: base64String });
      } else if (type === 'service' && editingProfile && serviceIndex !== undefined) {
        const newServices = [...editingProfile.services];
        newServices[serviceIndex].image = base64String;
        setEditingProfile({ ...editingProfile, services: newServices });
      } else if (type === 'gallery' && editingProfile) {
        const newImages = [...(editingProfile.images || []), base64String];
        setEditingProfile({ ...editingProfile, images: newImages });
      }
      toast.success('Image uploaded successfully!');
    };
    reader.onerror = () => toast.error('Failed to read image file');
  };

  const handleUploadReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showReportModal || !reportTitle || !reportFile) return;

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
            patientId: showReportModal.patientId,
            title: reportTitle,
            fileUrl: base64String,
            createdAt: serverTimestamp(),
          });
          
          setReportTitle('');
          setReportFile(null);
          setShowReportModal(null);
          toast.success('Report uploaded for patient!');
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

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaq) return;

    try {
      if (editingFaq.id) {
        await updateDoc(doc(db, 'faqs', editingFaq.id), {
          question: editingFaq.question,
          answer: editingFaq.answer,
          order: editingFaq.order
        });
        toast.success('FAQ updated');
      } else {
        await addDoc(collection(db, 'faqs'), {
          question: editingFaq.question,
          answer: editingFaq.answer,
          order: editingFaq.order || faqs.length,
          createdAt: serverTimestamp()
        });
        toast.success('FAQ added');
      }
      setEditingFaq(null);
    } catch (error) {
      toast.error('Failed to save FAQ');
    }
  };

  const handleDeleteFaq = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this FAQ?')) return;
    try {
      await deleteDoc(doc(db, 'faqs', id));
      toast.success('FAQ deleted');
    } catch (error) {
      toast.error('Failed to delete FAQ');
    }
  };

  const tabs = [
    { id: 'appointments', label: 'All Appointments', icon: <Calendar size={20} /> },
    { id: 'accepted_appointments', label: 'Accepted', icon: <Check size={20} /> },
    { id: 'patients', label: 'Patients', icon: <Users size={20} /> },
    { id: 'profile', label: 'Clinic Profile', icon: <Edit2 size={20} /> },
    { id: 'gallery', label: 'Clinic Gallery', icon: <Image size={20} /> },
    { id: 'faqs', label: 'FAQs', icon: <Activity size={20} /> },
    { id: 'messages', label: 'Messages', icon: <Mail size={20} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={20} /> },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Admin Control Panel</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage your clinic, patients, and appointments from one place.</p>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex space-x-2 bg-gray-100 dark:bg-gray-800 p-1 rounded-2xl w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "flex items-center space-x-2 px-6 py-3 rounded-xl font-bold transition-all",
              activeTab === tab.id 
                ? "bg-white dark:bg-gray-700 text-green-600 shadow-sm" 
                : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'appointments' && (
          <motion.div
            key="appointments"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white dark:bg-gray-800 p-6 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm">
                <p className="text-sm font-bold text-gray-500 uppercase mb-1">Total Bookings</p>
                <p className="text-3xl font-bold">{appointments.length}</p>
              </div>
              <div className="bg-white dark:bg-gray-800 p-6 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm">
                <p className="text-sm font-bold text-gray-500 uppercase mb-1">Pending</p>
                <p className="text-3xl font-bold text-blue-500">{appointments.filter(a => a.status === 'pending').length}</p>
              </div>
              <div className="bg-white dark:bg-gray-800 p-6 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm">
                <p className="text-sm font-bold text-gray-500 uppercase mb-1">Accepted</p>
                <p className="text-3xl font-bold text-green-500">{appointments.filter(a => a.status === 'accepted').length}</p>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Ticket #</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Patient</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Gender</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Contact</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Date</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Shift</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Status</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {appointments.filter(a => activeTab === 'accepted_appointments' ? a.status === 'accepted' : true).map((appt) => (
                       <tr 
                        key={appt.id} 
                        className="hover:bg-gray-50 dark:hover:bg-gray-900/20 transition-colors cursor-pointer"
                        onClick={() => setSelectedAppointment(appt)}
                      >
                        <td className="px-6 py-4">
                          <span className="font-black text-green-600 dark:text-green-500">#{appt.serialNumber || 'N/A'}</span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold">{appt.patientName}</p>
                          <p className="text-xs text-gray-500">ID: {appt.patientId.slice(0, 8)}...</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-sm font-medium capitalize">{appt.gender || 'N/A'}</span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-medium">{appt.mobileNumber || 'No Number'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium">{format(new Date(appt.date), 'MMM d, yyyy')}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="capitalize text-sm">{appt.shift}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "px-3 py-1 rounded-full text-xs font-bold capitalize",
                            appt.status === 'accepted' ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                            appt.status === 'rejected' ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" :
                            appt.status === 'rescheduled' ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" :
                            "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                          )}>
                            {appt.status}
                          </span>
                        </td>
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <div className="flex space-x-2">
                            {appt.status === 'pending' && (
                              <>
                                <button
                                  onClick={() => handleUpdateStatus(appt.id!, 'accepted')}
                                  className="p-2 bg-green-50 dark:bg-green-900/20 text-green-600 rounded-lg hover:bg-green-600 hover:text-white transition-all"
                                  title="Accept"
                                >
                                  <Check size={16} />
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(appt.id!, 'rejected')}
                                  className="p-2 bg-red-50 dark:bg-red-900/20 text-red-600 rounded-lg hover:bg-red-600 hover:text-white transition-all"
                                  title="Reject"
                                >
                                  <X size={16} />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => handleUpdateStatus(appt.id!, 'rescheduled')}
                              className="p-2 bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 rounded-lg hover:bg-yellow-600 hover:text-white transition-all"
                              title="Reschedule"
                            >
                              <Clock size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'accepted_appointments' && (
          <motion.div
            key="accepted_appointments"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center">
                <h2 className="text-xl font-bold">Accepted Appointments</h2>
                <div className="flex items-center space-x-2 text-sm text-gray-500">
                  <Check size={16} className="text-green-500" />
                  <span>Showing only confirmed bookings</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Ticket #</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Patient</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Gender</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Contact</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Date</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Shift</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {appointments.filter(a => a.status === 'accepted').map((appt) => (
                       <tr 
                        key={appt.id} 
                        className="hover:bg-gray-50 dark:hover:bg-gray-900/20 transition-colors cursor-pointer"
                        onClick={() => setSelectedAppointment(appt)}
                      >
                        <td className="px-6 py-4">
                          <span className="font-black text-green-600 dark:text-green-500">#{appt.serialNumber || 'N/A'}</span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold">{appt.patientName}</p>
                          <p className="text-xs text-gray-500">ID: {appt.patientId.slice(0, 8)}...</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-sm font-medium capitalize">{appt.gender || 'N/A'}</span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-medium">{appt.mobileNumber || 'No Number'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium">{format(new Date(appt.date), 'MMM d, yyyy')}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="capitalize text-sm">{appt.shift}</span>
                        </td>
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleUpdateStatus(appt.id!, 'rescheduled')}
                            className="p-2 bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 rounded-lg hover:bg-yellow-600 hover:text-white transition-all"
                            title="Reschedule"
                          >
                            <Clock size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {appointments.filter(a => a.status === 'accepted').length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                          No accepted appointments found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'patients' && (
          <motion.div
            key="patients"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {patients.map((patient) => (
              <div key={patient.uid} className="bg-white dark:bg-gray-800 p-6 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-4">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center text-green-600 font-bold text-xl">
                    {patient.displayName?.[0] || 'P'}
                  </div>
                  <div>
                    <h3 className="font-bold">{patient.displayName}</h3>
                    <p className="text-sm text-gray-500">{patient.email}</p>
                  </div>
                </div>
                <div className="pt-4 border-t border-gray-100 dark:border-gray-700 flex justify-between items-center">
                  <button
                    onClick={() => setShowReportModal({ patientId: patient.uid, patientName: patient.displayName || 'Patient' })}
                    className="flex items-center space-x-2 text-green-600 hover:text-green-700 font-bold text-sm transition-colors"
                  >
                    <Plus size={16} />
                    <span>Upload Report</span>
                  </button>
                  <span className="text-xs text-gray-400">ID: {patient.uid.slice(0, 8)}</span>
                </div>
              </div>
            ))}
          </motion.div>
        )}

        {activeTab === 'profile' && editingProfile && (
          <motion.div
            key="profile"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-xl space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <h3 className="text-xl font-bold flex items-center space-x-2">
                  <Users size={20} className="text-green-600" />
                  <span>Doctor Details</span>
                </h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Doctor Name</label>
                    <input
                      type="text"
                      value={editingProfile.name}
                      onChange={(e) => setEditingProfile({ ...editingProfile, name: e.target.value })}
                      className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Doctor Profile Image</label>
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-700">
                        <img 
                          src={editingProfile.image} 
                          alt="Profile Preview" 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="flex-1">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'profile')}
                          className="hidden"
                          id="doctor-image-upload"
                        />
                        <label
                          htmlFor="doctor-image-upload"
                          className="inline-flex items-center space-x-2 px-4 py-2 bg-gray-50 dark:bg-gray-900 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 cursor-pointer hover:border-green-500 transition-all text-sm font-bold"
                        >
                          <Upload size={16} />
                          <span>Change Image</span>
                        </label>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Qualifications</label>
                    <input
                      type="text"
                      value={editingProfile.qualifications}
                      onChange={(e) => setEditingProfile({ ...editingProfile, qualifications: e.target.value })}
                      className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Specialization</label>
                    <input
                      type="text"
                      value={editingProfile.specialization}
                      onChange={(e) => setEditingProfile({ ...editingProfile, specialization: e.target.value })}
                      className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
                    />
                  </div>

                  <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                    <label className="text-xs font-bold text-gray-500 uppercase">Social Media Links</label>
                    <div className="grid grid-cols-1 gap-3">
                      <div className="flex items-center space-x-2 bg-gray-50 dark:bg-gray-900 p-2 rounded-xl border border-gray-100 dark:border-gray-700">
                        <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                          <Facebook size={16} />
                        </div>
                        <input
                          type="text"
                          placeholder="Facebook Profile URL"
                          value={editingProfile.socialLinks?.facebook || ''}
                          onChange={(e) => setEditingProfile({
                            ...editingProfile,
                            socialLinks: { ...(editingProfile.socialLinks || {}), facebook: e.target.value }
                          })}
                          className="flex-1 bg-transparent outline-none text-sm"
                        />
                      </div>
                      <div className="flex items-center space-x-2 bg-gray-50 dark:bg-gray-900 p-2 rounded-xl border border-gray-100 dark:border-gray-700">
                        <div className="p-2 bg-pink-100 text-pink-600 rounded-lg">
                          <Instagram size={16} />
                        </div>
                        <input
                          type="text"
                          placeholder="Instagram Profile URL"
                          value={editingProfile.socialLinks?.instagram || ''}
                          onChange={(e) => setEditingProfile({
                            ...editingProfile,
                            socialLinks: { ...(editingProfile.socialLinks || {}), instagram: e.target.value }
                          })}
                          className="flex-1 bg-transparent outline-none text-sm"
                        />
                      </div>
                      <div className="flex items-center space-x-2 bg-gray-50 dark:bg-gray-900 p-2 rounded-xl border border-gray-100 dark:border-gray-700">
                        <div className="p-2 bg-blue-400 text-white rounded-lg">
                          <Twitter size={16} />
                        </div>
                        <input
                          type="text"
                          placeholder="Twitter Profile URL"
                          value={editingProfile.socialLinks?.twitter || ''}
                          onChange={(e) => setEditingProfile({
                            ...editingProfile,
                            socialLinks: { ...(editingProfile.socialLinks || {}), twitter: e.target.value }
                          })}
                          className="flex-1 bg-transparent outline-none text-sm"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Certifications</label>
                    <textarea
                      value={editingProfile.certifications}
                      onChange={(e) => setEditingProfile({ ...editingProfile, certifications: e.target.value })}
                      className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none min-h-[80px]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold flex items-center space-x-2">
                  <MapPin size={20} className="text-green-600" />
                  <span>Clinic Info</span>
                </h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Address</label>
                    <textarea
                      value={editingProfile.address}
                      onChange={(e) => setEditingProfile({ ...editingProfile, address: e.target.value })}
                      className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none min-h-[100px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-500 uppercase">Phone</label>
                      <input
                        type="text"
                        value={editingProfile.phone}
                        onChange={(e) => setEditingProfile({ ...editingProfile, phone: e.target.value })}
                        className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-500 uppercase">Email</label>
                      <input
                        type="email"
                        value={editingProfile.email}
                        onChange={(e) => setEditingProfile({ ...editingProfile, email: e.target.value })}
                        className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-gray-100 dark:border-gray-700">
              <div className="space-y-4">
                <h3 className="text-xl font-bold flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Activity size={20} className="text-green-600" />
                    <span>Services</span>
                  </div>
                  <button
                    onClick={() => setEditingProfile({
                      ...editingProfile,
                      services: [...editingProfile.services, { name: '', description: '', image: 'https://picsum.photos/seed/service/400/300' }]
                    })}
                    className="p-2 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg"
                  >
                    <Plus size={20} />
                  </button>
                </h3>
                <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {editingProfile.services.map((service, index) => (
                    <div key={index} className="p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl space-y-3 relative group">
                      <button
                        onClick={() => {
                          const newServices = [...editingProfile.services];
                          newServices.splice(index, 1);
                          setEditingProfile({ ...editingProfile, services: newServices });
                        }}
                        className="absolute top-2 right-2 p-1 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 size={16} />
                      </button>
                      <div className="flex items-center space-x-3">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                          <img 
                            src={service.image} 
                            alt="Service Preview" 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="flex-1">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'service', index)}
                            className="hidden"
                            id={`service-image-${index}`}
                          />
                          <label
                            htmlFor={`service-image-${index}`}
                            className="inline-flex items-center space-x-2 px-3 py-1.5 bg-white dark:bg-gray-800 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 cursor-pointer hover:border-green-500 transition-all text-xs font-bold"
                          >
                            <Upload size={14} />
                            <span>Change Image</span>
                          </label>
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="Service Name"
                        value={service.name}
                        onChange={(e) => {
                          const newServices = [...editingProfile.services];
                          newServices[index].name = e.target.value;
                          setEditingProfile({ ...editingProfile, services: newServices });
                        }}
                        className="w-full p-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700 text-sm font-bold"
                      />
                      <textarea
                        placeholder="Description"
                        value={service.description}
                        onChange={(e) => {
                          const newServices = [...editingProfile.services];
                          newServices[index].description = e.target.value;
                          setEditingProfile({ ...editingProfile, services: newServices });
                        }}
                        className="w-full p-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700 text-sm min-h-[60px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Award size={20} className="text-green-600" />
                    <span>Charges</span>
                  </div>
                  <button
                    onClick={() => setEditingProfile({
                      ...editingProfile,
                      charges: [...editingProfile.charges, { name: '', price: 0 }]
                    })}
                    className="p-2 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg"
                  >
                    <Plus size={20} />
                  </button>
                </h3>
                <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {editingProfile.charges.map((charge, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-900 rounded-2xl group">
                      <input
                        type="text"
                        placeholder="Item Name"
                        value={charge.name}
                        onChange={(e) => {
                          const newCharges = [...editingProfile.charges];
                          newCharges[index].name = e.target.value;
                          setEditingProfile({ ...editingProfile, charges: newCharges });
                        }}
                        className="flex-1 p-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700 text-sm"
                      />
                      <div className="flex items-center space-x-2 w-32">
                        <span className="text-gray-500">₹</span>
                        <input
                          type="number"
                          value={charge.price}
                          onChange={(e) => {
                            const newCharges = [...editingProfile.charges];
                            newCharges[index].price = parseInt(e.target.value) || 0;
                            setEditingProfile({ ...editingProfile, charges: newCharges });
                          }}
                          className="w-full p-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700 text-sm"
                        />
                      </div>
                      <button
                        onClick={() => {
                          const newCharges = [...editingProfile.charges];
                          newCharges.splice(index, 1);
                          setEditingProfile({ ...editingProfile, charges: newCharges });
                        }}
                        className="p-2 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-8 border-t border-gray-100 dark:border-gray-700 flex justify-end">
              <button
                onClick={handleSaveProfile}
                className="bg-green-600 hover:bg-green-700 text-white px-10 py-4 rounded-xl font-bold shadow-lg transition-all flex items-center space-x-2"
              >
                <Save size={20} />
                <span>Save Profile Changes</span>
              </button>
            </div>
          </motion.div>
        )}

        {activeTab === 'gallery' && editingProfile && (
          <motion.div
            key="gallery"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-xl space-y-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold flex items-center space-x-2">
                <Image size={20} className="text-green-600" />
                <span>Clinic Gallery</span>
              </h3>
              <div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'gallery')}
                  className="hidden"
                  id="gallery-image-upload-tab"
                />
                <label
                  htmlFor="gallery-image-upload-tab"
                  className="flex items-center space-x-2 bg-green-50 dark:bg-green-900/20 text-green-600 px-4 py-2 rounded-xl font-bold cursor-pointer hover:bg-green-600 hover:text-white transition-all"
                >
                  <Plus size={20} />
                  <span>Add Image</span>
                </label>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {editingProfile.images?.map((img, index) => (
                <div key={index} className="relative aspect-video rounded-xl overflow-hidden group border border-gray-100 dark:border-gray-700 shadow-sm">
                  <img src={img} alt="Gallery" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  <button
                    onClick={() => {
                      const newImages = [...(editingProfile.images || [])];
                      newImages.splice(index, 1);
                      setEditingProfile({ ...editingProfile, images: newImages });
                    }}
                    className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              {(!editingProfile.images || editingProfile.images.length === 0) && (
                <div className="col-span-full py-12 text-center text-gray-500">
                  <Image size={48} className="mx-auto mb-4 opacity-20" />
                  <p>No gallery images yet. Add some to showcase your clinic!</p>
                </div>
              )}
            </div>
            <div className="pt-8 border-t border-gray-100 dark:border-gray-700 flex justify-end">
              <button
                onClick={handleSaveProfile}
                className="bg-green-600 hover:bg-green-700 text-white px-10 py-4 rounded-xl font-bold shadow-lg transition-all flex items-center space-x-2"
              >
                <Save size={20} />
                <span>Save Gallery Changes</span>
              </button>
            </div>
          </motion.div>
        )}

        {activeTab === 'faqs' && (
          <motion.div
            key="faqs"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Manage FAQs</h2>
              <button
                onClick={() => setEditingFaq({ question: '', answer: '', order: faqs.length })}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl font-bold flex items-center space-x-2 transition-all"
              >
                <Plus size={20} />
                <span>Add FAQ</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {faqs.map((faq) => (
                <div key={faq.id} className="bg-white dark:bg-gray-800 p-6 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm flex justify-between items-start group">
                  <div className="space-y-2">
                    <p className="font-bold text-lg">{faq.question}</p>
                    <p className="text-gray-600 dark:text-gray-400 text-sm">{faq.answer}</p>
                  </div>
                  <div className="flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => setEditingFaq(faq)}
                      className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button
                      onClick={() => faq.id && handleDeleteFaq(faq.id)}
                      className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {activeTab === 'messages' && (
          <motion.div
            key="messages"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Date & Time</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Name</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Contact</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-gray-500">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {messages.map((msg) => (
                      <tr key={msg.id} className="hover:bg-gray-50 dark:hover:bg-gray-900/20 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <p className="text-sm font-medium">
                            {msg.createdAt ? format(msg.createdAt.toDate(), 'MMM d, yyyy') : 'Just now'}
                          </p>
                          <p className="text-xs text-gray-500">
                            {msg.createdAt ? format(msg.createdAt.toDate(), 'hh:mm a') : ''}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold">{msg.name}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-medium">{msg.phone}</p>
                          {msg.email && <p className="text-xs text-gray-500">{msg.email}</p>}
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-sm text-gray-600 dark:text-gray-400 max-w-md line-clamp-2" title={msg.message}>
                            {msg.message}
                          </p>
                        </td>
                      </tr>
                    ))}
                    {messages.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                          No messages received yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'settings' && editingProfile && (
          <motion.div
            key="settings"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-xl space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <h3 className="text-xl font-bold flex items-center space-x-2">
                  <Clock size={20} className="text-green-600" />
                  <span>Shift Timings</span>
                </h3>
                <div className="space-y-6">
                  <div className="space-y-4 p-6 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                    <p className="font-bold text-sm uppercase text-gray-500">Morning Shift</p>
                    <div className="grid grid-cols-2 gap-4">
                      <input
                        type="text"
                        value={editingProfile.shifts.morning.start}
                        onChange={(e) => setEditingProfile({
                          ...editingProfile,
                          shifts: { ...editingProfile.shifts, morning: { ...editingProfile.shifts.morning, start: e.target.value } }
                        })}
                        className="p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700"
                      />
                      <input
                        type="text"
                        value={editingProfile.shifts.morning.end}
                        onChange={(e) => setEditingProfile({
                          ...editingProfile,
                          shifts: { ...editingProfile.shifts, morning: { ...editingProfile.shifts.morning, end: e.target.value } }
                        })}
                        className="p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700"
                      />
                    </div>
                  </div>
                  <div className="space-y-4 p-6 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                    <p className="font-bold text-sm uppercase text-gray-500">Evening Shift</p>
                    <div className="grid grid-cols-2 gap-4">
                      <input
                        type="text"
                        value={editingProfile.shifts.evening.start}
                        onChange={(e) => setEditingProfile({
                          ...editingProfile,
                          shifts: { ...editingProfile.shifts, evening: { ...editingProfile.shifts.evening, start: e.target.value } }
                        })}
                        className="p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700"
                      />
                      <input
                        type="text"
                        value={editingProfile.shifts.evening.end}
                        onChange={(e) => setEditingProfile({
                          ...editingProfile,
                          shifts: { ...editingProfile.shifts, evening: { ...editingProfile.shifts.evening, end: e.target.value } }
                        })}
                        className="p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-xl font-bold flex items-center space-x-2">
                  <Filter size={20} className="text-green-600" />
                  <span>Booking Limits</span>
                </h3>
                <div className="p-6 bg-gray-50 dark:bg-gray-900 rounded-2xl space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Max Appointments Per Day</label>
                    <input
                      type="number"
                      value={editingProfile.maxAppointmentsPerDay}
                      onChange={(e) => setEditingProfile({ ...editingProfile, maxAppointmentsPerDay: parseInt(e.target.value) })}
                      className="w-full p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Consultation Fee (₹)</label>
                    <input
                      type="number"
                      value={editingProfile.consultationFee}
                      onChange={(e) => setEditingProfile({ ...editingProfile, consultationFee: parseInt(e.target.value) })}
                      className="w-full p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase">Admin Email (Doctor's Email)</label>
                    <input
                      type="email"
                      value={editingProfile.adminEmail || ''}
                      onChange={(e) => setEditingProfile({ ...editingProfile, adminEmail: e.target.value })}
                      placeholder="e.g., doctor@example.com"
                      className="w-full p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none"
                    />
                  </div>
                  <p className="text-xs text-gray-500 italic">
                    This limit controls how many patients can book an appointment for a single date. The Admin Email restricts who can access this panel.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-8 border-t border-gray-100 dark:border-gray-700 flex justify-end">
              <button
                onClick={handleSaveProfile}
                className="bg-green-600 hover:bg-green-700 text-white px-10 py-4 rounded-xl font-bold shadow-lg transition-all flex items-center space-x-2"
              >
                <Save size={20} />
                <span>Save Settings</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Appointment Details Modal */}
      {selectedAppointment && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setSelectedAppointment(null)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative bg-white dark:bg-gray-800 w-full max-w-lg p-8 rounded-[2.5rem] shadow-2xl space-y-6 max-h-[85vh] overflow-y-auto border border-gray-100 dark:border-gray-700"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Appointment Details</h2>
              <button onClick={() => setSelectedAppointment(null)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-1">Patient Name</p>
                  <p className="font-bold text-lg">{selectedAppointment.patientName}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-1">Mobile Number</p>
                  <p className="font-bold text-lg">{selectedAppointment.mobileNumber || 'N/A'}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-1">Age / Sex</p>
                  <p className="font-bold text-lg">{selectedAppointment.age || 'N/A'} / {selectedAppointment.sex || 'N/A'}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-1">Place</p>
                  <p className="font-bold text-lg">{selectedAppointment.place || 'N/A'}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-2xl">
                  <p className="text-xs font-bold text-green-600 uppercase mb-1">Serial Number</p>
                  <p className="font-black text-2xl text-green-700 dark:text-green-400">#{selectedAppointment.serialNumber || 'N/A'}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-1">Appointment Date</p>
                  <p className="font-bold text-lg">{format(new Date(selectedAppointment.date), 'EEEE, MMM d, yyyy')}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-1">Shift</p>
                  <p className="font-bold text-lg capitalize">{selectedAppointment.shift}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-1">Status</p>
                  <span className={cn(
                    "inline-block px-3 py-1 rounded-full text-xs font-bold capitalize mt-1",
                    selectedAppointment.status === 'accepted' ? "bg-green-100 text-green-700" :
                    selectedAppointment.status === 'rejected' ? "bg-red-100 text-red-700" :
                    "bg-blue-100 text-blue-700"
                  )}>
                    {selectedAppointment.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100 dark:border-gray-700">
              {selectedAppointment.status === 'pending' && (
                <>
                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedAppointment.id!, 'accepted');
                      setSelectedAppointment(null);
                    }}
                    className="px-6 py-2 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-all"
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedAppointment.id!, 'rejected');
                      setSelectedAppointment(null);
                    }}
                    className="px-6 py-2 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all"
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                onClick={() => setSelectedAppointment(null)}
                className="px-6 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-gray-600 transition-all"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Report Upload Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-gray-800 w-full max-w-md p-8 rounded-3xl shadow-2xl space-y-6"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Upload Report</h2>
              <button onClick={() => setShowReportModal(null)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl">
              <p className="text-sm font-bold text-green-800 dark:text-green-400">Patient: {showReportModal.patientName}</p>
            </div>
            <form onSubmit={handleUploadReport} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Report Title</label>
                <input
                  type="text"
                  required
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  placeholder="e.g., MRI Scan Result"
                  className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Select File (PDF/Image)</label>
                <div className="relative">
                  <input
                    type="file"
                    required
                    accept=".pdf,image/*"
                    onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                    className="hidden"
                    id="admin-report-file"
                  />
                  <label
                    htmlFor="admin-report-file"
                    className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center space-x-2 cursor-pointer hover:border-green-500 hover:bg-green-50 dark:hover:bg-green-900/10 transition-all"
                  >
                    <Upload size={20} className="text-gray-400" />
                    <span className="text-gray-600 dark:text-gray-400 font-medium text-sm truncate max-w-[200px]">
                      {reportFile ? reportFile.name : 'Select file (Max 800KB)'}
                    </span>
                  </label>
                </div>
              </div>
              <button
                type="submit"
                disabled={isUploading}
                className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-xl font-bold shadow-lg transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                {isUploading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <span>Upload Report</span>
                )}
              </button>
            </form>
          </motion.div>
        </div>
      )}

      {/* FAQ Edit Modal */}
      {editingFaq && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-gray-800 w-full max-w-md p-8 rounded-3xl shadow-2xl space-y-6"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">{editingFaq.id ? 'Edit FAQ' : 'Add FAQ'}</h2>
              <button onClick={() => setEditingFaq(null)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSaveFaq} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Question</label>
                <input
                  type="text"
                  required
                  value={editingFaq.question}
                  onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                  className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Answer</label>
                <textarea
                  required
                  value={editingFaq.answer}
                  onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
                  className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 outline-none min-h-[120px]"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Display Order</label>
                <input
                  type="number"
                  value={editingFaq.order}
                  onChange={(e) => setEditingFaq({ ...editingFaq, order: parseInt(e.target.value) })}
                  className="w-full p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-xl font-bold shadow-lg transition-all"
              >
                Save FAQ
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
