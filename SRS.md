# Software Requirements Specification (SRS) — FoodRescue

## 1. Purpose
FoodRescue is a PERN-stack surplus food donation and distribution network connecting donors, verified NGOs, volunteer drivers, beneficiary centers, and admins.

## 2. User Roles
1. **Donor** — posts surplus-food donations with quantity, expiry deadline, allergens, and photo.
2. **NGO / Charity** — searches/filters donations, reserves full or partial quantities (must be verified by Admin).
3. **Volunteer / Driver** — views assigned pickups, uses optimized multi-pickup route, uploads pickup/delivery proofs.
4. **Beneficiary Center** — receives redistributed food allocations.
5. **Admin** — verifies organizations, monitors urgent expiries, reviews audit logs, downloads monthly impact reports.

## 3. Normalized Data Dictionary (3NF PostgreSQL Tables with PK/FK Relations)
- **`organizations`**: `id` (PK), `name`, `type`, `city`, `address`, `latitude`, `longitude`, `capacityKg`, `isVerified`, `completedCount`, `cancelledCount`, `createdAt`
- **`food_categories`**: `id` (PK), `name` (UNIQUE)
- **`users`**: `id` (PK), `name`, `email` (UNIQUE), `passwordHash`, `role`, `phone`, `organizationId` (FK -> `organizations.id`), `isVerified`, `createdAt`
- **`donations`**: `id` (PK), `donorId` (FK -> `users.id`), `categoryId` (FK -> `food_categories.id`), `title`, `quantityKg`, `remainingKg`, `mealEquivalent`, `preparationTime`, `pickupDeadline`, `photoUrl`, `status`, `isSafe`, `createdAt`
- **`donation_safety`** (1:1): `id` (PK), `donationId` (UNIQUE FK -> `donations.id`), `allergens`, `handlingInstructions`, `storageTemp`
- **`pickup_requests`**: `id` (PK), `donationId` (FK -> `donations.id`), `ngoId` (FK -> `users.id`), `beneficiaryCenterId` (FK -> `organizations.id`), `volunteerId` (FK -> `users.id`), `requestedKg`, `status`, `pickupWindowStart`, `pickupWindowEnd`, `pickupProofUrl`, `deliveryProofUrl`, `cancelReason`, `acknowledgmentCode`, `createdAt`, `updatedAt`
- **`audit_logs`**: `id` (PK), `entityType`, `entityId`, `action`, `fromStatus`, `toStatus`, `actorId` (FK -> `users.id`), `note`, `createdAt`
- **`notifications`**: `id` (PK), `userId` (FK -> `users.id`), `title`, `message`, `type`, `isRead`, `createdAt`

## 4. Major API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register a user account |
| POST | `/api/auth/login` | Login and receive JWT token |
| GET | `/api/auth/users` | List users (protected) |
| PATCH | `/api/auth/users/:id/verify` | Admin verifies/revokes organization |
| GET | `/api/donations` | Search, filter, sort, paginate donations |
| POST | `/api/donations` | Post donation with optional photo |
| GET | `/api/donations/:id/matches` | Smart donor-to-NGO matching |
| GET | `/api/pickups` | List pickup requests |
| POST | `/api/pickups` | Reserve donation (partial allocation) |
| PATCH | `/api/pickups/:id/status` | Update pickup workflow status |
| POST | `/api/pickups/:id/proof` | Upload pickup/delivery proof image |
| GET | `/api/pickups/volunteer/route` | Optimized multi-pickup route |
| GET | `/api/reports/public-impact` | Public anonymized impact metrics |
| GET | `/api/reports/audit-logs` | Audit trail history |
| GET | `/api/reports/notifications` | User notifications |
| GET | `/api/reports/monthly-csv` | Download monthly CSV report |

## 5. Individual Contribution Statement (Fill In Before Submission)
| Member Name | Roll No | Implemented Modules |
|-------------|---------|---------------------|
| Member 1 | | Auth, Roles & Admin Verification |
| Member 2 | | Donations CRUD, Search/Filter & Photo Upload |
| Member 3 | | Pickup Workflow, Proofs & Volunteer Route |
| Member 4 | | Public Impact Dashboard, Reports & Audit Trail |
