import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface AdminAuthContextType {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  currentUser: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextType | null>(null);

const ADMIN_KEY = 'tacstore_admin';
const ADMIN_USER_KEY = 'tacstore_admin_user';
const SUPER_ADMIN_KEY = 'tacstore_super_admin';

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(ADMIN_KEY);
    const savedUser = localStorage.getItem(ADMIN_USER_KEY);
    const savedSuper = localStorage.getItem(SUPER_ADMIN_KEY);
    if (saved === 'true') {
      setIsAdmin(true);
      setCurrentUser(savedUser);
      setIsSuperAdmin(savedSuper === 'true');
    }
  }, []);

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      const response = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setIsAdmin(true);
        setCurrentUser(username);
        setIsSuperAdmin(data.isSuperAdmin);
        localStorage.setItem(ADMIN_KEY, 'true');
        localStorage.setItem(ADMIN_USER_KEY, username);
        localStorage.setItem(SUPER_ADMIN_KEY, data.isSuperAdmin ? 'true' : 'false');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const logout = () => {
    setIsAdmin(false);
    setIsSuperAdmin(false);
    setCurrentUser(null);
    localStorage.removeItem(ADMIN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
    localStorage.removeItem(SUPER_ADMIN_KEY);
  };

  return (
    <AdminAuthContext.Provider value={{ isAdmin, isSuperAdmin, currentUser, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return context;
}
