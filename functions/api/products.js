export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const isAdmin = url.searchParams.get("admin") === "1";

  try {
    let query = "SELECT * FROM products WHERE is_active = 1 ORDER BY sort_order ASC, id DESC";
    if (isAdmin) {
      const auth = request.headers.get("Authorization") || "";
      const expected = "Bearer " + (env.ADMIN_PASSWORD || "jame123456");
      if (auth !== expected) {
        return new Response(JSON.stringify({ error: "未授权访问" }), { status: 401 });
      }
      query = "SELECT * FROM products ORDER BY sort_order ASC, id DESC";
    }
    const { results } = await env.DB.prepare(query).all();
    return new Response(JSON.stringify({ products: results || [] }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const auth = request.headers.get("Authorization") || "";
  const expected = "Bearer " + (env.ADMIN_PASSWORD || "jame123456");
  if (auth !== expected) {
    return new Response(JSON.stringify({ error: "后台密码错误" }), { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      id, action, category,
      title_en, title_es, title_it, title_fr, title_nl, title_he,
      desc_en, desc_es, desc_it, desc_fr, desc_nl, desc_he,
      price, image_url, variants_json, sort_order, is_active
    } = body;

    if (action === "delete" && id) {
      await env.DB.prepare("DELETE FROM products WHERE id = ?").bind(id).run();
      return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
    }

    if (id) {
      await env.DB.prepare(`
        UPDATE products SET 
          category=?, title_en=?, title_es=?, title_it=?, title_fr=?, title_nl=?, title_he=?,
          desc_en=?, desc_es=?, desc_it=?, desc_fr=?, desc_nl=?, desc_he=?,
          price=?, image_url=?, variants_json=?, sort_order=?, is_active=?
        WHERE id=?
      `).bind(
        category || "General",
        title_en || "", title_es || "", title_it || "", title_fr || "", title_nl || "", title_he || "",
        desc_en || "", desc_es || "", desc_it || "", desc_fr || "", desc_nl || "", desc_he || "",
        price || "", image_url || "", variants_json || "[]", Number(sort_order || 0), is_active ? 1 : 0,
        id
      ).run();
    } else {
      await env.DB.prepare(`
        INSERT INTO products (
          category, title_en, title_es, title_it, title_fr, title_nl, title_he,
          desc_en, desc_es, desc_it, desc_fr, desc_nl, desc_he,
          price, image_url, variants_json, sort_order, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        category || "General",
        title_en || "", title_es || "", title_it || "", title_fr || "", title_nl || "", title_he || "",
        desc_en || "", desc_es || "", desc_it || "", desc_fr || "", desc_nl || "", desc_he || "",
        price || "", image_url || "", variants_json || "[]", Number(sort_order || 0), is_active !== undefined ? (is_active ? 1 : 0) : 1
      ).run();
    }

    return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
