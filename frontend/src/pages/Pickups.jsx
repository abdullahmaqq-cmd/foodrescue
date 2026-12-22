import React, { useEffect, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

const STATUSES = ['Requested', 'Accepted', 'Assigned', 'Collected', 'Delivered', 'Completed', 'Cancelled', 'Failed'];

function Pickups() {
  const { user, token } = useAuth();
  const [requests, setRequests] = useState([]);
  const [route, setRoute] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function fetchPickups() {
    try {
      const res = await fetch(`${API_URL}/pickups`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setRequests(Array.isArray(data) ? data : []);
    } catch {
      setError('Failed to load pickup requests');
    }
  }

  useEffect(() => {
    fetchPickups();
  }, []);

  async function updateStatus(id, status) {
    setError('');
    setMessage('');
    let body = { status };
    if (status === 'Cancelled' || status === 'Failed') {
      body.cancelReason = prompt('Enter reason for cancellation/failure:') || 'Not specified';
    }
    if (status === 'Assigned' && user.role === 'volunteer') {
      body.volunteerId = user.id;
    }
    try {
      const res = await fetch(`${API_URL}/pickups/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      setMessage(`Request #${id} updated to ${status}`);
      fetchPickups();
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadVolunteerRoute() {
    try {
      const res = await fetch(`${API_URL}/pickups/volunteer/route`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setRoute(data);
    } catch {
      setError('Could not load route');
    }
  }

  async function uploadProof(id, type, file) {
    if (!file) return;
    const fd = new FormData();
    fd.append('type', type);
    fd.append('proof', file);
    try {
      const res = await fetch(`${API_URL}/pickups/${id}/proof`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setMessage(`${type} proof uploaded for request #${id}`);
      fetchPickups();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      {message && <div className="success-box">{message}</div>}
      {error && <div className="error-box">{error}</div>}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <h2>Pickup &amp; Delivery Workflow</h2>
          <button className="btn btn-secondary" onClick={loadVolunteerRoute}>
            Show Optimized Volunteer Route
          </button>
        </div>

        {route && (
          <div style={{ marginTop: '12px', padding: '12px', background: '#eef5f1', borderRadius: '4px' }}>
            <h4>Optimized Multi-Pickup Route ({route.totalStops} stops, {route.totalDistanceKm} km total)</h4>
            {route.route.length === 0 ? (
              <p>No active assigned stops.</p>
            ) : (
              <ol>
                {route.route.map((stop) => (
                  <li key={stop.requestId}>
                    <strong>{stop.donationTitle}</strong> — {stop.pickupAddress} ({stop.requestedKg} kg, leg {stop.legDistanceKm} km, status: {stop.status})
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Donation</th>
              <th>NGO</th>
              <th>Qty (kg)</th>
              <th>Volunteer</th>
              <th>Status</th>
              <th>Proofs / Ack</th>
              <th>Change Status</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td>#{r.id}</td>
                <td>{r.donationTitle}</td>
                <td>{r.ngoName}</td>
                <td>{r.requestedKg}</td>
                <td>{r.volunteerName || 'Unassigned'}</td>
                <td><span className="badge">{r.status}</span></td>
                <td>
                  {r.pickupProofUrl && <a href={`http://localhost:3000${r.pickupProofUrl}`} target="_blank" rel="noreferrer">Pickup</a>}{' '}
                  {r.deliveryProofUrl && <a href={`http://localhost:3000${r.deliveryProofUrl}`} target="_blank" rel="noreferrer">Delivery</a>}
                  {r.acknowledgmentCode && <div><small>Ack: {r.acknowledgmentCode}</small></div>}
                  <div style={{ marginTop: '4px' }}>
                    <label style={{ fontSize: '11px' }}>
                      Upload Pickup Proof
                      <input type="file" accept="image/*" onChange={(e) => uploadProof(r.id, 'pickup', e.target.files[0])} />
                    </label>
                  </div>
                </td>
                <td>
                  <select value={r.status} onChange={(e) => updateStatus(r.id, e.target.value)}>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Pickups;
