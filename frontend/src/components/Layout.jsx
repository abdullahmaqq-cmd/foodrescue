import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Layout() {
  const { user, logout } = useAuth();

  return (
    <div>
      <header className="navbar">
        <NavLink to="/" className="navbar-brand">FoodRescue Network</NavLink>
        <nav className="nav-links">
          <NavLink to="/" className="nav-link">Impact</NavLink>
          <NavLink to="/donations" className="nav-link">Donations</NavLink>
          {user && <NavLink to="/pickups" className="nav-link">Pickups</NavLink>}
          {user && <NavLink to="/notifications" className="nav-link">Notifications</NavLink>}
          {user && <NavLink to="/profile" className="nav-link">Profile</NavLink>}
          {user && user.role === 'admin' && <NavLink to="/admin" className="nav-link">Admin</NavLink>}
          {user ? (
            <>
              <span className="badge">{user.name} ({user.role})</span>
              <button className="btn btn-secondary btn-small" onClick={logout}>Logout</button>
            </>
          ) : (
            <NavLink to="/login" className="nav-link">Login / Register</NavLink>
          )}
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
