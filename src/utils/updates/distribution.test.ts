import { distributionFrom } from "./distribution";

describe("distributionFrom", () => {
  it("só a versão da Play Store diz 'play'", () => {
    expect(distributionFrom({ distribution: "play" })).toBe("play");
  });

  it("APK, configuração antiga ou faltando: 'apk' (mostra a atualização por APK, como sempre)", () => {
    expect(distributionFrom({ distribution: "apk" })).toBe("apk");
    expect(distributionFrom({})).toBe("apk");
    expect(distributionFrom(undefined)).toBe("apk");
    expect(distributionFrom(null)).toBe("apk");
    expect(distributionFrom({ distribution: "PLAY" })).toBe("apk");
  });
});
