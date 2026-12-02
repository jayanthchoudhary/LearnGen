import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('learngen_token'));
  const [loading, setLoading] = useState(true);

  const fetchUserData = async () => {
    try {
      const data = await api.auth.getMe();
      if (data && data.user) {
        setUser(data.user);
        setProfile(data.profile);
        localStorage.setItem('learngen_user', JSON.stringify(data.user));
      }
    } catch (err) {
      console.error('Failed to load user profile:', err);
      // Only clear storage and logout if credentials are truly invalid/expired
      if (err.message && (err.message.includes('credentials') || err.message.includes('401'))) {
        logout();
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchUserData();
    } else {
      setLoading(false);
    }

    const handleAuthChange = () => {
      const storedToken = localStorage.getItem('learngen_token');
      setToken(storedToken);
      if (!storedToken) {
        setUser(null);
        setProfile(null);
      }
    };

    window.addEventListener('auth_change', handleAuthChange);
    return () => window.removeEventListener('auth_change', handleAuthChange);
  }, [token]);

  const login = async (email, password) => {
    const data = await api.auth.login(email, password);
    localStorage.setItem('learngen_token', data.access_token);
    setToken(data.access_token);
    setUser(data.user);
    try {
      await fetchUserData();
    } catch (e) {
      console.warn('Profile fetch warning after login:', e);
    }
    return data;
  };

  const register = async (email, password, full_name, role = 'student', secret_code = null) => {
    const data = await api.auth.register(email, password, full_name, role, secret_code);
    localStorage.setItem('learngen_token', data.access_token);
    setToken(data.access_token);
    setUser(data.user);
    await fetchUserData();
    return data;
  };

  const logout = () => {
    localStorage.removeItem('learngen_token');
    localStorage.removeItem('learngen_user');
    setToken(null);
    setUser(null);
    setProfile(null);
  };

  const updateProfile = async (updates) => {
    const updated = await api.auth.updateProfile(updates);
    setProfile((prev) => ({ ...prev, ...updated }));
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        token,
        loading,
        isAuthenticated: !!token && !!user,
        login,
        register,
        logout,
        updateProfile,
        refreshProfile: fetchUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

