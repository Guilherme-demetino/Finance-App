import { useState } from "react";

import { useSavingsContext } from "../../context/SavingsContext";
import type { SavingsGoalRow } from "../../types";
import { hasTarget } from "../../utils/savings/savings";
import { ConfirmModal } from "../common/ConfirmModal";
import { SavingsDepositModal } from "../savings/SavingsDepositModal";
import { SavingsGoalForm } from "../savings/SavingsGoalForm";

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

  const deleteNoun = goalToDelete && !hasTarget(goalToDelete) ? "caixinha" : "meta";

  const closeGoalForm = () => {
    setIsSavingsModalOpen(false);
    setEditingGoal(null);
  };

  return (
    <>
      {/* Um formulário só: vazio para criar, preenchido (editingGoal) para editar. */}
      {isSavingsModalOpen || editingGoal !== null ? (
        <SavingsGoalForm
          key={editingGoal?.id ?? "nova"}
          goal={editingGoal}
          onClose={closeGoalForm}
          onDelete={() => setGoalToDelete(editingGoal)}
          onSave={(data) => {
            closeGoalForm();
            if (editingGoal) handleEditSavingsGoal(editingGoal.id, data);
            else handleAddSavingsGoal(data);
          }}
        />
      ) : null}

      <ConfirmModal
        visible={goalToDelete !== null}
        title={`Excluir ${deleteNoun}`}
        message={
          goalToDelete ? `Excluir a ${deleteNoun} "${goalToDelete.name}"? O valor guardado nela deixa de ser acompanhado pelo app.` : ""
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
        onConfirm={(goal, delta) => {
          setDepositGoal(null);
          handleChangeSavings(goal, delta);
        }}
      />
    </>
  );
}
