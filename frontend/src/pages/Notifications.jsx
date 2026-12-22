import React, { useEffect, useState } from 'react';
import { API_URL, useAuth } from '../context/AuthContext';

function Notifications() {
  const { token } = useAuth();
  const [items, setItems] = useState([]);

  async function loadNotifications() {
    const res = await fetch(`${API_URL}/reports/notifications`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    setItems(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  async function markRead(id) {
    await fetch(`${API_URL}/reports/notifications/${id}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` }
    });
    loadNotifications();
  }

  return (
    <div className="card">
      <h2>Notifications</h2>
      {items.length === 0 ? (
        <p>No notifications yet.</p>
      ) : (
        items.map((n) => (
          <div key={n.id} style={{ padding: '10px', borderBottom: '1px solid #e0e8e3' }}>
            <strong>{n.title}</strong> {!n.isRead && <span className="badge badge-warn">New</span>}
            <p style={{ margin: '4px 0' }}>{n.message}</p>
            <small>{new Date(n.createdAt).toLocaleString()}</small>
            {!n.isRead && (
              <div>
                <button className="btn btn-small btn-secondary" style={{ marginTop: '6px' }} onClick={() => markRead(n.id)}>
                  Mark Read
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default Notifications;
