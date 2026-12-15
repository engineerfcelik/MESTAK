// Kural mutasyon testi: kural dosyasına kasıtlı bozukluklar sokar; her biri için test paketi EN AZ BİR testte
// başarısız olmalı. Bozulmayan (yakalanmayan) mutasyon varsa test paketi o kuralı ayırt edemiyor demektir.
// Emülatör gerekir: npm run test:kurallar:mutasyon (yalnız yerel emülatöre bağlanır).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? '')) {
  console.error('FIRESTORE_EMULATOR_HOST yerel değil; çıkılıyor.');
  process.exit(2);
}
const asil = readFileSync('rules/firestore.rules.onerisi', 'utf8').replace(/\r\n/g, '\n');
const klasor = mkdtempSync(join(tmpdir(), 'kural-mut-'));

const MUTASYONLAR = [
  ['users list: hesapVar → girisli (belgesiz hesap listeler)', 'allow list: if hesapVar();', 'allow list: if girisli();'],
  ['users get: belgesiz hesap başkasını okur', 'allow get: if girisli() && (request.auth.uid == id || hesapVar());', 'allow get: if girisli();'],
  ['users get: kendi (olmayan) belgeyi okuma kaldırıldı', 'allow get: if girisli() && (request.auth.uid == id || hesapVar());', 'allow get: if hesapVar();'],
  ['admin(): rol denetimi kaldırıldı', "return hesapVar() && ben().get('role', '') == 'admin';", 'return hesapVar();'],
  ["admin(): 'admin' yerine büyük/küçük harf duyarsız", "ben().get('role', '') == 'admin'", "ben().get('role', '').lower() == 'admin'"],
  ['ofisAdmin: MP denetimi kaldırıldı', "return admin() && benimMp() == 'OFİS';", 'return admin();'],
  ['update: role yalnız OFİS kuralı kaldırıldı', "&& (!(e.hasAny(['role'])) || ofisAdmin());", ';'],
  ['update: kendi role/mp/aktif koruması kaldırıldı', "&& (request.auth.uid != id || !e.hasAny(['role', 'mp', 'aktif']))", ''],
  ['update: kapsam denetimi kaldırıldı', "&& kapsamda(resource.data.get('mp', ''))\n          && e.hasOnly", '&& e.hasOnly'],
  ['update: izinli alan listesi (hasOnly) kaldırıldı', '&& e.hasOnly(degisebilir())', ''],
  ['update: yeni MP kapsam denetimi kaldırıldı', "&& bilinenMp(mpAnahtar(v.mp)) && kapsamda(v.mp)));", '));'],
  ['update: tür denetimi kaldırıldı', '&& turlerGecerli(e, request.resource.data)', ''],
  ['kapsamda: MERKEZ→OVACIK ilişkisi bozuldu', "h in ['MERKEZ', 'OVACIK']", "h in ['MERKEZ']"],
  ['kapsamda: MERKEZ her MP\'yi görür', "(m == 'MERKEZ' && h in ['MERKEZ', 'OVACIK'])", "(m == 'MERKEZ')"],
  ['kapsamda: başka MP yöneticisi her MP\'yi görür', "(m != 'MERKEZ' && bilinenMp(m) && h == m)", "(m != 'MERKEZ' && bilinenMp(m))"],
  ['kapsamda: bilinmeyen MP\'li yönetici kendi gibi kayıtlara erişir', "(m != 'MERKEZ' && bilinenMp(m) && h == m)", "(m != 'MERKEZ' && h == m)"],
  ['create: admin → hesapVar (herkes ekler)', 'allow create: if admin()', 'allow create: if hesapVar()'],
  ['create: OFİS MP\'sini yalnız OFİS yöneticisi kuralı kaldırıldı', "&& (mpAnahtar(request.resource.data.mp) != 'OFİS' || ofisAdmin())", ''],
  ['create: admin rolü yalnız OFİS kuralı kaldırıldı', "&& (request.resource.data.role == 'user' || ofisAdmin())", ''],
  ['create: createdAt sunucu zamanı denetimi kaldırıldı', "request.resource.data.createdAt == request.time", 'true'],
  ['create: alan kümesi (hasOnly) kaldırıldı', "yeniKeys().hasOnly(['adi', 'soyadi', 'sicil', 'phone', 'unvan', 'mp', 'bölge', 'dom', 'om', 'role', 'yaka', 'createdAt', 'aktif'])", 'true'],
  ['delete: kendini silebilir', 'allow delete: if admin() && request.auth.uid != id &&', 'allow delete: if admin() &&'],
  ['delete: kapsam denetimi kaldırıldı', "allow delete: if admin() && request.auth.uid != id && kapsamda(resource.data.get('mp', ''));", 'allow delete: if admin() && request.auth.uid != id;'],
  ['config yazma: ofisAdmin → admin', 'allow create, update: if ofisAdmin()', 'allow create, update: if admin()'],
  ['config yazma: ofisAdmin → hesapVar', 'allow create, update: if ofisAdmin()', 'allow create, update: if hesapVar()'],
  ['config okuma: oturumsuz okur', 'allow get, list: if hesapVar();', 'allow get, list: if true;'],
  ['config: guncelleyen uid denetimi kaldırıldı', '&& request.resource.data.guncelleyen == request.auth.uid', ''],
  ['config: guncellemeZamani sunucu zamanı denetimi kaldırıldı', '&& request.resource.data.guncellemeZamani == request.time', ''],
  ['config: maddeler liste denetimi kaldırıldı', '&& request.resource.data.maddeler is list', ''],
  ['config: 60 madde sınırı kaldırıldı', '&& request.resource.data.maddeler.size() <= 60', ''],
  ['config: üst alan kümesi (hasOnly) kaldırıldı', "request.resource.data.keys().hasOnly(['maddeler', 'guncellemeZamani', 'guncelleyen'])", 'true'],
  ['config: silme açık', 'allow delete: if false;', 'allow delete: if ofisAdmin();'],
  ['mesailer: oturumsuz erişim', 'match /mesailer/{id}        { allow read, write: if hesapVar(); }', 'match /mesailer/{id}        { allow read, write: if true; }'],
  ['mesailer: belgesiz hesap erişir', 'match /mesailer/{id}        { allow read, write: if hesapVar(); }', 'match /mesailer/{id}        { allow read, write: if girisli(); }'],
  ['direkler: yazma kapalı (mobil bozulur)', 'match /direkler/{id}        { allow read, write: if hesapVar(); }', 'match /direkler/{id}        { allow read: if hesapVar(); }'],
  ['gunluk_planlar: belgesiz hesap erişir', 'match /gunluk_planlar/{id}  { allow read, write: if hesapVar(); }', 'match /gunluk_planlar/{id}  { allow read, write: if girisli(); }'],
  ['son_tarihler: oturumsuz erişim', 'match /son_tarihler/{id}    { allow read, write: if hesapVar(); }', 'match /son_tarihler/{id}    { allow read, write: if true; }'],
  ['araclar: yazma açık', 'allow write: if false; }', 'allow write: if hesapVar(); }'],
  ['araclar: okuma kapalı (mobil bozulur)', 'allow read: if hesapVar(); allow write: if false;', 'allow write: if false;'],
  ['varsayılan: her şey açık', 'match /{diger=**} { allow read, write: if false; }', 'match /{diger=**} { allow read, write: if true; }'],
  ['hesapVar: users belgesi denetimi kaldırıldı', 'return girisli() && exists(benimYolum());', 'return girisli();'],
  ['mpAnahtar: " MP" eki atılmıyor (OVACIK MP kaçar)', "mp.replace(' MP$', '')", 'mp'],
];

// Kontrol: mutasyonsuz kopya AYNI yoldan çalıştırıldığında tüm testler geçmeli (yoksa sonuçlar anlamsız).
{
  const dosya = join(klasor, 'kontrol.rules');
  writeFileSync(dosya, asil, 'utf8');
  const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '-c', 'rules/vitest.kural.config.ts', '--reporter=dot'], {
    env: { ...process.env, RULES_DOSYASI: dosya }, encoding: 'utf8',
  });
  if (r.status !== 0) {
    console.error('KONTROL BAŞARISIZ: mutasyonsuz kopya testleri geçemedi.\n' + r.stdout + r.stderr);
    process.exit(3);
  }
  console.log('Kontrol: mutasyonsuz kopya tüm testleri geçti.');
}

let yakalanan = 0;
const kacan = [];
const filtre = process.env.MUTASYON_FILTRE;
for (const [ad, eski, yeni] of MUTASYONLAR) {
  if (filtre && !ad.includes(filtre)) continue;
  if (asil.split(eski).length !== 2) {
    console.log(`ATLANDI (metin bulunamadı/benzersiz değil): ${ad}`);
    kacan.push(`${ad} [uygulanamadı]`);
    continue;
  }
  const dosya = join(klasor, 'mutasyon.rules');
  writeFileSync(dosya, asil.replace(eski, yeni), 'utf8');
  const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '-c', 'rules/vitest.kural.config.ts', '--reporter=dot'], {
    env: { ...process.env, RULES_DOSYASI: dosya }, encoding: 'utf8',
  });
  const metin = `${r.stdout}\n${r.stderr}`;
  const basarisiz = /Tests\s+(\d+) failed/.exec(metin)?.[1] ?? '0';
  if (r.status !== 0 && Number(basarisiz) > 0) {
    yakalanan++;
    console.log(`YAKALANDI (${basarisiz} test başarısız): ${ad}`);
  } else {
    kacan.push(ad);
    console.log(`KAÇTI: ${ad}`);
  }
}
console.log(`\nSonuç: ${yakalanan}/${MUTASYONLAR.filter(([ad]) => !filtre || ad.includes(filtre)).length} mutasyon yakalandı.`);
if (kacan.length) console.log('Yakalanmayanlar:\n - ' + kacan.join('\n - '));
process.exit(kacan.length ? 1 : 0);
