import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyAdlgwKtpMg7F4gc4RIy_qiBKUCS47MOZE",
  authDomain: "teeth-manager-eeb41.firebaseapp.com",
  projectId: "teeth-manager-eeb41",
  storageBucket: "teeth-manager-eeb41.firebasestorage.app",
  messagingSenderId: "105085749403",
  appId: "1:105085749403:web:0621a8567b0db3c95f1e3e",
  measurementId: "G-LCX7VJCCGB",
};

const existingApp = getApps()[0];
const app = existingApp ?? initializeApp(firebaseConfig);

// Fast Refresh runs this file again, and auth may be initialized only once
export const auth = existingApp
  ? getAuth(app)
  : initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });

export const db = getFirestore(app);

export default app;
