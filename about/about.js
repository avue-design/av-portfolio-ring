import { mountNav } from '../shared/nav.js';

mountNav('About');

const oslo = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit',
});
function tick() {
  const time = oslo.format(new Date());
  const [hour, minute] = time.split(':').map(Number);
  document.getElementById('local-time').textContent = time;
  document.getElementById('hours').setAttribute('transform', `rotate(${hour * 30 + minute / 2} 12 12)`);
  document.getElementById('minutes').setAttribute('transform', `rotate(${minute * 6} 12 12)`);
  setTimeout(tick, 60000 - Date.now() % 60000);
}
tick();
