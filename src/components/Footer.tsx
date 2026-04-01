import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Facebook, Instagram, Twitter } from 'lucide-react';
import { useDoctor } from '../context/DoctorContext';

export const Footer: React.FC = () => {
  const { doctor } = useDoctor();

  return (
    <footer className="bg-gray-50 dark:bg-gray-950 border-t border-gray-200 dark:border-gray-800 pt-12 pb-8">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          <div className="space-y-4">
            <Link to="/" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-green-600 rounded flex items-center justify-center text-white font-bold">
                A
              </div>
              <span className="font-bold text-lg text-green-700 dark:text-green-500">
                Advanced Physio Care
              </span>
            </Link>
            <p className="text-gray-600 dark:text-gray-400 text-sm">
              Providing expert physiotherapy care and rehabilitation services to help you recover faster and move better.
            </p>
            <div className="flex space-x-4">
              {doctor?.socialLinks?.facebook && (
                <a href={doctor.socialLinks.facebook} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-blue-600 transition-colors">
                  <Facebook size={20} />
                </a>
              )}
              {doctor?.socialLinks?.instagram && (
                <a href={doctor.socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-pink-600 transition-colors">
                  <Instagram size={20} />
                </a>
              )}
              {doctor?.socialLinks?.twitter && (
                <a href={doctor.socialLinks.twitter} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-blue-400 transition-colors">
                  <Twitter size={20} />
                </a>
              )}
            </div>
          </div>

          <div>
            <h3 className="font-bold mb-4 text-gray-900 dark:text-gray-100">Quick Links</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/" className="text-gray-600 dark:text-gray-400 hover:text-green-600">Home</Link>
              </li>
              <li>
                <Link to="/profile" className="text-gray-600 dark:text-gray-400 hover:text-green-600">Doctor Profile</Link>
              </li>
              <li>
                <Link to="/booking" className="text-gray-600 dark:text-gray-400 hover:text-green-600">Book Appointment</Link>
              </li>
              <li>
                <Link to="/contact" className="text-gray-600 dark:text-gray-400 hover:text-green-600">Contact Us</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold mb-4 text-gray-900 dark:text-gray-100">Contact Info</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start space-x-3">
                <MapPin size={18} className="text-green-600 shrink-0" />
                <a 
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(doctor?.address || '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-600 dark:text-gray-400 hover:text-green-600"
                >
                  {doctor?.address}
                </a>
              </li>
              <li className="flex items-center space-x-3">
                <Phone size={18} className="text-green-600 shrink-0" />
                <a href={`tel:${doctor?.phone}`} className="text-gray-600 dark:text-gray-400 hover:text-green-600">
                  {doctor?.phone}
                </a>
              </li>
              <li className="flex items-center space-x-3">
                <Mail size={18} className="text-green-600 shrink-0" />
                <a href={`mailto:${doctor?.email}`} className="text-gray-600 dark:text-gray-400 hover:text-green-600">
                  {doctor?.email}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold mb-4 text-gray-900 dark:text-gray-100">Timings</h3>
            <Link to="/booking" className="text-sm text-gray-600 dark:text-gray-400 mb-2 hover:text-green-600 block transition-colors">
              {doctor?.timings}
            </Link>
            <div className="space-y-1 text-xs text-gray-500 dark:text-gray-500">
              <p>Morning: {doctor?.shifts?.morning?.start} - {doctor?.shifts?.morning?.end}</p>
              <p>Evening: {doctor?.shifts?.evening?.start} - {doctor?.shifts?.evening?.end}</p>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-gray-800 pt-8 text-center text-sm text-gray-500">
          <p>&copy; {new Date().getFullYear()} Advanced Physio Care. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};
