import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {makeServer} from '../src/server.mjs';

let server, origin;
before(async () => {
  server = await makeServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
});
after(() => server?.close());

async function get(path) {
  const r = await fetch(origin + path);
  assert.equal(r.status, 200);
  return r.json();
}
async function rpc(method, params = {}) {
  const r = await fetch(origin + '/mcp', {
    method:'POST', headers:{'content-type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0', id:1, method, params})
  });
  assert.equal(r.status, 200);
  return r.json();
}

test('root and static assets are served with same-origin policy', async () => {
  const root = await fetch(origin);
  assert.equal(root.status, 200);
  assert.match(root.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await root.text(), /Erweiterungsfinder/);
  for (const asset of ['/app.js','/styles.css']) assert.equal((await fetch(origin + asset)).status,200);
});

test('public catalog has valid HTTPS documentation and a consistent count', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../data/catalog.json', import.meta.url), 'utf8'));
  assert.equal(snapshot.stats.total, snapshot.entries.length);
  assert.equal(new Set(snapshot.entries.map(x=>x.id)).size, snapshot.entries.length);
  assert.equal((await get('/api/health')).entries, snapshot.entries.length);
  for (const e of snapshot.entries) {
    for (const link of [...e.sources, ...e.routes]) {
      const url = new URL(link.url);
      assert.equal(url.protocol, 'https:');
      assert.ok(!url.username && !url.password && !url.hostname.endsWith('.chatgpt.site'));
    }
  }
});

test('German mail query recommends Gmail, and Codex identifies a skill', async () => {
  const mail = await get('/api/search?' + new URLSearchParams({q:'E-Mails finden und eine Antwort entwerfen',platform:'work'}));
  assert.equal(mail.best.app.id,'app:gmail');
  const skill = await get('/api/search?' + new URLSearchParams({q:'Agent Skills finden und für Codex installieren',platform:'codex'}));
  assert.equal(skill.best.skill.id,'skill:find-skills');
});

test('unrelated task gets no recommendation and no live lookup route is exposed', async () => {
  const wrong = await get('/api/search?' + new URLSearchParams({q:'Eine Waschmaschine mechanisch reparieren',platform:'codex'}));
  assert.equal(wrong.noRecommendation,true);
  assert.equal((await fetch(origin + '/api/discover?q=test')).status,404);
});

test('MCP lists just three read-only tools and matches the HTTP search', async () => {
  const list = await rpc('tools/list');
  assert.deepEqual(list.result.tools.map(t=>t.name), ['search_extensions','get_extension','browse_extension_catalog']);
  assert.ok(list.result.tools.every(t=>t.annotations.readOnlyHint && !t.annotations.openWorldHint));
  const result = await rpc('tools/call',{name:'search_extensions',arguments:{q:'Agent Skills finden und für Codex installieren',platform:'codex'}});
  assert.equal(result.result.structuredContent.best.skill,'skill:find-skills');
});
