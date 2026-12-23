import React, { useEffect, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Donations() {
  const { user, token } = useAuth();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [foodType, setFoodType] = useState('All');
  const [sort, setSort] = useState('newest');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [matches, setMatches] = useState(null);

  const [form, setForm] = useState({
    title: '',
    foodType: 'Cooked Meals',
    quantityKg: 10,
    pickupDeadline: '',
    allergens: 'None',
    handlingInstructions: 'Keep covered and cool',
    city: 'Lahore',
    pickupAddress: ''
  });
  const [photo, setPhoto] = useState(null);

  async function fetchDonations() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (foodType !== 'All') params.append('foodType', foodType);
      if (sort) params.append('sort', sort);
      const res = await fetch(`${API_URL}/donations?${params.toString()}`);
      const json = await res.json();
      setDonations(json.data || []);
    } catch {
      setError('Failed to load donations');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDonations();
  }, [foodType, sort]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photo) fd.append('photo', photo);

      const res = await fetch(`${API_URL}/donations`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not post donation');
      setMessage('Donation posted successfully!');
      setForm({ ...form, title: '', quantityKg: 10, pickupAddress: '' });
      setPhoto(null);
      fetchDonations();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReserve(donation) {
    const qty = prompt(`Enter kg to reserve (max ${donation.remainingKg} kg):`, String(donation.remainingKg));
    if (!qty) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/pickups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          donationId: donation.id,
          requestedKg: Number(qty),
          pickupWindowStart: 'Today 16:00',
          pickupWindowEnd: 'Today 18:00'
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Reservation failed');
      setMessage(`Reserved ${qty} kg of "${donation.title}". Check Pickups tab!`);
      fetchDonations();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSmartMatch(donationId) {
    try {
      const res = await fetch(`${API_URL}/donations/${donationId}/matches`);
      const json = await res.json();
      setMatches(json);
    } catch {
      setError('Could not load smart matches');
    }
  }

  return (
    <div>
      {message && <div className="success-box">{message}</div>}
      {error && <div className="error-box">{error}</div>}

      {user && (user.role === 'donor' || user.role === 'admin') && (
        <div className="card">
          <h3>Post Surplus Food Donation</h3>
          <form onSubmit={handleCreate}>
            <div className="form-row">
              <div>
                <label>Title</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="e.g. Fresh Biryani Trays" />
              </div>
              <div>
                <label>Food Type</label>
                <select value={form.foodType} onChange={(e) => setForm({ ...form, foodType: e.target.value })}>
                  <option>Cooked Meals</option>
                  <option>Bakery</option>
                  <option>Fruits &amp; Vegetables</option>
                  <option>Dairy</option>
                  <option>Dry Rations</option>
                </select>
              </div>
              <div>
                <label>Quantity (kg)</label>
                <input type="number" min="1" value={form.quantityKg} onChange={(e) => setForm({ ...form, quantityKg: e.target.value })} required />
              </div>
              <div>
                <label>Pickup Deadline</label>
                <input type="datetime-local" value={form.pickupDeadline} onChange={(e) => setForm({ ...form, pickupDeadline: e.target.value })} required />
              </div>
            </div>
            <div className="form-row">
              <div>
                <label>City</label>
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <label>Allergens</label>
                <input value={form.allergens} onChange={(e) => setForm({ ...form, allergens: e.target.value })} />
              </div>
              <div>
                <label>Handling Instructions</label>
                <input value={form.handlingInstructions} onChange={(e) => setForm({ ...form, handlingInstructions: e.target.value })} />
              </div>
              <div>
                <label>Photo (optional)</label>
                <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} />
              </div>
            </div>
            <button className="btn" type="submit">Post Donation</button>
          </form>
        </div>
      )}

      <div className="card">
        <h3>Search &amp; Filter Donations</h3>
        <div className="form-row">
          <input placeholder="Search title, donor, city..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={foodType} onChange={(e) => setFoodType(e.target.value)}>
            <option value="All">All Food Types</option>
            <option value="Cooked Meals">Cooked Meals</option>
            <option value="Bakery">Bakery</option>
            <option value="Fruits & Vegetables">Fruits &amp; Vegetables</option>
            <option value="Dairy">Dairy</option>
            <option value="Dry Rations">Dry Rations</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Sort: Newest</option>
            <option value="expiry">Sort: Expiring Soonest</option>
            <option value="quantity">Sort: Largest Quantity</option>
          </select>
          <button className="btn btn-secondary" onClick={fetchDonations}>Search</button>
        </div>
      </div>

      {matches && (
        <div className="card">
          <h3>Smart NGO Matches (Donation #{matches.donationId}, {matches.hoursUntilExpiry}h left)</h3>
          <table>
            <thead>
              <tr>
                <th>NGO</th>
                <th>City</th>
                <th>Distance (km)</th>
                <th>Capacity (kg)</th>
                <th>Verified</th>
                <th>Match Score</th>
              </tr>
            </thead>
            <tbody>
              {matches.matches.map((m) => (
                <tr key={m.ngoId}>
                  <td>{m.ngoName}</td>
                  <td>{m.city}</td>
                  <td>{m.distanceKm} km</td>
                  <td>{m.capacityKg} kg</td>
                  <td>{m.isVerified ? 'Yes' : 'No'}</td>
                  <td><strong>{m.score}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn btn-secondary btn-small" style={{ marginTop: '8px' }} onClick={() => setMatches(null)}>Close</button>
        </div>
      )}

      {loading ? (
        <p>Loading donations...</p>
      ) : (
        <div className="grid">
          {donations.map((d) => (
            <div className="card" key={d.id}>
              {d.photoUrl && (
                <img
                  src={`http://localhost:3000${d.photoUrl}`}
                  alt={d.title}
                  style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '4px', marginBottom: '8px' }}
                />
              )}
              <h3>{d.title}</h3>
              <p><strong>Donor:</strong> {d.donorName}</p>
              <p><strong>Type:</strong> {d.foodType} | <strong>City:</strong> {d.city}</p>
              <p><strong>Remaining:</strong> {d.remainingKg} / {d.quantityKg} kg ({d.mealEquivalent} meals)</p>
              <p><strong>Allergens:</strong> {d.allergens || 'None'}</p>
              <p><strong>Deadline:</strong> {new Date(d.pickupDeadline).toLocaleString()}</p>
              <p>
                <span className={`badge ${d.status === 'Expired' || d.status === 'Closed-Unsafe' ? 'badge-danger' : ''}`}>
                  {d.status}
                </span>
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                {user && (user.role === 'ngo' || user.role === 'admin') && (d.status === 'Available' || d.status === 'Partially Reserved') && (
                  <button className="btn btn-small" onClick={() => handleReserve(d)}>Reserve</button>
                )}
                <button className="btn btn-secondary btn-small" onClick={() => handleSmartMatch(d.id)}>Smart Match</button>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${d.latitude}&mlon=${d.longitude}#map=15/${d.latitude}/${d.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary btn-small"
                  style={{ textDecoration: 'none' }}
                >
                  View Map
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Donations;
