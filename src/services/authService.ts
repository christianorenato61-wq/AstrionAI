import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile,
  type User,
} from 'firebase/auth'

import { auth, googleProvider } from './firebase'

// ==========================================
// CRIAR CONTA
// ==========================================

export async function registerUser(
  email: string,
  password: string,
  name?: string
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password
  )

  try {
    if (name?.trim()) {
      await updateProfile(credential.user, {
        displayName: name.trim(),
      })
    }

    await sendEmailVerification(credential.user)

    return credential.user
  } catch (error) {
    throw error
  }
}

// ==========================================
// LOGIN COM E-MAIL E SENHA
// ==========================================

export async function loginUser(
  email: string,
  password: string
): Promise<User> {
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password
  )

  return credential.user
}

// ==========================================
// LOGIN COM GOOGLE
// ==========================================

export async function loginWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(
    auth,
    googleProvider
  )

  return credential.user
}

// ==========================================
// RECUPERAR SENHA
// ==========================================

export async function resetPassword(
  email: string
): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim())
}

// ==========================================
// ENVIAR E-MAIL DE VERIFICAÇÃO
// ==========================================

export async function resendVerificationEmail(): Promise<void> {
  const user = auth.currentUser

  if (!user) {
    throw new Error('Nenhum usuário está conectado.')
  }

  if (user.emailVerified) {
    throw new Error('Seu e-mail já foi verificado.')
  }

  await sendEmailVerification(user)
}

// ==========================================
// ATUALIZAR NOME DO USUÁRIO
// ==========================================

export async function updateUserName(
  name: string
): Promise<void> {
  const user = auth.currentUser

  if (!user) {
    throw new Error('Nenhum usuário está conectado.')
  }

  const trimmedName = name.trim()

  if (!trimmedName) {
    throw new Error('O nome não pode ficar vazio.')
  }

  await updateProfile(user, {
    displayName: trimmedName,
  })
}

// ==========================================
// SAIR DA CONTA
// ==========================================

export async function logoutUser(): Promise<void> {
  await signOut(auth)
}

// ==========================================
// OBSERVAR ESTADO DA AUTENTICAÇÃO
// ==========================================

export function observeAuth(
  callback: (user: User | null) => void
) {
  return onAuthStateChanged(auth, callback)
}

// ==========================================
// USUÁRIO ATUAL
// ==========================================

export function getCurrentUser(): User | null {
  return auth.currentUser
}

// ==========================================
// ATUALIZAR DADOS DO USUÁRIO
// ==========================================

export async function refreshUser(): Promise<User | null> {
  const user = auth.currentUser

  if (!user) {
    return null
  }

  await user.reload()

  return auth.currentUser
}