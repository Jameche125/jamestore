async function ensureTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT DEFAULT '',
      price TEXT DEFAULT '',
      category TEXT DEFAULT '',
      image TEXT DEFAULT '',
      description TEXT DEFAULT '',
      variants TEXT DEFAULT '[]',
      created_at TEXT DEFAULT ''
    )
  `).run();

  const { results: cols } = await db.prepare('PRAGMA table_info(products)').all();
  const colList = cols || [];
  const colNames = new Set(colList.map(c => c.name));

  const columnsToAdd = [
    { name: 'name', def: "TEXT DEFAULT ''" },
    { name: 'price', def: "TEXT DEFAULT ''" },
    { name: 'category', def: "TEXT DEFAULT ''" },
    { name: 'image', def: "TEXT DEFAULT ''" },
    { name: 'description', def: "TEXT DEFAULT ''" },
    { name: 'variants', def: "TEXT DEFAULT '[]'" },
    { name: 'created_at', def: "TEXT DEFAULT ''" }
  ];

  for (const col of columnsToAdd) {
    if (!colNames.has(col.name)) {
      await db.prepare(`ALTER TABLE products ADD COLUMN ${col.name} ${col.def}`).run();
    }
  }

  const { results: updatedCols } = await db.prepare('PRAGMA table_info(products)').all();
  const finalCols = updatedCols || [];

  if (finalCols.some(c => c.name === 'title')) {
    await db.prepare(`
      UPDATE products
      SET name = title
      WHERE (name IS NULL OR name = '') AND title IS NOT NULL AND title != ''
    `).run();
  }

  return finalCols;
}

function getFallbackValueForColumn(col, record) {
  const colName = col.name;
  if (colName in record && record[colName] !== undefined && record[colName] !== null) {
    return record[colName];
  }
  if (colName === 'title' || colName === 'title_en' || colName === 'name') {
    return record.name || '';
  }
  if (colName === 'price') {
    return record.price || '';
  }
  if (colName === 'category') {
    return record.category || '';
  }
  if (colName === 'image' || colName === 'image_url') {
    return record.image || '';
  }
  if (colName === 'description' || colName === 'desc' || colName === 'description_en') {
    return record.description || '';
  }
  if (colName === 'variants') {
    return record.variants || '[]';
  }
  if (col.dflt_value !== null && col.dflt_value !== undefined) {
    const rawDef = String(col.dflt_value).trim();
    if (/^'.*'$/.test(rawDef)) {
      return rawDef.slice(1, -1);
    }
    if (/^-?\d+(\.\d+)?$/.test(rawDef)) {
      return Number(rawDef);
    }
  }
  const typeUpper = String(col.type || '').toUpperCase();
  if (typeUpper.includes('INT') || typeUpper.includes('REAL') || typeUpper.includes('NUM')) {
    return 0;
  }
  return '';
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

function extractId(request, body = {}) {
  if (body && body.id !== undefined && body.id !== null && String(body.id).trim() !== '') {
    return String(body.id).trim();
  }
  const url = new URL(request.url);
  const queryId = url.searchParams.get('id');
  if (queryId) return queryId.trim();
  const parts = url.pathname.split('/').filter(Boolean);
  const last = parts[parts.length - 1];
  return last && last !== 'products' ? last.trim() : '';
}

async function performUpdate(db, cols, id, body) {
  const name = String(body.name || body.title || '').trim();
  const category = String(body.category ?? '').trim();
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
  const colNames = new Set(cols.map(c => c.name));

  const updates = [
    'name = ?',
    'price = ?',
    'category = ?',
    'image = ?',
    'description = ?',
    'variants = ?'
  ];
  const params = [name, price, category, image, description, variantsJson];

  if (colNames.has('title')) {
    updates.push('title = ?');
    params.push(name);
  }
  if (colNames.has('title_en')) {
    updates.push('title_en = ?');
    params.push(name);
  }

  params.push(id);
  await db.prepare(
    `UPDATE products SET ${updates.join(', ')} WHERE id = ?`
  ).bind(...params).run();

  return new Response(JSON.stringify({
    success: true,
    id,
    name,
    price,
    category,
    image,
    description,
    variants
  }), {
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function onRequestGet(context) {
  const { env } = context;
  try {
    await ensureTable(env.DB);
    const { results } = await env.DB.prepare(
      'SELECT * FROM products ORDER BY id DESC'
    ).all();

    const list = (results || []).map(row => ({
      ...row,
      name: row.name || row.title || row.title_en || '',
      category: row.category || '',
      description: row.description || row.desc || row.description_en || '',
      variants: parseVariants(row.variants)
    }));

    return new Response(JSON.stringify(list), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store'
      }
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
    const cols = await ensureTable(env.DB);
    const body = await request.json();
    const id = extractId(request, body);

    // 若携带 id，直接执行更新，兼容所有编辑场景
    if (id) {
      return await performUpdate(env.DB, cols, id, body);
    }

    const name = String(body.name || body.title || '').trim();
    const category = String(body.category ?? '').trim();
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
    const record = {
      name,
      price,
      category,
      image,
      description,
      variants: variantsJson,
      created_at: new Date().toISOString()
    };

    const insertCols = cols.filter(c => {
      if (c.name === 'id' && String(c.type || '').toUpperCase().includes('INT')) return false;
      const isManaged = ['name', 'price', 'category', 'image', 'description', 'variants', 'created_at', 'title', 'title_en', 'desc', 'description_en', 'image_url'].includes(c.name);
      return isManaged || c.notnull === 1;
    });

    const colSql = insertCols.map(c => `"${c.name}"`).join(', ');
    const placeholders = insertCols.map(() => '?').join(', ');
    const values = insertCols.map(c => getFallbackValueForColumn(c, record));

    const info = await env.DB.prepare(
      `INSERT INTO products (${colSql}) VALUES (${placeholders})`
    ).bind(...values).run();

    return new Response(JSON.stringify({
      success: true,
      id: info.meta?.last_row_id,
      name,
      price,
      category,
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
    const cols = await ensureTable(env.DB);
    const body = await request.json();
    const id = extractId(request, body);
    if (!id) {
      return new Response(JSON.stringify({ error: '缺少商品 ID' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return await performUpdate(env.DB, cols, id, body);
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
