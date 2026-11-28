# CarePoint Clinic - Clinic Appointment System

A full-stack web app for booking clinic appointments with **Patient, Doctor and Admin** roles, slot booking and cancellations.

**Tech stack:** HTML, CSS, JavaScript (frontend) | Node.js + Express (backend) | JSON file storage (no DB setup needed)

## Features

### Patient
- Register / login (passwords are hashed with scrypt)
- Search doctors by name, hospital, specialization or problem (e.g. fever, dentist)
- View a doctor's available time slots for any date (booked and past slots are disabled)
- Book a slot with a reason for the visit (double booking is blocked on the server)
- View appointment history and cancel upcoming appointments (slot is freed instantly)

### Doctor
- Dashboard with today / upcoming / completed / cancelled counts
- View appointments (Today / Upcoming / All)
- Mark appointments as completed with a note, or cancel with a reason
- Set own working days, start/end time and slot length (10-60 min)

### Admin
- Dashboard statistics and latest bookings
- Add doctors, activate / deactivate doctors (upcoming bookings auto-cancelled)
- View and block / unblock patients
- View all appointments with filters (status, doctor, date) and cancel any booking

## Run locally

```bash
npm install
npm start
```
Open http://localhost:3000

The file `data/db.json` is created automatically with demo data on first run.

## Demo accounts

| Role    | Email               | Password   |
|---------|---------------------|------------|
| Admin   | admin@clinic.com    | admin123   |
| Doctors (10 sample) | ravi, senthil, priya, anitha, karthik, lakshmi, suresh, meena, arun, divya @clinic.com | doctor123 |
| Patient | patient@clinic.com  | patient123 |

## API summary

| Method | Endpoint | Role | Purpose |
|--------|----------|------|---------|
| POST | /api/auth/register | public | Patient sign up |
| POST | /api/auth/login | public | Login, returns token |
| POST | /api/auth/logout | any | Logout |
| GET | /api/me | any | Current user |
| GET | /api/doctors | any | List active doctors |
| GET | /api/doctors/:id/slots?date=YYYY-MM-DD | any | Slots for a date |
| PUT | /api/doctor/schedule | doctor | Update working schedule |
| POST | /api/appointments | patient | Book a slot |
| GET | /api/appointments | any | Own appointments (admin: all) |
| PATCH | /api/appointments/:id/cancel | patient/doctor/admin | Cancel booking |
| PATCH | /api/appointments/:id/complete | doctor/admin | Mark completed |
| GET | /api/admin/stats | admin | Dashboard numbers |
| GET | /api/admin/users?role= | admin | List users |
| POST | /api/admin/doctors | admin | Add doctor |
| PATCH | /api/admin/users/:id/toggle | admin | Activate / deactivate user |

## Project structure

```
clinic-appointment-system/
  server.js            Express server + REST API + slot logic
  package.json
  data/db.json         Auto-created JSON database
  public/
    index.html         Login / patient sign up
    patient.html       Patient dashboard
    doctor.html        Doctor dashboard
    admin.html         Admin dashboard
    css/style.css
    js/common.js, patient.js, doctor.js, admin.js
```

## Push to GitHub

```bash
git init
git add .
git commit -m "Clinic Appointment System"
git branch -M main
git remote add origin https://github.com/<your-username>/clinic-appointment-system.git
git push -u origin main
```
