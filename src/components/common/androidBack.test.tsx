import React from "react";
import { Modal } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { ThemeProvider } from "../../theme";
import { LandscapePanoramaModal } from "../overview/LandscapePanoramaModal";
import { EditNameModal } from "../profile/EditNameModal";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Aperta o botão voltar do Android: o Modal avisa por onRequestClose. */
function pressBack(element: React.ReactElement) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<ThemeProvider initial={{ mode: "dark", highContrast: false, fontScale: 1 }}>{element}</ThemeProvider>);
  });
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  act(() => tree.unmount());
}

describe("botão voltar do Android", () => {
  it("fecha a janela de editar o nome sem salvar", () => {
    const onClose = jest.fn();
    const onSave = jest.fn();
    pressBack(<EditNameModal visible onClose={onClose} newName="Ana" setNewName={() => {}} onSave={onSave} />);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("fecha o panorama do ano", () => {
    const onClose = jest.fn();
    pressBack(<LandscapePanoramaModal visible selectedYear="2026" monthsData={[]} onClose={onClose} />);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
