import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useCallback, useMemo, useState, type ComponentProps } from "react";
import { View, type ColorValue } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AlertContainer } from "../../components/dashboard/AlertContainer";
import { AutoBackupRunner } from "../../components/dashboard/AutoBackupRunner";
import { BudgetAlertsRunner } from "../../components/dashboard/BudgetAlertsRunner";
import { DashboardHeader } from "../../components/dashboard/DashboardHeader";
import { BudgetAmountContainer } from "../../components/dashboard/BudgetAmountContainer";
import { DebtModalContainer } from "../../components/dashboard/DebtModalContainer";
import { DueRemindersRunner } from "../../components/dashboard/DueRemindersRunner";
import { MonthPlanSheetContainer } from "../../components/dashboard/MonthPlanContainer";
import { NewTransactionFab } from "../../components/dashboard/NewTransactionFab";
import { ProfileMenuContainer } from "../../components/dashboard/ProfileMenuContainer";
import { SavingsModalsContainer } from "../../components/dashboard/SavingsModalsContainer";
import { SnackbarContainer } from "../../components/dashboard/SnackbarContainer";
import { TransactionFormContainer } from "../../components/dashboard/TransactionFormContainer";
import { WidgetSyncRunner } from "../../components/dashboard/WidgetSyncRunner";
import { ReleaseNotesModal } from "../../components/common/ReleaseNotesModal";

import { DashboardProviders } from "../../context/DashboardProviders";
import { FormSheetHostContext } from "../../context/FormSheetHostContext";
import { useReleaseNotes } from "../../hooks/updates/useReleaseNotes";
import { useDashboardStyles } from "../../styles/dashboardStyles";
import { applyAppFont, useTheme } from "../../theme";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

/** Ícone da aba: na aba aberta, fica dentro de uma pílula (estilo Instagram/Material). */
function TabIcon({
  name,
  focusedName,
  color,
  focused,
  pillColor,
}: {
  name: IoniconName;
  focusedName: IoniconName;
  color: ColorValue;
  focused: boolean;
  pillColor: string;
}) {
  return (
    <View
      style={{
        width: 52,
        height: 30,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: focused ? pillColor : "transparent",
      }}
    >
      <Ionicons name={focused ? focusedName : name} size={22} color={color} />
    </View>
  );
}

/**
 * Moldura do dashboard. Não lê nenhum contexto de dados: cada parte abaixo
 * (cabeçalho, modais, botão "+") assina só o domínio de que precisa, então
 * uma mudança num domínio não redesenha o resto.
 */
function DashboardChrome() {
  const { colors, fontScale } = useTheme();
  const styles = useDashboardStyles();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { releases, dismiss: dismissReleaseNotes } = useReleaseNotes();
  // Formulários em cartão abertos dentro de uma aba (assinatura, cartão, compra...): enquanto
  // houver algum, a barra de abas flutuante e o "+" somem para não cobrir o fim do formulário.
  const [openSheets, setOpenSheets] = useState(0);
  const registerSheet = useCallback((delta: 1 | -1) => setOpenSheets((count) => Math.max(0, count + delta)), []);
  const sheetHost = useMemo(() => ({ register: registerSheet }), [registerSheet]);
  const isSheetOpen = openSheets > 0;

  return (
    <FormSheetHostContext.Provider value={sheetHost}>
    <SafeAreaView style={styles.container}>
      {/* Caixa dentro das margens do sistema: os formulários cobrem o cabeçalho, mas não a hora nem os botões do Android. */}
      <View style={{ flex: 1 }}>
      <DashboardHeader onOpenMenu={() => setIsMenuOpen(true)} />

      {/* A barra de abas, o "+" e os avisos na mesma caixa: todos contam a distância do rodapé a partir dos botões do
          Android. Direto na SafeAreaView, o "+" contaria da borda da tela e ficaria em cima da barra. */}
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.background },
            tabBarActiveTintColor: colors.textPrimary,
            tabBarInactiveTintColor: colors.textMuted,
            // Sem espaço lateral extra em cada aba: "Orçamento" cabe inteiro.
            tabBarItemStyle: { paddingHorizontal: 0 },
            tabBarShowLabel: true,
            // O rótulo é desenhado pelo react-navigation (não passa pelo Text do app):
            // acompanha o tamanho da letra, e a barra cresce junto para não cortar.
            tabBarLabelStyle: applyAppFont({
              fontSize: 10.5 * fontScale,
              fontWeight: "700",
              letterSpacing: -0.2,
              marginTop: 2,
            }),
            tabBarStyle: isSheetOpen
              ? { display: "none" }
              : {
              position: "absolute",
              left: 16,
              right: 16,
              bottom: 16,
              height: 68 + Math.round((fontScale - 1) * 20),
              borderRadius: 999,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderTopWidth: 1,
              borderColor: colors.border,
              paddingTop: 8,
              paddingBottom: 8,
              paddingHorizontal: 4,
              elevation: 12,
              shadowColor: colors.shadow,
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.45,
              shadowRadius: 18,
            },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "Início",
              tabBarIcon: ({ color, focused }) => (
                <TabIcon
                  name="home-outline"
                  focusedName="home"
                  color={color}
                  focused={focused}
                  pillColor={colors.surfaceAlt}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="budget"
            options={{
              title: "Orçamento",
              tabBarIcon: ({ color, focused }) => (
                <TabIcon
                  name="wallet-outline"
                  focusedName="wallet"
                  color={color}
                  focused={focused}
                  pillColor={colors.surfaceAlt}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="debts"
            options={{
              title: "Dívidas",
              tabBarIcon: ({ color, focused }) => (
                <TabIcon
                  name="people-outline"
                  focusedName="people"
                  color={color}
                  focused={focused}
                  pillColor={colors.surfaceAlt}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="cards"
            options={{
              title: "Cartões",
              tabBarIcon: ({ color, focused }) => (
                <TabIcon
                  name="card-outline"
                  focusedName="card"
                  color={color}
                  focused={focused}
                  pillColor={colors.surfaceAlt}
                />
              ),
            }}
          />
          {/* Abertas pelo "Resumo" do Início: ficam fora da barra de baixo. */}
          <Tabs.Screen name="subscriptions" options={{ href: null }} />
          <Tabs.Screen name="analysis" options={{ href: null }} />
          {/* Aberta pelo rodapé do "Precisa de atenção", no Início. */}
          <Tabs.Screen name="bills" options={{ href: null }} />
          <Tabs.Screen
            name="history"
            options={{
              title: "Histórico",
              tabBarIcon: ({ color, focused }) => (
                <TabIcon
                  name="time-outline"
                  focusedName="time"
                  color={color}
                  focused={focused}
                  pillColor={colors.surfaceAlt}
                />
              ),
            }}
          />
        </Tabs>

        {isSheetOpen ? null : <NewTransactionFab />}
        <SnackbarContainer />
      </View>
      <TransactionFormContainer />
      <BudgetAmountContainer />
      <MonthPlanSheetContainer />
      <DebtModalContainer />
      <SavingsModalsContainer />
      </View>

      <ProfileMenuContainer
        isMenuOpen={isMenuOpen}
        onCloseMenu={() => setIsMenuOpen(false)}
      />

      <ReleaseNotesModal releases={releases} onClose={dismissReleaseNotes} />

      <AlertContainer />
      <AutoBackupRunner />
      <DueRemindersRunner />
      <BudgetAlertsRunner />
      <WidgetSyncRunner />
    </SafeAreaView>
    </FormSheetHostContext.Provider>
  );
}

export default function DashboardLayout() {
  return (
    <DashboardProviders>
      <DashboardChrome />
    </DashboardProviders>
  );
}
