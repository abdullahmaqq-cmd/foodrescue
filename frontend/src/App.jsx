import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import PrivateRoute from './components/PrivateRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Donations from './pages/Donations';
import Pickups from './pages/Pickups';
import Admin from './pages/Admin';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Beneficiary from './pages/Beneficiary';
import Volunteer from './pages/Volunteer';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="login" element={<Login />} />
            <Route path="donations" element={<PrivateRoute disallowRoles={['volunteer']}><Donations /></PrivateRoute>} />
            <Route path="beneficiary" element={<PrivateRoute><Beneficiary /></PrivateRoute>} />
            <Route path="volunteer" element={<PrivateRoute><Volunteer /></PrivateRoute>} />
            <Route path="pickups" element={<PrivateRoute disallowRoles={['donor', 'ngo', 'admin', 'beneficiary']}><Pickups /></PrivateRoute>} />
            <Route path="notifications" element={<PrivateRoute><Notifications /></PrivateRoute>} />
            <Route path="profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
            <Route path="admin" element={<PrivateRoute><Admin /></PrivateRoute>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
