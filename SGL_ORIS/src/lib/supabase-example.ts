import { supabase } from './supabase'

// Exemple de test de connexion Supabase
export async function testSupabaseConnection() {
  try {
    const { data, error } = await supabase.from('_test_connection').select('count')
    
    if (error) {
      console.error('Erreur de connexion Supabase:', error)
      return false
    }
    
    console.log('Connexion Supabase réussie!', data)
    return true
  } catch (err) {
    console.error('Erreur lors du test de connexion:', err)
    return false
  }
}

// Exemple d'utilisation pour l'authentification
export async function signIn(email: string, password: string) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    
    if (error) throw error
    
    return data
  } catch (error) {
    console.error('Erreur de connexion:', error)
    throw error
  }
}

// Exemple d'inscription
export async function signUp(email: string, password: string) {
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    })
    
    if (error) throw error
    
    return data
  } catch (error) {
    console.error('Erreur d\'inscription:', error)
    throw error
  }
}

// Exemple de déconnexion
export async function signOut() {
  try {
    const { error } = await supabase.auth.signOut()
    
    if (error) throw error
    
    return true
  } catch (error) {
    console.error('Erreur de déconnexion:', error)
    throw error
  }
}

// Exemple de récupération de l'utilisateur actuel
export async function getCurrentUser() {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    return user
  } catch (error) {
    console.error('Erreur de récupération de l\'utilisateur:', error)
    return null
  }
}

// Exemple d'écoute des changements d'authentification
export function onAuthStateChange(callback: (user: any) => void) {
  return supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null)
  })
}
