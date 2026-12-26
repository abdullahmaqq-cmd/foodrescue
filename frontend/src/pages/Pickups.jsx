import React, { useEffect, useRef, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Pickups() {
  const { user, token } = useAuth();
  const [pickups, setPickups] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);

  async function fetchPickups() {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/pickups`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setPickups(Array.isArray(data) ? data : []);
    } catch {
      setError('Failed to load available pickups');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchPickups();
  }, []);

  // Draw embedded Leaflet map inside popup modal showing Donor and Beneficiary locations
  useEffect(() => {
    if (!selected || !mapContainerRef.current || !window.L) return;

    const L = window.L;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const donorLatLng = [Number(selected.latitude) || 31.5204, Number(selected.longitude) || 74.3587];
    const benLatLng = [Number(selected.beneficiaryLat) || 31.5204, Number(selected.beneficiaryLng) || 74.3587];

    const map = L.map(mapContainerRef.current).setView(donorLatLng, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    L.marker(donorLatLng)
      .addTo(map)
      .bindPopup(`<strong>Donor (Pickup)</strong><br/>${selected.donorName}<br/>${selected.pickupAddress || selected.city}`);

    L.marker(benLatLng)
      .addTo(map)
      .bindPopup(`<strong>Beneficiary (Drop-off)</strong><br/>${selected.ngoName}<br/>${selected.beneficiaryAddress || selected.beneficiaryCity}`);

    const bounds = L.latLngBounds([donorLatLng, benLatLng]);
    map.fitBounds(bounds, { padding: [40, 40] });

    // Ensure map renders properly inside modal
    setTimeout(() => map.invalidateSize(), 150);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [selected]);

  async function handleVolunteerRequest(pickup) {
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/pickups/${pickup.id}/volunteer`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not send volunteer request');
      setMessage(`Your request to deliver "${pickup.donationTitle}" was sent to Admin for allocation.`);
      setSelected(null);
      fetchPickups();
    } catch (err) {
      setError(err.message);
    }
  }

  // Only show pickups accepted by Admin for a beneficiary and not yet requested/allocated to a volunteer
  // For volunteers, only show pickups in the same city
  const volunteerCity = (user?.city || '').trim().toLowerCase();
  const availablePickups = pickups.filter((p) => {
    const isAvailable =
      (p.status === 'Requested' || p.status === 'Accepted') &&
      !p.volunteerId &&
      !p.volunteerRequestStatus;
    if (!isAvailable) return false;
    if (user?.role === 'volunteer' && volunteerCity) {
      return (p.city || '').trim().toLowerCase() === volunteerCity;
    }
    return true;
  });

  return (
    <div>
      <h2>Available Pickups</h2>
      <p>Donations approved by Admin for beneficiaries. Click any item to view full details, map locations, and request to volunteer.</p>

      {message && <div className="success-box">{message}</div>}
      {error && <div className="error-box">{error}</div>}

      {loading ? (
        <p>Loading available pickups...</p>
      ) : availablePickups.length === 0 ? (
        <div className="card">
          <p>No pickups are currently waiting for a volunteer.</p>
        </div>
      ) : (
        <div className="grid">
          {availablePickups.map((p) => (
            <div
              className="card"
              key={p.id}
              onClick={() => setSelected(p)}
              style={{ cursor: 'pointer', marginBottom: 0 }}
            >
              <h3 style={{ margin: '0 0 6px' }}>{p.donationTitle}</h3>
              <p style={{ margin: 0, color: '#4f635a' }}>
                <strong>Weight:</strong> {p.requestedKg} kg
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Popup modal showing full details + embedded map + volunteer button */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 1000
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto', margin: 0 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <h3 style={{ margin: 0 }}>{selected.donationTitle}</h3>
              <button className="btn btn-secondary btn-small" onClick={() => setSelected(null)}>Close</button>
            </div>

            <div style={{ marginTop: '12px', fontSize: '14px' }}>
              <p style={{ margin: '4px 0' }}><strong>Weight:</strong> {selected.requestedKg} kg</p>
              <p style={{ margin: '4px 0' }}>
                <strong>Donor (Pickup):</strong> {selected.donorName} —{' '}
                {selected.pickupAddress ? `${selected.pickupAddress}, ${selected.city}` : selected.city}
              </p>
              <p style={{ margin: '4px 0' }}>
                <strong>Beneficiary (Drop-off):</strong> {selected.ngoName} —{' '}
                {selected.beneficiaryAddress ? `${selected.beneficiaryAddress}, ${selected.beneficiaryCity}` : selected.beneficiaryCity}
              </p>
            </div>

            <div style={{ marginTop: '12px', marginBottom: '14px' }}>
              <label>Donor &amp; Beneficiary Locations</label>
              <div
                ref={mapContainerRef}
                style={{ width: '100%', height: '280px', borderRadius: '6px', border: '1px solid #ccc', marginTop: '4px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setSelected(null)}>Cancel</button>
              {user?.role === 'volunteer' && (
                <button className="btn" onClick={() => handleVolunteerRequest(selected)}>
                  Volunteer for Delivery
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Pickups;
