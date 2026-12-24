// node eval/vault.test.js — saved-key encryption round trip.
const assert = require("node:assert");
const Vault = require("../vault.js");

(async () => {
  const secret = "sk-test-1234567890abcdef";
  const sealed = await Vault.seal(secret, "correct horse", "gemini");
  assert.ok(!JSON.stringify(sealed).includes(secret));
  assert.strictEqual(await Vault.open(sealed, "correct horse"), secret);
  await assert.rejects(Vault.open(sealed, "wrong horse!"), /Wrong passphrase/);
  await assert.rejects(Vault.open({ ...sealed, provider: "claude" }, "correct horse"), /Wrong passphrase/);
  await assert.rejects(Vault.seal(secret, "short", "gemini"), /at least 8/);
  const again = await Vault.seal(secret, "correct horse", "gemini");
  assert.notStrictEqual(again.salt, sealed.salt);
  assert.notStrictEqual(again.iv, sealed.iv);
  console.log("all passed");
})();
