import React, { createContext, useEffect, useState } from 'react';
import { supabase } from '../services/supabase';
import { authService } from '../services/authService';
import { userService } from '../services/userService';

export const AuthContext = createContext(null);

async function loadProfile() {
  return userService.getMe();
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileState, setProfileState] = useState('idle');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!import.meta.env.VITE_SUPABASE_URL) {
      console.warn(
        'YatraGo: VITE_SUPABASE_URL is not set. Auth will not work correctly.'
      );
      setLoading(false);
      return undefined;
    }

    let active = true;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!active) return;
      setUser(session?.user ?? null);
      if (session?.access_token) {
        setProfileState('loading');
        try {
          const me = await loadProfile();
          if (active) {
            setProfile(me);
            setProfileState('ready');
          }
        } catch {
          if (active) {
            setProfile(null);
            setProfileState('error');
          }
        }
      } else if (active) {
        setProfile(null);
        setProfileState('idle');
      }
      if (active) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.access_token) {
        setProfile(null);
        setProfileState('idle');
        return;
      }
      setProfileState('loading');
      loadProfile()
        .then((me) => {
          if (!active) return;
          setProfile(me);
          setProfileState('ready');
        })
        .catch(() => {
          if (!active) return;
          setProfile(null);
          setProfileState('error');
        });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    const data = await authService.login(email, password);
    const me = await loadProfile();
    setUser(data.user ?? data.session?.user ?? null);
    setProfile(me);
    setProfileState('ready');
    return me;
  };

  const signup = async (email, password, displayName) => {
    return authService.signup(email, password, displayName);
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
    setProfile(null);
    setProfileState('idle');
  };

  const refreshProfile = async () => {
    const me = await loadProfile();
    setProfile(me);
    setProfileState('ready');
    return me;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        profileState,
        loading,
        login,
        signup,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
