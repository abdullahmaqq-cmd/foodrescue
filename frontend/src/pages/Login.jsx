import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Login() {
  const { user, login, register } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(searchParams.get('mode') === 'register');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: searchParams.get('role') || 'donor',
    organizationName: '',
    city: 'Lahore',
    phone: '',
    capacityKg: 100
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const mode = searchParams.get('mode');
    const role = searchParams.get('role');
    setIsRegister(mode === 'register');
    if (role && ['donor', 'ngo', 'volunteer', 'beneficiary', 'admin'].includes(role)) {
      setForm((prev) => ({ ...prev, role }));
    }
  }, [searchParams]);

  // Redirect logged-in user to their respective page
  if (user) {
    if (user.role === 'admin') return <Navigate to="/admin" replace />;
    if ((user.role === 'ngo' || user.role === 'beneficiary') && !user.isVerified) {
      return <Navigate to="/profile" replace />;
    }
    if (user.role === 'beneficiary') return <Navigate to="/beneficiary" replace />;
    if (user.role === 'volunteer') return <Navigate to="/volunteer" replace />;
    return <Navigate to="/donations" replace />;
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (isRegister) {
        await register(form);
        setSuccess('Account created successfully! Please log in.');
        setIsRegister(false);
        setForm((prev) => ({ ...prev, password: '' }));
        navigate('/login', { replace: true });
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
      {success && <div className="success-box">{success}</div>}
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
          onClick={() => {
            const next = !isRegister;
            setIsRegister(next);
            setError('');
            setSuccess('');
            navigate(next ? '/login?mode=register' : '/login', { replace: true });
          }}
        >
          {isRegister ? 'Already have an account? Login' : 'Need an account? Register'}
        </button>
      </p>
    </div>
  );
}

export default Login;
