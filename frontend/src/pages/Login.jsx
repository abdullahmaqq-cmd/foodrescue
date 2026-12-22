import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Login() {
  const { user, login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'donor',
    organizationName: '',
    city: 'Lahore',
    phone: '',
    capacityKg: 100
  });
  const [error, setError] = useState('');

  if (user) return <Navigate to="/donations" replace />;

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      if (isRegister) {
        await register(form);
      } else {
        await login(form.email, form.password);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card" style={{ maxWidth: '500px', margin: '30px auto' }}>
      <h2>{isRegister ? 'Create FoodRescue Account' : 'Login to FoodRescue'}</h2>
      {error && <div className="error-box">{error}</div>}
      <form onSubmit={handleSubmit}>
        {isRegister && (
          <>
            <div style={{ marginBottom: '10px' }}>
              <label>Full Name</label>
              <input name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div style={{ marginBottom: '10px' }}>
              <label>Role</label>
              <select name="role" value={form.role} onChange={handleChange}>
                <option value="donor">Donor</option>
                <option value="ngo">NGO / Charity</option>
                <option value="volunteer">Volunteer / Driver</option>
                <option value="beneficiary">Beneficiary Center</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div style={{ marginBottom: '10px' }}>
              <label>Organization Name</label>
              <input name="organizationName" value={form.organizationName} onChange={handleChange} />
            </div>
            <div className="form-row">
              <div>
                <label>City</label>
                <input name="city" value={form.city} onChange={handleChange} />
              </div>
              <div>
                <label>Capacity (kg)</label>
                <input name="capacityKg" type="number" value={form.capacityKg} onChange={handleChange} />
              </div>
            </div>
          </>
        )}

        <div style={{ marginBottom: '10px' }}>
          <label>Email</label>
          <input name="email" type="email" value={form.email} onChange={handleChange} required />
        </div>
        <div style={{ marginBottom: '14px' }}>
          <label>Password</label>
          <input name="password" type="password" value={form.password} onChange={handleChange} required />
        </div>

        <button className="btn" type="submit" style={{ width: '100%' }}>
          {isRegister ? 'Register' : 'Login'}
        </button>
      </form>

      <p style={{ marginTop: '14px', textAlign: 'center' }}>
        <button
          className="btn btn-secondary btn-small"
          onClick={() => { setIsRegister(!isRegister); setError(''); }}
        >
          {isRegister ? 'Already have an account? Login' : 'Need an account? Register'}
        </button>
      </p>
    </div>
  );
}

export default Login;
