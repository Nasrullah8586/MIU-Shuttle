# MIU Shuttle

**Live Site:** https://miu-shuttle.onrender.com

A mobile-friendly web app that tells Manarat International University (MIU) students how many buses will run each day on each route - for the 8:00 AM and 10:00 AM shifts. Admins upload class routines and per-batch route data, and the system calculates the buses automatically.

## Features

### Student View
- Date picker to view the bus plan for any day
- Buses needed per route, per shift (08:00 and 10:00)
- Department breakdown per route
- Active exams and events shown for the day
- Fully responsive - works great on mobile

### Admin View
- Secure login (JWT + bcrypt)
- Departments - add/remove
- Class Routine Upload - xlsx/csv parser with department mismatch warning
- Exam Routine Upload - date range and per-batch shift detection
- Batch Data - assign students per route for each batch
- Events - mark a day as 08:00 or 10:00 shift for an entire department
- Routes - add/delete bus routes with capacity
- Admins - super admin can add/remove normal admins
- Bus Plan Viewer - see the merged plan for any date

## How the Plan is Calculated

### Class Routine Rule
Each batch is counted once per day, based on its first class:
- First class slot <= 2 (9:00, 10:00, 11:00) -> 08:00 AM bus
- First class slot >= 3 -> 10:00 AM bus

### Exam Rule
- Slot 1 (10:00 AM) -> 08:00 AM bus
- Slot 2 (2:00 PM) -> 10:00 AM bus

### Event Rule
- Event at 08:00 -> all students of that department go at 08:00
- Event at 10:00 -> students already on 08:00 via class are subtracted; the rest go at 10:00

### Bus Count
busesNeeded = ceil(students_on_route / busCapacity)

## Tech Stack

- Backend: Node.js, Express 5, TypeScript
- Database: MongoDB Atlas (Mongoose 9)
- Auth: JWT + bcryptjs
- File Upload: multer + xlsx
- Frontend: Plain HTML + CSS + TypeScript (no framework)
- Deployment: Render

## Local Development

git clone https://github.com/Nasrullah8586/MIU-Shuttle.git
cd MIU-Shuttle/backend
npm install
npm run create-super-admin -- you@example.com yourpassword
npm run dev

Then open http://localhost:5000/

## Live Deployment

- Live: https://miu-shuttle.onrender.com
- Backend: Render Web Service
- Database: MongoDB Atlas (free tier)
- Frontend: Served by Express static

Free tier sleeps after 15 min idle. Use a free cron pinger to keep it awake.

## Roadmap

- [x] Backend API + plan logic
- [x] Admin dashboard + all tools
- [x] Student home page with date picker
- [x] Render deployment
- [ ] Upload routines for EEE, BBA, LAW, BPM
- [ ] Real per-batch route data for all departments
- [ ] Evening return-trip buses
- [ ] Native mobile app (post-funding)

## Author

Nasrullah - https://github.com/Nasrullah8586

## License

This project is for internal use at Manarat International University.
