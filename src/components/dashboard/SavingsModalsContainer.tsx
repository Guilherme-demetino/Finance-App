import { useState } from "react";

import { useSavingsContext } from "../../context/SavingsContext";
import { formatCurrencyInput } from "../../utils/currency";
import type { SavingsGoalRow } from "../../types";
import { ConfirmModal } from "../common/ConfirmModal";
import { SavingsDepositModal } from "../savings/SavingsDepositModal";
import { SavingsGoalModal } from "../savings/SavingsGoalModal";

/** Modais de criar/editar meta e de guardar/retirar dinheiro de uma meta. */
export function SavingsModalsContainer() {
  const {
    isSavingsModalOpen,
    setIsSavingsModalOpen,
    editingGoal,
    setEditingGoal,
    depositGoal,
    setDepositGoal,
    handleAddSavingsGoal,
    handleEditSavingsGoal,
    handleChangeSavings,
    handleDeleteSavingsGoal,
  } = useSavingsContext();

  const [goalToDelete, setGoalToDelete] = useState<SavingsGoalRow | null>(null);

  const closeGoalForm = () => {
    setIsSavingsModalOpen(false);
    setEditingGoal(null);
  };

  return (
    <>
      {/* Um formulário só: vazio para criar, preenchido (editingGoal) para editar. */}
      <SavingsGoalModal
        visible={isSavingsModalOpen || editingGoal !== null}
        goal={editingGoal}
        onClose={closeGoalForm}
        onDelete={() => setGoalToDelete(editingGoal)}
        formatCurrency={formatCurrencyInput}
        onSave={(data) => {
          closeGoalForm();
          if (editingGoal) handleEditSavingsGoal(editingGoal.id, data);
          else handleAddSavingsGoal(data);
        }}
      />

      <ConfirmModal
        visible={goalToDelete !== null}
        title="Excluir meta"
        message={
          goalToDelete ? `Excluir a meta "${goalToDelete.name}"? O valor guardado nela deixa de ser acompanhado pelo app.` : ""
        }
        confirmLabel="Excluir"
        destructive
        onCancel={() => setGoalToDelete(null)}
        onConfirm={() => {
          if (goalToDelete) void handleDeleteSavingsGoal(goalToDelete.id);
          setGoalToDelete(null);
          closeGoalForm();
        }}
      />

      <SavingsDepositModal
        goal={depositGoal}
        onClose={() => setDepositGoal(null)}
        formatCurrency={formatCurrencyInput}
        onConfirm={(goal, delta) => {
          setDepositGoal(null);
          handleChangeSavings(goal, delta);
        }}
      />
    </>
  );
}
