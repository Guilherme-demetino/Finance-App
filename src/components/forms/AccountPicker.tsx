import { useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";

import type { AccountOption } from "../../hooks/useAccounts";
import { AccountModal } from "./AccountModal";
import { ChipPicker } from "./ChipPicker";

interface AccountPickerProps {
  label: string;
  options: AccountOption[];
  selected: string | null;
  onSelect: (name: string) => void;
  /** Recarrega as contas depois de criar uma por aqui. */
  onCreated: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Escolha de conta com "+ Nova": a conta criada na hora já fica escolhida. */
export function AccountPicker({ label, options, selected, onSelect, onCreated, style }: AccountPickerProps) {
  const [isCreating, setIsCreating] = useState(false);

  return (
    <>
      <ChipPicker
        label={label}
        style={style}
        onCreate={() => setIsCreating(true)}
        options={options.map(({ name, color }) => ({
          key: name,
          label: name,
          color,
          selected: selected === name,
          onPress: () => onSelect(name),
        }))}
      />
      <AccountModal
        visible={isCreating}
        onClose={() => setIsCreating(false)}
        onSave={(name) => {
          setIsCreating(false);
          onSelect(name);
          onCreated();
        }}
      />
    </>
  );
}
