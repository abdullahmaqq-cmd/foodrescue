import React, { useEffect, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Profile() {
  const { token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', organizationName: '', city: '', address: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/auth/profile`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        setProfile(data);
        setForm({
          name: data.name || '',
          phone: data.phone || '',
          organizationName: data.organization?.name || '',
          city: data.organization?.city || '',
          address: data.organization?.address || ''
        });
      })
      .catch(() => setError('Could not load profile'));
  }, [token]);

  async function handleSave(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await fetch(`${API_URL}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      setMessage('Profile updated successfully!');
    } catch (err) {
      setError(err.message);
    }
  }

  if (!profile) return <p>Loading profile...</p>;

  return (
    <div className="card" style={{ maxWidth: '600px', margin: '0 auto' }}>
      <h2>My Profile &amp; Organization Status</h2>
      {message && <div className="success-box">{message}</div>}
      {error && <div className="error-box">{error}</div>}
      <p><strong>Email:</strong> {profile.email}</p>
      <p><strong>Role:</strong> <span className="badge">{profile.role}</span></p>
      {profile.organization && (
        <p>
          <strong>Organization Verification:</strong>{' '}
          <span className={`badge ${profile.organization.verification_status === 'approved' ? '' : 'badge-warn'}`}>
            {profile.organization.verification_status}
          </span>
        </p>
      )}
      <form onSubmit={handleSave} style={{ marginTop: '14px' }}>
        <div style={{ marginBottom: '10px' }}>
          <label>Full Name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </div>
        <div style={{ marginBottom: '10px' }}>
          <label>Phone</label>
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        {profile.organization && (
          <>
            <div style={{ marginBottom: '10px' }}>
              <label>Organization Name</label>
              <input value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} />
            </div>
            <div className="form-row">
              <div>
                <label>City</label>
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <label>Address</label>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
            </div>
          </>
        )}
        <button className="btn" type="submit">Save Profile</button>
      </form>
    </div>
  );
}

export default Profile;
