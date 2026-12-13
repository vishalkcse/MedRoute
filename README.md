# MedRoute - Live Hospital Bed & Emergency Ambulance Router

Developed by **Vishal Kumar**

A real-time emergency coordination portal connecting **Emergency Callers**, **Ambulance Drivers**, **Hospital ER Desks**, and **Operations Admins** to eliminate critical delays caused by routing ambulances to hospitals with full ICU or oxygen beds.

## Key Capabilities

- **Geospatial Proximity Search (`2dsphere` + `$geoNear`)**: Finds the nearest hospitals with live available ICU, Oxygen, Ventilator, or General beds using MongoDB `2dsphere` indexing (with Haversine fallback in local mode) and automatically skips hospitals whose requested bed type is full.
- **Atomic Bed Reservation**: Prevents double-booking the last ICU bed using conditional atomic updates (`$gt: 0` + `$inc: -1`).
- **Live GPS Tracking & Road Routing (`Socket.io` + `Leaflet` + `OSRM`)**: Streams live ambulance coordinates via Socket.io rooms (`emergency:<id>`, `hospital:<id>`) and draws actual road route polylines and dynamic ETAs using OSRM + OpenStreetMap.
- **One-Tap ER Pre-Arrival Alerts**: Ambulance drivers send patient vitals and ETA alerts directly to the assigned hospital's ER desk room in real time.
- **AI Emergency Triage & Dispatch Assistant**: Analyzes caller symptoms to recommend urgency severity, required bed category, immediate pre-ambulance first-aid steps, and the best nearby hospital match (supports optional `GEMINI_API_KEY` or built-in clinical triage engine).

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS v4, Lucide Icons, Redux Toolkit, React Router v6, Leaflet (`react-leaflet`), OSRM, Socket.io Client, Axios
- **Backend**: Node.js, Express, Socket.io, Mongoose (`2dsphere`), JWT, bcryptjs

## Role Portals & Demo Accounts (Password: `Demo@123`)

- **Caller Dispatch (`/`)**: `caller@medroute.in`
- **Ambulance Driver (`/driver`)**: `driver@medroute.in`
- **Hospital ER Desk (`/hospital`)**: `er@aiims.medroute.in`
- **Operations Admin (`/admin`)**: `admin@medroute.in`

## Local Setup

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Start backend (`http://localhost:5050`):
   ```bash
   npm run server
   ```
3. Start frontend (`http://localhost:5174`):
   ```bash
   npm run client
   ```
