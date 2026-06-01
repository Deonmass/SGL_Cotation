import React, { useState, useEffect } from 'react'
import { testSupabaseConnection, getCurrentUser, signIn, signUp, signOut } from '../lib/supabase-example'

const SupabaseTest: React.FC = () => {
  const [connectionStatus, setConnectionStatus] = useState<string>('Non testé')
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    checkConnection()
    checkCurrentUser()
  }, [])

  const checkConnection = async () => {
    setConnectionStatus('Test en cours...')
    const isConnected = await testSupabaseConnection()
    setConnectionStatus(isConnected ? 'Connecté ✅' : 'Erreur de connexion ❌')
  }

  const checkCurrentUser = async () => {
    const user = await getCurrentUser()
    setCurrentUser(user)
  }

  const handleSignIn = async () => {
    if (!email || !password) {
      alert('Veuillez remplir email et mot de passe')
      return
    }

    setLoading(true)
    try {
      await signIn(email, password)
      await checkCurrentUser()
      alert('Connexion réussie!')
    } catch (error: any) {
      alert('Erreur de connexion: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSignUp = async () => {
    if (!email || !password) {
      alert('Veuillez remplir email et mot de passe')
      return
    }

    setLoading(true)
    try {
      await signUp(email, password)
      alert('Inscription réussie! Vérifiez votre email.')
    } catch (error: any) {
      alert('Erreur d\'inscription: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut()
      setCurrentUser(null)
      alert('Déconnexion réussie!')
    } catch (error: any) {
      alert('Erreur de déconnexion: ' + error.message)
    }
  }

  return (
    <div style={{ padding: '20px', maxWidth: '500px', margin: '0 auto' }}>
      <h2>Test de Connexion Supabase</h2>
      
      <div style={{ marginBottom: '20px' }}>
        <strong>État de la connexion:</strong> {connectionStatus}
        <button 
          onClick={checkConnection}
          style={{ marginLeft: '10px', padding: '5px 10px' }}
        >
          Retester
        </button>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <strong>Utilisateur actuel:</strong> 
        {currentUser ? (
          <div>
            <p>Email: {currentUser.email}</p>
            <p>ID: {currentUser.id}</p>
          </div>
        ) : (
          <p>Non connecté</p>
        )}
      </div>

      {!currentUser && (
        <div style={{ marginBottom: '20px' }}>
          <h3>Connexion / Inscription</h3>
          <div style={{ marginBottom: '10px' }}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ width: '100%', padding: '8px', marginBottom: '10px' }}
            />
            <input
              type="password"
              placeholder="Mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: '100%', padding: '8px', marginBottom: '10px' }}
            />
          </div>
          <div>
            <button 
              onClick={handleSignIn}
              disabled={loading}
              style={{ marginRight: '10px', padding: '8px 16px' }}
            >
              {loading ? 'Connexion...' : 'Se connecter'}
            </button>
            <button 
              onClick={handleSignUp}
              disabled={loading}
              style={{ padding: '8px 16px' }}
            >
              {loading ? 'Inscription...' : 'S\'inscrire'}
            </button>
          </div>
        </div>
      )}

      {currentUser && (
        <div>
          <button 
            onClick={handleSignOut}
            style={{ padding: '8px 16px' }}
          >
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  )
}

export default SupabaseTest
