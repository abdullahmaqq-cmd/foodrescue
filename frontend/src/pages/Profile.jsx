import React, { useEffect, useRef, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Profile() {
  const { token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    organizationName: '',
    city: 'Lahore',
    address: '',
    latitude: 31.5204,
    longitude: 74.3587
  });
  const [docType, setDocType] = useState('registration_certificate');
  const [docFile, setDocFile] = useState(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  async function loadProfile() {
    try {
      const res = await fetch(`${API_URL}/auth/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setProfile(data);
      setForm({
        name: data.name || '',
        phone: data.phone || '',
        organizationName: data.organization?.name || '',
        city: data.organization?.city || 'Lahore',
        address: data.organization?.address || '',
        latitude: Number(data.organization?.latitude) || 31.5204,
        longitude: Number(data.organization?.longitude) || 74.3587
      });
    } catch {
      setError('Could not load profile');
    }
  }

  useEffect(() => {
    loadProfile();
  }, [token]);

  // Initialize interactive Leaflet map once profile & container are ready (not needed for admin)
  useEffect(() => {
    if (!profile || profile.role === 'admin' || !mapContainerRef.current || !window.L || mapRef.current) return;

    const L = window.L;
    const initialLat = Number(form.latitude) || 31.5204;
    const initialLng = Number(form.longitude) || 74.3587;

    const map = L.map(mapContainerRef.current).setView([initialLat, initialLng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    const marker = L.marker([initialLat, initialLng], { draggable: true }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setForm((prev) => ({
        ...prev,
        latitude: Number(pos.lat.toFixed(6)),
        longitude: Number(pos.lng.toFixed(6))
      }));
    });

    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      marker.setLatLng([lat, lng]);
      setForm((prev) => ({
        ...prev,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6))
      }));
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [profile]);

  // Find typed address on map using OpenStreetMap Nominatim
  async function handleShowOnMap() {
    const query = [form.address, form.city].filter(Boolean).join(', ').trim();
    if (!query) {
      setError('Please enter an address or city first.');
      return;
    }
    setMapLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`
      );
      const results = await res.json();
      if (!results || results.length === 0) {
        setError('Address not found on map. Try adding a clearer street or area name.');
        return;
      }
      const lat = Number(Number(results[0].lat).toFixed(6));
      const lng = Number(Number(results[0].lon).toFixed(6));
      setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));

      if (mapRef.current && markerRef.current) {
        mapRef.current.setView([lat, lng], 16);
        markerRef.current.setLatLng([lat, lng]);
      }
      setMessage('Location found! Drag the pointer or click the map to fine-tune, then click Save Profile.');
    } catch {
      setError('Could not search address on map. Please try again.');
    } finally {
      setMapLoading(false);
    }
  }

  async function handleDocUpload(e) {
    e.preventDefault();
    if (!docFile) {
      setError('Please select a verification document file first.');
      return;
    }
    setMessage('');
    setError('');
    try {
      const fd = new FormData();
      fd.append('docType', docType);
      fd.append('document', docFile);
      const res = await fetch(`${API_URL}/auth/profile/document`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setMessage('Verification document uploaded! Admin will review and verify your account.');
      setDocFile(null);
      loadProfile();
    } catch (err) {
      setError(err.message);
    }
  }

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
          <div style={{ marginBottom: '10px' }}>
            <label>Organization Name</label>
            <input value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} />
          </div>
        )}
        {profile.role !== 'admin' && (
          <>
            <div className="form-row">
              <div>
                <label>City</label>
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <label>Address</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="e.g. Gulberg III, Main Boulevard"
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={handleShowOnMap}
                    disabled={mapLoading}
                  >
                    {mapLoading ? 'Finding...' : 'Show'}
                  </button>
                </div>
              </div>
            </div>

            <div style={{ marginTop: '10px', marginBottom: '14px' }}>
              <label>Confirm Location on Map (click map or drag pointer)</label>
              <div
                ref={mapContainerRef}
                style={{ width: '100%', height: '280px', borderRadius: '6px', border: '1px solid #ccc', marginTop: '4px' }}
              />
              <small style={{ display: 'block', marginTop: '4px', color: '#555' }}>
                Selected Coordinates: <strong>{form.latitude}, {form.longitude}</strong>
              </small>
            </div>
          </>
        )}

        <button className="btn" type="submit">Save Profile</button>
      </form>

      {(profile.role === 'ngo' || profile.role === 'beneficiary' || profile.role === 'donor') && (
        <div style={{ marginTop: '24px', borderTop: '1px solid #ddd', paddingTop: '16px' }}>
          <h3>Verification Documents</h3>
          <p style={{ fontSize: '14px' }}>
            Upload an official document (e.g. registration certificate, license, or proof of need) so Admin can verify your account. Only verified NGOs and beneficiaries can request donations.
          </p>
          <form onSubmit={handleDocUpload}>
            <div className="form-row">
              <div>
                <label>Document Type</label>
                <select value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="registration_certificate">Registration Certificate</option>
                  <option value="ngo_license">NGO License</option>
                  <option value="need_proof">Proof of Need / Eligibility</option>
                  <option value="id_proof">CNIC / Official ID</option>
                </select>
              </div>
              <div>
                <label>Document File (Image or PDF)</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setDocFile(e.target.files[0])}
                  required
                />
              </div>
            </div>
            <button className="btn" type="submit">Upload Verification Document</button>
          </form>

          {profile.documents && profile.documents.length > 0 && (
            <table style={{ marginTop: '14px' }}>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>File</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {profile.documents.map((doc) => (
                  <tr key={doc.id}>
                    <td>{doc.doc_type}</td>
                    <td>
                      <a href={`http://localhost:3000${doc.file_url}`} target="_blank" rel="noreferrer">
                        View Document
                      </a>
                    </td>
                    <td>
                      <span className={`badge ${doc.status === 'rejected' ? 'badge-danger' : doc.status === 'pending' ? 'badge-warn' : ''}`}>
                        {doc.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

export default Profile;
