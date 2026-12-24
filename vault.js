// Encrypts a saved API key with a passphrase: PBKDF2-SHA256, then AES-GCM. The passphrase is never stored.
(function (root) {
const ITERATIONS = 600000, MIN = 8;
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const text = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const utf8 = (s) => new TextEncoder().encode(s);

async function derive(passphrase, salt, use) {
  const base = await crypto.subtle.importKey("raw", utf8(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    base, { name: "AES-GCM", length: 256 }, false, [use]);
}

// The provider is authenticated with the data, so an edited record cannot send the key elsewhere.
async function seal(apiKey, passphrase, provider) {
  if (passphrase.length < MIN) throw new Error(`Use a passphrase of at least ${MIN} characters.`);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: utf8(provider) },
    await derive(passphrase, salt, "encrypt"), utf8(apiKey));
  return { v: 1, provider, salt: text(salt), iv: text(iv), data: text(data) };
}

async function open(sealed, passphrase) {
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(sealed.iv), additionalData: utf8(sealed.provider) },
      await derive(passphrase, bytes(sealed.salt), "decrypt"), bytes(sealed.data));
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error("Wrong passphrase, or the saved key is damaged. Try again, or press Forget key.");
  }
}

const Vault = { seal, open, MIN, available: () => !!root.crypto?.subtle };
if (typeof module === "object") module.exports = Vault; // bun bundles this file as CommonJS, so set the global too
if (typeof window === "object") window.Vault = Vault;
})(typeof window === "object" ? window : globalThis);
