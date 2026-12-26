import React, { useEffect, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Beneficiary() {
  const { user, token } = useAuth();
  const [donations, setDonations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadData() {
    setLoading(true);
    try {
      const [donRes, reqRes, pickRes] = await Promise.all([
        fetch(`${API_URL}/donations?status=available`),
        fetch(`${API_URL}/donations/requests/my`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`${API_URL}/pickups`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      const donJson = await donRes.json();
      const reqJson = await reqRes.json();
      const pickJson = await pickRes.json();
      setDonations((donJson.data || []).filter((d) => d.remainingKg > 0));
      setRequests(Array.isArray(reqJson) ? reqJson : []);
      setDeliveries(
        Array.isArray(pickJson)
          ? pickJson.filter((p) => p.beneficiaryOwnerId === user?.id || user?.role === 'admin')
          : []
      );
    } catch {
      setError('Failed to load available donations');
    } finally {
      setLoading(false);
    }
  }

  async function handleMarkReceived(pickupId) {
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/pickups/${pickupId}/received`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not mark received');
      setMessage(json.message || 'Marked as received!');
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleRequest(donation) {
    setError('');
    setMessage('');
    const rawQty = quantities[donation.id] ?? donation.remainingKg;
    const qty = Number(rawQty);

    if (!qty || qty <= 0 || qty > donation.remainingKg) {
      setError(`Please enter a quantity between 0.1 and ${donation.remainingKg} ${donation.unit}`);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/donations/${donation.id}/request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ requestedQuantity: qty })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Request failed');
      setMessage(`Requested ${qty} ${donation.unit} of "${donation.title}". Waiting for admin allocation.`);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h2>Available Donations — Beneficiary Request Portal</h2>
      <p>Choose which available donation you need and how much of it you want to request. Your request will be sent to Admin for allocation.</p>

      {message && <div className="success-box">{message}</div>}
      {error && <div className="error-box">{error}</div>}

      {loading ? (
        <p>Loading available donations...</p>
      ) : donations.length === 0 ? (
        <div className="card">
          <p>No available donations right now. Please check back later.</p>
        </div>
      ) : (
        <div className="grid">
          {donations.map((d) => (
            <div className="card" key={d.id}>
              <h3>{d.title}</h3>
              <p><strong>Donor:</strong> {d.donorName}</p>
              <p><strong>Type:</strong> {d.foodType} | <strong>City:</strong> {d.city}</p>
              <p><strong>Available:</strong> {d.remainingKg} / {d.quantityKg} {d.unit}</p>
              <p><strong>Deadline:</strong> {new Date(d.pickupDeadline).toLocaleString()}</p>
              <p><strong>Allergens:</strong> {d.allergens || 'None'}</p>

              <div style={{ marginTop: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="number"
                  min="0.1"
                  max={d.remainingKg}
                  step="0.5"
                  value={quantities[d.id] ?? d.remainingKg}
                  onChange={(e) => setQuantities({ ...quantities, [d.id]: e.target.value })}
                  style={{ width: '100px' }}
                  aria-label={`Quantity to request for ${d.title}`}
                />
                <span>{d.unit}</span>
                <button className="btn btn-small" onClick={() => handleRequest(d)}>
                  Request Portion
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ marginTop: '20px' }}>
        <h3>My Donation Requests</h3>
        {requests.length === 0 ? (
          <p>You have not submitted any requests yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Donation</th>
                <th>Requested Qty</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>{r.donationTitle}</td>
                  <td>{r.requestedQuantity} {r.unit}</td>
                  <td>
                    <span className={`badge ${r.status === 'rejected' ? 'badge-danger' : r.status === 'pending' ? 'badge-warn' : ''}`}>
                      {r.status}
                    </span>
                  </td>
                  <td>{new Date(r.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card" style={{ marginTop: '20px' }}>
        <h3>My Deliveries &amp; Receiving Status</h3>
        {deliveries.length === 0 ? (
          <p>No active deliveries yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Donation</th>
                <th>Qty</th>
                <th>Volunteer</th>
                <th>Status</th>
                <th>Proofs</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((p) => (
                <tr key={p.id}>
                  <td>#{p.id}</td>
                  <td>{p.donationTitle}</td>
                  <td>{p.requestedKg} kg</td>
                  <td>{p.volunteerName || 'Waiting for volunteer'}</td>
                  <td>
                    <span className={`badge ${p.status === 'Completed' ? '' : p.isOnTheWay ? 'badge-warn' : ''}`}>
                      {p.isOnTheWay ? 'On the Way' : p.status}
                    </span>
                  </td>
                  <td>
                    {p.pickupProofUrl && (
                      <a href={`http://localhost:3000${p.pickupProofUrl}`} target="_blank" rel="noreferrer">Pickup</a>
                    )}{' '}
                    {p.deliveryProofUrl && (
                      <a href={`http://localhost:3000${p.deliveryProofUrl}`} target="_blank" rel="noreferrer">Delivery</a>
                    )}
                  </td>
                  <td>
                    {p.isOnTheWay && p.beneficiaryStatus !== 'received' ? (
                      <button className="btn btn-small" onClick={() => handleMarkReceived(p.id)}>
                        Mark Received
                      </button>
                    ) : p.beneficiaryStatus === 'received' ? (
                      <span>Received</span>
                    ) : (
                      <span>Waiting</span>
                    )}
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

export default Beneficiary;
