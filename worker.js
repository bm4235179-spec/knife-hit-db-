export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (url.pathname === "/" && request.method === "GET") {
      return new Response(JSON.stringify({ ok: true, service: "knife-hit-db-worker" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (url.pathname === "/api/result" && request.method === "POST") {
      try {
        const body = await request.json();

        const roomCode = String(body.room_code || "").trim();
        const winnerName = String(body.winner_name || "").trim();
        const winnerScore = Number(body.winner_score ?? 0);
        const loserName = String(body.loser_name || "").trim();
        const loserScore = Number(body.loser_score ?? 0);
        const isDraw = body.is_draw ? 1 : 0;
        const playedAt = String(body.played_at || new Date().toISOString());

        if (!roomCode || !winnerName || !loserName) {
          return new Response(
            JSON.stringify({ ok: false, error: "room_code, winner_name, and loser_name are required" }),
            {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }

        await env.DB.prepare(
          `INSERT OR REPLACE INTO match_results
           (room_code, winner_name, winner_score, loser_name, loser_score, is_draw, played_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
        )
          .bind(roomCode, winnerName, winnerScore, loserName, loserScore, isDraw, playedAt)
          .run();

        return new Response(JSON.stringify({ ok: true, room_code: roomCode }), {
          status: 201,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(JSON.stringify({ ok: false, error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (url.pathname === "/api/result" && request.method === "GET") {
      try {
        const rawCode = String(url.searchParams.get("room_code") || "").trim();
        if (!rawCode) {
          return new Response(JSON.stringify({ ok: false, error: "room_code is required" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        const row = await env.DB.prepare(
          `SELECT * FROM match_results
           WHERE room_code = ?1 OR room_code LIKE ?2
           ORDER BY played_at DESC
           LIMIT 1`
        )
          .bind(rawCode, `${rawCode}-%`)
          .first();

        if (!row) {
          return new Response(JSON.stringify({ ok: false, error: "Match not found" }), {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        return new Response(JSON.stringify({ ok: true, match: row }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(JSON.stringify({ ok: false, error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (url.pathname === "/api/results" && request.method === "GET") {
      try {
        const { results } = await env.DB.prepare(
          `SELECT * FROM match_results ORDER BY played_at DESC LIMIT 20`
        ).all();

        return new Response(JSON.stringify({ ok: true, results }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(JSON.stringify({ ok: false, error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    return new Response(JSON.stringify({ ok: false, error: "Not Found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  },
};
