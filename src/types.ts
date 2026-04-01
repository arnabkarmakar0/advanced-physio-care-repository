export type UserRole = 'patient' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string | null;
  role: UserRole;
  photoURL: string | null;
}

export interface Shift {
  start: string;
  end: string;
}

export interface Service {
  name: string;
  description: string;
  fullDescription?: string;
  image?: string;
}

export interface FAQ {
  id?: string;
  question: string;
  answer: string;
  order: number;
}

export interface Charge {
  name: string;
  price: number;
}

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  twitter?: string;
}

export interface DoctorProfile {
  name: string;
  image: string;
  images?: string[];
  qualifications: string;
  certifications: string;
  experience: string;
  specialization: string;
  address: string;
  phone: string;
  email: string;
  timings: string;
  maxAppointmentsPerDay: number;
  consultationFee: number;
  shifts: {
    morning: Shift;
    evening: Shift;
  };
  services: Service[];
  charges: Charge[];
  socialLinks?: SocialLinks;
  adminEmail?: string;
}

export type AppointmentStatus = 'pending' | 'accepted' | 'rejected' | 'rescheduled';

export interface Appointment {
  id?: string;
  patientId: string;
  patientName: string;
  mobileNumber: string;
  gender: 'Male' | 'Female' | 'Other';
  serialNumber: number;
  date: string; // ISO string or YYYY-MM-DD
  shift: 'morning' | 'evening';
  status: AppointmentStatus;
  createdAt: any;
}

export interface Report {
  id?: string;
  patientId: string;
  title: string;
  fileUrl: string;
  createdAt: any;
}

export interface Review {
  id?: string;
  patientId: string;
  patientName: string;
  rating: number;
  text: string;
  imageUrl?: string;
  createdAt: any;
}

export interface Message {
  id?: string;
  name: string;
  phone: string;
  email?: string;
  message: string;
  createdAt: any;
}
