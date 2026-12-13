// Release signatures: every bridge release carries SHA256SUMS.sig, an Ed25519 signature over its SHA256SUMS made
// offline by the maintainer (never by CI). Self-updates install nothing unless one of the keys in release-keys.txt,
// compiled into this binary, signed the checksums. SECURITY.md ("Updates") describes the design.
import { createHash, createPublicKey, verify, type KeyObject } from "node:crypto";
import bundled from "../release-keys.txt" with {type:"text"};

export interface ReleaseKey {id:string;key:KeyObject}
/** DER prefix of an Ed25519 SubjectPublicKeyInfo; the raw 32-byte key follows it. */
const SPKI_PREFIX=Buffer.from("302a300506032b6570032100","hex");

/** First 16 hex digits of SHA-256 over the raw public key. */
export function keyId(spki:Buffer):string {return createHash("sha256").update(spki.subarray(SPKI_PREFIX.length)).digest("hex").slice(0,16);}

/** Parse `ed25519 KEY_ID SPKI_BASE64` lines (comments and blank lines ignored); a line whose ID doesn't match its key is refused. */
export function parseKeys(text:string):ReleaseKey[] {
  const keys:ReleaseKey[]=[];
  for(const raw of text.split("\n")) {
    const line=raw.trim();if(!line||line.startsWith("#"))continue;
    const [algorithm,id,encoded,...rest]=line.split(/\s+/);
    if(algorithm!=="ed25519"||!id||!encoded||rest.length)throw new Error("Malformed release key line");
    const der=Buffer.from(encoded,"base64");
    if(der.length!==44||!der.subarray(0,SPKI_PREFIX.length).equals(SPKI_PREFIX))throw new Error("A release key is not an Ed25519 public key");
    if(keyId(der)!==id)throw new Error("A release key's ID doesn't match the key");
    keys.push({id,key:createPublicKey({key:der,format:"der",type:"spki"})});
  }
  return keys;
}

let compiled:ReleaseKey[]|undefined;
/** The keys this build trusts. Tests add their own only for a loopback release server (see `trustedKeys`). */
export function releaseKeys():ReleaseKey[] {return compiled??=parseKeys(bundled);}

/**
 * The keys a download from `base` must be signed with: the compiled ones, plus AGENT_REMOTE_RELEASE_KEYS
 * (same format, `;` between lines) only when `base` is an http server on loopback, i.e. a test's.
 */
export function trustedKeys(base:string,extra=process.env.AGENT_REMOTE_RELEASE_KEYS):ReleaseKey[] {
  const keys=releaseKeys();
  if(!extra)return keys;
  const url=new URL(base);
  if(url.protocol!=="http:"||!["127.0.0.1","localhost","[::1]"].includes(url.hostname))return keys;
  return [...keys,...parseKeys(extra.replaceAll(";","\n"))];
}

/**
 * Check SHA256SUMS against SHA256SUMS.sig: lines `ed25519 KEY_ID SIGNATURE_BASE64`. Passes when any line made by
 * a trusted key verifies (a release signed during a key rotation carries one line per key). Returns the key's ID.
 */
export function verifyChecksums(sums:Uint8Array,signature:string,keys:ReleaseKey[]):string {
  if(!keys.length)throw new Error("This bridge has no release keys; it can't verify updates");
  let seen=false;
  for(const raw of signature.split("\n")) {
    const line=raw.trim();if(!line||line.startsWith("#"))continue;
    const [algorithm,id,encoded]=line.split(/\s+/);
    if(algorithm!=="ed25519"||!id||!encoded)continue;
    const key=keys.find(k=>k.id===id);if(!key)continue;
    seen=true;
    const bytes=Buffer.from(encoded,"base64");
    if(bytes.length===64&&verify(null,sums,key.key,bytes))return id;
  }
  throw new Error(seen?"The release signature is invalid; nothing was installed":"The release isn't signed by a trusted key; nothing was installed");
}
