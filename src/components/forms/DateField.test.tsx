import React from "react";
import { TouchableOpacity } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { CalendarPicker } from "./CalendarPicker";
import { DateField } from "./DateField";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("./CalendarPicker", () => ({ CalendarPicker: () => null }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let tree: ReactTestRenderer;
const mount = (element: React.ReactElement) => act(() => void (tree = create(element)));
const button = (label: string) =>
  tree.root.findAllByType(TouchableOpacity).find((node) => node.props.accessibilityLabel === label);
afterEach(() => act(() => tree.unmount()));

it("abre o calendário na data atual, devolve DD/MM/AAAA e fecha", () => {
  const onChange = jest.fn();
  mount(<DateField label="Data" value="05/12/2026" onChange={onChange} />);
  expect(tree.root.findByType(CalendarPicker).props.visible).toBe(false);

  act(() => button("Data: 05/12/2026")!.props.onPress());
  const calendar = tree.root.findByType(CalendarPicker);
  expect(calendar.props.visible).toBe(true);
  expect(calendar.props.value).toEqual(new Date(2026, 11, 5));

  act(() => calendar.props.onSelect(new Date(2027, 0, 9)));
  expect(onChange).toHaveBeenCalledWith("09/01/2027");
  expect(tree.root.findByType(CalendarPicker).props.visible).toBe(false);
});

it("só a data opcional e preenchida pode ser removida", () => {
  const onChange = jest.fn();
  mount(<DateField label="Até quando? (opcional)" name="Prazo" optional value="05/12/2026" onChange={onChange} />);
  act(() => button("Remover prazo")!.props.onPress());
  expect(onChange).toHaveBeenCalledWith("");

  act(() => tree.update(<DateField label="Prazo" optional value="" onChange={onChange} />));
  expect(button("Remover prazo")).toBeUndefined();
  expect(button("Escolher prazo")).toBeDefined();

  act(() => tree.update(<DateField label="Data" value="05/12/2026" onChange={onChange} />));
  expect(button("Remover data")).toBeUndefined();
});
