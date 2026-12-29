import { ConfirmModal } from "../common/ConfirmModal";

interface DeleteCategoryConfirmProps {
  /** Nome da categoria a excluir; null = fechado. */
  category: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirma a exclusão de uma categoria, na lista do Orçamento e no cartão de valor da meta. */
export function DeleteCategoryConfirm({ category, onCancel, onConfirm }: DeleteCategoryConfirmProps) {
  return (
    <ConfirmModal
      visible={category !== null}
      title="Excluir categoria"
      message={
        category !== null
          ? `Excluir a categoria "${category}"? As transações e metas já registradas com ela continuam existindo, só deixam de aparecer atreladas a essa categoria.`
          : ""
      }
      confirmLabel="Excluir"
      destructive
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
