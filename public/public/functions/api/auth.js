export async function onRequestPost(context) {
const { request, env } = context;
try {
const { password } = await request.json();
const expected = env.ADMIN_PASSWORD || "jame123456";
if (password === expected) {
return new Response(JSON.stringify({ success: true }), {
headers: { "Content-Type": "application/json" }
});
}
return new Response(JSON.stringify({ error: "密码错误" }), { status: 401 });
} catch (err) {
return new Response(JSON.stringify({ error: err.message }), { status: 500 });
}
}
