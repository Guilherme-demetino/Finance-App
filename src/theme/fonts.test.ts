import { StyleSheet } from "react-native";

import { APP_FONT_FAMILIES, applyAppFont, fontFamilyForWeight } from "./fonts";

describe("fontFamilyForWeight", () => {
  it("escolhe a família da Inter pelo peso", () => {
    expect(fontFamilyForWeight(undefined)).toBe(APP_FONT_FAMILIES[400]);
    expect(fontFamilyForWeight("normal")).toBe(APP_FONT_FAMILIES[400]);
    expect(fontFamilyForWeight("300")).toBe(APP_FONT_FAMILIES[400]);
    expect(fontFamilyForWeight("500")).toBe(APP_FONT_FAMILIES[500]);
    expect(fontFamilyForWeight("600")).toBe(APP_FONT_FAMILIES[600]);
    expect(fontFamilyForWeight("bold")).toBe(APP_FONT_FAMILIES[700]);
    expect(fontFamilyForWeight("700")).toBe(APP_FONT_FAMILIES[700]);
    expect(fontFamilyForWeight(700)).toBe(APP_FONT_FAMILIES[700]);
    expect(fontFamilyForWeight("800")).toBe(APP_FONT_FAMILIES[800]);
    expect(fontFamilyForWeight("900")).toBe(APP_FONT_FAMILIES[800]);
  });
});

describe("applyAppFont", () => {
  it("desligada (fonte não carregada), devolve o estilo como veio", () => {
    const style = { fontSize: 16, fontWeight: "bold" as const };
    expect(applyAppFont(style, false)).toBe(style);
  });

  it("ligada, troca o fontWeight pela família do peso e mantém o resto", () => {
    expect(applyAppFont([{ fontSize: 16 }, { fontWeight: "bold" }], true)).toEqual({
      fontSize: 16,
      fontFamily: APP_FONT_FAMILIES[700],
    });
    expect(applyAppFont({ color: "red" }, true)).toEqual({ color: "red", fontFamily: APP_FONT_FAMILIES[400] });
    expect(applyAppFont(undefined, true)).toEqual({ fontFamily: APP_FONT_FAMILIES[400] });
  });

  it("respeita uma fontFamily escolhida no estilo", () => {
    const style = StyleSheet.create({ code: { fontFamily: "monospace", fontWeight: "bold" } }).code;
    expect(applyAppFont(style, true)).toBe(style);
  });
});
