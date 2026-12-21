[繁體中文](self-hosting.zh-TW.md)

# Self-Hosting Guide

This guide covers deploying Sparkle as a production server with HTTPS, optional LINE Bot integration, Obsidian export, and more.

## Prerequisites

- **Node.js 22.24.0 or later in the 22.x line** (`nvm install && nvm use`; see `.nvmrc`)
- **npm**
- **Linux** recommended (also works on macOS and WSL2)

## Installation

```bash
git clone https://github.com/hottim900/sparkle.git
cd sparkle

# Install dependencies and build
npm install
npm run build
```

The `npm run build` step compiles the frontend into `dist/`, which the production server serves as static files.

## Configuration

Copy the example environment file and edit it:

```bash
cp .env.example .env
```

### Environment Variables

| Variable                    | Required | Description                                                                |
| --------------------------- | -------- | -------------------------------------------------------------------------- |
| `NODE_ENV`                  | Yes      | Set to `production`                                                        |
| `PORT`                      | Yes      | Server port (default: `3000`)                                              |
| `DATABASE_URL`              | Yes      | Path to SQLite database file (e.g., `./data/todo.db`)                      |
| `AUTH_TOKEN`                | Yes      | Bearer token for web UI authentication. Choose a strong random string.     |
| `HOST`                      | No       | Listen address (default: `127.0.0.1`). Set to `0.0.0.0` for external.      |
| `TLS_CERT`                  | No       | Path to TLS certificate file. Omit to run plain HTTP.                      |
| `TLS_KEY`                   | No       | Path to TLS private key file. Omit to run plain HTTP.                      |
| `LINE_CHANNEL_SECRET`       | No       | LINE Messaging API channel secret. Required for LINE Bot.                  |
| `LINE_CHANNEL_ACCESS_TOKEN` | No       | LINE Messaging API access token. Required for LINE Bot.                    |
| `LINE_ALLOWED_USER_IDS`     | No       | Comma-separated LINE user IDs. Only these users can interact with the bot. |
| `LINE_ADMIN_USER_ID`        | No       | LINE user ID for admin notifications (monitoring scripts).                 |
| `SENTRY_DSN`                | No       | Sentry DSN for error tracking. Omit to disable.                            |

The database file and its parent directory are created automatically on first run.

## HTTPS Setup (mkcert)

HTTPS is optional but recommended, especially for PWA installation on mobile devices.

1. Install [mkcert](https://github.com/FiloSottile/mkcert):

   ```bash
   # macOS
   brew install mkcert

   # Linux (Debian/Ubuntu)
   sudo apt install libnss3-tools
   curl -JLO "https://dl.filippo.io/mkcert/latest?for=linux/amd64"
   chmod +x mkcert-v*-linux-amd64
   sudo mv mkcert-v*-linux-amd64 /usr/local/bin/mkcert
   ```

2. Install the local CA and generate certificates:

   ```bash
   mkcert -install
   mkdir -p certs
   mkcert -cert-file certs/cert.pem -key-file certs/key.pem localhost 127.0.0.1
   ```

   To access from other devices on your LAN, include the LAN IP:

   ```bash
   mkcert -cert-file certs/cert.pem -key-file certs/key.pem localhost 127.0.0.1 YOUR_LAN_IP
   ```

3. Update `.env`:

   ```
   TLS_CERT=./certs/cert.pem
   TLS_KEY=./certs/key.pem
   ```

4. Install the CA certificate on mobile devices:
   - The CA root is at `~/.local/share/mkcert/rootCA.pem`
   - **iOS**: AirDrop or email the file, install via Settings > General > VPN & Device Management, then enable in Settings > General > About > Certificate Trust Settings
   - **Android**: Copy to device, install via Settings > Security > Install from storage

## Running

```bash
npm start
```

The server starts on the configured port. If TLS is configured, it runs HTTPS; otherwise plain HTTP.

- HTTP: `http://localhost:3000` (default, recommended when using Cloudflare Tunnel)
- HTTPS: `https://localhost:3000` (only if TLS_CERT and TLS_KEY are set)

## Systemd Service (Optional)

For automatic startup on Linux, use the included systemd service template.

1. Edit the service file to match your system:

   ```bash
   # Copy the template
   sudo cp scripts/systemd/sparkle.service /etc/systemd/system/

   # Edit — replace YOUR_USER with your Linux username
   # and verify the Node.js path (run `which node` to find it)
   sudo nano /etc/systemd/system/sparkle.service
   ```

2. Enable and start:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable sparkle
   sudo systemctl start sparkle
   ```

3. Verify:

   ```bash
   sudo systemctl status sparkle
   journalctl -u sparkle -f    # Tail logs
   ```

## LINE Bot Setup (Optional)

The LINE Bot lets you capture ideas and manage tasks directly from LINE chat.

### 1. Create a LINE Channel

1. Go to the [LINE Developers Console](https://developers.line.biz/)
2. Create a new Provider (or use an existing one)
3. Create a new **Messaging API** channel
4. In the channel settings, note the **Channel secret** and issue a **Channel access token (long-lived)**

### 2. Configure Environment

Add to your `.env`:

```
LINE_CHANNEL_SECRET=your-channel-secret
LINE_CHANNEL_ACCESS_TOKEN=your-channel-access-token
```

### 3. Set the Webhook URL

The LINE webhook endpoint is `https://YOUR_DOMAIN/api/webhook/line`.

Since the webhook must be publicly accessible, you need one of:

- A public domain pointing to your server
- A Cloudflare Tunnel (see next section)
- A reverse proxy (nginx, Caddy, etc.)

In the LINE Developers Console:

1. Go to your channel's **Messaging API** tab
2. Set the **Webhook URL** to your public endpoint
3. Click **Verify** to test the connection
4. Enable **Use webhook**
5. Disable **Auto-reply messages** (under LINE Official Account Manager > Response settings)

### 4. Available Commands

**Create:**

| Command              | Description                            |
| -------------------- | -------------------------------------- |
| (plain text)         | Create a fleeting note                 |
| `!todo <text>`       | Create a todo                          |
| `!high <text>`       | Create a high-priority todo            |
| `!todo !high <text>` | Create a high-priority todo (combined) |
| `!tmp <text>`        | Create a scratch item                  |

Multi-line messages: first line becomes the title, remaining lines become content.

**Query:**

| Command           | Description                 |
| ----------------- | --------------------------- |
| `!fleeting`       | List fleeting notes         |
| `!developing`     | List developing notes       |
| `!permanent`      | List permanent notes        |
| `!scratch` / `!s` | List scratch items          |
| `!notes`          | List all non-archived notes |
| `!active`         | List active todos           |
| `!todos`          | List all non-archived todos |
| `!today`          | Today's focus               |
| `!find <keyword>` | Search                      |
| `!list <tag>`     | Filter by tag               |
| `!stats`          | Statistics                  |
| `?` / `help`      | Show help                   |

**Operate on results:** After a query, results are numbered. Use the number to operate on items:

| Command               | Description                         |
| --------------------- | ----------------------------------- |
| `!detail N`           | View item detail                    |
| `!develop N`          | Advance: fleeting → developing      |
| `!mature N`           | Advance: developing → permanent     |
| `!export N`           | Export permanent note to Obsidian   |
| `!done N`             | Mark todo as completed              |
| `!due N <date>`       | Set due date (e.g., `明天`, `3/15`) |
| `!tag N <tags>`       | Add tags                            |
| `!untag N <tags>`     | Remove tags                         |
| `!priority N <level>` | Set priority (high/medium/low/none) |
| `!track N [date]`     | Create tracking todo from note      |
| `!upgrade N`          | Convert scratch to fleeting note    |
| `!archive N`          | Archive item                        |
| `!delete N`           | Delete item                         |

## Cloudflare Tunnel (Optional)

A Cloudflare Tunnel exposes your Sparkle instance to the internet through Cloudflare's network. Access control is handled by **Cloudflare Access** (see next section), while the `/api/webhook/*` path is left open for LINE Bot.

An interactive setup script is included:

```bash
./scripts/setup-cloudflared.sh
```

This script will:

1. Install `cloudflared` if needed
2. Authenticate with Cloudflare
3. Create a named tunnel
4. Ask whether to use your own domain or a `cfargotunnel.com` address
5. Generate a config file that routes all traffic to the local Sparkle server via plain HTTP
6. Optionally install as a systemd service

The generated config connects cloudflared to the local Sparkle server over plain HTTP. Since both processes share localhost, TLS between them is unnecessary and adds overhead. If you need HTTPS for direct LAN access, see the comments in `scripts/cloudflared-config.yml.template` for how to enable it with mkcert.

Alternatively, set it up manually:

1. Install [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
2. Authenticate: `cloudflared tunnel login`
3. Create a tunnel: `cloudflared tunnel create sparkle`
4. Create `~/.cloudflared/config.yml` using `scripts/cloudflared-config.yml.template` as a reference
5. Route DNS: `cloudflared tunnel route dns sparkle sparkle.example.com`
6. Run: `cloudflared tunnel run sparkle`

> **Important**: After setting up the tunnel, you should configure Cloudflare Access to protect your Sparkle instance. See the next section.

## Cloudflare Access (Recommended with Tunnel)

If you expose Sparkle through a Cloudflare Tunnel, you should set up **Cloudflare Access** to require authentication before anyone can access the app. This replaces the need for a VPN while keeping your data secure.

Key points:

- Free for up to 50 users (no credit card required)
- Supports Email OTP, Google, GitHub, and other identity providers
- For fewer login prompts, use GitHub or Google login with a longer Access session duration (for example, `1 month`)
- LINE Bot webhook is configured to bypass authentication
- MCP HTTP server hostname (if configured) must **not** have CF Access — Claude.ai servers need direct access; OAuth provides its own authentication
- MCP stdio server and localhost access are not affected

For a detailed step-by-step setup guide (in Traditional Chinese), see **[docs/cloudflare-access-setup.md](cloudflare-access-setup.md)**.

## Obsidian Integration (Optional)

Sparkle can export permanent notes as Markdown files with YAML frontmatter directly into your Obsidian vault.

1. Open Sparkle in your browser
2. Go to **Settings**
3. Enable **Obsidian Export**
4. Set the **Vault Path** to your Obsidian vault directory on the server (e.g., `/home/user/obsidian-vault/sparkle`)
5. Save

Once configured, an export button appears on permanent notes. Exported files include YAML frontmatter with tags, aliases, and timestamps.

## WSL2 Notes (Optional)

If running Sparkle inside WSL2, we recommend using **mirrored networking mode** for simplicity.

### Mirrored Networking Mode

With mirrored mode, WSL2 shares the Windows host's network interfaces. This means:

- No port forwarding (`netsh portproxy`) required
- No IP changes after reboot
- Services bind directly on the host network

To enable, add to `%USERPROFILE%\.wslconfig`:

```ini
[wsl2]
networkingMode=mirrored
```

Then restart WSL: `wsl --shutdown`

### Hyper-V Firewall

In mirrored mode, WSL2 traffic is controlled by the **Hyper-V firewall** (not regular Windows Firewall). The default inbound action is Block. To allow external devices to connect, run one of the following in PowerShell as Administrator:

```powershell
# Option 1: Allow all inbound to WSL2
Set-NetFirewallHyperVVMSetting -Name '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -DefaultInboundAction Allow

# Option 2: Allow only port 3000
New-NetFirewallHyperVRule -Name "Sparkle" -DisplayName "Sparkle" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 3000
```

To verify current settings:

```powershell
Get-NetFirewallHyperVVMSetting -PolicyStore ActiveStore -Name '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}'
```

### iptables (Defense-in-Depth)

The included `sparkle.service` template configures iptables rules inside WSL2 as an additional layer. Adjust the allowed subnets in the service file to match your network configuration.

## MCP Server for Claude Code (Optional)

Sparkle includes an MCP (Model Context Protocol) server that lets Claude Code read, write, and manage notes.

### Build

```bash
cd mcp-server
npm install
npm run build
```

### Register with Claude Code

```bash
claude mcp add sparkle --transport stdio --scope user \
  --env SPARKLE_AUTH_TOKEN=your-auth-token \
  --env SPARKLE_API_URL=http://localhost:3000 \
  -- /path/to/node /path/to/sparkle/mcp-server/dist/index.js
```

Replace `/path/to/node` with the absolute path to your Node.js binary (`which node`) and adjust the other paths accordingly. If using HTTPS with self-signed certificates (mkcert), change the URL to `https://` and add `--env NODE_TLS_REJECT_UNAUTHORIZED=0`.

### Available Tools

| Tool                             | Description                                 |
| -------------------------------- | ------------------------------------------- |
| `sparkle_search`                 | Full-text search in Sparkle DB              |
| `sparkle_search_all`             | Search both Sparkle DB and Obsidian vault   |
| `sparkle_get_note`               | Read a single note                          |
| `sparkle_list_notes`             | List notes with filters                     |
| `sparkle_create_note`            | Create a new note or todo                   |
| `sparkle_update_note`            | Update an existing item                     |
| `sparkle_advance_note`           | Advance note maturity stage                 |
| `sparkle_pause_note`             | Pause a note (exclude from stale/attention) |
| `sparkle_resume_note`            | Resume a paused note                        |
| `sparkle_export_to_obsidian`     | Export a note to Obsidian                   |
| `sparkle_get_stats`              | Get statistics                              |
| `sparkle_list_tags`              | List all tags                               |
| `sparkle_list_categories`        | List categories                             |
| `sparkle_create_category`        | Create a category                           |
| `sparkle_update_category`        | Update a category                           |
| `sparkle_delete_category`        | Delete a category                           |
| `sparkle_reorder_categories`     | Reorder categories                          |
| `sparkle_list_unreviewed`        | Dashboard: unreviewed items                 |
| `sparkle_list_recent`            | Dashboard: recently active items            |
| `sparkle_list_attention`         | Dashboard: items needing attention          |
| `sparkle_list_stale`             | Dashboard: stale items                      |
| `sparkle_read_obsidian`          | Read vault file by Sparkle ID               |
| `sparkle_write_obsidian`         | Write vault file by Sparkle ID              |
| `sparkle_read_obsidian_by_path`  | Read vault file by path                     |
| `sparkle_write_obsidian_by_path` | Write vault file by path                    |
| `sparkle_search_obsidian`        | Search Obsidian vault                       |
| `sparkle_list_obsidian`          | List files in Obsidian vault                |
| `sparkle_guide`                  | Query Sparkle documentation                 |

### Test

```bash
cd mcp-server
npx @modelcontextprotocol/inspector node dist/index.js
```

## MCP HTTP Server for Claude.ai (Optional)

Sparkle can expose MCP tools to Claude.ai web chat via a remote HTTP transport with OAuth 2.0 authentication.

### Prerequisites

- Cloudflare Tunnel with a **separate hostname** for MCP (e.g., `sparkle-mcp.your-domain.com`)
- The MCP hostname must **not** be behind Cloudflare Access (Claude.ai servers need direct access)
- Use a single-level subdomain (e.g., `sparkle-mcp.domain.com`, not `mcp.sparkle.domain.com`) — free SSL only covers `*.domain.com`

### Setup

1. **Configure environment variables** in `.env`:

```bash
SPARKLE_AUTH_TOKEN=same-as-AUTH_TOKEN
MCP_HTTP_PORT=3001
MCP_HTTP_HOST=127.0.0.1
MCP_AUTH_PIN=your-secret-pin
MCP_ISSUER_URL=https://sparkle-mcp.your-domain.com
```

2. **Build the MCP server**:

```bash
cd mcp-server && npm install && npm run build
```

3. **Install the systemd service**:

```bash
sudo ./scripts/install-services.sh
# Or manually:
sudo cp scripts/systemd/sparkle-mcp-http.service /etc/systemd/system/
# Edit the service file to set correct paths, then:
sudo systemctl daemon-reload
sudo systemctl enable --now sparkle-mcp-http
```

4. **Add Cloudflare Tunnel route** in your tunnel config:

```yaml
ingress:
  - hostname: sparkle-mcp.your-domain.com
    service: http://localhost:3001
```

5. **Add DNS record**: CNAME `sparkle-mcp` → your tunnel ID

6. **Connect in Claude.ai**: Settings → Connectors → Add custom connector → `https://sparkle-mcp.your-domain.com/mcp`

When prompted, enter your MCP_AUTH_PIN in the authorization page.

### How it works

- OAuth 2.0 Authorization Code flow with PKCE
- PIN-gated authorization (brute-force protected, 5 attempts max)
- JWT access tokens signed with a key derived from MCP_AUTH_PIN
- Tokens survive service restarts (stateless verification, 1-year expiry)
- `sparkle-mcp-http.service` depends on `sparkle.service` (MCP calls Sparkle API on localhost)

## Updating

```bash
git pull
npm install
npm run build

# If using systemd:
sudo systemctl restart sparkle sparkle-mcp-http
```

If a new database migration is included, it runs automatically on server startup.

### Vault sync CLIs (v24+)

After deploying v24 (sparkle 1.4.4.0+), three operator CLIs ship with the server:

```bash
npm run vault:audit       # read-only inventory; flags items_vault rows
                          # missing vault_files reverse-lookup, lists .md
                          # files whose frontmatter sparkle_id v24 will backfill

npm run vault:probe       # PR 3 prerequisite: verify every items_vault.id
                          # resolves via vault_files reverse-lookup; non-zero
                          # exit if any miss

npm run vault:reconcile   # interactive crash-window orphan resolver:
                          # promote items_active → items_vault, delete .md,
                          # or skip per row. Also applies vault:audit's
                          # archive decisions via --apply-from=...
```

For migration v24-specific halt recovery (`migration_v24_halted_orphans` /
`migration_v24_halted_unparseable`), see
[Migration v24 runbook](migration-v24.md).

### Migration v24 systemd unit change

PR 2 introduces `process.exit(78)` on migration halt. Without the matching
systemd directives, `Restart=always` would loop the halt log. Apply once:

```bash
sudo bash scripts/migrate-systemd-unit.sh
sudo systemctl daemon-reload
systemctl cat sparkle.service | grep -E 'Restart|ExitStatus'
# Expect:
#   Restart=on-failure
#   RestartPreventExitStatus=78
#   SuccessExitStatus=78
```
