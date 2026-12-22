import React, { useEffect, useState } from 'react';
import { API_URL } from '../context/AuthContext';

function Home() {
  const [impact, setImpact] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/reports/public-impact`)
      .then((res) => res.json())
      .then((data) => setImpact(data))
      .catch(() => setError('Could not load impact data. Make sure the backend is running.'));
  }, []);

  return (
    <div>
      <div className="card">
        <h1>FoodRescue — Surplus Food Donation &amp; Distribution</h1>
        <p>
          Connecting food donors, verified NGOs, volunteer drivers, and beneficiary centers to
          rescue surplus food before expiry and reduce waste.
        </p>
        <a
          href={`${API_URL}/reports/monthly-csv`}
          className="btn"
          style={{ textDecoration: 'none', display: 'inline-block', marginTop: '8px' }}
        >
          Download Monthly Impact CSV Report
        </a>
      </div>

      {error && <div className="error-box">{error}</div>}

      {impact ? (
        <div className="grid">
          <div className="card">
            <h3>Meals Distributed</h3>
            <p className="kpi-number">{impact.mealsDistributed}</p>
            <small>1 kg ≈ 2.5 meals</small>
          </div>
          <div className="card">
            <h3>Food Rescued (kg)</h3>
            <p className="kpi-number">{impact.totalKgRescued} kg</p>
            <small>Out of {impact.totalKgPosted} kg posted</small>
          </div>
          <div className="card">
            <h3>CO2 Prevented</h3>
            <p className="kpi-number">{impact.co2PreventedKg} kg</p>
            <small>Estimated waste impact</small>
          </div>
          <div className="card">
            <h3>Active Donations</h3>
            <p className="kpi-number">{impact.activeDonations}</p>
            <small>{impact.urgentExpiries} urgent (expiring within 12h)</small>
          </div>
          <div className="card">
            <h3>Verified NGOs</h3>
            <p className="kpi-number">{impact.verifiedNgos}</p>
            <small>Ready for pickup requests</small>
          </div>
          <div className="card">
            <h3>Active Donors &amp; Drivers</h3>
            <p className="kpi-number">{impact.activeDonors} / {impact.activeVolunteers}</p>
            <small>Donors / Volunteer Drivers</small>
          </div>
        </div>
      ) : (
        <p>Loading public impact dashboard...</p>
      )}
    </div>
  );
}

export default Home;
