# Releasing and verifying the bridge

CI in this repository cannot publish an installable release. Every release is signed offline by the
maintainers, and the bridge, `install.sh` and the relay updater install nothing that isn't.

## How a release is made

1. A change reaches `main` through a pull request (main accepts nothing else: no direct pushes, no force
   pushes, no deletion). The daily *Bun runtime* job pushes a `bun-runtime/<version>` branch when Bun has a
   new release; the maintainers check that it changes only `.github/bun-version` and land it as a pull request.
2. *Bridge release* (`.github/workflows/server.yml`) tests it, builds the four kits and creates a **draft**
   release `server-vX.Y.Z` with the kits, `SHA256SUMS` and GitHub build provenance for each kit. A draft is
   not visible as the latest release, so nothing installs it.
3. On their own machine, the maintainers check the draft: its commit is on `main`; its `server/` and
   `protocol/` are exactly what they committed in their own repository; the release pipeline (`.github/`)
   didn't change without review; the assets are exactly the four kits and `SHA256SUMS`, which match; and each
   kit's provenance names `server.yml` at that commit on `refs/heads/main`, on a GitHub-hosted runner.
4. They sign `SHA256SUMS` with an Ed25519 key that is never stored on GitHub, upload `SHA256SUMS.sig` and
   publish the release. Published releases are immutable.
5. *Bridge release published* (`.github/workflows/release-published.yml`) checks the signature and builds the
   container image; the maintainers update `Formula/` through a pull request.

Actions used by the workflows are pinned to full commit SHAs.

## Keys and signature format

[`server/release-keys.txt`](server/release-keys.txt) lists the trusted public keys, one per line:
`ed25519 KEY_ID SPKI_BASE64`, where `KEY_ID` is the first 16 hex digits of SHA-256 over the raw 32-byte
key. `SHA256SUMS.sig` holds one line per signing key: `ed25519 KEY_ID SIGNATURE_BASE64`, a plain Ed25519
signature over the bytes of `SHA256SUMS`. A key rotation first releases a bridge that trusts the new key,
signed with the old one.

## Verify a download yourself

With OpenSSL 3 (`.github/scripts/verify-release.sh` does the same):

```sh
v=0.1.45; base=https://github.com/Crow-Tech-Pte-Ltd/agent-remote-bridge/releases/download/server-v$v
curl -fsSLO "$base/SHA256SUMS" -fsSLO "$base/SHA256SUMS.sig"
curl -fsSL https://raw.githubusercontent.com/Crow-Tech-Pte-Ltd/agent-remote-bridge/main/server/release-keys.txt -o release-keys.txt
.github/scripts/verify-release.sh release-keys.txt SHA256SUMS SHA256SUMS.sig   # prints the key ID
sha256sum --check --ignore-missing SHA256SUMS
```

`gh attestation verify KIT.zip -R Crow-Tech-Pte-Ltd/agent-remote-bridge` additionally shows which workflow
run built a kit.
