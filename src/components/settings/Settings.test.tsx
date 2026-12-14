import React from "react";
import { Switch, Text as RNText, TouchableOpacity, View } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { SettingsRow, SettingsSection, SettingsSwitch } from "./Settings";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: ReactTestRenderer[] = [];
function mount(element: React.ReactElement) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(element);
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => act(() => mounted.splice(0).forEach((tree) => tree.unmount())));

const texts = (tree: ReactTestRenderer) =>
  tree.root.findAllByType(RNText).map((node) => [node.props.children].flat(Infinity).join(""));

describe("SettingsSection", () => {
  it("põe uma divisória fina só entre as linhas, ignorando as que não aparecem", () => {
    const show = false;
    const tree = mount(
      <SettingsSection title="Tema" footer="Explicação">
        <SettingsRow title="Escuro" />
        {show && <SettingsRow title="Escondida" />}
        <SettingsRow title="Claro" />
        <SettingsRow title="Automático" />
      </SettingsSection>,
    );
    const dividers = tree.root.findAll(
      (node) => node.type === View && (node.props.style as { height?: number } | undefined)?.height === 1,
    );
    expect(dividers).toHaveLength(2);
    expect(texts(tree)).toEqual(["Tema", "Escuro", "Claro", "Automático", "Explicação"]);
  });
});

describe("SettingsRow", () => {
  it("opção de escolha única se anuncia como rádio, com o estado", () => {
    const onPress = jest.fn();
    const tree = mount(<SettingsRow title="Claro" subtitle="Fundo claro" selected onPress={onPress} />);
    const row = tree.root.findByType(TouchableOpacity);
    expect(row.props.accessibilityRole).toBe("radio");
    expect(row.props.accessibilityState).toMatchObject({ selected: true });
    act(() => row.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(texts(tree)).toEqual(["Claro", "Fundo claro"]);
  });

  it("linha só de informação mostra o nome e o valor, sem ser botão", () => {
    const tree = mount(<SettingsRow title="Versão do app" value="1.3.0" />);
    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(0);
    expect(texts(tree)).toEqual(["Versão do app", "1.3.0"]);
  });

  it("com um interruptor à direita, o interruptor continua alcançável pelo leitor de tela", () => {
    const tree = mount(<SettingsRow title="Alto contraste" right={<SettingsSwitch value={false} accessibilityLabel="Alto contraste" />} />);
    const row = tree.root.findAll((node) => node.type === View && node.props.accessible !== undefined)[0];
    expect(row.props.accessible).toBe(false);
    expect(tree.root.findByType(Switch).props.accessibilityLabel).toBe("Alto contraste");
  });
});
