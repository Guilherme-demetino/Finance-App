// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    // Scripts de apoio (ex.: gerar tipos das rotas) rodam no Node, não no app:
    // __dirname, require e process existem lá.
    files: ["scripts/**/*.js"],
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        __dirname: "readonly",
        __filename: "readonly",
        require: "readonly",
        module: "writable",
        exports: "writable",
        process: "readonly",
        console: "readonly",
      },
    },
  },
  {
    rules: {
      // O padrão "buscar dados ao montar" é usado deliberadamente em
      // várias telas/hooks do app (fetch de transações, usuário, PIN).
      // A regra do compiler experimental do React marca isso como erro;
      // mantemos como aviso em vez de travar o CI por um padrão válido.
      "react-hooks/set-state-in-effect": "warn",
      // `sharedValue.value = x` é a forma oficial do Reanimated de
      // atualizar um SharedValue (ex: nos onScroll dos ScrollViews
      // animados). A regra do compiler não reconhece esse padrão e
      // marca como erro; mantemos como aviso pelo mesmo motivo acima.
      "react-hooks/immutability": "warn",
    },
  },
]);
