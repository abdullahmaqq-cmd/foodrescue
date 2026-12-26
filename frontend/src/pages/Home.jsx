import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_URL } from '../context/AuthContext';

function Home() {
  const [impact, setImpact] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/reports/public-impact`)
      .then((res) => res.json())
      .then((data) => setImpact(data))
      .catch(() => setError('Could not load live progress right now. Make sure the backend is running.'));
  }, []);

  return (
    <div>
      {/* Hero section */}
      <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '28px', alignItems: 'center', padding: '28px' }}>
        <div>
          <h1 style={{ fontSize: '38px', lineHeight: 1.1, margin: '0 0 14px', color: '#1b5e3f' }}>
            Good food should reach a plate, not a bin.
          </h1>
          <p style={{ fontSize: '17px', color: '#4f635a', margin: '0 0 22px' }}>
            FoodRescue connects restaurants, shops and homes that have extra food with NGOs and
            centers that feed people. Volunteers carry it across town, and every step is recorded.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <Link to="/login?mode=register&role=donor" className="btn" style={{ textDecoration: 'none', background: '#f0b13a', color: '#14281f', fontWeight: 'bold' }}>
              Donate food
            </Link>
            <Link to="/login" className="btn btn-secondary" style={{ textDecoration: 'none' }}>
              Log in
            </Link>
          </div>
        </div>

        {/* Example donation tracker card */}
        <div className="card" style={{ margin: 0, border: '2px solid #1b5e3f', boxShadow: '6px 6px 0 #f0b13a' }}>
          <h3 style={{ margin: '0 0 4px' }}>24 loaves of bread</h3>
          <p style={{ margin: '0 0 14px', color: '#4f635a', fontSize: '14px' }}>Bakery surplus · pickup by 6:00 pm</p>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, fontSize: '14px' }}>
            <li style={{ marginBottom: '10px' }}>
              <span className="badge" style={{ marginRight: '8px' }}>Done</span>
              <strong>Posted by the bakery</strong> — <small>4:10 pm · allergens: wheat, milk</small>
            </li>
            <li style={{ marginBottom: '10px' }}>
              <span className="badge" style={{ marginRight: '8px' }}>Done</span>
              <strong>Requested by a community kitchen</strong> — <small>4:18 pm</small>
            </li>
            <li style={{ marginBottom: '10px' }}>
              <span className="badge" style={{ marginRight: '8px' }}>Done</span>
              <strong>Approved for all 24 loaves</strong> — <small>4:25 pm</small>
            </li>
            <li style={{ marginBottom: '10px' }}>
              <span className="badge badge-warn" style={{ marginRight: '8px' }}>Now</span>
              <strong>Driver on the way to collect</strong> — <small>Pickup photo will be added</small>
            </li>
            <li style={{ color: '#6b7c74' }}>
              <span className="badge" style={{ marginRight: '8px', background: '#e9efec', color: '#6b7c74' }}>Next</span>
              Delivered and confirmed
            </li>
          </ol>
          <small style={{ display: 'block', marginTop: '12px', color: '#4f635a' }}>
            Example donation, shown to explain how tracking works.
          </small>
        </div>
      </div>

      {/* Live Progress Section — placed prominently below hero */}
      <div className="card" style={{ borderLeft: '5px solid #1b5e3f' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
          <div>
            <h2 style={{ margin: 0, color: '#1b5e3f' }}>Our Progress So Far</h2>
            <p style={{ margin: '4px 0 0', color: '#4f635a', fontSize: '14px' }}>
              Live numbers from our network showing donations posted, requested, approved, and delivered.
            </p>
          </div>
          <a href={`${API_URL}/reports/monthly-csv`} className="btn btn-secondary btn-small" style={{ textDecoration: 'none' }}>
            Download CSV Report
          </a>
        </div>

        {error && <div className="error-box">{error}</div>}

        {impact ? (
          <div className="grid" style={{ marginBottom: 0 }}>
            <div className="card" style={{ marginBottom: 0, background: '#f4f7f5' }}>
              <h4 style={{ margin: 0 }}>Donations Posted</h4>
              <p className="kpi-number">{impact.totalDonations}</p>
              <small>{impact.activeDonations} currently available</small>
            </div>
            <div className="card" style={{ marginBottom: 0, background: '#f4f7f5' }}>
              <h4 style={{ margin: 0 }}>Donations Requested</h4>
              <p className="kpi-number">{impact.totalRequests ?? 0}</p>
              <small>{impact.approvedRequests ?? 0} approved for pickup</small>
            </div>
            <div className="card" style={{ marginBottom: 0, background: '#f4f7f5' }}>
              <h4 style={{ margin: 0 }}>Deliveries Completed</h4>
              <p className="kpi-number">{impact.completedDeliveries ?? 0}</p>
              <small>Confirmed by volunteer &amp; center</small>
            </div>
            <div className="card" style={{ marginBottom: 0, background: '#f4f7f5' }}>
              <h4 style={{ margin: 0 }}>Meals Distributed</h4>
              <p className="kpi-number">{impact.mealsDistributed}</p>
              <small>{impact.totalKgRescued} kg rescued (1 kg ≈ 2.5 meals)</small>
            </div>
            <div className="card" style={{ marginBottom: 0, background: '#f4f7f5' }}>
              <h4 style={{ margin: 0 }}>CO₂ Prevented</h4>
              <p className="kpi-number">{impact.co2PreventedKg} kg</p>
              <small>Estimated waste impact</small>
            </div>
            <div className="card" style={{ marginBottom: 0, background: '#f4f7f5' }}>
              <h4 style={{ margin: 0 }}>Community Members</h4>
              <p className="kpi-number">{impact.verifiedNgos} / {impact.activeDonors} / {impact.activeVolunteers}</p>
              <small>Verified NGOs / Donors / Drivers</small>
            </div>
          </div>
        ) : (
          !error && <p>Loading live progress...</p>
        )}
      </div>

      {/* How it works — 5 steps */}
      <div className="card" id="how">
        <h2 style={{ color: '#1b5e3f', marginTop: 0 }}>From a listing to a delivery in five steps</h2>
        <p style={{ color: '#4f635a' }}>Each donation follows the same path, so everyone can see where the food is.</p>
        <div className="grid" style={{ marginBottom: 0 }}>
          <div className="card" style={{ marginBottom: 0 }}>
            <span className="badge">1. Post</span>
            <p style={{ fontSize: '14px', margin: '8px 0 0' }}>A donor lists the food, quantity, expiry time and pickup place.</p>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <span className="badge">2. Request</span>
            <p style={{ fontSize: '14px', margin: '8px 0 0' }}>A verified NGO or beneficiary asks for all of it or just part of it.</p>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <span className="badge">3. Approve</span>
            <p style={{ fontSize: '14px', margin: '8px 0 0' }}>Admin reviews and approves the allocation, keeping quantities exact.</p>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <span className="badge">4. Collect</span>
            <p style={{ fontSize: '14px', margin: '8px 0 0' }}>A volunteer is assigned and uploads a photo at pickup.</p>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <span className="badge">5. Deliver</span>
            <p style={{ fontSize: '14px', margin: '8px 0 0' }}>The center confirms receipt, and the donation is marked complete.</p>
          </div>
        </div>
      </div>

      {/* Roles */}
      <div className="card" id="roles">
        <h2 style={{ color: '#1b5e3f', marginTop: 0 }}>Choose how you want to help</h2>
        <p style={{ color: '#4f635a' }}>
          Create an account for the role that fits you. Already registered? <Link to="/login">Log in</Link>.
        </p>
        <div className="grid" style={{ marginBottom: 0 }}>
          <div className="card" style={{ marginBottom: 0 }}>
            <h3>Donor</h3>
            <p style={{ fontSize: '14px', color: '#4f635a' }}>You have extra food from a restaurant, hotel, shop or home. Post it in minutes and see where it goes.</p>
            <Link to="/login?mode=register&role=donor" className="btn btn-small" style={{ textDecoration: 'none' }}>Become a donor</Link>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <h3>NGO or charity</h3>
            <p style={{ fontSize: '14px', color: '#4f635a' }}>You feed people in need. Search nearby listings and request what you can use. Your organization is verified by our admin team.</p>
            <Link to="/login?mode=register&role=ngo" className="btn btn-small" style={{ textDecoration: 'none' }}>Register your NGO</Link>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <h3>Volunteer driver</h3>
            <p style={{ fontSize: '14px', color: '#4f635a' }}>You have time and a way to travel. Accept pickups near you and carry food from donor to center.</p>
            <Link to="/login?mode=register&role=volunteer" className="btn btn-small" style={{ textDecoration: 'none' }}>Become a volunteer</Link>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <h3>Beneficiary center</h3>
            <p style={{ fontSize: '14px', color: '#4f635a' }}>You serve meals or distribute food to people. Receive deliveries and confirm what arrived.</p>
            <Link to="/login?mode=register&role=beneficiary" className="btn btn-small" style={{ textDecoration: 'none' }}>Register your center</Link>
          </div>
        </div>
      </div>

      {/* Food Safety */}
      <div className="card" id="safety">
        <h2 style={{ color: '#1b5e3f', marginTop: 0 }}>Safe food, clear records</h2>
        <div className="grid" style={{ marginBottom: 0 }}>
          <div>
            <h3>Safety details on every listing</h3>
            <p style={{ fontSize: '14px', color: '#4f635a' }}>Donors add preparation time, expiry, allergens and handling instructions before a listing goes live.</p>
          </div>
          <div>
            <h3>Expired food is hidden</h3>
            <p style={{ fontSize: '14px', color: '#4f635a' }}>Listings that pass their deadline are closed and cannot be requested.</p>
          </div>
          <div>
            <h3>Photo proof at both ends</h3>
            <p style={{ fontSize: '14px', color: '#4f635a' }}>Volunteers upload photos at pickup and delivery, and the receiving center confirms receipt.</p>
          </div>
          <div>
            <h3>A history for every donation</h3>
            <p style={{ fontSize: '14px', color: '#4f635a' }}>Approvals, assignments and status changes are saved, so any donation can be traced.</p>
          </div>
        </div>
      </div>

      {/* Closing CTA */}
      <div className="card" style={{ background: '#1b5e3f', color: 'white', padding: '28px', textAlign: 'center' }}>
        <h2 style={{ margin: '0 0 10px' }}>Surplus food is waiting for someone to pick it up.</h2>
        <p style={{ margin: '0 0 18px', opacity: 0.9 }}>
          Join as a donor, NGO, volunteer or center, and help turn extra food into meals.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <Link to="/login?mode=register" className="btn" style={{ textDecoration: 'none', background: '#f0b13a', color: '#14281f', fontWeight: 'bold' }}>
            Register
          </Link>
          <Link to="/login" className="btn btn-secondary" style={{ textDecoration: 'none', border: '1px solid white' }}>
            Log in
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', padding: '12px 4px', color: '#4f635a', fontSize: '14px' }}>
        <span>FoodRescue · Web Engineering semester project</span>
        <span>
          <Link to="/login" style={{ marginRight: '14px' }}>Log in</Link>
          <Link to="/login?mode=register" style={{ marginRight: '14px' }}>Register</Link>
          <a href="#how">How it works</a>
        </span>
      </footer>
    </div>
  );
}

export default Home;
