// testSupabase.js — prompts + autocomplete (düzgün choices ile)
const { createClient } = require('@supabase/supabase-js');
const prompts = require('prompts');

const SUPABASE_URL = 'https://ekikgybhtggylrljjavd.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVraWtneWJodGdneWxybGpqYXZkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ3NTI1NTMsImV4cCI6MjA3MDMyODU1M30.kXBbXvg7mz5TlOdiHt0yBDk0I5ocpvPm_pqL5okf7nA';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const digitsOnly = s => String(s || '').replace(/\D/g, '');
const toE164 = (local, phoneCode) => {
  const codeDigits = digitsOnly(phoneCode);
  let localDigits = digitsOnly(local);
  if (localDigits.startsWith('0')) localDigits = localDigits.slice(1);
  return `+${codeDigits}${localDigits}`;
};

(async () => {
  try {
    console.log('🔄 Ülkeler çekiliyor…');
    const { data, error } = await supabase
      .from('countries')
      .select('id,name,code,phone_code,flag')
      .order('name', { ascending: true });

    if (error) throw new Error(error.message);
    if (!Array.isArray(data) || data.length === 0) throw new Error('Ülke listesi boş');

    console.log(`✅ ${data.length} ülke alındı.`);

    // 1) Başlangıç choices
    const allChoices = data.map((c) => ({
      title: `${c.flag || '🌍'}  ${c.name} (${c.code})  ${c.phone_code}`,
      value: c,
      search: `${(c.name||'').toLowerCase()} ${(c.code||'').toLowerCase()} ${(c.phone_code||'').toLowerCase()}`,
    }));

    // 2) Filtreleyici
    const suggest = (input) => {
      const q = (input || '').trim().toLowerCase();
      const list = !q
        ? allChoices.slice(0, 50)
        : allChoices.filter(ch => ch.search.includes(q)).slice(0, 50);
      return Promise.resolve(list);
    };

    // 3) Autocomplete prompt (choices + suggest)
    const { picked } = await prompts({
      type: 'autocomplete',
      name: 'picked',
      message: 'Ülke seç (ara: ad / ISO / +kod):',
      choices: allChoices.slice(0, 50), // ilk ekranda hemen görünsün
      suggest,
      limit: 10,
    });

    if (!picked) {
      console.log('🚪 İptal edildi.');
      process.exit(0);
    }

    console.log('\n🔎 Seçilen ülke:', picked);

    const { local } = await prompts({
      type: 'text',
      name: 'local',
      message: 'Yerel telefon (örn. 5xx xxx xx xx) — boş geç Enter:',
    });

    if (local && local.trim()) {
      const e164 = toE164(local, picked.phone_code);
      console.log(`📞 E.164: ${e164}`);
      if (!/^\+\d{10,15}$/.test(e164)) console.log('⚠️ Uyarı: E.164 uzunluğu beklenen aralıkta değil.');
    } else {
      console.log('↩️ Numara girişi atlandı.');
    }

    console.log('\n✅ CLI picker testi tamam.');
    process.exit(0);
  } catch (e) {
    console.error('❌ Hata:', e.message || e);
    process.exit(1);
  }
})();
