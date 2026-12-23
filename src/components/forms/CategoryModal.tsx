import { useState } from "react";
import { ACCENT_COLORS, CATEGORY_COLORS } from "../../constants/colors";
import { createCategory } from "../../database/categories";
import { AppButton } from "../common/AppButton";
import { logError } from "../../utils/logger";
import { TypeTabs } from "./ChoiceTabs";
import { ColorPicker } from "./ColorPicker";
import { FormField } from "./FormField";
import { ModalFormCard } from "./ModalFormCard";

// Cores disponíveis para as categorias
// Cores fixas (ficam salvas na categoria): iguais em todos os temas.
const COLORS = [
  ACCENT_COLORS.expense,
  CATEGORY_COLORS.categoryOrange,
  CATEGORY_COLORS.categoryAmber,
  ACCENT_COLORS.income,
  ACCENT_COLORS.accent,
  CATEGORY_COLORS.categoryIndigo,
  CATEGORY_COLORS.categoryPurple,
  CATEGORY_COLORS.categoryPink,
  CATEGORY_COLORS.categoryNeutral,
];

interface CategoryModalProps {
  visible: boolean;
  onClose: () => void;
  transactionType: "income" | "expense";
  onSave: (categoryName: string, type: "income" | "expense") => void;
  /** Quando true, esconde o alternador Receita/Despesa e trava no `transactionType` recebido. */
  lockType?: boolean;
}

export function CategoryModal({
  visible,
  onClose,
  transactionType,
  onSave,
  lockType = false,
}: CategoryModalProps) {
  const [categoryName, setCategoryName] = useState("");
  const [selectedColor, setSelectedColor] = useState(COLORS[0]);
  const [selectedType, setSelectedType] = useState<"income" | "expense">(
    transactionType,
  );

  // Reseta o formulário quando o modal abre (durante a renderização, sem setState no effect).
  const openKey = visible ? transactionType : null;
  const [prevOpenKey, setPrevOpenKey] = useState<typeof openKey>(null);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (openKey) {
      setSelectedType(openKey);
      setCategoryName("");
      setSelectedColor(COLORS[0]);
    }
  }

  const handleSave = async () => {
    const safeName = String(categoryName || "").trim();
    if (!safeName) return;

    const safeType =
      String(selectedType || "expense") === "income" ? "income" : "expense";

    try {
      await createCategory(safeName, selectedColor, safeType);

      // Repassa os dados corretos para o modal pai
      onSave(safeName, safeType);
    } catch (error) {
      logError("Erro ao salvar categoria:", error);
    }
  };

  return (
    <ModalFormCard visible={visible} onClose={onClose} title="Nova categoria">
      {!lockType && <TypeTabs value={selectedType} onSelect={setSelectedType} />}
      <FormField
        label="Nome da categoria"
        value={categoryName}
        onChangeText={setCategoryName}
        placeholder="Ex: Assinaturas"
        style={{ marginBottom: 24 }}
      />
      <ColorPicker options={COLORS} selected={selectedColor} onSelect={setSelectedColor} />
      <AppButton label="Salvar categoria" onPress={handleSave} />
    </ModalFormCard>
  );
}
