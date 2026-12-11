import { makeStyles } from "../theme";

export const useIndexStyles = makeStyles(({ colors, highContrast }) => ({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    // Ancorado no topo (e não centralizado) pra o teclado não cobrir o campo
    // do nome nem o botão.
    justifyContent: "flex-start",
    paddingHorizontal: 24,
    paddingTop: 110,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    marginBottom: 32,
    textAlign: "center",
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 16,
    fontSize: 17,
    color: colors.textPrimary,
    marginBottom: 24,
  },
  // Botão principal: pílula na cor do texto (clara no escuro, escura no claro), como no X.
  button: {
    backgroundColor: colors.textPrimary,
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: colors.background,
    fontSize: 17,
    fontWeight: "bold",
  },
  // Botão secundário (ex.: "Voltar"): pílula discreta; ganha contorno no alto contraste.
  secondaryButton: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: highContrast ? 1 : 0,
    borderColor: colors.border,
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: "600",
  },
}));
