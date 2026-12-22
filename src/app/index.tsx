import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { CustomAlert } from "../components/common/CustomAlert";
import { getLegacyPin } from "../database/security";
import { getUser, upsertUserName } from "../database/users";
import { useIndexStyles } from "../styles/indexStyles";
import { hasPinConfigured } from "../utils/security";
import { logError } from "../utils/logger";
import { Text, TextInput, useTheme } from "../theme";

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const styles = useIndexStyles();
  const [name, setName] = useState("");
  const router = useRouter();

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = (title: string, message: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertVisible(true);
  };

  const checkIfUserExists = async (isCancelled: () => boolean) => {
    try {
      // Verifica se já existe um PIN salvo (SecureStore, ou um PIN
      // legado ainda não migrado no SQLite). Se sim, vai direto pedir a senha!
      // Se a leitura falhar, vai para a tela de PIN (que mostra o erro e tenta de novo), e não para o primeiro acesso.
      const hasPin = await hasPinConfigured().catch((error) => {
        logError("Erro ao verificar PIN:", error);
        return true;
      });
      if (isCancelled()) return;
      if (hasPin) {
        router.replace("/security");
        return;
      }
      const legacyPin = await getLegacyPin();
      if (isCancelled()) return;
      if (legacyPin) {
        router.replace("/security");
        return;
      }

      // Se não tem PIN, verifica se já tem nome salvo (liberamos o nome Guilherme agora!)
      const user = await getUser();
      if (isCancelled()) return;
      if (
        user &&
        user.name &&
        user.name.trim() !== "" &&
        user.name !== "Meu Finanças"
      ) {
        router.replace("/security");
      }
    } catch (error) {
      logError("Erro ao verificar usuário/PIN:", error);
    }
  };

  useEffect(() => {
    // Se a tela já saiu (ex.: o app travou e foi para o PIN), não navega de novo por cima.
    let cancelled = false;
    checkIfUserExists(() => cancelled);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- roda só na montagem
  }, []);

  const handleSaveName = async () => {
    if (name.trim() === "") {
      showAlert("Ops!", "Por favor, digite como gostaria de ser chamado.");
      return;
    }

    try {
      await upsertUserName(name.trim());
      showAlert("Sucesso!", `Bem-vindo(a), ${name}!`);
      router.replace("/security");
    } catch (error) {
      logError("Erro ao salvar o nome:", error);
      showAlert("Erro", "Ocorreu um problema ao salvar seu nome.");
    }
  };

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
