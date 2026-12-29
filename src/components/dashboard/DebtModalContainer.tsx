import { useDebtsContext } from "../../context/DebtsContext";
import { useToday } from "../../context/PeriodContext";
import { recentPeople } from "../../utils/debts";
import { DebtForm } from "../debts/DebtForm";
import { SettleDebtSheet } from "../debts/SettleDebtSheet";

export function DebtModalContainer() {
  const {
    pendingDebts,
    settledDebts,
    isDebtModalOpen,
    setIsDebtModalOpen,
    handleAddDebt,
    editingDebt,
    setEditingDebt,
    handleEditDebt,
    pendingSettleDebt,
    cancelSettleDebt,
    handleSettleDebt,
  } = useDebtsContext();
  const { currentDay, currentMonthNum, currentYearStr } = useToday();

  const close = () => {
    setIsDebtModalOpen(false);
    setEditingDebt(null);
  };

  return (
    <>
      {isDebtModalOpen || editingDebt ? (
        <DebtForm
          debt={editingDebt}
          people={recentPeople([...pendingDebts, ...settledDebts])}
          onClose={close}
          onSave={({ paidAmount, ...data }) => {
            close();
            if (editingDebt) {
              handleEditDebt(editingDebt.id, { ...data, paidAmount });
              return;
            }
            handleAddDebt({
              ...data,
              date: `${currentDay}/${currentMonthNum}/${currentYearStr}`,
            });
          }}
        />
      ) : null}

      {pendingSettleDebt ? (
        <SettleDebtSheet
          {...pendingSettleDebt}
          onClose={cancelSettleDebt}
          onConfirm={(amount) => {
            cancelSettleDebt();
            void handleSettleDebt(pendingSettleDebt.debt, pendingSettleDebt.account, amount);
          }}
        />
      ) : null}
    </>
  );
}
