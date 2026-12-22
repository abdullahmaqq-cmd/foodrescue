# Software Requirements Specification (SRS) — FoodRescue

**Group 9 · Web Engineering PERN Stack Semester Project (5A Morning)**  
**Group Members:** Hamdan Mirza, Muhammad Abdullah, Muhammad Taha, Muneeb Elahi

## 1. End-to-End Table Chain
`users → organizations → donations → donation_requests → allocations → pickups → delivery_proofs`  
(Supported by `organization_documents`, `donation_images`, `volunteers`, `beneficiaries`, `notifications`, and `audit_logs`.)

## 2. Exact 13-Table Data Dictionary (PostgreSQL)
1. **`users`**: `id` (PK), `name`, `email` (UNIQUE), `password_hash`, `role` (`donor`, `ngo`, `volunteer`, `beneficiary`, `admin`), `phone`, `is_active`, `created_at`, `updated_at`
2. **`organizations`**: `id` (PK), `owner_user_id` (FK -> `users`), `reviewed_by` (FK -> `users`), `name`, `org_type` (`donor`/`ngo`), `verification_status`, `address`, `city`, `latitude`, `longitude`, `capacity_kg`, `created_at`, `updated_at`
3. **`organization_documents`**: `id` (PK), `organization_id` (FK -> `organizations`), `doc_type`, `file_url`, `status`, `created_at`, `updated_at`
4. **`donations`**: `id` (PK), `donor_org_id` (FK -> `organizations`), `created_by` (FK -> `users`), `food_name`, `category`, `total_quantity`, `remaining_quantity`, `unit`, `prepared_at`, `pickup_deadline`, `expires_at`, `allergens`, `handling_instructions`, `pickup_address`, `city`, `latitude`, `longitude`, `status`, `created_at`, `updated_at`
5. **`donation_images`**: `id` (PK), `donation_id` (FK -> `donations`), `file_url`, `created_at`, `updated_at`
6. **`donation_requests`**: `id` (PK), `donation_id` (FK -> `donations`), `ngo_org_id` (FK -> `organizations`), `decided_by` (FK -> `users`), `requested_quantity`, `status`, `decided_at`, `created_at`, `updated_at`
7. **`allocations`**: `id` (PK), `request_id` (FK -> `donation_requests`), `allocated_quantity`, `created_at`, `updated_at`
8. **`volunteers`**: `id` (PK), `user_id` (UNIQUE FK -> `users`), `vehicle_type`, `is_available`, `base_latitude`, `base_longitude`, `created_at`, `updated_at`
9. **`beneficiaries`**: `id` (PK), `user_id` (UNIQUE FK -> `users`), `name`, `contact_person`, `address`, `city`, `latitude`, `longitude`, `created_at`, `updated_at`
10. **`pickups`**: `id` (PK), `allocation_id` (UNIQUE FK -> `allocations`), `volunteer_id` (FK -> `volunteers`), `beneficiary_id` (FK -> `beneficiaries`), `scheduled_start`, `scheduled_end`, `status`, `cancel_reason`, `failed_reason`, `collected_at`, `delivered_at`, `completed_at`, `acknowledgment_code`, `created_at`, `updated_at`
11. **`delivery_proofs`**: `id` (PK), `pickup_id` (FK -> `pickups`), `uploaded_by` (FK -> `users`), `confirmed_by` (FK -> `users`), `proof_type`, `file_url`, `uploaded_at`, `updated_at`
12. **`notifications`**: `id` (PK), `user_id` (FK -> `users`), `type`, `message`, `is_read`, `created_at`, `updated_at`
13. **`audit_logs`**: `id` (PK), `actor_id` (FK -> `users`), `entity_type`, `entity_id`, `old_value`, `new_value`, `created_at`, `updated_at`

## 3. Module Ownership (Group 9)
| Member | Module | Tables |
|--------|--------|--------|
| **Hamdan Mirza** | Module 1: Auth & Organizations | `users`, `organizations`, `organization_documents` |
| **Muhammad Abdullah** | Module 2: Donations & Requests | `donations`, `donation_images`, `donation_requests`, `allocations` |
| **Muhammad Taha** | Module 3: Pickup, Delivery & Volunteers | `volunteers`, `beneficiaries`, `pickups`, `delivery_proofs` |
| **Muneeb Elahi** | Module 4: Dashboard, Notifications & Reports | `notifications`, `audit_logs` |

## 4. Two Required Reports
1. **Monthly Food Rescue Impact Report:** `GET /api/reports/monthly-csv` (downloadable CSV)
2. **Pickup and Fulfilment Performance Report:** `GET /api/reports/fulfilment-performance` (completed, cancelled, failed, completion rate %)
