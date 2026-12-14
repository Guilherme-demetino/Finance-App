// Estende o app.json (que chega aqui como `config`) sem alterar nenhum campo dele.
//
// Embute as últimas novidades do changelog em `extra.releaseNotes`. O
// EAS Update guarda a configuração do app no manifesto de cada atualização
// publicada, então o aparelho consegue ler "o que mudou" de uma atualização
// nova antes de baixá-la (tela "Atualizações"). Lido na hora do `eas update`,
// a partir do changelog.json da pasta de trabalho.
//
// Duas versões do app saem deste mesmo código:
// - APK (padrão, perfil `preview`): pacote com.guilhermedemetino.myapp, instalado por fora da loja,
//   com a atualização por APK na tela "Atualizações".
// - Play Store (`APP_VARIANT=store`, perfil `production`): pacote com.guilhermedemetino.finance,
//   SEM a permissão de instalar pacotes e sem o atualizador de APK (a política da Play Store proíbe o
//   app se atualizar por fora dela). Atualiza pela loja e por OTA no canal `production`.
const changelog = require("./src/constants/changelog.json");

// Quantas novidades viajam no manifesto: cobre quem ficou várias atualizações sem abrir o app (a tela "Atualizações"
// mostra todas de uma vez antes de baixar).
const RELEASE_NOTES_IN_MANIFEST = 15;

const PLAY_STORE_PACKAGE = "com.guilhermedemetino.finance";
const INSTALL_PACKAGES = "android.permission.REQUEST_INSTALL_PACKAGES";

module.exports = ({ config }) => {
  const isStore = process.env.APP_VARIANT === "store";
  const android = { ...config.android };

  if (isStore) {
    android.package = PLAY_STORE_PACKAGE;
    android.permissions = (android.permissions ?? []).filter((permission) => !permission.includes("REQUEST_INSTALL_PACKAGES"));
    // Garante que nenhuma biblioteca devolva a permissão ao manifesto final.
    android.blockedPermissions = [...(android.blockedPermissions ?? []), INSTALL_PACKAGES];
  }

  return {
    ...config,
    android,
    extra: {
      ...config.extra,
      releaseNotes: changelog.slice(-RELEASE_NOTES_IN_MANIFEST),
      // Lido pelo app (utils/updates/distribution.ts): "play" esconde a atualização por APK.
      distribution: isStore ? "play" : "apk",
    },
  };
};
