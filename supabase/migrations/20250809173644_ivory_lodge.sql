/*
  # Test Kullanıcısı Ekleme

  1. Test Kullanıcısı
    - Telefon: +905551234567
    - Email: test@beeline.app
    - Tam profil bilgileri ile

  2. Test Verileri
    - Profil bilgileri (isim, bio, fotoğraflar)
    - Tercihler (yaş, mesafe, cinsiyet)
    - Abonelik bilgileri (ücretsiz hesap)

  3. Güvenlik
    - RLS politikaları mevcut tablolar için geçerli
    - Test kullanıcısı normal kullanıcı gibi davranır
*/

-- Test kullanıcısı için User tablosuna veri ekleme
INSERT INTO "User" (
  id,
  phone,
  email,
  dob,
  gender,
  "isVerified",
  "lastActiveAt",
  incognito
) VALUES (
  '550e8400-e29b-41d4-a716-446655440000',
  '+905551234567',
  'test@beeline.app',
  '1995-06-15 00:00:00',
  'female',
  true,
  CURRENT_TIMESTAMP,
  false
) ON CONFLICT (id) DO NOTHING;

-- Test kullanıcısı için Profile ekleme
INSERT INTO "Profile" (
  "userId",
  "displayName",
  bio,
  badges
) VALUES (
  '550e8400-e29b-41d4-a716-446655440000',
  'Ayşe Test',
  'Merhaba! Ben test kullanıcısıyım. Yeni insanlarla tanışmayı seviyorum 🌟',
  ARRAY['Müzik Sevdalısı', 'Seyahat', 'Kitap Kurdu']
) ON CONFLICT ("userId") DO NOTHING;

-- Test kullanıcısı için Preferences ekleme
INSERT INTO "Preferences" (
  "userId",
  "ageMin",
  "ageMax",
  "distanceKm",
  genders
) VALUES (
  '550e8400-e29b-41d4-a716-446655440000',
  22,
  35,
  50,
  ARRAY['male', 'female']
) ON CONFLICT ("userId") DO NOTHING;

-- İkinci test kullanıcısı (erkek)
INSERT INTO "User" (
  id,
  phone,
  email,
  dob,
  gender,
  "isVerified",
  "lastActiveAt",
  incognito
) VALUES (
  '550e8400-e29b-41d4-a716-446655440001',
  '+905551234568',
  'test2@beeline.app',
  '1992-03-20 00:00:00',
  'male',
  true,
  CURRENT_TIMESTAMP,
  false
) ON CONFLICT (id) DO NOTHING;

-- İkinci test kullanıcısı için Profile
INSERT INTO "Profile" (
  "userId",
  "displayName",
  bio,
  badges
) VALUES (
  '550e8400-e29b-41d4-a716-446655440001',
  'Mehmet Test',
  'Teknoloji ve spor tutkunu. Yeni deneyimler arıyorum! ⚽',
  ARRAY['Teknoloji', 'Spor', 'Kahve']
) ON CONFLICT ("userId") DO NOTHING;

-- İkinci test kullanıcısı için Preferences
INSERT INTO "Preferences" (
  "userId",
  "ageMin",
  "ageMax",
  "distanceKm",
  genders
) VALUES (
  '550e8400-e29b-41d4-a716-446655440001',
  20,
  32,
  30,
  ARRAY['female']
) ON CONFLICT ("userId") DO NOTHING;

-- Test eşleşmesi oluşturma
INSERT INTO "Match" (
  id,
  "userA",
  "userB",
  status
) VALUES (
  '660e8400-e29b-41d4-a716-446655440000',
  '550e8400-e29b-41d4-a716-446655440000',
  '550e8400-e29b-41d4-a716-446655440001',
  'active'
) ON CONFLICT (id) DO NOTHING;

-- Test mesajı ekleme
INSERT INTO "Message" (
  id,
  "matchId",
  "fromUserId",
  body
) VALUES (
  '770e8400-e29b-41d4-a716-446655440000',
  '660e8400-e29b-41d4-a716-446655440000',
  '550e8400-e29b-41d4-a716-446655440001',
  'Merhaba! Nasılsın? 😊'
) ON CONFLICT (id) DO NOTHING;