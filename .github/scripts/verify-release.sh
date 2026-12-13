#!/usr/bin/env bash
# Check a release's SHA256SUMS.sig: verify-release.sh KEYS SHA256SUMS SHA256SUMS.sig
# KEYS has lines "ed25519 KEY_ID SPKI_BASE64" (server/release-keys.txt); the signature file has lines
# "ed25519 KEY_ID SIGNATURE_BASE64". Exits 0 and prints the key ID when a trusted key's line verifies.
set -euo pipefail
keys=$1 sums=$2 sigs=$3
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
while read -r alg kid key; do
  [[ $alg == ed25519 ]] || continue
  printf -- '-----BEGIN PUBLIC KEY-----\n%s\n-----END PUBLIC KEY-----\n' "$key" > "$work/key.pem"
  while read -r salg sid sig; do
    [[ $salg == ed25519 && $sid == "$kid" ]] || continue
    printf '%s' "$sig" | base64 -d > "$work/sig.bin" 2>/dev/null || continue
    [[ $(wc -c < "$work/sig.bin") -eq 64 ]] || continue
    if openssl pkeyutl -verify -pubin -inkey "$work/key.pem" -rawin -in "$sums" -sigfile "$work/sig.bin" >/dev/null 2>&1; then
      echo "$kid"; exit 0
    fi
  done < "$sigs"
done < <(grep -v '^[[:space:]]*#' "$keys")
echo "$sums is not signed by a key in $keys" >&2
exit 1
