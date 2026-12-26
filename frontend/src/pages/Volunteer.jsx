import React, { useEffect, useRef, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Volunteer() {
  const { user, token } = useAuth();
  const [pickups, setPickups] = useState([]);
  const [selected, setSelected] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [pendingProofFile, setPendingProofFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);

  async function loadPickups(keepSelectedId = null) {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/pickups`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setPickups(list);
      if (keepSelectedId) {
        const updated = list.find((x) => x.id === keepSelectedId);
        if (updated) setSelected(updated);
      }
    } catch {
      setError('Failed to load allocated deliveries');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPickups();
  }, []);

  // Draw Leaflet map with Donor & Beneficiary markers and best route
  useEffect(() => {
    if (!selected || !mapContainerRef.current || !window.L) return;

    const L = window.L;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const donorLatLng = [Number(selected.latitude) || 31.5204, Number(selected.longitude) || 74.3587];
    const benLatLng = [Number(selected.beneficiaryLat) || 31.5204, Number(selected.beneficiaryLng) || 74.3587];
    const volLatLng = [Number(selected.volunteerLat) || 31.5204, Number(selected.volunteerLng) || 74.3587];

    const map = L.map(mapContainerRef.current).setView(donorLatLng, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    L.marker(donorLatLng).addTo(map).bindPopup(`<strong>Donor (Pickup)</strong><br/>${selected.donorName}<br/>${selected.pickupAddress || selected.city}`);
    L.marker(benLatLng).addTo(map).bindPopup(`<strong>Beneficiary (Drop-off)</strong><br/>${selected.ngoName}<br/>${selected.beneficiaryAddress || selected.beneficiaryCity}`);

    let start = donorLatLng;
    let end = benLatLng;
    let routeLabel = 'Route: Donor → Beneficiary';

    if (selected.status === 'Assigned' || selected.status === 'Accepted') {
      start = volLatLng;
      end = donorLatLng;
      routeLabel = 'Route: Your Location → Donor (Pickup)';
      L.circleMarker(volLatLng, { radius: 8, color: '#0d6efd', fillOpacity: 0.9 })
        .addTo(map)
        .bindPopup('<strong>Your Starting Point</strong>');
    }

    const bounds = L.latLngBounds([donorLatLng, benLatLng, start]);
    map.fitBounds(bounds, { padding: [40, 40] });

    setRouteInfo({ label: routeLabel, distanceKm: null, durationMin: null });

    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`;
    fetch(osrmUrl)
      .then((r) => r.json())
      .then((json) => {
        if (json.routes && json.routes.length > 0 && mapRef.current === map) {
          const route = json.routes[0];
          const coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
          L.polyline(coords, { color: selected.status === 'Collected' ? '#198754' : '#0d6efd', weight: 5 }).addTo(map);
          setRouteInfo({
            label: routeLabel,
            distanceKm: (route.distance / 1000).toFixed(2),
            durationMin: Math.round(route.duration / 60)
          });
        } else if (mapRef.current === map) {
          L.polyline([start, end], { color: '#0d6efd', weight: 4, dashArray: '6, 8' }).addTo(map);
        }
      })
      .catch(() => {
        if (mapRef.current === map) {
          L.polyline([start, end], { color: '#0d6efd', weight: 4, dashArray: '6, 8' }).addTo(map);
        }
      });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [selected]);

  async function uploadProofFile(pickupId, type, file) {
    const fd = new FormData();
    fd.append('type', type);
    fd.append('proof', file);
    const res = await fetch(`${API_URL}/pickups/${pickupId}/proof`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Proof upload failed');
  }

  async function handleStatusWithProof(pickup, newStatus, proofType) {
    setError('');
    setMessage('');

    // Require proof photo when marking Picked Up or Delivered (if not already uploaded)
    const alreadyUploaded = proofType === 'pickup' ? pickup.pickupProofUrl : pickup.deliveryProofUrl;
    if (!alreadyUploaded && !pendingProofFile) {
      setError(`Please select a ${proofType === 'pickup' ? 'pickup verification' : 'delivery proof'} photo before updating status.`);
      return;
    }

    try {
      if (pendingProofFile) {
        await uploadProofFile(pickup.id, proofType, pendingProofFile);
      }

      const res = await fetch(`${API_URL}/pickups/${pickup.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update status');

      setPendingProofFile(null);
      setMessage(
        newStatus === 'Collected'
          ? 'Pickup verified and marked as Picked Up! Map now shows the route from Donor to Beneficiary.'
          : json.message || `Delivery marked as ${newStatus}!`
      );
      loadPickups(pickup.id);
    } catch (err) {
      setError(err.message);
    }
  }

  // Only show deliveries allocated by Admin to this volunteer
  const myDeliveries = pickups.filter(
    (p) => p.volunteerName === user?.name && p.status !== 'Requested'
  );

  return (
    <div>
      <h2>My Allocated Deliveries</h2>
      <p>Click on an allocated delivery to view the best route, upload verification photos, and update status.</p>

      {message && <div className="success-box">{message}</div>}
      {error && <div className="error-box">{error}</div>}

      {selected && (
        <div className="card" style={{ border: '2px solid #2e7d32', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h3>Delivery Details — #{selected.id}: {selected.donationTitle}</h3>
            <button className="btn btn-secondary btn-small" onClick={() => { setSelected(null); setPendingProofFile(null); }}>Close</button>
          </div>
          <div className="grid" style={{ marginTop: '8px', marginBottom: '10px' }}>
            <div><strong>What to Deliver:</strong> {selected.donationTitle} ({selected.requestedKg} kg)</div>
            <div><strong>Status:</strong> <span className="badge">{selected.status}</span></div>
            <div>
              <strong>Donor:</strong>{' '}
              <span className={`badge ${selected.donorStatus === 'handed_over' ? '' : 'badge-warn'}`}>
                {selected.donorStatus === 'handed_over' ? 'Handed Over' : 'Pending Handover'}
              </span>
            </div>
            <div>
              <strong>Beneficiary:</strong>{' '}
              <span className={`badge ${selected.beneficiaryStatus === 'received' ? '' : 'badge-warn'}`}>
                {selected.beneficiaryStatus === 'received' ? 'Received' : selected.isOnTheWay ? 'On the Way' : 'Waiting'}
              </span>
            </div>
            <div>
              <strong>Departure (Donor):</strong> {selected.donorName} —{' '}
              {selected.pickupAddress ? `${selected.pickupAddress}, ${selected.city}` : selected.city}
            </div>
            <div>
              <strong>Destination (Beneficiary):</strong> {selected.ngoName} —{' '}
              {selected.beneficiaryAddress ? `${selected.beneficiaryAddress}, ${selected.beneficiaryCity}` : selected.beneficiaryCity}
            </div>
          </div>

          {routeInfo && (
            <p style={{ marginBottom: '6px' }}>
              <strong>{routeInfo.label}</strong>
              {routeInfo.distanceKm && (
                <span> — {routeInfo.distanceKm} km (~{routeInfo.durationMin} min drive)</span>
              )}
            </p>
          )}
          <div
            ref={mapContainerRef}
            style={{ width: '100%', height: '320px', borderRadius: '6px', border: '1px solid #ccc', marginBottom: '12px' }}
          />

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '10px' }}>
            {selected.pickupProofUrl && (
              <a href={`http://localhost:3000${selected.pickupProofUrl}`} target="_blank" rel="noreferrer">
                View Pickup Photo
              </a>
            )}
            {selected.deliveryProofUrl && (
              <a href={`http://localhost:3000${selected.deliveryProofUrl}`} target="_blank" rel="noreferrer">
                View Delivery Photo
              </a>
            )}
          </div>

          {selected.status === 'Completed' ? (
            <div className="success-box" style={{ marginBottom: 0 }}>
              This delivery is Completed. Status can no longer be changed.
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              {(selected.status === 'Assigned' || selected.status === 'Accepted') && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px' }}>Pickup Verification Photo (required)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPendingProofFile(e.target.files[0] || null)}
                    />
                  </div>
                  <button className="btn" onClick={() => handleStatusWithProof(selected, 'Collected', 'pickup')}>
                    Mark Picked Up
                  </button>
                </>
              )}
              {selected.status === 'Collected' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px' }}>Delivery Proof Photo (required)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPendingProofFile(e.target.files[0] || null)}
                    />
                  </div>
                  <button className="btn" onClick={() => handleStatusWithProof(selected, 'Delivered', 'delivery')}>
                    Mark Delivered
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div className="card">
        <h3>Allocated Deliveries ({myDeliveries.length})</h3>
        {loading ? (
          <p>Loading deliveries...</p>
        ) : myDeliveries.length === 0 ? (
          <p>No deliveries have been allocated to you yet. Go to <strong>Pickups</strong> to volunteer for an available delivery.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Donation</th>
                <th>Weight</th>
                <th>Donor Address (Pickup)</th>
                <th>Beneficiary</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {myDeliveries.map((p) => (
                <tr key={p.id}>
                  <td>#{p.id}</td>
                  <td>{p.donationTitle}</td>
                  <td>{p.requestedKg} kg</td>
                  <td>{p.pickupAddress ? `${p.pickupAddress}, ${p.city}` : p.city}</td>
                  <td>{p.ngoName}</td>
                  <td><span className="badge">{p.isOnTheWay ? 'On the Way' : p.status}</span></td>
                  <td>
                    <button
                      className="btn btn-secondary btn-small"
                      onClick={() => { setSelected(p); setPendingProofFile(null); setError(''); setMessage(''); }}
                    >
                      {p.status === 'Completed' ? 'View Details' : 'Open Route & Update'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default Volunteer;
