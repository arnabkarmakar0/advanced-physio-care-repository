import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { MessageSquare, Send, X, Bot, User, Loader2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

interface Message {
  role: 'user' | 'ai';
  content: string;
}

export const HealthAssistant: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { role: 'ai', content: 'Hello! I am your AI Health Assistant. How can I help you today? Please note that I am an AI and not a substitute for professional medical advice.' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(() => {
    const saved = localStorage.getItem('ai-assistant-pos');
    return saved ? JSON.parse(saved) : { x: 0, y: 0 };
  });
  const [isDragging, setIsDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Draggable logic
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !btnRef.current) return;
      const x = e.clientX - dragOffset.current.x;
      const y = e.clientY - dragOffset.current.y;
      
      // Keep within viewport bounds
      const boundedX = Math.max(0, Math.min(x, window.innerWidth - 60));
      const boundedY = Math.max(0, Math.min(y, window.innerHeight - 60));
      
      const newPos = { x: boundedX, y: boundedY };
      setPosition(newPos);
      localStorage.setItem('ai-assistant-pos', JSON.stringify(newPos));
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDragging || !btnRef.current) return;
      const x = e.touches[0].clientX - dragOffset.current.x;
      const y = e.touches[0].clientY - dragOffset.current.y;
      
      const boundedX = Math.max(0, Math.min(x, window.innerWidth - 60));
      const boundedY = Math.max(0, Math.min(y, window.innerHeight - 60));
      
      const newPos = { x: boundedX, y: boundedY };
      setPosition(newPos);
      localStorage.setItem('ai-assistant-pos', JSON.stringify(newPos));
    };

    const handleEnd = () => setIsDragging(false);

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleEnd);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [isDragging]);

  const onStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (!btnRef.current) return;
    setIsDragging(true);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    const rect = btnRef.current.getBoundingClientRect();
    dragOffset.current = {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
    
    // Prevent scrolling on touch start
    if ('touches' in e) {
      // e.preventDefault(); // This might break button clicks, so be careful
    }
  };

  useEffect(() => {
    const handleOpenWithContext = (e: any) => {
      const { context, message } = e.detail;
      setIsOpen(true);
      if (message) {
        setMessages(prev => [...prev, { role: 'user', content: message }]);
        handleSend(message, context);
      }
    };

    window.addEventListener('open-health-assistant', handleOpenWithContext);
    return () => window.removeEventListener('open-health-assistant', handleOpenWithContext);
  }, []);

  const handleSend = async (customMessage?: string, customContext?: string) => {
    const userMessage = customMessage || input.trim();
    if (!userMessage || isLoading) return;

    if (!customMessage) setInput('');
    if (!customMessage) setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: userMessage,
        config: {
          systemInstruction: `You are a helpful and professional AI Health Assistant for 'Advanced Physio Care', a physiotherapy clinic run by Dr. Prateep Paul. ${customContext ? `The user is currently asking about: ${customContext}. ` : ''}Your goal is to provide general health advice, explain physiotherapy concepts, and encourage users to book an appointment if they have persistent pain. ALWAYS include a disclaimer that you are an AI and the user should consult Dr. Paul for a proper diagnosis. Keep responses concise and empathetic.`,
        },
      });

      const aiResponse = response.text || "I'm sorry, I couldn't process that request. Please try again.";
      setMessages(prev => [...prev, { role: 'ai', content: aiResponse }]);
    } catch (error) {
      console.error('AI Error:', error);
      setMessages(prev => [...prev, { role: 'ai', content: "I'm having trouble connecting right now. Please try again later." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Draggable Floating Toggle Button */}
      <div
        ref={btnRef}
        onMouseDown={onStart}
        onTouchStart={onStart}
        id="ai-btn"
        style={position.x !== 0 || position.y !== 0 ? {
          position: 'fixed',
          left: `${position.x}px`,
          top: `${position.y}px`,
          right: 'auto',
          bottom: 'auto',
          zIndex: 90
        } : {}}
        className="fixed bottom-6 right-6 z-[90] cursor-grab active:cursor-grabbing"
      >
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="bg-green-600 hover:bg-green-700 text-white p-4 rounded-full shadow-2xl transition-all hover:scale-110 active:scale-95 group"
        >
          {isOpen ? <X size={28} /> : <Sparkles className="group-hover:rotate-12 transition-transform" size={28} />}
        </button>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20, transformOrigin: 'bottom right' }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-24 right-6 z-[100] w-[90vw] max-w-[380px] h-[550px] bg-white dark:bg-gray-800 rounded-[2rem] shadow-2xl border border-gray-100 dark:border-gray-700 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="p-5 bg-green-600 text-white flex justify-between items-center">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-white/20 rounded-lg">
                  <Bot size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Health Assistant</h3>
                  <p className="text-[10px] opacity-80">Powered by AI</p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50 dark:bg-gray-900/50">
              {messages.map((msg, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`flex items-start space-x-2 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                    <div className={`p-2 rounded-lg ${msg.role === 'user' ? 'bg-blue-100 text-blue-600' : 'bg-green-100 text-green-600'}`}>
                      {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                    </div>
                    <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
                      msg.role === 'user' 
                        ? 'bg-blue-600 text-white rounded-tr-none' 
                        : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 shadow-sm border border-gray-100 dark:border-gray-700 rounded-tl-none'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                </motion.div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl rounded-tl-none shadow-sm border border-gray-100 dark:border-gray-700 flex items-center space-x-2">
                    <Loader2 size={16} className="animate-spin text-green-600" />
                    <span className="text-sm text-gray-500">Assistant is thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700">
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Ask a health question..."
                  className="w-full p-4 pr-12 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none transition-all"
                />
                <button
                  onClick={() => handleSend()}
                  disabled={!input.trim() || isLoading}
                  className="absolute right-2 p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-all"
                >
                  <Send size={20} />
                </button>
              </div>
              <p className="text-[10px] text-center text-gray-400 mt-2">
                AI can make mistakes. Consult Dr. Paul for medical diagnosis.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
