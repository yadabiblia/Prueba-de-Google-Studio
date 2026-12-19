import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCLSkBIt3W5E09azFEalZK1ydk5fnmLW84',
  authDomain: 'atril-virtual.firebaseapp.com',
  projectId: 'atril-virtual',
  storageBucket: 'atril-virtual.firebasestorage.app',
  messagingSenderId: '84930759933',
  appId: '1:84930759933:web:5a7ccd19c965e5b7c34294',
  measurementId: 'G-6X08W1G4FP',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
