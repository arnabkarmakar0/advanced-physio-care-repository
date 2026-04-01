import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, loading: true, isAdmin: false });

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log("Auth State Changed:", firebaseUser?.email);
      if (firebaseUser) {
        try {
          // Fetch admin email from doctorProfile
          const doctorDoc = await getDoc(doc(db, 'doctorProfile', 'main'));
          const dbAdminEmail = (doctorDoc.exists() ? doctorDoc.data()?.adminEmail : null);
          const userEmail = firebaseUser.email?.toLowerCase();
          
          // Master Admin is always arnabkarmakar0@gmail.com
          const masterAdminEmail = 'arnabkarmakar0@gmail.com';
          const normalizedDbAdminEmail = dbAdminEmail?.toLowerCase();
          
          const isAuthorizedAdmin = userEmail === masterAdminEmail || (normalizedDbAdminEmail && userEmail === normalizedDbAdminEmail);
          console.log("Is Authorized Admin:", isAuthorizedAdmin, "Email:", userEmail);
          
          // Store user role in localStorage as requested
          localStorage.setItem("userRole", isAuthorizedAdmin ? "admin" : "user");

          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data() as UserProfile;
            // Update role if email matches adminEmail or masterAdminEmail
            if (isAuthorizedAdmin && userData.role !== 'admin') {
              const updatedUser = { ...userData, role: 'admin' as const };
              await setDoc(doc(db, 'users', firebaseUser.uid), updatedUser);
              setUser(updatedUser);
            } else if (!isAuthorizedAdmin && userData.role === 'admin') {
              const updatedUser = { ...userData, role: 'patient' as const };
              await setDoc(doc(db, 'users', firebaseUser.uid), updatedUser);
              setUser(updatedUser);
            } else {
              setUser(userData);
            }
          } else {
            // Default role is patient unless authorized admin
            const newUser: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName,
              role: isAuthorizedAdmin ? 'admin' : 'patient',
              photoURL: firebaseUser.photoURL,
            };
            await setDoc(doc(db, 'users', firebaseUser.uid), newUser);
            setUser(newUser);
          }
        } catch (error) {
          console.error("Auth Error:", error);
        }
      } else {
        setUser(null);
        localStorage.removeItem("userRole");
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
};
