import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";

function getSecret() {
  const secret =
    process.env.AI_KEYS_ENCRYPTION_SECRET ||
    process.env.APP_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "";

  if (!secret || secret.length < 16) {
    throw new Error(
      "Missing AI_KEYS_ENCRYPTION_SECRET. Add a strong secret to .env before saving API keys."
    );
  }

  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecret(plainText: string) {
  const iv = crypto.randomBytes(12);
  const key = getSecret();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);

  const tag = cipher.getAuthTag();

  return [
    iv.toString("base64"),
    tag.toString("base64"),
    encrypted.toString("base64"),
  ].join(".");
}

export function decryptSecret(payload: string) {
  const [ivRaw, tagRaw, encryptedRaw] = String(payload || "").split(".");

  if (!ivRaw || !tagRaw || !encryptedRaw) {
    throw new Error("Invalid encrypted secret payload");
  }

  const key = getSecret();
  const iv = Buffer.from(ivRaw, "base64");
  const tag = Buffer.from(tagRaw, "base64");
  const encrypted = Buffer.from(encryptedRaw, "base64");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}

export function maskApiKey(value: string) {
  const key = String(value || "").trim();

  if (!key) return "";
  if (key.length <= 12) return "********";

  return `${key.slice(0, 7)}...${key.slice(-5)}`;
}