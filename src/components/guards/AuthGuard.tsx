import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

interface AuthGuardProps {
  children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ children }) => {
  const { isAuthenticated, hasCheckedSession } = useAuthStore();
  const location = useLocation();

  // Wait for the app-root session bootstrap (App.tsx's SessionBootstrap) to
  // resolve before deciding — isAuthenticated starts false even for a
  // logged-in user until GET /auth/me confirms it, since there's no token in
  // localStorage to read synchronously anymore.
  if (!hasCheckedSession) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};
