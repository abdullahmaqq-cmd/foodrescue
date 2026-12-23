# FoodRescue — Group 9 Team Module Division & Viva Guide

**Live Frontend:** https://foodsecureproject.netlify.app  
**Live Backend API:** https://foodrescue-production-688666ad.up.railway.app/api  
**Database:** Neon Cloud PostgreSQL (13-table 3NF ERD)  
**GitHub Repo:** https://github.com/abdullahmaqq-cmd/foodrescue

---

## Demo Login Accounts (Password for all: `123456`)
- **Admin:** `admin@foodrescue.local`
- **Donor:** `ali.donor@foodrescue.local` / `sara.donor@foodrescue.local`
- **NGO (Approved):** `ayesha.ngo@foodrescue.local` / `bilal.ngo@foodrescue.local` / `hina.ngo@foodrescue.local`
- **Volunteer:** `usman.vol@foodrescue.local` / `zainab.vol@foodrescue.local`
- **Beneficiary Center:** `shelter@foodrescue.local`

---

## 1. Hamdan Mirza — Module 1: Authentication & Organization Management
- **Tables (3):** `users`, `organizations`, `organization_documents`
- **Backend files:**
  - `backend/routes/authRoutes.js` (`POST /register`, `POST /login`, `GET /profile`, `PUT /profile`, `GET /users`, `PATCH /users/:id/verify`)
  - `backend/middleware/auth.js` (`createToken`, `authMiddleware`, `requireRoles`)
- **Frontend pages:**
  - `frontend/src/context/AuthContext.jsx`
  - `frontend/src/pages/Login.jsx`
  - `frontend/src/pages/Profile.jsx`
  - `frontend/src/components/PrivateRoute.jsx`
- **Viva topics:** Authentication vs authorization, JWT structure, bcrypt hashing vs encryption, middleware, protected routes, organization verification.

## 2. Muhammad Abdullah — Module 2: Food Donation & Request Management
- **Tables (4):** `donations`, `donation_images`, `donation_requests`, `allocations`
- **Backend files:**
  - `backend/routes/donationRoutes.js` (`GET /donations`, `POST /donations`, `PUT /donations/:id`, `PATCH /donations/:id/close`, `GET /donations/:id/matches`)
  - `backend/middleware/upload.js` (secure image upload with Multer)
  - `backend/routes/pickupRoutes.js` (`POST /pickups` transaction creating `donation_requests -> allocations -> pickups`)
- **Frontend pages:**
  - `frontend/src/pages/Donations.jsx` (post listing, photo upload, search/filter/sort, map link, smart NGO match, reserve/partial allocation)
- **Viva topics:** CRUD, REST API design, SQL joins, validation, file upload security, database transactions & race conditions in partial allocation.

## 3. Muhammad Taha — Module 3: Pickup, Delivery & Volunteer Management
- **Tables (4):** `volunteers`, `beneficiaries`, `pickups`, `delivery_proofs`
- **Backend files:**
  - `backend/routes/pickupRoutes.js` (`GET /pickups`, `PATCH /pickups/:id/status`, `POST /pickups/:id/proof`, `GET /pickups/volunteer/route`, `GET /pickups/volunteers`, `GET/POST /pickups/beneficiaries`)
- **Frontend pages:**
  - `frontend/src/pages/Pickups.jsx` (workflow status flow, proof upload, digital acknowledgment code, optimized multi-pickup route)
- **Viva topics:** State machine workflow (`Requested -> Accepted -> Assigned -> Collected -> Delivered -> Completed / Cancelled / Failed`), foreign keys, timestamps, map coordinates, route optimization.

## 4. Muneeb Elahi — Module 4: Admin Dashboard, Analytics, Notifications & Reports
- **Tables (2):** `notifications`, `audit_logs`
- **Backend files:**
  - `backend/routes/reportRoutes.js` (`GET /public-impact`, `GET /fulfilment-performance`, `GET /monthly-csv`, `GET /audit-logs`, `GET /notifications`, `PATCH /notifications/:id/read`)
  - `backend/utils/helpers.js` (`calculateMeals`, `closeExpiredDonations`, `addAuditLog`, `addNotification`)
- **Frontend pages:**
  - `frontend/src/pages/Home.jsx` (public anonymized impact dashboard + CSV report)
  - `frontend/src/pages/Admin.jsx` (verification table, Report 2: Fulfilment Performance + Print Report, audit history log)
  - `frontend/src/pages/Notifications.jsx` (in-app notifications)
- **Viva topics:** SQL aggregates (`COUNT`/`SUM`), audit trails, anonymized public stats, documented meal-equivalent estimate (`1 kg ≈ 2.5 meals`), auto-closing expired listings.
