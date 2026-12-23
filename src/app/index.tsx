import { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { CustomAlert } from "../components/common/CustomAlert";
import { getLegacyPin } from "../database/security";
import { getUser, upsertUserName } from "../database/users";
import { useReplaceRoute } from "../hooks/useReplaceRoute";
import { useIndexStyles } from "../styles/indexStyles";
import { hasPinConfigured } from "../utils/security";
import { logError } from "../utils/logger";
import { Text, TextInput, useTheme } from "../theme";

/** Sem PIN e sem nome salvos. Na dúvida (falha ao ler) não é: a tela de PIN mostra o erro e deixa tentar de novo. */
async function checkFirstAccess(): Promise<boolean> {
  try {
    // PIN no SecureStore, ou um legado ainda não migrado no SQLite.
    if ((await hasPinConfigured()) || (await getLegacyPin())) return false;

    // Se não tem PIN, verifica se já tem nome salvo (liberamos o nome Guilherme agora!)
    const name = (await getUser())?.name?.trim();
    return !name || name === "Meu Finanças";
  } catch (error) {
    logError("Erro ao verificar usuário/PIN:", error);
    return false;
  }
}

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const styles = useIndexStyles();
  const [name, setName] = useState("");
  const replaceRoute = useReplaceRoute();
  // Só mostra o cadastro do nome depois de confirmar que é mesmo o primeiro acesso.
  const [isFirstAccess, setIsFirstAccess] = useState(false);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  useEffect(() => {
    // Se a tela já saiu (ex.: o app travou e foi para o PIN), não navega de novo por cima.
    let cancelled = false;
    checkFirstAccess().then((firstAccess) => {
      if (cancelled) return;
      if (firstAccess) setIsFirstAccess(true);
      else replaceRoute("/security");
    });
    return () => {
      cancelled = true;
    };
  }, [replaceRoute]);

  const handleSaveName = async () => {
    if (name.trim() === "") {
      showAlert("Ops!", "Por favor, digite como gostaria de ser chamado.");
      return;
    }

    try {
      await upsertUserName(name.trim());
      showAlert("Sucesso!", `Bem-vindo(a), ${name}!`);
      replaceRoute("/security");
    } catch (error) {
      logError("Erro ao salvar o nome:", error);
      showAlert("Erro", "Ocorreu um problema ao salvar seu nome.");
    }
  };

  if (!isFirstAccess) return <View style={styles.container} />;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Bem-vindo ao seu dashboard financeiro</Text>
      <Text style={styles.subtitle}>Como devemos te chamar?</Text>

      <TextInput
        style={styles.input}
        placeholder="Digite seu nome"
        placeholderTextColor={colors.textMuted}
        value={name}
        onChangeText={setName}
        autoCorrect={false}
      />

      <TouchableOpacity style={styles.button} onPress={handleSaveName}>
        <Text style={styles.buttonText}>Começar</Text>
      </TouchableOpacity>

      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />
    </View>
  );
}
