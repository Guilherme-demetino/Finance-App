import { useDebtsContext } from "../../context/DebtsContext";
import { useToday } from "../../context/PeriodContext";
import { formatCurrencyInput } from "../../utils/currency";
import { DebtModal } from "../debts/DebtModal";
import { SettleDebtSheet } from "../debts/SettleDebtSheet";

export function DebtModalContainer() {
  const {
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
      <DebtModal
        visible={isDebtModalOpen || editingDebt !== null}
        debt={editingDebt}
        onClose={close}
        formatCurrency={formatCurrencyInput}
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
