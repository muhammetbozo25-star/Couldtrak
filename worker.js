
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
      // ANA SAYFA
      if (path === "/") {
        if (env.ASSETS?.fetch) {
          return await env.ASSETS.fetch(request);
        }

        return json({
          ok: true,
          app: "Bolluca ColdTrack",
          message: "API is running"
        });
      }

      // SAĞLIK KONTROLÜ
      if (path === "/api/health") {
        return json({
          ok: true,
          app: "Bolluca ColdTrack",
          device: "D25-0868",
          database: !!env.DB,
          assets: !!env.ASSETS,
          termolog_key: !!env.TERMOLOG_API_KEY
        });
      }

      // DEĞİŞKEN KONTROLÜ
      if (path === "/api/debug-env") {
        return json({
          ok: true,
          worker: "bolluca-coldtrack",
          database: !!env.DB,
          assets: !!env.ASSETS,
          termolog_key_exists: !!env.TERMOLOG_API_KEY,
          termolog_key_type: typeof env.TERMOLOG_API_KEY
        });
      }

      // TERM OLOG API TESTİ
      if (path === "/api/termolog-test") {
        if (!env.TERMOLOG_API_KEY) {
          return json({
            ok: false,
            error: "termolog_api_key_missing",
            hint: "Cloudflare Secret binding must be TERMOLOG_API_KEY"
          }, 500);
        }

        const apiUrl = new URL(
          "https://app.termolog.net/api/v1/"
        );

        // API anahtarı sorgu parametresi
        apiUrl.searchParams.set(
          "key",
          env.TERMOLOG_API_KEY
        );

        const response = await fetch(apiUrl.toString(), {
          method: "GET",
          headers: {
            "Accept": "application/json"
          }
        });

        const body = await response.text();

        let result;

        try {
          result = JSON.parse(body);
        } catch {
          result = body.slice(0, 2000);
        }

        return json({
          ok: response.ok,
          http_status: response.status,
          response: result
        }, response.ok ? 200 : 502);
      }

      // SON SICAKLIK
      if (path === "/api/latest") {
        if (!env.DB) {
          return json({
            ok: false,
            error: "database_missing"
          }, 500);
        }

        const row = await env.DB.prepare(
          `SELECT fridge_c, ambient_c, humidity_pct, recorded_at
           FROM readings
           ORDER BY id DESC
           LIMIT 1`
        ).first();

        return row
          ? json({ ok: true, ...row })
          : json({
              ok: false,
              error: "no_readings_yet"
            }, 404);
      }

      // SICAKLIK GEÇMİŞİ
      if (path === "/api/history") {
        if (!env.DB) {
          return json({
            ok: false,
            error: "database_missing"
          }, 500);
        }

        const limit = Math.min(
          100,
          Math.max(
            1,
            Number(url.searchParams.get("limit") || 24)
          )
        );

        const result = await env.DB.prepare(
          `SELECT fridge_c, ambient_c, humidity_pct, recorded_at
           FROM readings
           ORDER BY id DESC
           LIMIT ?`
        ).bind(limit).all();

        return json({
          ok: true,
          readings: result.results || []
        });
      }

      // MANUEL VERİ KAYDI
      if (path === "/api/ingest" && method === "POST") {
        if (!env.DB) {
          return json({
            ok: false,
            error: "database_missing"
          }, 500);
        }

        const auth = request.headers.get("Authorization") || "";

        if (
          !env.INGEST_TOKEN ||
          auth !== `Bearer ${env.INGEST_TOKEN}`
        ) {
          return json({
            ok: false,
            error: "unauthorized"
          }, 401);
        }

        let data;

        try {
          data = await request.json();
        } catch {
          return json({
            ok: false,
            error: "invalid_json"
          }, 400);
        }

        const fridge = Number(data.fridge_c);
        const ambient =
          data.ambient_c == null
            ? null
            : Number(data.ambient_c);

        const humidity =
          data.humidity_pct == null
            ? null
            : Number(data.humidity_pct);

        if (
          !Number.isFinite(fridge) ||
          (ambient !== null && !Number.isFinite(ambient)) ||
          (humidity !== null && !Number.isFinite(humidity))
        ) {
          return json({
            ok: false,
            error: "invalid_reading"
          }, 400);
        }

        const recordedAt =
          data.recorded_at || new Date().toISOString();

        await env.DB.prepare(
          `INSERT INTO readings
           (fridge_c, ambient_c, humidity_pct, recorded_at, source)
           VALUES (?, ?, ?, ?, ?)`
        ).bind(
          fridge,
          ambient,
          humidity,
          recordedAt,
          "manual-ingest"
        ).run();

        return json({
          ok: true,
          saved: true,
          recorded_at: recordedAt
        }, 201);
      }

      // BİLİNMEYEN API ADRESİ
      if (path.startsWith("/api/")) {
        return json({
          ok: false,
          error: "not_found",
          path
        }, 404);
      }

      // DİĞER DOSYALAR
      if (env.ASSETS?.fetch) {
        return await env.ASSETS.fetch(request);
      }

      return json({
        ok: false,
        error: "assets_binding_missing"
      }, 500);

    } catch (error) {
      return json({
        ok: false,
        error: "server_error",
        message: String(error?.message || error)
      }, 500);
    }
  }
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
