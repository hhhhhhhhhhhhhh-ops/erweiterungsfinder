# Erweiterungsfinder

A local, searchable directory of ChatGPT apps, Codex plugins, and agent skills. Describe a task in German or English, or browse by name, platform, and extension type. Results explain the match and link to source documentation. The catalog does not install or run any of the listed extensions.

## Run locally

Requires Node.js 22 or later. No third-party npm dependencies.

```sh
npm start
```

Open `http://127.0.0.1:8787`. To pick another port: `npm start -- --port 8890`.

Suggested queries:
- `E-Mails finden und eine Antwort entwerfen` on ChatGPT Work.
- `Agent Skills finden und für Codex installieren` on Codex CLI.

Run the automated tests with `npm test`.

## API and maintenance

- `GET /api/search?q=agent+skills&platform=codex` — ranked recommendations.
- `GET /api/catalog?type=skill&limit=5` — browse the bundled catalog.
- `GET /api/sources` — catalog provenance and last review date.
- `POST /mcp` — local, read-only JSON-RPC endpoint exposing catalog search, details, and browsing. The project does not provide a hosted MCP account or authenticate remote clients.

The bundled file `data/catalog.json` contains 39 manually curated descriptions and documentation links. To extend it, add an entry with its source, date, and platform-specific routes; adjust the aggregate statistics and run the tests. The snapshot is neither exhaustive nor a claim that an extension is currently available on all hosts.

## Privacy and licensing

The server listens on localhost only. Searching the bundled catalog uses no third-party service, account, API key, analytics, or telemetry. Opening a documentation link takes you to the corresponding external site. The private hosted edition, bulk third-party snapshots, and credential or deployment configuration are not included.

The project source is MIT licensed; see [LICENSE](LICENSE). Third-party products, documentation, and linked extensions are not distributed here and retain their own licenses. This is an independent project.
