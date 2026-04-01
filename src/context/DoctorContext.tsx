import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, getDoc, onSnapshot, setDoc, collection, getDocs, query, orderBy, addDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, auth } from '../firebase';
import { DoctorProfile, FAQ } from '../types';
import { useAuth } from './AuthContext';

interface DoctorContextType {
  doctor: DoctorProfile | null;
  faqs: FAQ[];
  loading: boolean;
}

const DoctorContext = createContext<DoctorContextType>({ doctor: null, faqs: [], loading: true });

export const useDoctor = () => useContext(DoctorContext);

const DEFAULT_DOCTOR: DoctorProfile = {
  name: "Dr. Prateep Paul",
  image: "https://picsum.photos/seed/doctor-paul/800/800",
  images: [
    "https://picsum.photos/seed/clinic-1/800/600",
    "https://picsum.photos/seed/clinic-2/800/600",
    "https://picsum.photos/seed/clinic-3/800/600"
  ],
  qualifications: "BPT From Bangalore",
  certifications: "Certified in C-DN, C-CT, CKTT, CIASTM, CMFR",
  experience: "5 Years Experience",
  specialization: "Ortho & Neuro Care",
  address: "Meherpur, Botertal, Hailakandi Road, Silchar - 788015",
  phone: "91015 51773",
  email: "advancedphysiocare@gmail.com",
  timings: "Mon-Sat: 10:00 AM - 02:00 PM & 05:00 PM - 08:30 PM",
  maxAppointmentsPerDay: 15,
  consultationFee: 350,
  shifts: {
    morning: { start: "10:00 AM", end: "02:00 PM" },
    evening: { start: "05:00 PM", end: "08:30 PM" }
  },
  services: [
    { 
      name: "Back Pain & Spine Care", 
      description: "Specialized treatment for chronic back pain and spinal issues.", 
      fullDescription: "Our back pain and spine care program focuses on identifying the root cause of your discomfort. We use a combination of manual therapy, spinal mobilization, and core strengthening exercises to alleviate pain and prevent future recurrences. Whether it's a herniated disc, sciatica, or general muscle strain, we have the expertise to help you recover.",
      image: "https://picsum.photos/seed/back/400/300" 
    },
    { 
      name: "Neck Pain & Frozen Shoulder", 
      description: "Relief from stiffness and pain in neck and shoulder joints.", 
      fullDescription: "Neck pain and frozen shoulder can significantly impact your daily life. Our treatment plans include gentle stretching, joint mobilization, and postural correction to restore range of motion and reduce inflammation. We also provide ergonomic advice to help you maintain a healthy posture at work and home.",
      image: "https://picsum.photos/seed/neck/400/300" 
    },
    { 
      name: "Knee & Joint Pain", 
      description: "Comprehensive care for arthritis and joint-related discomfort.", 
      fullDescription: "Joint pain, especially in the knees, can be debilitating. We offer comprehensive care for arthritis, ligament injuries, and general joint wear and tear. Our approach combines strengthening exercises, gait training, and pain management techniques to help you stay active and mobile.",
      image: "https://picsum.photos/seed/knee/400/300" 
    },
    { 
      name: "Sciatica Relief", 
      description: "Effective management of sciatic nerve pain.", 
      fullDescription: "Sciatica can cause sharp, radiating pain that travels down the leg. We use targeted nerve gliding exercises, lumbar stabilization, and manual therapy to relieve pressure on the sciatic nerve and reduce pain. Our goal is to help you return to your normal activities as quickly as possible.",
      image: "https://picsum.photos/seed/sciatica/400/300" 
    },
    { 
      name: "Sports Injury Rehab", 
      description: "Recovery programs for athletes and sports-related injuries.", 
      fullDescription: "Athletes require specialized care to return to their peak performance. Our sports injury rehab program focuses on functional training, agility exercises, and injury prevention strategies. We work closely with you to ensure a safe and effective return to your sport.",
      image: "https://picsum.photos/seed/sports/400/300" 
    },
    { 
      name: "Post-Surgery Rehabilitation", 
      description: "Guided recovery after orthopedic surgeries.", 
      fullDescription: "Recovery after surgery is a critical phase. We provide guided rehabilitation for post-operative patients, focusing on restoring strength, flexibility, and function. Our therapists work in coordination with your surgeon to ensure the best possible outcome.",
      image: "https://picsum.photos/seed/surgery/400/300" 
    },
    { 
      name: "Paralysis Rehabilitation", 
      description: "Dedicated therapy for stroke and paralysis recovery.", 
      fullDescription: "Paralysis recovery requires patience and dedicated therapy. Our neuro-rehabilitation program uses neuro-developmental techniques, functional electrical stimulation, and repetitive task training to help patients regain as much independence as possible. We provide a supportive environment for both patients and their families.",
      image: "https://picsum.photos/seed/paralysis/400/300" 
    }
  ],
  charges: [
    { name: "Consultation", price: 200 },
    { name: "Single Session (Advanced Session)", price: 450 },
    { name: "General Physiotherapy", price: 300 },
    { name: "Package for 10 Sessions", price: 3500 }
  ],
  adminEmail: "arnabkarmakar0@gmail.com"
};

const DEFAULT_FAQS: FAQ[] = [
  { id: '1', question: "What should I bring to my first appointment?", answer: "Please bring any relevant medical reports, X-rays, or MRI scans. Wear comfortable clothing that allows easy movement of the area being treated.", order: 0 },
  { id: '2', question: "How long does a typical session last?", answer: "Initial consultations usually last 45-60 minutes, while follow-up sessions are typically 30-45 minutes depending on your treatment plan.", order: 1 },
  { id: '3', question: "Do I need a doctor's referral?", answer: "No, you can book an appointment directly with us. However, if you have a referral from your GP or specialist, please bring it along.", order: 2 },
  { id: '4', question: "How many sessions will I need?", answer: "This depends on the nature and severity of your condition. Your physiotherapist will discuss a personalized treatment plan with you during the first visit.", order: 3 },
  { id: '5', question: "Is physiotherapy painful?", answer: "Some techniques might cause mild discomfort, but your therapist will always work within your pain tolerance and explain the process.", order: 4 },
  { id: '6', question: "Can I cancel or reschedule my appointment?", answer: "Yes, you can manage your appointments through your patient dashboard. We request at least 24 hours notice for cancellations.", order: 5 }
];

export const DoctorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [doctor, setDoctor] = useState<DoctorProfile | null>(null);
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [loading, setLoading] = useState(true);
  const { isAdmin, loading: authLoading } = useAuth();

  useEffect(() => {
    if (authLoading) return;

    const docRef = doc(db, 'doctorProfile', 'main');
    const faqsRef = collection(db, 'faqs');
    
    // Timeout fallback for doctor loading
    const timeoutId = setTimeout(() => {
      if (loading) {
        console.log("DoctorContext: Loading timeout, using default data.");
        setDoctor(DEFAULT_DOCTOR);
        setFaqs(DEFAULT_FAQS);
        setLoading(false);
      }
    }, 2000);
    
    const initializeDoctor = async () => {
      try {
        const snapshot = await getDoc(docRef);
        clearTimeout(timeoutId);
        if (snapshot.exists()) {
          setDoctor(snapshot.data() as DoctorProfile);
        } else {
          if (isAdmin) {
            await setDoc(docRef, DEFAULT_DOCTOR);
            setDoctor(DEFAULT_DOCTOR);
          } else {
            setDoctor(DEFAULT_DOCTOR);
          }
        }

        // Initialize FAQs
        const faqsSnapshot = await getDocs(query(faqsRef, orderBy('order', 'asc')));
        if (faqsSnapshot.empty && isAdmin) {
          for (const faq of DEFAULT_FAQS) {
            const { id, ...faqData } = faq;
            await addDoc(faqsRef, faqData);
          }
          setFaqs(DEFAULT_FAQS);
        } else {
          const loadedFaqs = faqsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FAQ));
          setFaqs(loadedFaqs.length > 0 ? loadedFaqs : DEFAULT_FAQS);
        }
      } catch (error) {
        console.error("Error fetching doctor profile or FAQs:", error);
        handleFirestoreError(error, OperationType.GET, 'doctorProfile/faqs');
        setDoctor(DEFAULT_DOCTOR);
        setFaqs(DEFAULT_FAQS);
      } finally {
        setLoading(false);
      }
    };

    initializeDoctor();

    const unsubscribeDoctor = onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        setDoctor(snapshot.data() as DoctorProfile);
      }
    }, (error) => {
      console.error("DoctorProfile Snapshot Error:", error);
      handleFirestoreError(error, OperationType.GET, 'doctorProfile');
    });

    const unsubscribeFaqs = onSnapshot(query(faqsRef, orderBy('order', 'asc')), (snapshot) => {
      const loadedFaqs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FAQ));
      setFaqs(loadedFaqs.length > 0 ? loadedFaqs : DEFAULT_FAQS);
    }, (error) => {
      console.error("FAQs Snapshot Error:", error);
      handleFirestoreError(error, OperationType.GET, 'faqs');
    });

    return () => {
      unsubscribeDoctor();
      unsubscribeFaqs();
      clearTimeout(timeoutId);
    };
  }, [isAdmin, authLoading]);

  return (
    <DoctorContext.Provider value={{ doctor, faqs, loading }}>
      {children}
    </DoctorContext.Provider>
  );
};
