(() => {
  const db = window.db;
  if (!db) return;
  const $ = id => document.getElementById(id);
  const make = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  const card = (title, ...kids) => make('section', { className: 'card' }, make('h2', { textContent: title }), ...kids);
  const main = document.querySelector('main');
  const notice = make('p', { className: 'card', hidden: true, style: 'padding:12px 16px;white-space:pre-line' });
  const about = make('p', { style: 'padding:0 16px;white-space:pre-line' });
  const aboutCard = card('Hakkında', about);
  const celebList = make('table');
  const celebCard = card('Ünlüler', celebList);
  aboutCard.hidden = celebCard.hidden = true;
  main.prepend(notice);
  main.append(celebCard, aboutCard);
  let admin = false;
  const fail = error => { if (error) alert('İşlem yapılamadı: ' + error.message); return !!error; };
  const btn = (text, onclick) => make('button', { textContent: text, onclick, type: 'button' });
  const remove = async (table, key, value, label) => {
    if (!confirm(label + ' silinsin mi?')) return;
    const { error } = await db.from(table).delete().eq(key, value);
    if (!fail(error)) load();
  };

  // Yönetim formları
  const field = (label, type = 'text') => {
    const input = make('input', { type, step: 'any' });
    return { input, el: make('label', {}, label, input) };
  };
  const form = (fields, ...buttons) => make('div', { className: 'fields' }, ...fields.map(f => f.el), ...buttons);
  const tx = { duyuru: field('Duyuru (boşsa gizlenir)'), hakkinda: field('Hakkında yazısı') };
  const c = { name: field('Ad'), birth_date: field('Doğum tarihi', 'date'), birth_time: field('Saat (bilinmiyorsa boş)', 'time'),
    lat: field('Enlem', 'number'), lon: field('Boylam', 'number'), tz: field('Saat dilimi'), source: field('Saat kaynağı') };
  const s = { name: field('Şehir adı'), lat: field('Enlem', 'number'), lon: field('Boylam', 'number') };
  let editing = null;
  const clearCeleb = () => { editing = null; Object.values(c).forEach(f => f.input.value = ''); c.tz.input.value = 'Europe/Istanbul'; };
  const values = fields => Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.input.value.trim() || null]));
  const cityList = make('table');
  const panel = card('Yönetim',
    form(Object.values(tx), btn('Yazıları kaydet', async () => {
      const { error } = await db.from('site_text').upsert(Object.entries(tx).map(([key, f]) => ({ key, body: f.input.value })));
      if (!fail(error)) load();
    })),
    form(Object.values(c), btn('Ünlüyü kaydet', async () => {
      const row = values(c);
      const { error } = editing ? await db.from('celebs').update(row).eq('id', editing) : await db.from('celebs').insert(row);
      if (!fail(error)) { clearCeleb(); load(); }
    }), btn('Formu temizle', clearCeleb)),
    form(Object.values(s), btn('Şehri kaydet', async () => {
      const { error } = await db.from('cities').upsert(values(s));
      if (!fail(error)) load();
    })),
    cityList);
  panel.hidden = true;
  main.prepend(panel);
  clearCeleb();

  function open(x) {
    $('d').value = x.birth_date;
    $('t').value = (x.birth_time || '12:00').slice(0, 5);
    $('city').value = '';
    $('lat').value = x.lat; $('lon').value = x.lon; $('tz').value = x.tz;
    $('go').click();
    if (!x.birth_time) $('msg').textContent = 'Doğum saati bilinmiyor: 12:00 alındı. Yükselen, MC ve evler geçersiz.';
    $('wheel').scrollIntoView({ behavior: 'smooth' });
  }

  async function load() {
    const [texts, celebs, cities] = await Promise.all([
      db.from('site_text').select('*'), db.from('celebs').select('*').order('name'), db.from('cities').select('*').order('name')
    ]);
    if (texts.error || celebs.error || cities.error) return;
    const text = Object.fromEntries(texts.data.map(r => [r.key, r.body]));
    for (const k in tx) tx[k].input.value = text[k] || '';
    notice.textContent = text.duyuru || ''; notice.hidden = !text.duyuru;
    about.textContent = text.hakkinda || ''; aboutCard.hidden = !text.hakkinda;

    celebCard.hidden = !celebs.data.length;
    celebList.replaceChildren(...celebs.data.map(x => {
      const cells = [make('td', { textContent: x.name + (x.source ? ' · kaynak: ' + x.source : '') }), make('td', {}, btn('Haritayı gör', () => open(x)))];
      if (admin) cells.push(
        make('td', {}, btn('Düzenle', () => { editing = x.id; for (const k in c) c[k].input.value = x[k] ?? ''; panel.scrollIntoView(); })),
        make('td', {}, btn('Sil', () => remove('celebs', 'id', x.id, x.name))));
      return make('tr', {}, ...cells);
    }));

    for (const x of cities.data) {
      if (!CITIES[x.name]) $('city').add(new Option(x.name), $('city').options.length - 1);
      CITIES[x.name] = [x.lat, x.lon];
    }
    cityList.replaceChildren(...cities.data.map(x => make('tr', {},
      make('td', { textContent: x.name }), make('td', {}, btn('Sil', () => remove('cities', 'name', x.name, x.name))))));
  }

  db.auth.onAuthStateChange((_, session) => setTimeout(async () => {
    admin = !!session && (await db.rpc('is_admin')).data === true;
    panel.hidden = !admin;
    load();
  }, 0));
})();
