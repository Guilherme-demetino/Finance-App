import { useState } from "react";
import { ACCENT_COLORS, CATEGORY_COLORS } from "../../constants/colors";
import { createAccount } from "../../database/accounts";
import { AppButton } from "../common/AppButton";
import { logError } from "../../utils/logger";
import { ColorPicker } from "./ColorPicker";
import { FormField } from "./FormField";
import { ModalFormCard } from "./ModalFormCard";

// Cores fixas (ficam salvas na conta): iguais em todos os temas.
const COLORS = [
  ACCENT_COLORS.accent,
  ACCENT_COLORS.income,
  ACCENT_COLORS.expense,
  CATEGORY_COLORS.categoryAmber,
  CATEGORY_COLORS.categoryIndigo,
  CATEGORY_COLORS.categoryPurple,
  CATEGORY_COLORS.categoryPink,
  CATEGORY_COLORS.categoryCyan,
  CATEGORY_COLORS.categoryNeutral,
];

interface AccountModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (accountName: string) => void;
}

/** Criar uma conta/carteira nova (nome + cor), a partir do seletor de contas de qualquer formulário. */
export function AccountModal({ visible, onClose, onSave }: AccountModalProps) {
  const [name, setName] = useState("");
  const [selectedColor, setSelectedColor] = useState(COLORS[0]);

  // Reseta o formulário quando o modal abre (durante a renderização, sem setState no effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName("");
      setSelectedColor(COLORS[0]);
    }
  }

  const handleSave = async () => {
    const safeName = name.trim();
    if (!safeName) return;

    try {
      await createAccount(safeName, selectedColor);
      onSave(safeName);
    } catch (error) {
      logError("Erro ao salvar conta:", error);
    }
  };

  return (
    <ModalFormCard visible={visible} onClose={onClose} title="Nova conta">
      <FormField
        label="Nome da conta"
        value={name}
        onChangeText={setName}
        placeholder="Ex: Carteira, Nubank, Poupança"
        style={{ marginBottom: 24 }}
      />
      <ColorPicker options={COLORS} selected={selectedColor} onSelect={setSelectedColor} />
      <AppButton label="Salvar conta" onPress={handleSave} />
    </ModalFormCard>
  );
}
