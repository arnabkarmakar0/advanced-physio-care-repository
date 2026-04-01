import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Activity, Shield, Clock, Award, X, Bot, Loader2 } from 'lucide-react';
import { useDoctor } from '../context/DoctorContext';
import { motion, AnimatePresence } from 'motion/react';
import { Service } from '../types';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export const Home: React.FC = () => {
  const { doctor, faqs } = useDoctor();
  const navigate = useNavigate();
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  useEffect(() => {
    if (selectedService) {
      getAIResponse(selectedService.name);
    } else {
      setAiResponse('');
    }
  }, [selectedService]);

  const getAIResponse = async (serviceName: string) => {
    setIsAiLoading(true);
    setAiResponse('Loading...');
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Explain ${serviceName} in 2-3 short lines. Include treatment, benefits, recovery. Keep simple and patient-friendly.`,
      });
      setAiResponse(response.text || 'Failed to load description.');
    } catch (error) {
      console.error('AI Error:', error);
      setAiResponse('Failed to load dynamic description.');
    } finally {
      setIsAiLoading(false);
    }
  };

  const features = [
    { icon: <Activity className="text-green-600" />, title: 'Personalized Care', description: 'Tailored treatment plans to suit your specific recovery needs.' },
    { icon: <Shield className="text-green-600" />, title: 'Expert Guidance', description: 'Certified professionals with years of experience in physiotherapy.' },
    { icon: <Clock className="text-green-600" />, title: 'Flexible Timing', description: 'Morning and evening shifts to fit your busy schedule.' },
    { icon: <Award className="text-green-600" />, title: 'Certified Clinic', description: 'Fully equipped clinic with advanced rehabilitation tools.' },
  ];

  return (
    <div className="space-y-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-32">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-6"
          >
            <h1 className="text-4xl md:text-6xl font-bold leading-tight text-gray-900 dark:text-gray-100">
              Recover Faster, <span className="text-green-600">Move Better</span>
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-400 max-w-lg">
              Expert physiotherapy care tailored to your recovery. {doctor?.name} and his team are dedicated to helping you regain your strength and mobility.
            </p>
            <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4">
              <Link
                to="/booking"
                className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-lg font-bold flex items-center justify-center space-x-2 transition-all"
              >
                <span>Book Appointment</span>
                <ArrowRight size={20} />
              </Link>
              <Link
                to="/profile"
                className="border border-green-600 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 px-8 py-3 rounded-lg font-bold flex items-center justify-center transition-all"
              >
                View Profile
              </Link>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="relative"
          >
            {/* Decorative Background Elements */}
            <div className="absolute -top-10 -right-10 w-64 h-64 bg-green-100 dark:bg-green-900/20 rounded-full blur-3xl -z-10 animate-pulse"></div>
            <div className="absolute -bottom-10 -left-10 w-64 h-64 bg-blue-100 dark:bg-blue-900/20 rounded-full blur-3xl -z-10 animate-pulse delay-700"></div>
            
            <div className="relative group">
              <div className="aspect-[4/5] rounded-[2.5rem] overflow-hidden shadow-2xl border-8 border-white dark:border-gray-800 relative z-10 bg-gray-100 dark:bg-gray-900">
                <img
                  src={doctor?.image || "https://picsum.photos/seed/physio/800/1000"}
                  alt={doctor?.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  referrerPolicy="no-referrer"
                />
                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60"></div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Clinic Info Section */}
      <section className="py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <button
            onClick={() => navigate('/auth?role=patient&redirect=/booking')}
            id="consult-fee"
            className="group p-8 bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 hover:border-green-500 transition-all shadow-sm hover:shadow-xl text-center space-y-4 w-full"
          >
            <div className="w-16 h-16 bg-green-50 dark:bg-green-900/20 rounded-2xl flex items-center justify-center text-green-600 mx-auto group-hover:scale-110 transition-transform">
              <Activity size={32} />
            </div>
            <h3 className="text-xl font-bold">Consultation Fee</h3>
            <p className="text-3xl font-black text-green-600">₹{doctor?.consultationFee || '350'}</p>
            <p className="text-sm text-gray-500 font-bold uppercase tracking-wider">Click to Login & Book</p>
          </button>

          <Link
            to="/booking"
            className="group p-8 bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 hover:border-green-500 transition-all shadow-sm hover:shadow-xl text-center space-y-4"
          >
            <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/20 rounded-2xl flex items-center justify-center text-blue-600 mx-auto group-hover:scale-110 transition-transform">
              <Clock size={32} />
            </div>
            <h3 className="text-xl font-bold">Morning Shift</h3>
            <p className="text-xl font-bold text-gray-700 dark:text-gray-300">10:00 AM - 01:00 PM</p>
            <p className="text-sm text-gray-500 font-bold uppercase tracking-wider">Click to Book Now</p>
          </Link>

          <Link
            to="/booking"
            className="group p-8 bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 hover:border-green-500 transition-all shadow-sm hover:shadow-xl text-center space-y-4"
          >
            <div className="w-16 h-16 bg-purple-50 dark:bg-purple-900/20 rounded-2xl flex items-center justify-center text-purple-600 mx-auto group-hover:scale-110 transition-transform">
              <Clock size={32} />
            </div>
            <h3 className="text-xl font-bold">Evening Shift</h3>
            <p className="text-xl font-bold text-gray-700 dark:text-gray-300">05:00 PM - 08:00 PM</p>
            <p className="text-sm text-gray-500 font-bold uppercase tracking-wider">Click to Book Now</p>
          </Link>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-12 bg-gray-50 dark:bg-gray-800/50 rounded-[3rem] px-8 md:px-16">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold mb-4">Frequently Asked Questions</h2>
          <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Find answers to common questions about our physiotherapy services and booking process.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {faqs.map((faq, index) => (
            <motion.div
              key={faq.id || index}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              viewport={{ once: true }}
              className="space-y-3"
            >
              <h3 className="font-bold text-lg flex items-start space-x-3">
                <span className="text-green-600 font-black">Q.</span>
                <span>{faq.question}</span>
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed pl-8">
                {faq.answer}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section className="py-12">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold mb-4">Why Choose Us?</h2>
          <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            We provide comprehensive physiotherapy services using advanced techniques and personalized care plans.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              viewport={{ once: true }}
              className="p-6 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 hover:shadow-lg transition-all"
            >
              <div className="w-12 h-12 bg-green-50 dark:bg-green-900/20 rounded-xl flex items-center justify-center mb-4">
                {feature.icon}
              </div>
              <h3 className="font-bold text-lg mb-2">{feature.title}</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Services Section */}
      <section className="py-12">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold mb-4">Our Specialized Services</h2>
          <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            We offer a wide range of physiotherapy treatments to help you recover from various conditions. Click on a service to learn more.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {doctor?.services.map((service, index) => (
            <motion.div
              key={service.name}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              viewport={{ once: true }}
              onClick={() => setSelectedService(service)}
              className="group overflow-hidden bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 hover:shadow-xl transition-all cursor-pointer"
            >
              <div className="aspect-video overflow-hidden">
                <img
                  src={service.image}
                  alt={service.name}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-6">
                <h3 className="font-bold text-xl mb-2 group-hover:text-green-600 transition-colors">{service.name}</h3>
                <p className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2">{service.description}</p>
                <div className="mt-4 flex items-center text-green-600 font-bold text-sm">
                  <span>Learn More</span>
                  <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Service Detail Modal */}
      <AnimatePresence>
        {selectedService && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedService(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full modal-compact bg-white dark:bg-gray-800 overflow-hidden shadow-2xl border border-gray-100 dark:border-gray-700"
              id="service-modal"
            >
              {/* Close Button */}
              <button
                onClick={() => setSelectedService(null)}
                className="absolute top-4 right-4 z-20 p-2 bg-white/90 dark:bg-gray-800/90 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-500 hover:text-red-500 transition-all shadow-lg border border-gray-100 dark:border-gray-700"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
              
              <div className="aspect-video relative">
                <img
                  src={selectedService.image}
                  alt={selectedService.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
                <div className="absolute bottom-4 left-6">
                  <h2 className="text-2xl font-bold text-white drop-shadow-lg">{selectedService.name}</h2>
                </div>
              </div>
              
              <div className="p-6 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center space-x-2 text-green-600 dark:text-green-400">
                    <Bot size={18} />
                    <span className="text-xs font-bold uppercase tracking-wider">AI Analysis</span>
                  </div>
                  <div id="ai-service-text" className="text-gray-600 dark:text-gray-400 leading-relaxed text-sm min-h-[60px] flex items-center">
                    {isAiLoading ? (
                      <div className="flex items-center space-x-2 text-gray-400">
                        <Loader2 size={16} className="animate-spin" />
                        <span>Generating explanation...</span>
                      </div>
                    ) : (
                      aiResponse
                    )}
                  </div>
                </div>
                
                <div className="pt-4 border-t border-gray-100 dark:border-gray-700 flex flex-col gap-3">
                  <Link
                    to="/booking"
                    onClick={() => setSelectedService(null)}
                    className="w-full inline-flex items-center justify-center space-x-2 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg shadow-green-500/20 group text-sm"
                  >
                    <span>Book Appointment</span>
                    <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                  </Link>
                  <button
                    onClick={() => setSelectedService(null)}
                    className="w-full py-3 rounded-xl font-bold border-2 border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all text-sm"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Gallery Section */}
      {doctor?.images && doctor.images.length > 0 && (
        <section className="py-12">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold mb-4">Clinic Gallery</h2>
            <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              Take a look at our modern facilities and advanced physiotherapy equipment.
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {doctor.images.map((img, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1 }}
                viewport={{ once: true }}
                className="aspect-video rounded-2xl overflow-hidden shadow-lg border border-gray-100 dark:border-gray-700 group"
              >
                <img
                  src={img}
                  alt={`Clinic Gallery ${index + 1}`}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  referrerPolicy="no-referrer"
                />
              </motion.div>
            ))}
          </div>
        </section>
      )}

      {/* CTA Section */}
      <section className="bg-green-600 rounded-3xl p-8 md:p-16 text-center text-white overflow-hidden relative">
        <div className="relative z-10 space-y-6">
          <h2 className="text-3xl md:text-5xl font-bold">Ready to start your recovery?</h2>
          <p className="text-green-50 text-lg max-w-2xl mx-auto">
            Book your consultation with {doctor?.name} today and take the first step towards a pain-free life.
          </p>
          <Link
            to="/booking"
            className="inline-block bg-white text-green-600 hover:bg-green-50 px-10 py-4 rounded-xl font-bold transition-all shadow-lg"
          >
            Book Appointment Now
          </Link>
        </div>
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-white/10 rounded-full -ml-32 -mb-32 blur-3xl"></div>
      </section>
    </div>
  );
};
