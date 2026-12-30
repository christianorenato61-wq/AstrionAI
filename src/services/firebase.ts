import { initializeApp } from 'firebase/app'
import { getAnalytics, isSupported } from 'firebase/analytics'
import {
  getAuth,
  GoogleAuthProvider,
} from 'firebase/auth'

// ==========================================
// CONFIGURAÇÃO FIREBASE ASTRION
// ==========================================

const firebaseConfig = {
  apiKey: 'AIzaSyAkTybEUTLcFRD9K6CGwoKOdNunOr4J8FE',
  authDomain: 'astrion-48987.firebaseapp.com',
  projectId: 'astrion-48987',
  storageBucket: 'astrion-48987.firebasestorage.app',
  messagingSenderId: '252017979030',
  appId: '1:252017979030:web:3ba75128737fa322df1cb7',
  measurementId: 'G-W7D7B7L4EN',
}

// ==========================================
// INICIALIZAR FIREBASE
// ==========================================

const app = initializeApp(firebaseConfig)

// ==========================================
// AUTHENTICATION
// ==========================================

export const auth = getAuth(app)

// ==========================================
// GOOGLE LOGIN
// ==========================================

export const googleProvider = new GoogleAuthProvider()

googleProvider.setCustomParameters({
  prompt: 'select_account',
})

// ==========================================
// GOOGLE ANALYTICS
// ==========================================

export let analytics: ReturnType<typeof getAnalytics> | null = null

if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app)
      }
    })
    .catch(() => {
      analytics = null
    })
}

export default app