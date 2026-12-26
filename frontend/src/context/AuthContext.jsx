import React, { createContext, useContext, useState } from 'react';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('fr_token') || '');
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('fr_user');
    return saved ? JSON.parse(saved) : null;
  });

  function saveAuth(newToken, newUser) {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('fr_token', newToken);
    localStorage.setItem('fr_user', JSON.stringify(newUser));
  }

  function logout() {
    setToken('');
    setUser(null);
    localStorage.removeItem('fr_token');
    localStorage.removeItem('fr_user');
  }

  async function login(email, password) {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    saveAuth(data.token, data.user);
    return data.user;
  }

  async function register(payload) {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed');
    // Do not auto-login after registration; user should log in explicitly
    return data.user;
  }

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
