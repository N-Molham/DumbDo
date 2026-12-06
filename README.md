# DumbDo

A stupidly simple todo list application that just works. No complex database, no unnecessary features - just todos.

![image](https://github.com/user-attachments/assets/a7857b13-db10-430f-af20-aedbf0d26023)


## Features

- ✨ Clean, minimal interface
- 🌓 Dark/Light mode with system preference detection
- 💾 File-based storage - todos persist between sessions
- 📱 Fully responsive design
- 🚀 Fast and lightweight
- 🔒 PIN protection (4-10 digits if enabled)
- 🌐 PWA Support
- ↩️ Undo — toolbar button or `Ctrl/Cmd+Z`, 50 steps, covers add, complete, edit, delete, clear, reorder and list changes
- 🔎 Fuzzy restore — typing a task fuzzy-matches completed tasks in the current list; picking one restores it instead of creating a duplicate
- 👆 Touch drag-reorder — long-press a task, then drag

## Undo

Every change to the todo data is snapshotted before it is applied (add, complete/uncomplete, edit text, delete, clear completed, drag reorder, list add/rename/delete). The undo button in the form row restores the previous snapshot; `Ctrl/Cmd+Z` does the same on desktop.

- 50 steps deep, one tap = one change
- In-memory only: reloading the page clears the stack
- No redo

Note: the stack is per browser session. Undo restores the data snapshot and immediately saves it, so it also reverts the change on every other device.

## SSO / reverse-proxy auto-login

If an SSO gateway fronts the app, it can pass the PIN in a header so authenticated users skip the PIN screen:

```yaml
environment:
  - DUMBDO_PIN=1234
  - DUMBDO_AUTH_HEADER=X-Dumbdo-Pin   # default
```

Configure the proxy to set that header to the PIN value on every request to the app. When the header matches `DUMBDO_PIN`, the request counts as authenticated (cookie, `X-Pin` header and the proxy header are accepted; the cookie wins if both are present).

- The proxy must **overwrite** the header, not append, and should strip any client-supplied copy.
- Direct/LAN access is unaffected: no header there means the normal PIN prompt.
- Only the PIN value itself grants access, so a spoofed header needs the PIN anyway.

## Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| PORT | The port number the server will listen on | 3000 | No |
| DUMBDO_PIN | PIN protection for accessing todos (4-10 digits) | - | No |
| DUMBDO_AUTH_HEADER | Request header a reverse proxy can use to pass the PIN (SSO auto-login) | X-Dumbdo-Pin | No |
| SINGLE_LIST | Show a single List of ToDos (without the selector) | false | No |

## Quick Start

### Running Locally

1. Clone the repository
```bash
git clone https://github.com/N-Molham/DumbDo.git
cd DumbDo
```

2. Build and run the Go server (no external dependencies)
```bash
go build -o dumbdo .
DUMBDO_PIN=1234 ./dumbdo
```

3. Open http://localhost:3000 in your browser

### Using Docker

1. Build and run from this repo (recommended for a self-hosted checkout —
   rebuilds pick up local changes, no registry needed)
```bash
docker compose up -d --build
```

If the repo is mounted at `/dumbdo` on the host, point the stack there:
```bash
cd /dumbdo
docker compose up -d --build
```

2. Run the published image instead (built by the GitHub workflow)
```bash
docker compose -f docker-compose.ghcr.yml up -d
```

3. Plain docker
```bash
# local build
docker build -t dumbdo .
docker run -p 3000:3000 -v $(pwd)/data:/app/data dumbdo

# published image
docker pull ghcr.io/n-molham/dumbdo:latest
docker run -p 3000:3000 -v $(pwd)/data:/app/data ghcr.io/n-molham/dumbdo:latest
```

3. Docker Compose
```yaml
services:
  dumbdo:
    # local source build (default in docker-compose.yml)
    build:
      context: .
    image: dumbdo:local
    container_name: dumbdo
    restart: unless-stopped
    ports:
      - ${DUMBDO_PORT:-3000}:3000
    volumes:
      - ${DUMBDO_DATA_PATH:-./data}:/app/data
    environment:
      - DUMBDO_PIN=${DUMBDO_PIN-}
      - DUMBDO_SITE_TITLE=DumbDo
      # (Optional) Restrict origins - ex: https://subdomain.domain.tld,https://auth.proxy.tld,http://internalip:port' (default is '*')
      # - ALLOWED_ORIGINS=http://localhost:3000
      # - NODE_ENV=development # default production (development allows all origins)
```

To run the GHCR image instead, use `docker-compose.ghcr.yml` (same service, `image:` only, no `build:`). The GitHub workflow stays available for publishing: trigger it manually from the Actions tab when you want a registry image.
## Storage

Todos are stored in a JSON file at `app/data/todos.json`. The file is automatically created when you first run the application. 

To backup your todos, simply copy the `data` directory. To restore, place your backup `todos.json` in the `data` directory.

## Development

The application follows the "Dumb" design system principles:

- No complex storage
- Single purpose, done well
- "It just works"

### Project Structure

```
dumbdo/
├── main.go           # Go server (single file, stdlib only)
├── go.mod            # Go module (zero dependencies)
├── public/           # Frontend (PWA: HTML, CSS, JS, icons)
│   └── assets/       # Styles, favicon, generated logo PNGs
├── scripts/          # Logo regeneration helper + Docker entrypoint
├── data/             # Todo storage directory (volume)
│   └── todos.json
├── Dockerfile        # ~15MB final image
└── package.json      # Only for regenerating logo PNGs (sharp)
```

## Support the Project

<a href="https://www.buymeacoffee.com/dumbware" target="_blank">
  <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60">
</a>

## Contributing

This is meant to be a simple application. If you're writing complex code to solve a simple problem, you're probably doing it wrong. Keep it dumb, keep it simple. 
