$('#bar').innerHTML = topbar('Doctor',
  '<button data-tab="appts">Appointments</button><button data-tab="schedule">Schedule</button>');
let me = guard('doctor');
let appts = [];
initTabs();

/* ---------- Appointments ---------- */
async function load() {
  try { appts = await api('GET', '/api/appointments'); render(); }
  catch (e) { toast(e.message, 'err'); }
}
function render() {
  const today = localDate();
  setNum('#sToday', appts.filter((a) => a.date === today && a.status !== 'cancelled').length);
  setNum('#sUpcoming', appts.filter((a) => a.status === 'booked' && a.date >= today).length);
  setNum('#sDone', appts.filter((a) => a.status === 'completed').length);
  setNum('#sCancel', appts.filter((a) => a.status === 'cancelled').length);

  const v = $('#view').value;
  let list = appts;
  if (v === 'today') list = appts.filter((a) => a.date === today);
  if (v === 'upcoming') list = appts.filter((a) => a.date >= today && a.status === 'booked');
  $('#apptBody').innerHTML = list.length ? list.map((a) => `<tr>
    <td>${fmtDate(a.date)}</td><td>${fmtTime(a.time)}</td>
    <td>${esc(a.patientName)}<div class="small muted">${esc(a.patientPhone || a.patientEmail)}</div></td>
    <td>${esc(a.reason) || '-'}</td>
    <td>${badge(a.status)}${a.status === 'cancelled' ? `<div class="small muted">by ${esc(a.cancelledBy)}</div>` : ''}${a.notes ? `<div class="small muted">Note: ${esc(a.notes)}</div>` : ''}</td>
    <td>${a.status === 'booked' ? `<button class="btn sm" data-done="${esc(a.id)}">Mark completed</button><button class="btn danger sm" data-cancel="${esc(a.id)}">Cancel</button>` : ''}</td></tr>`).join('')
    : '<tr><td colspan="6" class="empty">No appointments in this view.</td></tr>';
}
$('#view').addEventListener('change', render);
$('#apptBody').addEventListener('click', async (e) => {
  const done = e.target.closest('[data-done]'), cancel = e.target.closest('[data-cancel]');
  try {
    if (done) {
      const notes = prompt('Add a short note for the patient (optional):', '');
      if (notes === null) return;
      await api('PATCH', `/api/appointments/${done.dataset.done}/complete`, { notes });
      toast('Marked as completed');
    } else if (cancel) {
      const reason = prompt('Reason for cancelling (optional):', '');
      if (reason === null) return;
      await api('PATCH', `/api/appointments/${cancel.dataset.cancel}/cancel`, { reason });
      toast('Appointment cancelled');
    } else return;
    load();
  } catch (err) { toast(err.message, 'err'); }
});

/* ---------- Schedule ---------- */
function fillSchedule() {
  const s = me.schedule || { days: [], start: '09:00', end: '17:00', slotMinutes: 30 };
  $('#days').innerHTML = DAY_NAMES.map((n, i) =>
    `<label><input type="checkbox" value="${i}" ${s.days.includes(i) ? 'checked' : ''}> ${n}</label>`).join('');
  $('#start').value = s.start; $('#end').value = s.end; $('#slotMin').value = String(s.slotMinutes);
}
$('#schForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const days = $$('#days input:checked').map((i) => Number(i.value));
    me = await api('PUT', '/api/doctor/schedule', { days, start: $('#start').value, end: $('#end').value, slotMinutes: Number($('#slotMin').value) });
    localStorage.setItem('user', JSON.stringify(me));
    toast('Schedule saved');
  } catch (err) { toast(err.message, 'err'); }
});

(async () => { try { me = await api('GET', '/api/me'); } catch (e) { /* handled in api() */ } fillSchedule(); load(); })();
