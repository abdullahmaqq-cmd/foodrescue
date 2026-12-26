import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function PrivateRoute({ children, disallowRoles = [] }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (disallowRoles.includes(user.role)) {
    const fallback =
      user.role === 'volunteer' ? '/volunteer' :
      user.role === 'admin' ? '/admin' :
      user.role === 'beneficiary' ? '/beneficiary' :
      '/donations';
    return <Navigate to={fallback} replace />;
  }
  return children;
}

export default PrivateRoute;
