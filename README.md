<p align="center"><img src="assets/logo.png" width="112" alt="AI Agent Remote logo"></p>

# AI Agent Remote bridge

The open-source host for **AI Agent Remote**, an iPhone/Android companion for
Herdr, the terminal workspace manager for coding agents (Orca, or plain terminals with no multiplexer, work too). The bridge runs on your computer and lets
the phone app browse workspaces, watch panes and coding agents, read agent
transcripts, and (with an explicit control lease) type into terminals. The phone
talks directly to your computer over TLS with a pinned certificate; there is no
hosted service.

The Android app is on [Google Play](https://play.google.com/store/apps/details?id=sg.crowtech.agentremote).
The iPhone and iPad app is in testing and not on the App Store yet.

The user docs are at [crow.sg/apps/ai-agent-remote/docs](https://crow.sg/apps/ai-agent-remote/docs/):
quickstart, install, pairing, the web console, reaching the bridge from anywhere, security,
the CLI reference and troubleshooting.

## Install

```sh
curl -fsSL https://crow.sg/apps/ai-agent-remote/install.sh | sh
```

The script picks the release kit for your Mac or Linux computer, checks it against the release's
`SHA256SUMS` and installs the `agent-remote` command into `~/.local/bin` (no sudo), plus
`herdr-remote`, its earlier name, which keeps working. crow.sg serves an exact
copy of [`install.sh`](install.sh) from this repository (the *Publish installer* workflow keeps it
in sync); the kits themselves come from this repository's GitHub Releases. Or use Homebrew:

```sh
brew tap crow-tech-pte-ltd/agent-remote-bridge https://github.com/Crow-Tech-Pte-Ltd/agent-remote-bridge
brew install agent-remote-bridge
```

or the container image (Linux x86-64/ARM64), handy for running a relay:

```sh
docker run -d --name agent-remote-relay -p 8788:8788 -v agent-remote-relay:/state \
  ghcr.io/crow-tech-pte-ltd/agent-remote-bridge relay serve --listen 0.0.0.0 --state /state
```

Kits for manual download are on the [releases page](https://github.com/Crow-Tech-Pte-Ltd/agent-remote-bridge/releases).
Then run `agent-remote up` (below). A local web console opens in your browser to change settings,
pair phones and manage the relay (`--no-console` turns it off).

## Updating

From 0.1.30 the bridge keeps itself up to date:
- It checks this repository's releases a few minutes after starting, then about every 6 hours.
- It installs a new release the way it was installed (install script, Homebrew or an unzipped kit in a folder you can write; never with sudo).
- It installs only releases signed by the maintainers (`SHA256SUMS.sig`, checked against the keys in [`server/release-keys.txt`](server/release-keys.txt) compiled into the bridge, from 0.1.45; see [RELEASING.md](RELEASING.md)).
- It restarts into it once no phone has been connected for 2 minutes. The process stays the same, so launchd, systemd or your terminal carry on, and phones reconnect by themselves.

To control it:
- `agent-remote update` installs the newest release now and restarts the running bridge.
- `agent-remote update --check` only reports.
- `agent-remote update --mode notify` only tells phones; `--mode off` stops checking.
- Phones with control access show the update, can start it, and can turn automatic updates off.

Bridges older than 0.1.30 need one manual update: run the install script again, or `brew upgrade agent-remote-bridge`.

This repository moved from `gremia-tech/agent-remote-bridge` (now archived) on 9 November 2026.
Bridges 0.1.30 to 0.1.32 check the old repository; it carries the same 0.1.33 as this one, so
they update once and then check here. If you tapped the old repository with Homebrew, switch
taps: `brew untap gremia-tech/agent-remote-bridge`, then tap this one as above.

## Quick start (same Wi-Fi)

Requires Herdr, OpenSSL and [Bun](https://bun.sh) 1.3.9+ (on Linux also `avahi-utils`
for discovery).

```sh
cd server
bun install --frozen-lockfile
bun src/cli.ts up
```

Open the app: your computer appears under **On this network**. Tap it, choose
**Show code on computer** and type the 6-digit code that pops up here.

To start it with the computer from now on, run `bun src/cli.ts service install` here, or
`agent-remote service install` with an installed bridge (see below).

No Herdr? `bun src/cli.ts up --backend plain` runs the bridge's own shells instead: folders
become workspaces (add more from the phone), and agents started in them (Claude Code,
Codex, OpenCode, Pi, Gemini, Qwen and others) are recognised. Only the backend you choose runs.

A single-file binary works the same way:
`bun build src/cli.ts --compile --outfile agent-remote`, then `./agent-remote up`.

## Start with the computer

```sh
agent-remote service install            # add serve options, e.g. --backend plain or --state DIR
agent-remote service status
agent-remote service uninstall
```

- **Linux:** a systemd user service, `agent-remote.service`. It starts at login, or at boot after `loginctl enable-linger`. Logs: `journalctl --user -u agent-remote`.
- **macOS:** a LaunchAgent, `sg.crowtech.agent-remote`, which starts at login. It logs to `service.log` in the state folder.
  - macOS doesn't let background services use Downloads, Desktop or Documents, so keep an unzipped kit elsewhere.
- **What it runs:** `agent-remote serve` with the options you give and your terminal's PATH, through a path that follows self-updates.
- **No state yet:** it first creates it as `up` does, so the computer is discoverable.
- **Running it again** changes the options.
- **An older `herdr-remote` service** is stopped and disabled.
- **A hand-written `agent-remote` service** is replaced. A copy stays in the state folder.
- **A bridge running in a terminal:** install refuses until you stop it.

`deploy/systemd/` and `deploy/launchd/` show what it writes, if you'd rather install one by hand.

## Away from your network

Behind NAT or a work firewall? Run `agent-remote relay serve` on a server both sides can reach
(behind HTTPS, e.g. Cloudflare Tunnel) and `agent-remote relay join relay.json` on the computer;
the bridge dials out and the phone still pins the computer's own certificate. See
[`server/README.md`](server/README.md#away-from-your-network-reverse-relay).

## More

- [`server/README.md`](server/README.md): security model, pairing (QR or nearby code),
  devices and revocation, limits, tests. It mentions Docker/WireGuard/Orca deployment
  guides that are not part of this repository yet.
- [`protocol/v1.md`](protocol/v1.md): the REST/WebSocket contract the apps use.

## Licence

Apache-2.0 (see `LICENSE`). Bundled third-party code keeps its own licence; see
`server/THIRD_PARTY_NOTICES.md` and `server/licenses/`. The mobile apps are
distributed separately.

## Releases

Every push to `main` that changes the bridge runs the tests and builds a draft release with
ready-to-run kits for macOS (Apple silicon and Intel) and Linux (x86-64 and ARM64):
`.github/workflows/server.yml`, packaging in `server/scripts/package-release.sh`. The maintainers
check, sign and publish it offline; nothing installs an unsigned release. [RELEASING.md](RELEASING.md)
describes the process and how to verify a download yourself.
