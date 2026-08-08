# WTF LivePulse Backend Service

This directory contains the Node.js and Express backend service for the WTF LivePulse real-time Operations Dashboard.

---

## Running the Application

### Option A: Run the entire stack via Docker (Recommended)
This starts the database, backend service, and frontend web server together.
1. Ensure Docker Desktop is running on your machine.
2. In the root directory (D:\wtf assignment), run:
   ```bash
   docker compose up --build
   ```

### Option B: Run only the Database in Docker and Backend locally
Use this if you want to run the Node.js server locally for development.
1. In the root directory (D:\wtf assignment), start the PostgreSQL database container:
   ```bash
   docker compose up db
   ```
2. Open a separate terminal and navigate to this backend directory:
   ```bash
   cd backend
   ```
3. Install all required packages:
   ```bash
   npm install
   ```
4. Verify the database connection string in your .env file:
   ```env
   DATABASE_URL=postgres://wtf:wtf_secret@localhost:5432/wtf_livepulse
   ```
5. Start the backend application:
   ```bash
   npm start
   ```

---

## Database Schema and Attributes

### 1. gyms
* id (UUID, Primary Key)
* name (TEXT)
* city (TEXT)
* address (TEXT)
* capacity (INTEGER)
* status (TEXT)
* opens_at (TIME)
* closes_at (TIME)
* created_at (TIMESTAMPTZ)
* updated_at (TIMESTAMPTZ)

### 2. members
* id (UUID, Primary Key)
* gym_id (UUID, Foreign Key referencing gyms.id)
* name (TEXT)
* email (TEXT)
* phone (TEXT)
* plan_type (TEXT)
* member_type (TEXT)
* status (TEXT)
* joined_at (TIMESTAMPTZ)
* plan_expires_at (TIMESTAMPTZ)
* last_checkin_at (TIMESTAMPTZ)
* created_at (TIMESTAMPTZ)

### 3. checkins
* id (BIGSERIAL, Primary Key)
* member_id (UUID, Foreign Key referencing members.id)
* gym_id (UUID, Foreign Key referencing gyms.id)
* checked_in (TIMESTAMPTZ)
* checked_out (TIMESTAMPTZ)
* duration_min (INTEGER, Generated column)

### 4. payments
* id (UUID, Primary Key)
* member_id (UUID, Foreign Key referencing members.id)
* gym_id (UUID, Foreign Key referencing gyms.id)
* amount (NUMERIC)
* plan_type (TEXT)
* payment_type (TEXT)
* paid_at (TIMESTAMPTZ)
* notes (TEXT)

### 5. anomalies
* id (UUID, Primary Key)
* gym_id (UUID, Foreign Key referencing gyms.id)
* type (TEXT)
* severity (TEXT)
* message (TEXT)
* resolved (BOOLEAN)
* dismissed (BOOLEAN)
* detected_at (TIMESTAMPTZ)
* resolved_at (TIMESTAMPTZ)
