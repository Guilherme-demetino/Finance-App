// Um import por peso: importar da raiz do pacote leva as 18 variações da Inter (~6 MB) para a OTA.
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Inter_800ExtraBold } from "@expo-google-fonts/inter/800ExtraBold";
import { useFonts } from "expo-font";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, View } from "react-native";
import { initDatabase } from "../database/sqlite";
import { cleanOldExports } from "../services/backup/cleanExports";
import { tidyPhotos } from "../services/photos";
import {
  getAppLockStatus,
  LOCK_AFTER_BACKGROUND_MS,
  setAppLockStatus,
  useAppLockStatus,
} from "../services/appLock";
import {
  enableAppFont,
  loadPreferences,
  savePreferences,
  ThemeProvider,
  useTheme,
  type ThemePreferences,
} from "../theme";

/** Navegação com a barra de status e o fundo do sistema acompanhando o tema escolhido. */
function ThemedNavigation() {
  const { colors, isDark } = useTheme();
  const lockStatus = useAppLockStatus();

  // O fundo da janela aparece nas transições e atrás do teclado: acompanha o tema.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          animation: "fade",
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="security" options={{ headerShown: false }} />
        <Stack.Protected guard={lockStatus !== "locked"}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        {/* Toda rota aceita link (myapp://...): tela nova entra aqui, senão abre sem o PIN. */}
        <Stack.Protected guard={lockStatus === "unlocked"}>
          <Stack.Screen name="dashboard" options={{ headerShown: false }} />
          <Stack.Screen name="updates" options={{ headerShown: false }} />
          <Stack.Screen name="appearance" options={{ headerShown: false }} />
          <Stack.Screen name="reminders" options={{ headerShown: false }} />
          <Stack.Screen name="trash" options={{ headerShown: false }} />
          <Stack.Screen name="accounts" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  // Antes do tema carregar, o carregamento usa o escuro (o padrão do app).
  const { colors } = useTheme();
  const [preferences, setPreferences] = useState<ThemePreferences | null>(null);
  const router = useRouter();
  const backgroundedAtRef = useRef<number | null>(null);
  // Fonte do app (Inter). Se falhar, o app segue com a fonte do sistema em vez de travar.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  enableAppFont(fontsLoaded);

  useEffect(() => {
    // O Android pode recriar a tela sem encerrar o processo: a abertura sempre começa bloqueada.
    setAppLockStatus("locked");

    async function setup() {
      // Chama a função que cria as tabelas e espera ela terminar
      await initDatabase();
      // Antes das telas: a foto do perfil pode mudar de endereço aqui.
      await tidyPhotos();
      // As preferências de tema ficam no banco: lê já para o primeiro desenho sair certo.
      setPreferences(await loadPreferences());
    }

    setup();
  }, []);

  // Ao abrir e a cada volta (o app pode ficar dias aberto em segundo plano).
  useEffect(() => {
    cleanOldExports();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") cleanOldExports();
    });
    return () => subscription.remove();
  }, []);

  // Re-bloqueia o app (pede PIN/biometria de novo) quando ele volta do
  // background depois de 1 minuto ou mais fora. Sair por pouco tempo (ex:
  // escolher uma foto na galeria) não trava, mas deixar o app parado no
  // background não permite que alguém o abra já desbloqueado.
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextState) => {
        if (nextState === "background") {
          if (backgroundedAtRef.current === null) {
            backgroundedAtRef.current = Date.now();
          }
          return;
        }

        if (nextState !== "active") return;

        const leftAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (leftAt === null) return;
        if (Date.now() - leftAt < LOCK_AFTER_BACKGROUND_MS) return;

        // No onboarding o usuário pode sair pra consultar valores (ex: app
        // do banco) e voltar — não faz sentido travar e perder o progresso.
        // Não olha a rota aberta: um link pode trocá-la logo antes daqui.
        if (getAppLockStatus() !== "unlocked") return;

        setAppLockStatus("locked");
        router.replace("/security");
      },
    );

    return () => subscription.remove();
  }, [router]);

  // Enquanto o banco (e a fonte) não estiverem prontos, mostra um carregamento no fundo escuro
  if (!preferences || (!fontsLoaded && !fontError)) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  // Quando o banco estiver pronto, libera as telas normais
  return (
    <ThemeProvider initial={preferences} onChange={savePreferences}>
      <ThemedNavigation />
    </ThemeProvider>
  );
}
