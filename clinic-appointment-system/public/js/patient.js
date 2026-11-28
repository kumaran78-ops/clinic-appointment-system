$('#bar').innerHTML = topbar('Patient',
  '<button data-tab="book">Book appointment</button><button data-tab="mine">My appointments</button>');
const user = guard('patient');

let doctors = [], selected = null, pickedTime = null, myAppts = [];

const showTab = initTabs((t) => { if (t === 'mine') loadMine(); });

/* ---------- Doctors ---------- */
function skeletons() {
  $('#doctorList').innerHTML = Array.from({ length: 6 }, () =>
    '<div class="card doc skeleton"><div class="band"></div><div class="sk-line w60"></div><div class="sk-line"></div><div class="sk-line w80"></div><div class="sk-line w60"></div></div>').join('');
}

async function loadDoctors() {
  skeletons();
  try {
    doctors = await api('GET', '/api/doctors');
    const specs = [...new Set(doctors.map((d) => d.specialization))].sort();
    $('#spec').innerHTML = '<option value="">All specializations</option>' + specs.map((s) => `<option>${esc(s)}</option>`).join('');
    renderDoctors(true);
  } catch (e) { $('#doctorList').innerHTML = ''; toast(e.message, 'err'); }
}

function docCard(d, i, animate) {
  const av = availability(d.schedule), c = bandColors(d.email);
  return `<article class="card doc ${animate ? 'enter' : ''} ${selected && selected.id === d.id ? 'selected' : ''}" style="--i:${Math.min(i, 12)};--c1:${c[0]};--c2:${c[1]}">
    <div class="band"></div>
    <span class="avail ${av.today ? 'on' : ''}"><i class="dot"></i>${esc(av.text)}</span>
    <div class="avatar">${avatarSvg(d.email)}</div>
    <div class="body">
      <h3>${esc(d.name)}</h3>
      <span class="chip">${esc(d.specialization)}</span>
      <div class="info">${ICON.hospital}<span><b>${esc(d.hospital)}</b></span></div>
      <div class="info">${ICON.mail}<span>${esc(d.email)}</span></div>
      <div class="info">${ICON.clock}<span>${esc(scheduleText(d.schedule))}</span></div>
      <p class="about">${esc(d.about)}</p>
      <div class="foot">
        <span class="fee">Rs. ${esc(d.fee)}<small> / visit</small></span>
        <button class="btn" data-doc="${esc(d.id)}">Book slot</button>
      </div>
    </div></article>`;
}

function renderDoctors(animate) {
  const q = $('#search').value.trim().toLowerCase();
  const sp = $('#spec').value;
  const list = doctors.filter((d) =>
    (!q || [d.name, d.specialization, d.hospital, d.about, d.email].join(' ').toLowerCase().includes(q)) && (!sp || d.specialization === sp));
  $('#doctorList').innerHTML = list.length
    ? list.map((d, i) => docCard(d, i, animate)).join('')
    : '<p class="empty">No doctors match your search. Try a different name, hospital or problem.</p>';
}

$('#search').addEventListener('input', () => renderDoctors(false));
$('#spec').addEventListener('change', () => renderDoctors(false));
$('#doctorList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-doc]');
  if (!b) return;
  selected = doctors.find((d) => d.id === b.dataset.doc);
  $('#bookPanel').hidden = false;
  $('#bookTitle').textContent = 'Book appointment with ' + selected.name;
  $('#bookInfo').textContent = `${selected.specialization} | ${selected.hospital} | ${scheduleText(selected.schedule)}`;
  const d = $('#date'); d.min = localDate(); if (!d.value || d.value < d.min) d.value = d.min;
  $('#reason').value = '';
  renderDoctors(false);
  loadSlots();
  $('#bookPanel').scrollIntoView({ behavior: 'smooth' });
});

/* ---------- Slots ---------- */
async function loadSlots() {
  pickedTime = null; $('#confirmBtn').disabled = true;
  const date = $('#date').value;
  if (!selected || !date) return;
  try {
    const slots = await api('GET', `/api/doctors/${selected.id}/slots?date=${date}`);
    $('#slots').innerHTML = slots.length
      ? slots.map((s, i) => `<button type="button" class="slot" style="--i:${Math.min(i, 24)}" data-time="${s.time}" ${s.available ? '' : 'disabled'}
          title="${s.booked ? 'Already booked' : s.past ? 'Time has passed' : 'Available'}">${fmtTime(s.time)}</button>`).join('')
      : '<p class="muted">The doctor is not available on this day. Choose another date.</p>';
  } catch (e) { toast(e.message, 'err'); }
}
$('#date').addEventListener('change', loadSlots);
$('#slots').addEventListener('click', (e) => {
  const b = e.target.closest('.slot');
  if (!b || b.disabled) return;
  $$('.slot').forEach((x) => x.classList.remove('picked'));
  b.classList.add('picked');
  pickedTime = b.dataset.time;
  $('#confirmBtn').disabled = false;
});

$('#confirmBtn').addEventListener('click', async () => {
  if (!selected || !pickedTime) return;
  const btn = $('#confirmBtn'); btn.disabled = true;
  const doc = selected, date = $('#date').value, time = pickedTime;
  try {
    await api('POST', '/api/appointments', { doctorId: doc.id, date, time, reason: $('#reason').value });
    showSuccess('Appointment booked', `${doc.name} on ${fmtDate(date)} at ${fmtTime(time)}`);
    $('#bookPanel').hidden = true; selected = null; renderDoctors(false);
    showTab('mine');
  } catch (e) { toast(e.message, 'err'); loadSlots(); }
});

/* ---------- My appointments ---------- */
async function loadMine() {
  try { myAppts = await api('GET', '/api/appointments'); renderMine(); }
  catch (e) { toast(e.message, 'err'); }
}
function renderMine() {
  const f = $('#statusFilter').value;
  const list = myAppts.filter((a) => !f || a.status === f).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const now = new Date();
  $('#mineBody').innerHTML = list.length ? list.map((a, i) => {
    const upcoming = a.status === 'booked' && new Date(`${a.date}T${a.time}:00`) > now;
    return `<tr style="animation-delay:${Math.min(i, 10) * 45}ms">
      <td>${fmtDate(a.date)}</td><td>${fmtTime(a.time)}</td>
      <td>${esc(a.doctorName)}<div class="small muted">${esc(a.specialization)}</div><div class="small muted">${esc(a.hospital)}</div></td>
      <td>${esc(a.reason) || '-'}</td>
      <td>${badge(a.status)}${a.status === 'cancelled' ? `<div class="small muted">by ${esc(a.cancelledBy)}</div>` : ''}${a.notes ? `<div class="small muted">Doctor's note: ${esc(a.notes)}</div>` : ''}</td>
      <td>${upcoming ? `<button class="btn danger sm" data-cancel="${esc(a.id)}">Cancel</button>` : ''}</td></tr>`;
  }).join('') : '<tr><td colspan="6" class="empty">No appointments yet. Go to "Book appointment" to pick a slot.</td></tr>';
}
$('#statusFilter').addEventListener('change', renderMine);
$('#mineBody').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cancel]');
  if (!b) return;
  if (!confirm('Cancel this appointment? The slot will be released for other patients.')) return;
  try { await api('PATCH', `/api/appointments/${b.dataset.cancel}/cancel`, {}); toast('Appointment cancelled'); loadMine(); }
  catch (err) { toast(err.message, 'err'); }
});

loadDoctors();
