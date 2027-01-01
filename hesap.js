// Supabase > Project Settings > API Keys ekranındaki iki değeri buraya yaz.
// Yalnızca publishable (anon) anahtarı kullan; secret / service_role anahtarını ASLA yazma.
const SUPABASE_URL = 'https://levwgifnftdplkeuthfn.supabase.co';
const SUPABASE_KEY = 'sb_publishable_vBZrdZHMtnglq4ZwF6WiGw_6uDQDvNo';

(() => {
  const el = id => document.getElementById(id);
  const say = t => el('hmsg').textContent = t;
  if (!window.supabase || !SUPABASE_URL.startsWith('https://')) {
    say('Üyelik henüz ayarlanmadı.');
    return;
  }
  const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  window.db = db;
  const creds = () => ({ email: el('email').value.trim(), password: el('pass').value });

  async function list() {
    const { data, error } = await db.from('charts').select('*').order('created_at');
    if (error) return say('Liste alınamadı: ' + error.message);
    el('saved').replaceChildren(...data.map(c => {
      const row = document.createElement('tr');
      const button = (text, action) => {
        const b = document.createElement('button');
        b.textContent = text;
        b.onclick = action;
        row.insertCell().append(b);
      };
      row.insertCell().textContent = `${c.name} · ${c.birth_date} ${c.birth_time.slice(0, 5)}`;
      button('Aç', () => {
        el('d').value = c.birth_date;
        el('t').value = c.birth_time.slice(0, 5);
        el('city').value = c.city;
        el('lat').value = c.lat;
        el('lon').value = c.lon;
        el('tz').value = c.tz;
        el('go').click();
      });
      button('Sil', async () => {
        if (!confirm(c.name + ' silinsin mi?')) return;
        const { error } = await db.from('charts').delete().eq('id', c.id);
        if (error) say('Silinemedi: ' + error.message); else list();
      });
      return row;
    }));
  }

  db.auth.onAuthStateChange((_, session) => {
    el('acct').textContent = session ? 'Hesabım' : 'Giriş yap';
    el('guest').hidden = !!session;
    el('member').hidden = !session;
    if (session) {
      say('Giriş yapıldı: ' + session.user.email);
      setTimeout(list, 0);
    } else {
      el('saved').replaceChildren();
      say('Haritalarını kaydetmek için giriş yap.');
    }
  });

  el('login').onclick = async () => {
    const { error } = await db.auth.signInWithPassword(creds());
    if (error) say('Giriş yapılamadı: ' + error.message);
  };
  el('signup').onclick = async () => {
    const { data, error } = await db.auth.signUp({ ...creds(), options: { emailRedirectTo: location.origin } });
    if (error) say('Kayıt olunamadı: ' + error.message);
    else if (!data.session) say('E-postana gelen onay bağlantısına tıkla.');
  };
  el('logout').onclick = () => db.auth.signOut();
  el('save').onclick = async () => {
    const name = el('cname').value.trim();
    if (!name || !el('d').value || !el('t').value || !el('lat').value || !el('lon').value)
      return say('Harita adı ve doğum bilgilerini doldur.');
    const { error } = await db.from('charts').insert({
      name, birth_date: el('d').value, birth_time: el('t').value, city: el('city').value,
      lat: +el('lat').value, lon: +el('lon').value, tz: el('tz').value.trim()
    });
    if (error) return say('Kaydedilemedi: ' + error.message);
    say(name + ' kaydedildi.');
    list();
  };
})();
