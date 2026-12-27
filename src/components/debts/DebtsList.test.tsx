import React from "react";
import { Text as RNText, TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { DebtRow } from "../../types";
import { DebtsList } from "./DebtsList";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const debt: DebtRow = {
  id: 1,
  person: "Bia",
  amount: 150,
  type: "lent",
  description: null,
  date: "01/12/2026",
  status: "pending",
  settled_date: null,
  due_date: null,
  paid_amount: 50,
};

it("mostra o que falta e o que já entrou; lápis edita e Receber registra", () => {
  const onEditDebt = jest.fn();
  const onSettleDebt = jest.fn();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <DebtsList
        pendingDebts={[debt]}
        settledDebts={[]}
        totalToReceive={100}
        totalToPay={0}
        isLoading={false}
        onOpenAddDebt={jest.fn()}
        onEditDebt={onEditDebt}
        onSettleDebt={onSettleDebt}
        onDeleteDebt={jest.fn()}
        today="27/12/2026"
      />,
    );
  });
  const texts = tree.root.findAllByType(RNText).map((node) => [node.props.children].flat().join(""));
  const press = (label: string) =>
    act(() => tree.root.findAllByType(TouchableOpacity).find((node) => node.props.accessibilityLabel === label)!.props.onPress());

  expect(texts.some((text) => /^Recebido .*50,00 de .*150,00$/.test(text))).toBe(true);
  // O total "A receber" e o valor da linha: os dois são o que falta.
  expect(texts.filter((text) => /100,00$/.test(text))).toHaveLength(2);

  press("Editar dívida de Bia");
  expect(onEditDebt).toHaveBeenCalledWith(debt);
  press("Receber de Bia");
  expect(onSettleDebt).toHaveBeenCalledWith(debt);
  act(() => tree.unmount());
});
