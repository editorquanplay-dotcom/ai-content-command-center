const fs = require("fs");
const path = require("path");

const envPath = path.join(process.cwd(), ".env");
const examplePath = path.join(process.cwd(), ".env.example");

function readEnv(file) {
  if (!fs.existsSync(file)) return {};
  const text = fs.readFileSync(file, "utf8");
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

const env = readEnv(envPath);
const example = readEnv(examplePath);
const required = ["DATABASE_URL", "CONTENT_SHEET_ID"];
const optionalButRecommended = ["NEXTAUTH_SECRET", "NEXTAUTH_URL", "CONTENT_CALENDAR_GID", "AI_KEYS_ENCRYPTION_SECRET"];

console.log("Runtime env audit");
console.log("Project:", process.cwd());
console.log(".env exists:", fs.existsSync(envPath));

let hasError = false;
for (const key of required) {
  if (!env[key]) {
    console.log(`MISSING  ${key}`);
    hasError = true;
  } else {
    console.log(`OK       ${key}`);
  }
}

for (const key of optionalButRecommended) {
  if (!env[key]) console.log(`WARN     ${key}`);
  else console.log(`OK       ${key}`);
}

if (hasError) {
  console.log("\nSuggested values from .env.example:");
  for (const key of required) {
    if (!env[key] && example[key]) console.log(`${key}="${example[key]}"`);
  }
  process.exitCode = 1;
} else {
  console.log("\nOK: runtime env has required values.");
}
