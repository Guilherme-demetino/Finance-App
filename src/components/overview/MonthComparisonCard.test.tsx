import React from "react";
import { Text as RNText } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { ThemeProvider } from "../../theme";
import { MonthComparisonCard } from "./MonthComparisonCard";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("mostra as variações no formato do app: vírgula, uma casa e sem sinal repetido", () => {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <ThemeProvider initial={{ mode: "dark", highContrast: false, fontScale: 1 }}>
        <MonthComparisonCard
          isLoading={false}
          selectedMonth="Dezembro"
          comparison={{
            currentTotal: 1125,
            previousTotal: 1000,
            changePercent: 12.5,
            previousMonthLabel: "Novembro",
            hasPreviousData: true,
            categories: [
              { category: "Lazer", color: "red", current: 200, previous: 300, changePercent: -33.333 },
              { category: "Moradia", color: "blue", current: 925, previous: 700, changePercent: 50 },
            ],
          }}
        />
      </ThemeProvider>,
    );
  });
  const text = tree.root.findAllByType(RNText).map((node) => [node.props.children].flat(Infinity).join("")).join(" | ");
  act(() => tree.unmount());

  expect(text).toContain("12,5% a mais");
  expect(text).toContain("▼ 33,3%");
  expect(text).toContain("▲ 50%");
});
