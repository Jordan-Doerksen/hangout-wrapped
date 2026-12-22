// Local time for one time zone. A message's hour and weekday are read in the configured zone.

const DOW = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

function clock(timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23',
  });
  return function local(iso) {
    const p = {};
    for (const part of fmt.formatToParts(new Date(iso))) p[part.type] = part.value;
    return {
      date: p.year + '-' + p.month + '-' + p.day,
      month: p.year + '-' + p.month,
      hour: Number(p.hour) % 24,
      dow: DOW[p.weekday],
    };
  };
}

// A whole-day number for a YYYY-MM-DD date, so two dates can be subtracted.
function dayNumber(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

module.exports = { clock, dayNumber };
