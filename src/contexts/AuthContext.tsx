import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import bcrypt from 'bcryptjs';
import { supabase } from '../services/supabase';
import { Agent } from '../types';

interface AuthContextType {
  agent: Agent | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  syncAgentPermissionCotation: (agentId: number, permissionCotation: string) => void;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const PERMISSION_REFRESH_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [agent, setAgent] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const buildAgentFromDb = useCallback((data: any): Agent => ({
    ID: data.ID,
    Nom: data.Nom,
    email: data.email,
    Role: data.Role,
    REGION: data.REGION,
    signature: data.signature || null,
    statut: data.statut || 'Actif',
    Mot_de_passe: data['mot de passe'],
    permission: data.permission,
    permission_cotation: data.permission_cotation,
    Date_creation: data.Date_creation,
    Derniere_connexion: data.Derniere_connexion,
  }), []);

  const normalizePermissionValue = useCallback((value: unknown): string => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value.trim();
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }, []);

  // Initialiser l'agent à partir du localStorage au montage
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        // Charger depuis localStorage
        const storedAgent = localStorage.getItem('auth_agent');
        if (storedAgent) {
          const parsedAgent = JSON.parse(storedAgent);
          setAgent(parsedAgent);
          console.log('✓ Agent restauré depuis localStorage:', parsedAgent.Nom);
        }
      } catch (err) {
        console.error('❌ Erreur lors du chargement de la session:', err);
        localStorage.removeItem('auth_agent');
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Sauvegarder agent dans localStorage chaque fois qu'il change
  useEffect(() => {
    if (agent) {
      localStorage.setItem('auth_agent', JSON.stringify(agent));
    }
  }, [agent]);

  // Authentification avec email et vérification du mot de passe haché
  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const { data, error: dbError } = await supabase
        .from('AGENTS')
        .select('*')
        .eq('email', email)
        .single();

      if (dbError || !data) {
        setError('Email non trouvé dans le système');
        return;
      }

      // Vérifier que l'utilisateur est actif
      if (data.statut !== 'Actif') {
        setError('Cet agent est actuellement inactif');
        return;
      }

      // Vérifier le mot de passe
      if (!password) {
        setError('Le mot de passe est requis');
        return;
      }

      if (!data['mot de passe']) {
        setError('Mot de passe non configuré pour cet agent');
        return;
      }

      // Comparer le mot de passe avec le hash stocké
      const isPasswordValid = await bcrypt.compare(password, data['mot de passe']);

      if (!isPasswordValid) {
        setError('Mot de passe incorrect');
        return;
      }

      // Email et mot de passe corrects - enregistrer l'agent
      const agentData = buildAgentFromDb(data);

      setAgent(agentData);
    } catch (err) {
      console.error('Error signing in:', err);
      setError('Erreur lors de la connexion');
    }
  }, [buildAgentFromDb]);

  // Déconnexion
  const signOut = useCallback(async () => {
    setAgent(null);
    localStorage.removeItem('auth_agent');
    setError(null);
  }, []);

  // Synchroniser les permissions cotation de la session active sans reconnexion
  const syncAgentPermissionCotation = useCallback((agentId: number, permissionCotation: string) => {
    setAgent((prev) => {
      if (!prev || prev.ID !== agentId) return prev;
      return { ...prev, permission_cotation: permissionCotation };
    });
  }, []);

  // Rafraichir periodiquement les permissions de l'agent connecte sans reconnexion
  useEffect(() => {
    if (!agent?.ID) return;

    let isMounted = true;

    const refreshConnectedAgentPermissions = async () => {
      try {
        const { data, error: dbError } = await supabase
          .from('AGENTS')
          .select('*')
          .eq('ID', agent.ID)
          .single();

        if (dbError || !data || !isMounted) return;

        setAgent((prev) => {
          if (!prev || prev.ID !== data.ID) return prev;

          const refreshedAgent = buildAgentFromDb(data);
          const hasPermissionChanged =
            normalizePermissionValue(prev.permission) !== normalizePermissionValue(refreshedAgent.permission)
            || normalizePermissionValue(prev.permission_cotation) !== normalizePermissionValue(refreshedAgent.permission_cotation);

          // Evite tout rerender inutile pour ne pas perturber l'UI
          if (!hasPermissionChanged) {
            return prev;
          }

          return {
            ...prev,
            permission: refreshedAgent.permission,
            permission_cotation: refreshedAgent.permission_cotation,
          };
        });
      } catch (err) {
        console.error('Erreur lors du rafraichissement des permissions:', err);
      }
    };

    refreshConnectedAgentPermissions();
    const intervalId = window.setInterval(refreshConnectedAgentPermissions, PERMISSION_REFRESH_INTERVAL_MS);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [agent?.ID, buildAgentFromDb, normalizePermissionValue]);

  return (
    <AuthContext.Provider value={{ agent, loading, signInWithEmail, signOut, syncAgentPermissionCotation, error }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
