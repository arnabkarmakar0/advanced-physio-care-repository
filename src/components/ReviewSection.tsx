import React, { useEffect, useState } from 'react';
import { Star, MessageSquare, Image as ImageIcon, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { collection, addDoc, onSnapshot, query, orderBy, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Review } from '../types';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { format } from 'date-fns';

export const ReviewSection: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Review[];
      setReviews(data);
    });
    return () => unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('Please login to leave a review');
      return;
    }
    if (!text.trim()) return;

    setLoading(true);
    try {
      await addDoc(collection(db, 'reviews'), {
        patientId: user.uid,
        patientName: user.displayName || 'Anonymous',
        rating,
        text,
        createdAt: serverTimestamp(),
      });
      setText('');
      setRating(5);
      toast.success('Review submitted successfully!');
    } catch (error) {
      console.error('Review error:', error);
      toast.error('Failed to submit review');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'reviews', id));
      toast.success('Review deleted');
    } catch (error) {
      toast.error('Failed to delete review');
    }
  };

  const averageRating = reviews.length > 0 
    ? (reviews.reduce((acc, rev) => acc + rev.rating, 0) / reviews.length).toFixed(1)
    : 0;

  return (
    <section className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-center gap-6">
        <div>
          <h2 className="text-3xl font-bold mb-2">Patient Feedback</h2>
          <p className="text-gray-600 dark:text-gray-400">Read what our patients have to say about their recovery journey.</p>
        </div>
        <div className="flex items-center space-x-4 bg-green-50 dark:bg-green-900/20 px-6 py-4 rounded-2xl border border-green-100 dark:border-green-800">
          <div className="text-center">
            <p className="text-3xl font-bold text-green-700 dark:text-green-400">{averageRating}</p>
            <div className="flex text-yellow-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={16} fill={i < Math.round(Number(averageRating)) ? "currentColor" : "none"} />
              ))}
            </div>
          </div>
          <div className="h-10 w-px bg-green-200 dark:bg-green-800"></div>
          <div>
            <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{reviews.length} Reviews</p>
            <p className="text-xs text-gray-500">Verified Patients</p>
          </div>
        </div>
      </div>

      {user && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 p-6 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm space-y-4">
          <div className="flex items-center space-x-4">
            <p className="font-bold">Your Rating:</p>
            <div className="flex space-x-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="text-yellow-400 hover:scale-110 transition-transform"
                >
                  <Star size={24} fill={star <= rating ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
          </div>
          <div className="relative">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Share your experience..."
              className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700 focus:ring-2 focus:ring-green-500 outline-none min-h-[100px] resize-none"
            />
            <button
              type="submit"
              disabled={loading || !text.trim()}
              className="absolute bottom-4 right-4 bg-green-600 hover:bg-green-700 text-white p-2 rounded-xl transition-all disabled:opacity-50"
            >
              <Send size={20} />
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {reviews.map((review, index) => (
          <motion.div
            key={review.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm relative group"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center text-green-600 font-bold">
                  {review.patientName[0]}
                </div>
                <div>
                  <p className="font-bold text-sm">{review.patientName}</p>
                  <p className="text-xs text-gray-500">
                    {review.createdAt?.toDate ? format(review.createdAt.toDate(), 'MMM d, yyyy') : 'Just now'}
                  </p>
                </div>
              </div>
              <div className="flex text-yellow-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={14} fill={i < review.rating ? "currentColor" : "none"} />
                ))}
              </div>
            </div>
            <p className="text-gray-600 dark:text-gray-400 text-sm italic leading-relaxed">
              "{review.text}"
            </p>
            {isAdmin && (
              <button
                onClick={() => handleDelete(review.id!)}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 size={16} />
              </button>
            )}
          </motion.div>
        ))}
      </div>
    </section>
  );
};
