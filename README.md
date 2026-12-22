# FoodRescue — Surplus Food Donation & Distribution Network

PERN Stack Semester Project (Group 9 — Web Engineering 5A Morning).

## Tech Stack
- **Frontend:** React.js (Vite), React Router DOM, plain CSS
- **Backend:** Node.js, Express.js, TypeORM (plain JavaScript `EntitySchema`), Multer, JWT, bcryptjs
- **Database:** PostgreSQL

## Folder Structure
- `backend/` — Express API, TypeORM entities, routes, middleware, uploads
- `frontend/` — Vite React app with pages for Impact, Donations, Pickups, Notifications, Admin, Login
- `FoodRescue.postman_collection.json` — Postman collection for testing API endpoints
- `SRS.md` — Software Requirements Specification (ERD, Data Dictionary, Use Cases, API docs, Guides)

## Setup Instructions

### 1. Database (PostgreSQL)
Create a PostgreSQL database named `foodrescue`:
```sql
CREATE DATABASE foodrescue;
```

### 2. Backend
```bash
cd backend
npm install
```
Open `backend/.env` and replace the placeholders with your local PostgreSQL password and a secret:
```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=YOUR_PASSWORD
DB_NAME=foodrescue
JWT_SECRET=YOUR_JWT_SECRET_CHANGE_ME
```
Run the backend:
```bash
npm run dev
```
Backend runs at `http://localhost:3000`.

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

## Packages Outside Base Lectures (Required by Semester Project)
- `jsonwebtoken` — JWT authentication for login & protected routes
- `bcryptjs` — secure password hashing
- `multer` — image upload for donation photos and pickup/delivery proofs
