import React, { useEffect, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Donations() {
  const { user, token } = useAuth();
  const isDonor = user?.role === 'donor';
  const isNgo = user?.role === 'ngo';
  const [donations, setDonations] = useState([]);
  const [myPickups, setMyPickups] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [myDeliveries, setMyDeliveries] = useState([]);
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
      if (isDonor) params.append('donorId', user.id);
      if (search) params.append('search', search);
      if (foodType !== 'All') params.append('foodType', foodType);
      if (sort) params.append('sort', sort);
      const res = await fetch(`${API_URL}/donations?${params.toString()}`);
      const json = await res.json();
      setDonations(json.data || []);

      // Load delivery status for donor's own donations (since donor doesn't use the Pickups page)
      if (isDonor && token) {
        const pickRes = await fetch(`${API_URL}/pickups`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const pickJson = await pickRes.json();
        setMyPickups(
          Array.isArray(pickJson) ? pickJson.filter((p) => p.donorId === user.id) : []
        );
      }

      // Load requested/accepted donations & delivery status for NGO (since NGO doesn't use the Pickups page)
      if (isNgo && token) {
        const [reqRes, pickRes] = await Promise.all([
          fetch(`${API_URL}/donations/requests/my`, {
            headers: { Authorization: `Bearer ${token}` }
          }),
          fetch(`${API_URL}/pickups`, {
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        const reqJson = await reqRes.json();
        const pickJson = await pickRes.json();
        setMyRequests(Array.isArray(reqJson) ? reqJson : []);
        setMyDeliveries(
          Array.isArray(pickJson) ? pickJson.filter((p) => p.beneficiaryOwnerId === user.id) : []
        );
      }
    } catch {
      setError('Failed to load donations');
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
      fetchDonations();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleHandover(pickupId) {
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/pickups/${pickupId}/handover`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not mark handover');
      setMessage(json.message || 'Marked as handed over to volunteer');
      fetchDonations();
    } catch (err) {
      setError(err.message);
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
    const qty = prompt(`Enter ${donation.unit || 'kg'} to request (max ${donation.remainingKg} ${donation.unit || 'kg'}):`, String(donation.remainingKg));
    if (!qty) return;
    setError('');
    setMessage('');
    try {
      const res = await fetch(`${API_URL}/donations/${donation.id}/request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          requestedQuantity: Number(qty)
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Request failed');
      setMessage(`Requested ${qty} ${donation.unit || 'kg'} of "${donation.title}". Waiting for Admin approval — check My Requested Donations below!`);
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

      {user && (user.role === 'donor' || user.role === 'ngo') && (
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
        <h3>{isDonor ? 'My Donations — Search & Filter' : 'Search & Filter Donations'}</h3>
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
      ) : donations.length === 0 ? (
        <div className="card">
          <p>{isDonor ? 'You have not posted any donations yet.' : 'No donations found.'}</p>
        </div>
      ) : (
        <div className="grid">
          {donations.map((d) => {
            const donationPickups = isDonor ? myPickups.filter((p) => p.donationId === d.id) : [];
            return (
              <div className="card" key={d.id}>
                {d.photoUrl && (
                  <img
                    src={`http://localhost:3000${d.photoUrl}`}
                    alt={d.title}
                    style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '4px', marginBottom: '8px' }}
                  />
                )}
                <h3>{d.title}</h3>
                {!isDonor && <p><strong>Donor:</strong> {d.donorName}</p>}
                <p><strong>Type:</strong> {d.foodType} | <strong>City:</strong> {d.city}</p>
                <p><strong>Remaining:</strong> {d.remainingKg} / {d.quantityKg} kg ({d.mealEquivalent} meals)</p>
                <p><strong>Allergens:</strong> {d.allergens || 'None'}</p>
                <p><strong>Deadline:</strong> {new Date(d.pickupDeadline).toLocaleString()}</p>
                <p>
                  <strong>Status:</strong>{' '}
                  <span className={`badge ${d.status === 'expired' || d.status === 'unsafe' || d.status === 'Expired' || d.status === 'Closed-Unsafe' ? 'badge-danger' : ''}`}>
                    {d.status}
                  </span>
                </p>

                {isDonor && (
                  <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #d7e2dc', fontSize: '13px' }}>
                    <strong>Delivery Status:</strong>
                    {donationPickups.length === 0 ? (
                      <p style={{ margin: '4px 0 0', color: '#4f635a' }}>No requests / allocations yet.</p>
                    ) : (
                      donationPickups.map((p) => (
                        <div key={p.id} style={{ marginTop: '6px', padding: '6px', background: '#f4f7f5', borderRadius: '4px' }}>
                          <div>
                            <strong>{p.requestedKg} kg</strong> to {p.ngoName} —{' '}
                            <span className="badge">{p.isOnTheWay ? 'On the Way' : p.status}</span>
                          </div>
                          <div>Volunteer: {p.volunteerName || 'Waiting for volunteer'}</div>
                          <div>Your Handover: <strong>{p.donorStatus === 'handed_over' ? 'Handed Over' : 'Pending'}</strong></div>
                          <div>Beneficiary: <strong>{p.beneficiaryStatus === 'received' ? 'Received' : p.isOnTheWay ? 'On the Way' : 'Waiting'}</strong></div>
                          {p.volunteerId && p.donorStatus !== 'handed_over' && (
                            <button
                              className="btn btn-small"
                              style={{ marginTop: '6px' }}
                              onClick={() => handleHandover(p.id)}
                            >
                              Handover to Volunteer
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                  {user && user.role === 'ngo' && d.remainingKg > 0 && (d.status === 'available' || d.status === 'Available' || d.status === 'Partially Reserved') && (
                    <button className="btn btn-small" onClick={() => handleReserve(d)}>Request Donation</button>
                  )}
                  <button className="btn btn-secondary btn-small" onClick={() => handleSmartMatch(d.id)}>Smart Match</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isNgo && (
        <div className="card" style={{ marginTop: '20px' }}>
          <h3>My Requested Donations &amp; Status</h3>
          {myRequests.length === 0 ? (
            <p>You have not requested or reserved any donations yet.</p>
          ) : (
            <table style={{ marginBottom: '16px' }}>
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Donation</th>
                  <th>Requested Qty</th>
                  <th>Request Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {myRequests.map((r) => (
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

          {myDeliveries.length > 0 && (
            <>
              <h4 style={{ margin: '12px 0 8px' }}>Delivery Tracking</h4>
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
                  {myDeliveries.map((p) => (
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
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default Donations;
