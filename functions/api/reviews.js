export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const productId = url.searchParams.get("product_id");
  const isAdmin = url.searchParams.get("admin") === "1";

  try {
    if (isAdmin) {
      const auth = request.headers.get("Authorization") || "";
      const expected = "Bearer " + (env.ADMIN_PASSWORD || "jame123456");
      if (auth !== expected) {
        return new Response(JSON.stringify({ error: "未授权访问" }), { status: 401 });
      }
      const { results } = await env.DB.prepare(`
        SELECT r.*, p.title_en AS product_title 
        FROM reviews r 
        LEFT JOIN products p ON r.product_id = p.id 
        ORDER BY r.created_at DESC
      `).all();
      return new Response(JSON.stringify({ reviews: results || [] }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    if (!productId) {
      return new Response(JSON.stringify({ reviews: [] }), { headers: { "Content-Type": "application/json" } });
    }

    const { results } = await env.DB.prepare(
      "SELECT id, product_id, author_name, rating, comment, admin_reply, created_at FROM reviews WHERE product_id = ? AND is_visible = 1 ORDER BY created_at DESC"
    ).bind(productId).all();

    return new Response(JSON.stringify({ reviews: results || [] }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const { action } = body;

    if (!action || action === "submit") {
      const { product_id, author_name, rating, comment } = body;
      if (!product_id || !author_name || !comment) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400 });
      }
      const cleanName = String(author_name).slice(0, 60);
      const cleanComment = String(comment).slice(0, 1000);
      const cleanRating = Math.min(5, Math.max(1, Number(rating || 5)));

      await env.DB.prepare(
        "INSERT INTO reviews (product_id, author_name, rating, comment, is_visible) VALUES (?, ?, ?, ?, 0)"
      ).bind(product_id, cleanName, cleanRating, cleanComment).run();

      return new Response(JSON.stringify({ success: true }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    const auth = request.headers.get("Authorization") || "";
    const expected = "Bearer " + (env.ADMIN_PASSWORD || "jame123456");
    if (auth !== expected) {
      return new Response(JSON.stringify({ error: "后台密码错误" }), { status: 401 });
    }

    const { id, admin_reply, is_visible } = body;
    if (action === "reply") {
      await env.DB.prepare("UPDATE reviews SET admin_reply = ?, is_visible = 1 WHERE id = ?")
        .bind(admin_reply || "", id).run();
    } else if (action === "visibility") {
      await env.DB.prepare("UPDATE reviews SET is_visible = ? WHERE id = ?")
        .bind(is_visible ? 1 : 0, id).run();
    } else if (action === "delete") {
      await env.DB.prepare("DELETE FROM reviews WHERE id = ?").bind(id).run();
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
