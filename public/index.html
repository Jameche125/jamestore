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
      i18n TEXT DEFAULT '{}',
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
    { name: 'i18n', def: "TEXT DEFAULT '{}'" },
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

function parseI18n(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function getFallbackValueForColumn(col, record) {
  const colName = col.name;
  if (colName in record && record[colName] !== undefined && record[colName] !== null) {
    return record[colName];
  }
  if (colName === 'title' || colName === 'title_en' || colName === 'name') return record.name || '';
  if (colName === 'price') return record.price || '';
  if (colName === 'category') return record.category || '';
  if (colName === 'image' || colName === 'image_url') return record.image || '';
  if (colName === 'description' || colName === 'desc' || colName === 'description_en') return record.description || '';
  if (colName === 'variants') return record.variants || '[]';
  if (colName === 'i18n') return record.i18n || '{}';
  if (col.dflt_value !== null && col.dflt_value !== undefined) {
    const rawDef = String(col.dflt_value).trim();
    if (/^'.*'$/.test(rawDef)) return rawDef.slice(1, -1);
    if (/^-?\d+(\.\d+)?$/.test(rawDef)) return Number(rawDef);
  }
  const typeUpper = String(col.type || '').toUpperCase();
  if (typeUpper.includes('INT') || typeUpper.includes('REAL') || typeUpper.includes('NUM')) return 0;
  return '';
}

function extractId(request, body = {}) {
  if (body && body.id !== undefined && body.id !== null && String(body.id).trim() !== '') {
    return String(body.id).trim();
  }
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const last = parts[parts.length - 1];
  return url.searchParams.get('id') || (last && last !== 'products' ? last : '');
}

const jsonHeaders = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};

export async function onRequestGet(context) {
  const { env } = context;
  try {
    await ensureTable(env.DB);
    const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY id DESC').all();
    const list = (results || []).map(row => ({
      ...row,
      name: row.name || row.title || row.title_en || '',
      category: row.category || '',
      description: row.description || row.desc || row.description_en || '',
      variants: parseVariants(row.variants),
      i18n: parseI18n(row.i18n)
    }));
    return new Response(JSON.stringify(list), { headers: jsonHeaders });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: jsonHeaders });
  }
}

async function upsertProduct(request, env, forceUpdate = false) {
  const cols = await ensureTable(env.DB);
  const body = await request.json();
  const id = extractId(request, body);
  const name = String(body.name || body.title || '').trim();
  const category = String(body.category || '').trim();
  const variants = parseVariants(body.variants);
  const i18n = parseI18n(body.i18n);
  const price = String(body.price || (variants[0] && variants[0].price) || '').trim();
  const image = String(body.image || '').trim();
  const description = String(body.description || body.desc || '').trim();

  if (!name) {
    return new Response(JSON.stringify({ error: '请填写商品名称' }), { status: 400, headers: jsonHeaders });
  }

  const variantsJson = JSON.stringify(variants);
  const i18nJson = JSON.stringify(i18n);

  if (id || forceUpdate) {
    if (!id) {
      return new Response(JSON.stringify({ error: '缺少商品 ID' }), { status: 400, headers: jsonHeaders });
    }
    const colNames = new Set(cols.map(c => c.name));
    const updates = ['name = ?', 'price = ?', 'category = ?', 'image = ?', 'description = ?', 'variants = ?', 'i18n = ?'];
    const params = [name, price, category, image, description, variantsJson, i18nJson];

    if (colNames.has('title')) {
      updates.push('title = ?');
      params.push(name);
    }
    if (colNames.has('title_en')) {
      updates.push('title_en = ?');
      params.push(name);
    }

    params.push(id);
    await env.DB.prepare(`UPDATE products SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run();

    return new Response(JSON.stringify({
      success: true,
      id,
      name,
      price,
      category,
      image,
      description,
      variants,
      i18n
    }), { headers: jsonHeaders });
  }

  const record = {
    name,
    price,
    category,
    image,
    description,
    variants: variantsJson,
    i18n: i18nJson,
    created_at: new Date().toISOString()
  };

  const insertCols = cols.filter(c => {
    if (c.name === 'id' && String(c.type || '').toUpperCase().includes('INT')) return false;
    const isManaged = ['name', 'price', 'category', 'image', 'description', 'variants', 'i18n', 'created_at', 'title', 'title_en', 'desc', 'description_en', 'image_url'].includes(c.name);
    return isManaged || c.notnull === 1;
  });

  const colSql = insertCols.map(c => `"${c.name}"`).join(', ');
  const placeholders = insertCols.map(() => '?').join(', ');
  const values = insertCols.map(c => getFallbackValueForColumn(c, record));

  const info = await env.DB.prepare(`INSERT INTO products (${colSql}) VALUES (${placeholders})`).bind(...values).run();

  return new Response(JSON.stringify({
    success: true,
    id: info.meta?.last_row_id,
    name,
    price,
    category,
    image,
    description,
    variants,
    i18n
  }), { status: 201, headers: jsonHeaders });
}

export async function onRequestPost(context) {
  try {
    return await upsertProduct(context.request, context.env, false);
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: jsonHeaders });
  }
}

export async function onRequestPut(context) {
  try {
    return await upsertProduct(context.request, context.env, true);
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: jsonHeaders });
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  try {
    await ensureTable(env.DB);
    const id = extractId(request);
    if (!id) {
      return new Response(JSON.stringify({ error: '缺少商品 ID' }), { status: 400, headers: jsonHeaders });
    }
    await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    return new Response(JSON.stringify({ success: true }), { headers: jsonHeaders });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: jsonHeaders });
  }
}
