import React from 'react';
import { Phone, Mail, MapPin, Calendar, Award, Star, Clock } from 'lucide-react';
import { useDoctor } from '../context/DoctorContext';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ReviewSection } from '../components/ReviewSection';

export const Profile: React.FC = () => {
  const { doctor } = useDoctor();

  if (!doctor) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-12">
      {/* Header Profile Section */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="md:col-span-1"
        >
          <div className="aspect-square rounded-3xl overflow-hidden border-4 border-green-100 dark:border-green-900/30 shadow-xl relative group">
            <img
              src={doctor.image}
              alt={doctor.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              referrerPolicy="no-referrer"
            />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="md:col-span-2 space-y-6"
        >
          <div>
            <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-2">{doctor.name}</h1>
            <p className="text-lg text-green-600 font-bold mb-2">BPT from Bangalore</p>
            <Link to="/" className="text-xl text-green-600 font-bold hover:underline">
              advanced physio care
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <a
              href={`tel:${doctor.phone}`}
              className="flex items-center space-x-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl hover:bg-green-50 dark:hover:bg-green-900/20 transition-all group"
            >
              <div className="w-10 h-10 bg-white dark:bg-gray-700 rounded-lg flex items-center justify-center text-green-600 shadow-sm group-hover:scale-110 transition-transform">
                <Phone size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">Phone</p>
                <p className="text-sm font-medium">{doctor.phone}</p>
              </div>
            </a>

            <a
              href={`mailto:${doctor.email}`}
              className="flex items-center space-x-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl hover:bg-green-50 dark:hover:bg-green-900/20 transition-all group"
            >
              <div className="w-10 h-10 bg-white dark:bg-gray-700 rounded-lg flex items-center justify-center text-green-600 shadow-sm group-hover:scale-110 transition-transform">
                <Mail size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">Email</p>
                <p className="text-sm font-medium">{doctor.email}</p>
              </div>
            </a>

            <button
              onClick={() => window.open("https://www.google.com/maps?q=Meherpur,Botertal,Hailakandi Road,Silchar", "_blank")}
              className="flex items-center space-x-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl hover:bg-green-50 dark:hover:bg-green-900/20 transition-all group sm:col-span-2 text-left"
            >
              <div className="w-10 h-10 bg-white dark:bg-gray-700 rounded-lg flex items-center justify-center text-green-600 shadow-sm group-hover:scale-110 transition-transform">
                <MapPin size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold tracking-wider">Clinic Location (Click for Maps)</p>
                <p className="text-sm font-medium">{doctor.address}</p>
              </div>
            </button>
          </div>

          <Link
            to="/booking"
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-green-600 hover:bg-green-700 text-white px-8 py-4 rounded-xl font-bold shadow-lg transition-all"
          >
            <Calendar size={20} />
            <span>Book Appointment</span>
          </Link>
        </motion.div>
      </section>

      {/* Details Section */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="flex items-center space-x-3 mb-6">
              <Award className="text-green-600" size={24} />
              <h2 className="text-2xl font-bold">Qualifications</h2>
            </div>
            <div className="space-y-4">
              <div>
                <p className="font-bold text-gray-900 dark:text-gray-100">{doctor.qualifications}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">{doctor.certifications}</p>
              </div>
              <div className="pt-4 border-t border-gray-100 dark:border-gray-700">
                <p className="text-sm font-bold uppercase text-gray-500 mb-2">Experience</p>
                <p className="text-gray-700 dark:text-gray-300">{doctor.experience}</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="flex items-center space-x-3 mb-6">
              <Star className="text-green-600" size={24} />
              <h2 className="text-2xl font-bold">Services & Charges</h2>
            </div>
            <div className="space-y-4">
              {doctor.charges.map((charge) => (
                <Link
                  key={charge.name}
                  to="/booking"
                  className="flex justify-between items-center p-4 bg-gray-50 dark:bg-gray-700/30 rounded-xl hover:bg-green-50 dark:hover:bg-green-900/20 transition-all border border-transparent hover:border-green-200"
                >
                  <span className="font-medium">{charge.name}</span>
                  <span className="text-green-600 font-bold">₹{charge.price}</span>
                </Link>
              ))}
              <p className="text-xs text-gray-500 mt-4 italic">* Prices are subject to change. Click any service to book an appointment.</p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="flex items-center space-x-3 mb-6">
              <Clock className="text-green-600" size={24} />
              <h2 className="text-2xl font-bold">Clinic Timings</h2>
            </div>
            <div className="space-y-6">
              <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-2xl">
                <p className="font-bold text-green-800 dark:text-green-400 mb-1">General Timings</p>
                <p className="text-green-700 dark:text-green-500">{doctor.timings}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Link to="/booking" className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-2xl hover:bg-green-50 dark:hover:bg-green-900/20 transition-all border border-transparent hover:border-green-200">
                  <p className="text-xs font-bold uppercase text-gray-500 mb-2">Morning Shift</p>
                  <p className="font-medium">{doctor.shifts.morning.start} - {doctor.shifts.morning.end}</p>
                </Link>
                <Link to="/booking" className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-2xl hover:bg-green-50 dark:hover:bg-green-900/20 transition-all border border-transparent hover:border-green-200">
                  <p className="text-xs font-bold uppercase text-gray-500 mb-2">Evening Shift</p>
                  <p className="font-medium">{doctor.shifts.evening.start} - {doctor.shifts.evening.end}</p>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Gallery Section */}
      {doctor.images && doctor.images.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-center space-x-3 mb-6">
            <Award className="text-green-600" size={24} />
            <h2 className="text-2xl font-bold">Clinic Gallery</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctor.images.map((img, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                viewport={{ once: true }}
                className="aspect-video rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-700 shadow-sm group"
              >
                <img
                  src={img}
                  alt={`Gallery ${index + 1}`}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  referrerPolicy="no-referrer"
                />
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* Reviews Section */}
      <ReviewSection />
    </div>
  );
};
