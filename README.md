# Bolluca ColdTrack

Bağımsız, iPhone uyumlu sıcaklık takip paneli başlangıç projesi.

## Şu an hazır olanlar
- Mobil uyumlu PWA arayüzü
- Worker API: `/api/health`, `/api/latest`, `/api/history`, `/api/ingest`
- D1 kayıt şeması
- Token korumalı veri alım endpoint'i

## Önemli
Bu sürüm ERMOLOG cihazına henüz bağlanmış değildir. Arayüz gerçek veri yokken sıcaklık uydurmaz. Yerel IP `192.168.1.34` yalnızca kliniğin yerel ağında erişilebilir; Cloudflare Worker bu IP'ye internet üzerinden doğrudan ulaşamaz. Sürekli açık klinik bilgisayarına yerel köprü programı kurularak cihazdan veri alınıp `/api/ingest` adresine gönderilmesi gerekir. Cihazın gerçek yerel veri/protokol biçimi doğrulanmadan C-MOD veya başka cihaz ayarı değiştirilmemelidir.

## Kurulum
1. Cloudflare'de `bolluca-coldtrack` adlı D1 veritabanı oluşturun.
2. `schema.sql` dosyasını D1'e uygulayın.
3. `wrangler.toml` içindeki `database_id` alanını gerçek ID ile değiştirin.
4. Güçlü bir alım anahtarı üretip `wrangler secret put INGEST_TOKEN` ile kaydedin.
5. `npm install -D wrangler` ve `npx wrangler deploy` çalıştırın.

## Veri alım biçimi
POST `/api/ingest`
Header: `Authorization: Bearer <INGEST_TOKEN>`
JSON:
```json
{
  "fridge_c": -18.4,
  "ambient_c": 22.1,
  "humidity_pct": 42.0,
  "recorded_at": "2026-12-08T12:00:00.000Z"
}
```

Cihazın verdiği gerçek alanlar ve ölçüm zamanları yerel köprüde doğrulanmalıdır. Yukarıdaki değerler yalnızca örnek veri biçimidir.
