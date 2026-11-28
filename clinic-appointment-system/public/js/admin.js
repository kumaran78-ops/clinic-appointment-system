$('#bar').innerHTML = topbar('Admin',
  '<button data-tab="dash">Dashboard</button><button data-tab="doctors">Doctors</button><button data-tab="patients">Patients</button><button data-tab="appts">Appointments</button>');
guard('admin');
let appts = [];

initTabs((t) => {
  if (t === 'dash') loadDash();
  if (t === 'doctors') loadDoctors();
  if (t === 'patients') loadPatients();
  if (t === 'appts') loadAppts();
});

async function loadDash() {
  try {
    const s = await api('GET', '/api/admin/stats');
    setNum('#stDoctors', s.doctors); setNum('#stPatients', s.patients);
    setNum('#stBooked', s.booked); setNum('#stDone', s.completed);
    setNum('#stCancel', s.cancelled); setNum('#stToday', s.today);
    const list = (await api('GET', '/api/appointments')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
    $('#recentBody').innerHTML = list.length ? list.map((a) => `<tr><td>${fmtDate(a.date)}</td><td>${fmtTime(a.time)}</td>
      <td>${esc(a.patientName)}</td><td>${esc(a.doctorName)}</td><td>${badge(a.status)}</td></tr>`).join('')
      : '<tr><td colspan="5" class="empty">No bookings yet.</td></tr>';
  } catch (e) { toast(e.message, 'err'); }
}

/* ---------- Doctors ---------- */
async function loadDoctors() {
  try {
    const list = await api('GET', '/api/admin/users?role=doctor');
    $('#docBody').innerHTML = list.map((d) => `<tr><td>${esc(d.name)}</td><td>${esc(d.specialization)}</td><td>${esc(d.hospital)}</td><td>${esc(d.email)}</td>
      <td>Rs. ${esc(d.fee)}</td><td>${badge(d.active ? 'active' : 'inactive')}</td>
      <td><button class="btn sm ${d.active ? 'danger' : ''}" data-toggle="${esc(d.id)}" data-name="${esc(d.name)}" data-active="${d.active}">${d.active ? 'Deactivate' : 'Activate'}</button></td></tr>`).join('');
  } catch (e) { toast(e.message, 'err'); }
}
$('#docForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('POST', '/api/admin/doctors', {
      name: $('#dName').value, specialization: $('#dSpec').value, hospital: $('#dHospital').value, about: $('#dAbout').value, fee: $('#dFee').value,
      email: $('#dEmail').value.trim(), phone: $('#dPhone').value.trim(), password: $('#dPass').value
    });
    toast('Doctor added'); $('#docForm').reset(); $('#dFee').value = 400; loadDoctors();
  } catch (err) { toast(err.message, 'err'); }
});

/* ---------- Patients ---------- */
async function loadPatients() {
  try {
    const list = await api('GET', '/api/admin/users?role=patient');
    $('#patBody').innerHTML = list.length ? list.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.email)}</td><td>${esc(p.phone) || '-'}</td>
      <td>${new Date(p.createdAt).toLocaleDateString('en-IN')}</td><td>${badge(p.active ? 'active' : 'inactive')}</td>
      <td><button class="btn sm ${p.active ? 'danger' : ''}" data-toggle="${esc(p.id)}" data-name="${esc(p.name)}" data-active="${p.active}">${p.active ? 'Block' : 'Unblock'}</button></td></tr>`).join('')
      : '<tr><td colspan="6" class="empty">No patients registered yet.</td></tr>';
  } catch (e) { toast(e.message, 'err'); }
}

/* activate / deactivate (shared by doctors + patients tables) */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-toggle]');
  if (!b) return;
  if (b.dataset.active === 'true' && !confirm(`Deactivate ${b.dataset.name}? Their upcoming bookings will be cancelled.`)) return;
  try {
    const r = await api('PATCH', `/api/admin/users/${b.dataset.toggle}/toggle`);
    toast(r.user.active ? 'Account activated' : `Account deactivated. ${r.cancelledAppointments} booking(s) cancelled.`);
    loadDoctors(); loadPatients();
  } catch (err) { toast(err.message, 'err'); }
});

/* ---------- All appointments ---------- */
async function loadAppts() {
  try {
    appts = await api('GET', '/api/appointments');
    const docs = [...new Map(appts.map((a) => [a.doctorId, a.doctorName])).entries()];
    const cur = $('#fDoctor').value;
    $('#fDoctor').innerHTML = '<option value="">All doctors</option>' + docs.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('');
    $('#fDoctor').value = cur;
    renderAppts();
  } catch (e) { toast(e.message, 'err'); }
}
function renderAppts() {
  const s = $('#fStatus').value, d = $('#fDoctor').value, dt = $('#fDate').value;
  const list = appts.filter((a) => (!s || a.status === s) && (!d || a.doctorId === d) && (!dt || a.date === dt));
  $('#allBody').innerHTML = list.length ? list.map((a) => `<tr><td>${fmtDate(a.date)}</td><td>${fmtTime(a.time)}</td>
    <td>${esc(a.patientName)}</td><td>${esc(a.doctorName)}</td><td>${esc(a.reason) || '-'}</td>
    <td>${badge(a.status)}${a.status === 'cancelled' ? `<div class="small muted">by ${esc(a.cancelledBy)}</div>` : ''}</td>
    <td>${a.status === 'booked' ? `<button class="btn danger sm" data-cancel="${esc(a.id)}">Cancel</button>` : ''}</td></tr>`).join('')
    : '<tr><td colspan="7" class="empty">No appointments match these filters.</td></tr>';
}
['fStatus', 'fDoctor', 'fDate'].forEach((id) => $('#' + id).addEventListener('change', renderAppts));
$('#clearF').addEventListener('click', () => { $('#fStatus').value = ''; $('#fDoctor').value = ''; $('#fDate').value = ''; renderAppts(); });
$('#allBody').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cancel]');
  if (!b || !confirm('Cancel this appointment?')) return;
  try { await api('PATCH', `/api/appointments/${b.dataset.cancel}/cancel`, { reason: 'Cancelled by admin' }); toast('Appointment cancelled'); loadAppts(); }
  catch (err) { toast(err.message, 'err'); }
});
