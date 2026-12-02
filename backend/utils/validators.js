// Frontend ke slot options se bilkul same hone chahiye
const SLOTS = ['8:00 AM – 11:00 AM', '3:00 PM – 8:00 PM'];

const clean = (s, max = 200) => String(s ?? '').trim().slice(0, max);
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 120;
const isPhone = (p) => !p || /^[6-9]\d{9}$/.test(String(p).replace(/[\s+-]|^91/g, ''));

function indiaDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date).reduce((result, part) => {
    if (part.type !== 'literal') result[part.type] = part.value;
    return result;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isCalendarDate(d) {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const date = new Date(`${d}T00:00:00Z`);
  return !isNaN(date) && date.toISOString().slice(0, 10) === d;
}

// Appointment date must be 3 to 60 days from today in India.
function isValidDate(d) {
  if (!isCalendarDate(d)) return false;
  const today = indiaDateString();
  return d >= addDays(today, 3) && d <= addDays(today, 60);
}

function isValidDateOfBirth(d) {
  if (!isCalendarDate(d)) return false;
  const today = indiaDateString();
  const oldestDate = new Date(`${today}T00:00:00Z`);
  oldestDate.setUTCFullYear(oldestDate.getUTCFullYear() - 120);
  return d >= oldestDate.toISOString().slice(0, 10) && d <= today;
}

module.exports = { SLOTS, clean, isEmail, isPhone, isValidDate, isValidDateOfBirth };
