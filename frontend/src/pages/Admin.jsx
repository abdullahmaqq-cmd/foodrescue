import React, { useEffect, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Admin() {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [perf, setPerf] = useState(null);
  const [requests, setRequests] = useState([]);
  const [volunteerRequests, setVolunteerRequests] = useState([]);
  const [allocQty, setAllocQty] = useState({});
  const [message, setMessage] = useState('');

  async function loadAll() {
    const [uRes, lRes, pRes, rRes, pkRes] = await Promise.all([
      fetch(`${API_URL}/auth/users`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`${API_URL}/reports/audit-logs`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`${API_URL}/reports/fulfilment-performance`),
      fetch(`${API_URL}/donations/requests/all`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`${API_URL}/pickups`, { headers: { Authorization: `Bearer ${token}` } })
    ]);
    setUsers(await uRes.json());
    setLogs(await lRes.json());
    setPerf(await pRes.json());
    const reqData = await rRes.json();
    setRequests(Array.isArray(reqData) ? reqData : []);
    const pkData = await pkRes.json();
    setVolunteerRequests(
      Array.isArray(pkData) ? pkData.filter((p) => p.volunteerRequestStatus === 'pending') : []
    );
  }

  async function decideVolunteer(pickup, action) {
    const res = await fetch(`${API_URL}/pickups/${pickup.id}/volunteer/decide`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ action })
    });
    const json = await res.json();
    if (res.ok) {
      setMessage(json.message || `Volunteer request ${action === 'approve' ? 'allocated' : 'rejected'}.`);
      loadAll();
    } else {
      setMessage(json.error || 'Could not update volunteer request');
    }
  }

  async function decideRequest(r, action) {
    const allocatedQuantity = Number(allocQty[r.id] ?? r.requestedQuantity);
    if (action === 'approve' && (!allocatedQuantity || allocatedQuantity <= 0 || allocatedQuantity > r.remainingKg)) {
      setMessage(`Please enter an allocation between 0.1 and ${r.remainingKg} ${r.unit}.`);
      return;
    }
    const res = await fetch(`${API_URL}/donations/requests/${r.id}/decide`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ action, allocatedQuantity })
    });
    const json = await res.json();
    if (res.ok) {
      setMessage(
        action === 'approve'
          ? `Request #${r.id} approved — allocated ${allocatedQuantity} ${r.unit} (requested ${r.requestedQuantity} ${r.unit}).`
          : `Request #${r.id} rejected.`
      );
      loadAll();
    } else {
      setMessage(json.error || 'Could not update request');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function toggleVerify(u) {
    const res = await fetch(`${API_URL}/auth/users/${u.id}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ isVerified: !u.isVerified })
    });
    if (res.ok) {
      setMessage(`Updated verification for ${u.name}`);
      loadAll();
    }
  }

  return (
    <div>
      {message && <div className="success-box">{message}</div>}

      {perf && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h3>Report 2: Pickup &amp; Fulfilment Performance</h3>
            <button className="btn btn-secondary btn-small" onClick={() => window.print()}>Print Report</button>
          </div>
          <div className="grid" style={{ marginTop: '10px', marginBottom: 0 }}>
            <div><strong>Total Pickups:</strong> {perf.totalPickups}</div>
            <div><strong>Completed:</strong> {perf.completed}</div>
            <div><strong>Cancelled:</strong> {perf.cancelled}</div>
            <div><strong>Failed:</strong> {perf.failed}</div>
            <div><strong>Completion Rate:</strong> {perf.completionRatePercent}%</div>
          </div>
          <small style={{ display: 'block', marginTop: '8px' }}>
            Estimated meal-equivalent formula used across reports: 1 kg rescued food &asymp; 2.5 meals (estimate).
          </small>
        </div>
      )}

      <div className="card">
        <h3>Beneficiary Allocation Requests</h3>
        {requests.length === 0 ? (
          <p>No donation requests yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Requester</th>
                <th>Donation</th>
                <th>Requested</th>
                <th>Available</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>{r.requesterName}</td>
                  <td>{r.donationTitle}</td>
                  <td>{r.requestedQuantity} {r.unit}</td>
                  <td>{r.remainingKg} {r.unit}</td>
                  <td>
                    <span className={`badge ${r.status === 'rejected' ? 'badge-danger' : r.status === 'pending' ? 'badge-warn' : ''}`}>
                      {r.status}
                    </span>
                  </td>
                  <td>
                    {r.status === 'pending' ? (
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <label style={{ fontSize: '12px' }}>Allocate:</label>
                        <input
                          type="number"
                          min="0.1"
                          max={r.remainingKg}
                          step="0.5"
                          style={{ width: '70px' }}
                          title={`Choose how much to allocate (max ${r.remainingKg} ${r.unit})`}
                          value={allocQty[r.id] ?? r.requestedQuantity}
                          onChange={(e) => setAllocQty({ ...allocQty, [r.id]: e.target.value })}
                        />
                        <span style={{ fontSize: '12px' }}>{r.unit}</span>
                        <button className="btn btn-small" onClick={() => decideRequest(r, 'approve')}>Approve</button>
                        <button className="btn btn-secondary btn-small" onClick={() => decideRequest(r, 'reject')}>Reject</button>
                      </div>
                    ) : (
                      <span>{r.status}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Volunteer Delivery Requests</h3>
        {volunteerRequests.length === 0 ? (
          <p>No pending volunteer requests.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Pickup ID</th>
                <th>Volunteer</th>
                <th>Donation</th>
                <th>Weight</th>
                <th>Donor</th>
                <th>Beneficiary</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {volunteerRequests.map((p) => (
                <tr key={p.id}>
                  <td>#{p.id}</td>
                  <td>{p.volunteerName || 'Volunteer'}</td>
                  <td>{p.donationTitle}</td>
                  <td>{p.requestedKg} kg</td>
                  <td>{p.donorName}</td>
                  <td>{p.ngoName}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button className="btn btn-small" onClick={() => decideVolunteer(p, 'approve')}>
                        Allocate
                      </button>
                      <button className="btn btn-secondary btn-small" onClick={() => decideVolunteer(p, 'reject')}>
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Admin Dashboard — Users &amp; Verification</h2>
          <a href={`${API_URL}/reports/monthly-csv`} className="btn" style={{ textDecoration: 'none' }}>
            Download Monthly CSV
          </a>
        </div>
        <table style={{ marginTop: '12px' }}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Organization</th>
              <th>City</th>
              <th>Completed / Cancelled</th>
              <th>Documents</th>
              <th>Verified</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.role}</td>
                <td>{u.organizationName}</td>
                <td>{u.city}</td>
                <td>{u.completedCount} / {u.cancelledCount}</td>
                <td>
                  {u.documents && u.documents.length > 0 ? (
                    u.documents.map((doc, idx) => (
                      <div key={doc.id}>
                        <a
                          href={`http://localhost:3000${doc.file_url}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Doc {idx + 1} ({doc.doc_type})
                        </a>
                      </div>
                    ))
                  ) : (
                    <span>None</span>
                  )}
                </td>
                <td>
                  <span className={`badge ${u.isVerified ? '' : 'badge-warn'}`}>
                    {u.isVerified ? 'Verified' : 'Pending'}
                  </span>
                </td>
                <td>
                  <button className="btn btn-small" onClick={() => toggleVerify(u)}>
                    {u.isVerified ? 'Revoke' : 'Verify'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Audit History Log</h3>
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Entity</th>
              <th>Action</th>
              <th>Transition</th>
              <th>Actor</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{new Date(l.createdAt).toLocaleString()}</td>
                <td>{l.entityType} #{l.entityId}</td>
                <td>{l.action}</td>
                <td>{l.fromStatus || '-'} &rarr; {l.toStatus || '-'}</td>
                <td>{l.actorName}</td>
                <td>{l.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Admin;
