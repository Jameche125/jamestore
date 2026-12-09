async function ensureTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price TEXT DEFAULT '',
      image TEXT DEFAULT '',
      description TEXT DEFAULT '',
      variants TEXT DEFAULT '[]',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  try {
    await db.prepare(`ALTER TABLE products ADD COLUMN variants TEXT DEFAULT '[]'`).run();
  } catch (_) {}
}

function parseVariants(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function extractId(request) {
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const last = parts[parts.length - 1];
  return url.searchParams.get('id') || (last && last !== 'products' ? last : '');
}

export async function onRequestGet(context) {
  const { env } = context;
  try {
    await ensureTable(env.DB);
    const { results } = await env.DB.prepare(
      'SELECT id, name, price, image, description, variants, created_at FROM products ORDER BY id DESC'
    ).all();

    const list = (results || []).map(row => ({
      ...row,
      variants: parseVariants(row.variants)
    }));

    return new Response(JSON.stringify(list), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    await ensureTable(env.DB);
    const body = await request.json();
    const name = String(body.name || body.title || '').trim();
    const variants = parseVariants(body.variants);
    const price = String(
      body.price || (variants[0] && variants[0].price) || ''
    ).trim();
    const image = String(body.image || '').trim();
    const description = String(body.description || body.desc || '').trim();

    if (!name) {
      return new Response(JSON.stringify({ error: '请填写商品名称' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const variantsJson = JSON.stringify(variants);
    const info = await env.DB.prepare(
      'INSERT INTO products (name, price, image, description, variants) VALUES (?, ?, ?, ?, ?)'
    ).bind(name, price, image, description, variantsJson).run();

    return new Response(JSON.stringify({
      success: true,
      id: info.meta?.last_row_id,
      name,
      price,
      image,
      description,
      variants
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export async function onRequestPut(context) {
  const { request, env } = context;
  try {
    await ensureTable(env.DB);
    const body = await request.json();
    const id = body.id || extractId(request);
    if (!id) {
      return new Response(JSON.stringify({ error: '缺少商品 ID' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const name = String(body.name || body.title || '').trim();
    const variants = parseVariants(body.variants);
    const price = String(
      body.price || (variants[0] && variants[0].price) || ''
    ).trim();
    const image = String(body.image || '').trim();
    const description = String(body.description || body.desc || '').trim();

    if (!name) {
      return new Response(JSON.stringify({ error: '请填写商品名称' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await env.DB.prepare(
      'UPDATE products SET name = ?, price = ?, image = ?, description = ?, variants = ? WHERE id = ?'
    ).bind(name, price, image, description, JSON.stringify(variants), id).run();

    return new Response(JSON.stringify({
      success: true,
      id,
      name,
      price,
      image,
      description,
      variants
    }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  try {
    await ensureTable(env.DB);
    const id = extractId(request);
    if (!id) {
      return new Response(JSON.stringify({ error: '缺少商品 ID' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
