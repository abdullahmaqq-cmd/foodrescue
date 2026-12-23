import React, { useEffect, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Admin() {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [perf, setPerf] = useState(null);
  const [message, setMessage] = useState('');

  async function loadAll() {
    const [uRes, lRes, pRes] = await Promise.all([
      fetch(`${API_URL}/auth/users`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`${API_URL}/reports/audit-logs`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`${API_URL}/reports/fulfilment-performance`)
    ]);
    setUsers(await uRes.json());
    setLogs(await lRes.json());
    setPerf(await pRes.json());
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
