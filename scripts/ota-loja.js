// Publica uma atualização OTA para a versão da Play Store (canal `production`).
// Uso: npm run ota:loja -- "o que mudou"
//
// Igual ao `npm run ota` (que publica para o APK, canal `preview`), mas monta a configuração do app como
// a da loja (APP_VARIANT=store): o mesmo pacote e sem o atualizador de APK. Funciona no PowerShell.
const { spawnSync } = require("child_process");

const message = process.argv.slice(2).join(" ").trim();
if (!message) {
  console.error('Uso: npm run ota:loja -- "o que mudou"');
  process.exit(1);
}

const isWindows = process.platform === "win32";
// No Windows o npx é um .cmd e só roda pelo shell: a mensagem vai entre aspas para não quebrar nos espaços.
const quoted = isWindows ? `"${message.replace(/"/g, '\\"')}"` : message;
const args = ["eas-cli", "update", "--channel", "production", "--environment", "production", "--platform", "android", "--message", quoted];

const result = spawnSync("npx", args, {
  stdio: "inherit",
  shell: isWindows,
  env: { ...process.env, APP_VARIANT: "store" },
});
process.exit(result.status ?? 1);
