'use strict';
/**
 * Clinic Appointment System - Backend (Node.js + Express)
 * Storage: JSON file (data/db.json) - no database setup needed.
 * Roles: patient, doctor, admin
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// CORS configuration for Netlify frontend
app.use((req, res, next) => {
  const allowedOrigin = 'https://clinic-appointmentsystem.netlify.app';
  const origin = req.headers.origin;

  if (origin === allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});


app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/* ------------------------------ DB helpers ------------------------------ */
const load = () => JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
const save = (db) => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));

const hashPw = (pw, salt = crypto.randomBytes(16).toString('hex')) =>
  salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
const checkPw = (pw, stored) => {
  const [salt, h] = stored.split(':');
  const a = crypto.scryptSync(pw, salt, 64);
  const b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const defaultSchedule = () => ({ days: [1, 2, 3, 4, 5, 6], start: '09:00', end: '17:00', slotMinutes: 30 });

const DEFAULT_PW = 'doctor123';
const SEED_DOCTORS = [
  { name: 'Dr. Ravi Kumar', email: 'ravi@clinic.com', specialization: 'General Physician', hospital: 'CarePoint Multispeciality Hospital', fee: 300, about: 'Treats common illnesses, body pain, diabetes and BP checkups.' },
  { name: 'Dr. Senthil Murugan', email: 'senthil@clinic.com', specialization: 'Fever & Infectious Diseases', hospital: 'City General Hospital', fee: 400, about: 'Fever specialist. Treats viral fever, dengue, typhoid, malaria and infections.' },
  { name: 'Dr. Priya Sharma', email: 'priya@clinic.com', specialization: 'Cardiologist', hospital: 'Sunrise Heart Care Hospital', fee: 600, about: 'Heart specialist for chest pain, BP, ECG and heart disease care.', schedule: { days: [1, 3, 5], start: '10:00', end: '16:00', slotMinutes: 30 } },
  { name: 'Dr. Anitha Rao', email: 'anitha@clinic.com', specialization: 'Dermatologist', hospital: 'Green Valley Skin & Hair Clinic', fee: 500, about: 'Skin, hair and allergy treatments including acne and rashes.', schedule: { days: [1, 2, 3, 4, 5, 6], start: '09:00', end: '17:00', slotMinutes: 20 } },
  { name: 'Dr. Karthik Raja', email: 'karthik@clinic.com', specialization: 'Orthopedic Surgeon', hospital: 'City Bone & Joint Hospital', fee: 550, about: 'Bone, joint, back pain and fracture treatments.', schedule: { days: [1, 2, 4, 6], start: '10:00', end: '18:00', slotMinutes: 30 } },
  { name: 'Dr. Lakshmi Devi', email: 'lakshmi@clinic.com', specialization: 'Pediatrician', hospital: "Little Stars Children's Hospital", fee: 400, about: 'Child specialist for fever, cold, vaccinations and growth checkups.', schedule: { days: [1, 2, 3, 4, 5, 6], start: '09:00', end: '15:00', slotMinutes: 15 } },
  { name: 'Dr. Suresh Babu', email: 'suresh@clinic.com', specialization: 'ENT Specialist', hospital: 'CarePoint Multispeciality Hospital', fee: 450, about: 'Ear, nose and throat problems, sinus, tonsils and hearing issues.', schedule: { days: [2, 3, 4, 5, 6], start: '10:00', end: '17:00', slotMinutes: 20 } },
  { name: 'Dr. Meena Krishnan', email: 'meena@clinic.com', specialization: 'Gynecologist', hospital: "Women's Care Hospital", fee: 600, about: 'Women health, pregnancy care and checkups.', schedule: { days: [1, 2, 3, 4, 5], start: '09:30', end: '16:30', slotMinutes: 30 } },
  { name: 'Dr. Arun Prakash', email: 'arun@clinic.com', specialization: 'Dentist', hospital: 'SmileCare Dental Hospital', fee: 350, about: 'Tooth pain, cleaning, fillings, root canal and braces.', schedule: { days: [1, 2, 3, 4, 5, 6], start: '10:00', end: '19:00', slotMinutes: 30 } },
  { name: 'Dr. Divya Nair', email: 'divya@clinic.com', specialization: 'Eye Specialist', hospital: 'Vision Plus Eye Hospital', fee: 500, about: 'Eye checkups, vision problems, cataract and eye infection care.', schedule: { days: [1, 3, 4, 5, 6], start: '09:00', end: '16:00', slotMinutes: 20 } }
];

function makeUser(role, name, email, pw, extra = {}) {
  return {
    id: crypto.randomUUID(), role, name, email, phone: '', password: hashPw(pw),
    active: true, createdAt: new Date().toISOString(), ...extra
  };
}
const makeDoctor = (d) => makeUser('doctor', d.name, d.email, DEFAULT_PW, {
  specialization: d.specialization, hospital: d.hospital, about: d.about, fee: d.fee, schedule: d.schedule || defaultSchedule()
});

function initDb() {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    save({
      users: [
        makeUser('admin', 'Clinic Admin', 'admin@clinic.com', 'admin123'),
        ...SEED_DOCTORS.map(makeDoctor),
        makeUser('patient', 'Demo Patient', 'patient@clinic.com', 'patient123', { phone: '9876543210' })
      ],
      appointments: [],
      sessions: {}
    });
    return;
  }
  // Existing db.json: add any missing sample doctors and fill hospital details
  const db = load();
  let changed = false;
  SEED_DOCTORS.forEach((d) => {
    const found = db.users.find((u) => u.email === d.email);
    if (!found) { db.users.push(makeDoctor(d)); changed = true; }
    else if (found.role === 'doctor' && !found.hospital) { found.hospital = d.hospital; found.about = d.about; changed = true; }
  });
  db.users.forEach((u) => { if (u.role === 'doctor' && !u.hospital) { u.hospital = 'CarePoint Multispeciality Hospital'; changed = true; } });
  if (changed) save(db);
}
initDb();

/* ------------------------------ Utilities ------------------------------- */
const safeUser = (u) => { const { password, ...rest } = u; return rest; };
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(new Date(d + 'T00:00:00'));
const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '');
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toStr = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const startOf = (a) => new Date(`${a.date}T${a.time}:00`);
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

function enrich(db, a) {
  const d = db.users.find((u) => u.id === a.doctorId);
  const p = db.users.find((u) => u.id === a.patientId);
  return {
    ...a,
    doctorName: d && d.name, specialization: d && d.specialization, hospital: d && d.hospital, fee: d && d.fee,
    patientName: p && p.name, patientPhone: p && p.phone, patientEmail: p && p.email
  };
}

function getSlots(db, doctor, date) {
  if (!isDate(date) || !doctor.schedule) return [];
  const sch = doctor.schedule;
  if (!sch.days.includes(new Date(date + 'T00:00:00').getDay())) return [];
  const taken = db.appointments
    .filter((a) => a.doctorId === doctor.id && a.date === date && a.status !== 'cancelled')
    .map((a) => a.time);
  const now = new Date();
  const out = [];
  for (let m = toMin(sch.start); m + sch.slotMinutes <= toMin(sch.end); m += sch.slotMinutes) {
    const time = toStr(m);
    const past = new Date(`${date}T${time}:00`) <= now;
    const booked = taken.includes(time);
    out.push({ time, booked, past, available: !booked && !past });
  }
  return out;
}

/* ------------------------------ Auth middleware ------------------------- */
function auth(roles) {
  return (req, res, next) => {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const db = load();
    const s = db.sessions[token];
    if (!s) return bad(res, 'Please login to continue', 401);
    const user = db.users.find((u) => u.id === s.userId);
    if (!user || !user.active) return bad(res, 'Account not available', 401);
    if (roles && !roles.includes(user.role)) return bad(res, 'You are not allowed to do this', 403);
    req.user = user; req.db = db; req.token = token;
    next();
  };
}

/* ------------------------------ Auth routes ----------------------------- */
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, phone } = req.body || {};
  if (!name || name.trim().length < 2) return bad(res, 'Enter your full name');
  if (!isEmail(email)) return bad(res, 'Enter a valid email address');
  if (!password || password.length < 6) return bad(res, 'Password must be at least 6 characters');
  if (phone && !/^\d{10}$/.test(phone)) return bad(res, 'Phone number must be 10 digits');
  const db = load();
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return bad(res, 'This email is already registered', 409);
  const user = {
    id: crypto.randomUUID(), role: 'patient', name: name.trim(), email: email.trim().toLowerCase(),
    phone: phone || '', password: hashPw(password), active: true, createdAt: new Date().toISOString()
  };
  db.users.push(user);
  save(db);
  res.status(201).json({ message: 'Registration successful. Please login.' });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const db = load();
  const user = db.users.find((u) => u.email.toLowerCase() === String(email || '').toLowerCase());
  if (!user || !checkPw(String(password || ''), user.password)) return bad(res, 'Wrong email or password', 401);
  if (!user.active) return bad(res, 'Your account is deactivated. Contact the admin.', 403);
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId: user.id, createdAt: Date.now() };
  save(db);
  res.json({ token, user: safeUser(user) });
});

app.post('/api/auth/logout', auth(), (req, res) => {
  delete req.db.sessions[req.token];
  save(req.db);
  res.json({ message: 'Logged out' });
});

app.get('/api/me', auth(), (req, res) => res.json(safeUser(req.user)));

/* ------------------------------ Doctors & slots ------------------------- */
app.get('/api/doctors', auth(), (req, res) => {
  res.json(req.db.users.filter((u) => u.role === 'doctor' && u.active).map(safeUser));
});

app.get('/api/doctors/:id/slots', auth(), (req, res) => {
  const doctor = req.db.users.find((u) => u.id === req.params.id && u.role === 'doctor' && u.active);
  if (!doctor) return bad(res, 'Doctor not found', 404);
  if (!isDate(req.query.date)) return bad(res, 'Choose a valid date');
  res.json(getSlots(req.db, doctor, req.query.date));
});

app.put('/api/doctor/schedule', auth(['doctor']), (req, res) => {
  const { days, start, end, slotMinutes } = req.body || {};
  if (!Array.isArray(days) || !days.length || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) return bad(res, 'Select at least one working day');
  if (!isTime(start) || !isTime(end) || toMin(start) >= toMin(end)) return bad(res, 'End time must be after start time');
  if (![10, 15, 20, 30, 45, 60].includes(Number(slotMinutes))) return bad(res, 'Invalid slot duration');
  const doc = req.db.users.find((u) => u.id === req.user.id);
  doc.schedule = { days: [...new Set(days)].sort(), start, end, slotMinutes: Number(slotMinutes) };
  save(req.db);
  res.json(safeUser(doc));
});

/* ------------------------------ Appointments ---------------------------- */
app.post('/api/appointments', auth(['patient']), (req, res) => {
  const { doctorId, date, time, reason } = req.body || {};
  const db = req.db;
  const doctor = db.users.find((u) => u.id === doctorId && u.role === 'doctor' && u.active);
  if (!doctor) return bad(res, 'Doctor not found', 404);
  if (!isDate(date) || !isTime(time)) return bad(res, 'Choose a valid date and time');
  const slot = getSlots(db, doctor, date).find((s) => s.time === time);
  if (!slot) return bad(res, 'This time is not in the doctor\'s schedule');
  if (slot.past) return bad(res, 'You cannot book a time that has already passed');
  if (slot.booked) return bad(res, 'Sorry, this slot was just booked. Pick another one.', 409);
  const clash = db.appointments.find((a) => a.patientId === req.user.id && a.date === date && a.time === time && a.status !== 'cancelled');
  if (clash) return bad(res, 'You already have an appointment at this time', 409);
  const appt = {
    id: crypto.randomUUID(), patientId: req.user.id, doctorId, date, time,
    reason: (reason || '').toString().slice(0, 300), status: 'booked', notes: '',
    createdAt: new Date().toISOString()
  };
  db.appointments.push(appt);
  save(db);
  res.status(201).json(enrich(db, appt));
});

app.get('/api/appointments', auth(), (req, res) => {
  const db = req.db;
  let list = db.appointments;
  if (req.user.role === 'patient') list = list.filter((a) => a.patientId === req.user.id);
  if (req.user.role === 'doctor') list = list.filter((a) => a.doctorId === req.user.id);
  list = list.map((a) => enrich(db, a)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  res.json(list);
});

app.patch('/api/appointments/:id/cancel', auth(), (req, res) => {
  const db = req.db;
  const a = db.appointments.find((x) => x.id === req.params.id);
  if (!a) return bad(res, 'Appointment not found', 404);
  const u = req.user;
  const allowed = u.role === 'admin' || (u.role === 'patient' && a.patientId === u.id) || (u.role === 'doctor' && a.doctorId === u.id);
  if (!allowed) return bad(res, 'You are not allowed to cancel this appointment', 403);
  if (a.status !== 'booked') return bad(res, `This appointment is already ${a.status}`);
  if (u.role === 'patient' && startOf(a) <= new Date()) return bad(res, 'Past appointments cannot be cancelled');
  a.status = 'cancelled';
  a.cancelledBy = u.role;
  a.cancelReason = ((req.body && req.body.reason) || '').toString().slice(0, 200);
  a.cancelledAt = new Date().toISOString();
  save(db);
  res.json(enrich(db, a));
});

app.patch('/api/appointments/:id/complete', auth(['doctor', 'admin']), (req, res) => {
  const db = req.db;
  const a = db.appointments.find((x) => x.id === req.params.id);
  if (!a) return bad(res, 'Appointment not found', 404);
  if (req.user.role === 'doctor' && a.doctorId !== req.user.id) return bad(res, 'Not your appointment', 403);
  if (a.status !== 'booked') return bad(res, `This appointment is already ${a.status}`);
  a.status = 'completed';
  a.notes = ((req.body && req.body.notes) || '').toString().slice(0, 500);
  save(db);
  res.json(enrich(db, a));
});

/* ------------------------------ Admin ----------------------------------- */
app.get('/api/admin/stats', auth(['admin']), (req, res) => {
  const { users, appointments } = req.db;
  const today = new Date().toISOString().slice(0, 10);
  const localToday = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  res.json({
    patients: users.filter((u) => u.role === 'patient').length,
    doctors: users.filter((u) => u.role === 'doctor').length,
    total: appointments.length,
    booked: appointments.filter((a) => a.status === 'booked').length,
    completed: appointments.filter((a) => a.status === 'completed').length,
    cancelled: appointments.filter((a) => a.status === 'cancelled').length,
    today: appointments.filter((a) => a.date === (localToday || today) && a.status !== 'cancelled').length
  });
});

app.get('/api/admin/users', auth(['admin']), (req, res) => {
  const { role } = req.query;
  res.json(req.db.users.filter((u) => !role || u.role === role).map(safeUser));
});

app.post('/api/admin/doctors', auth(['admin']), (req, res) => {
  const { name, email, password, phone, specialization, fee, hospital, about } = req.body || {};
  if (!name || name.trim().length < 2) return bad(res, 'Enter the doctor\'s name');
  if (!isEmail(email)) return bad(res, 'Enter a valid email address');
  if (!password || password.length < 6) return bad(res, 'Password must be at least 6 characters');
  if (!specialization) return bad(res, 'Enter the specialization');
  if (!hospital || !hospital.trim()) return bad(res, 'Enter the hospital name');
  if (req.db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return bad(res, 'This email is already registered', 409);
  const doc = {
    id: crypto.randomUUID(), role: 'doctor', name: name.trim(), email: email.trim().toLowerCase(),
    phone: phone || '', password: hashPw(password), active: true, specialization: specialization.trim(),
    hospital: hospital.trim(), about: (about || '').toString().slice(0, 200), fee: Number(fee) || 0, schedule: defaultSchedule(), createdAt: new Date().toISOString()
  };
  req.db.users.push(doc);
  save(req.db);
  res.status(201).json(safeUser(doc));
});

app.patch('/api/admin/users/:id/toggle', auth(['admin']), (req, res) => {
  const u = req.db.users.find((x) => x.id === req.params.id);
  if (!u) return bad(res, 'User not found', 404);
  if (u.role === 'admin') return bad(res, 'Admin account cannot be deactivated');
  u.active = !u.active;
  let cancelled = 0;
  if (!u.active) {
    // Deactivated -> logout sessions and cancel upcoming bookings so slots are freed
    Object.keys(req.db.sessions).forEach((t) => { if (req.db.sessions[t].userId === u.id) delete req.db.sessions[t]; });
    req.db.appointments.forEach((a) => {
      const mine = a.doctorId === u.id || a.patientId === u.id;
      if (mine && a.status === 'booked' && startOf(a) > new Date()) {
        a.status = 'cancelled'; a.cancelledBy = 'admin'; a.cancelReason = 'Account deactivated'; a.cancelledAt = new Date().toISOString();
        cancelled++;
      }
    });
  }
  save(req.db);
  res.json({ user: safeUser(u), cancelledAppointments: cancelled });
});

/* ------------------------------ Errors ---------------------------------- */
app.use('/api', (req, res) => bad(res, 'API route not found', 404));
app.use((err, req, res, next) => bad(res, 'Invalid request', 400)); // eslint-disable-line no-unused-vars

app.listen(PORT, () => {
  console.log(`Clinic Appointment System running at http://localhost:${PORT}`);
});
