const find = selector => document.querySelector(selector);
for (const button of document.querySelectorAll('[data-section]')) {
  button.onclick = () => {
    const id = button.dataset.section;
    if (id === 'top') {
      window.scrollTo(0, 0);
      find('nav button').focus({preventScroll:true});
    } else {
      const section = document.getElementById(id);
      section.focus({preventScroll:true});
      section.scrollIntoView();
    }
  };
}

const start = find('.date').dateTime;
const [year, month, day] = start.slice(0,10).split('-').map(Number);
const first = new Date(year, month - 1, 1);
const calendar = find('.calendar');
function append(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}
append(calendar, 'strong', first.toLocaleString('ru', {month:'long'}) + ' ' + year);
for (const weekday of 'Пн Вт Ср Чт Пт Сб Вс'.split(' ')) append(calendar, 'small', weekday);
for (let i = 1; i <= new Date(year, month, 0).getDate(); i++) {
  const cell = append(calendar, i === day ? 'mark' : 'span', i);
  if (i === 1) cell.style.gridColumnStart = (first.getDay() + 6) % 7 + 1;
}
const timer = find('#timer');
function tick() {
  const seconds = Math.floor((Date.parse(start) - Date.now()) / 1000);
  if (seconds <= 0) {
    find('#remaining').textContent = 'Спасибо, что разделили этот день с нами!';
    timer.replaceChildren();
    return;
  }
  timer.replaceChildren();
  const units = [Math.floor(seconds/86400), Math.floor(seconds/3600)%24,
    Math.floor(seconds/60)%60, seconds%60];
  units.forEach((value, i) => {
    const part = append(timer, 'div', String(value).padStart(2,'0'));
    append(part, 'small', ['Дни','Часы','Минуты','Секунды'][i]);
  });
  setTimeout(tick, 1000);
}
tick();

const greeting = find('#greeting');
const neutral = greeting.textContent;
const guest = find('#guest');
async function personalize() {
  greeting.textContent = neutral;
  guest.textContent = '';
  const hash = location.hash;
  const match = /^#([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(hash);
  if (!match) return;
  try {
    const [, id, hex] = match;
    const bytes = Uint8Array.from(hex.match(/../g), pair => parseInt(pair, 16));
    const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt']);
    const response = await fetch('invitations/' + id + '.bin', {cache:'no-store'});
    if (!response.ok) return;
    const data = await response.arrayBuffer();
    const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:data.slice(0,12)}, key, data.slice(12));
    const info = JSON.parse(new TextDecoder().decode(plain));
    if (location.hash !== hash || !info.names) return;
    greeting.textContent = info.greeting || 'Приглашаем вас!';
    guest.textContent = info.names;
  } catch {
    // Leave the general invitation visible. Never log the link.
  }
}
window.addEventListener('hashchange', personalize);
personalize();
