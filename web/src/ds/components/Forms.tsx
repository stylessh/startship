import { Input as BaseInput } from "@base-ui/react/input";
import { Field as BaseField } from "@base-ui/react/field";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Toggle } from "@base-ui/react/toggle";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "../cx";
import { Icon } from "../../components/Icon";
import { Kbd } from "./Primitives";

/* ── Input ───────────────────────────────────────────────────── */

export function Input({
  size = "md",
  icon,
  end,
  className,
  ...props
}: Omit<ComponentProps<typeof BaseInput>, "size"> & {
  size?: "xs" | "sm" | "md" | "lg";
  /** Leading icon element. */
  icon?: ReactNode;
  /** Trailing slot: a Kbd hint or a small icon button. */
  end?: ReactNode;
}) {
  const input = (
    <BaseInput
      {...props}
      className={cx("ds-input", className as string)}
      data-size={size === "md" ? undefined : size}
    />
  );
  if (!icon && !end) return input;
  return (
    <div className="ds-input-wrap">
      {icon}
      {input}
      {end && <div className="ds-input-end">{end}</div>}
    </div>
  );
}

/** Search field with a magnifier and an optional shortcut hint (Find… ⌘F). */
export function SearchInput({
  shortcut,
  ...props
}: Omit<ComponentProps<typeof Input>, "icon" | "end"> & { shortcut?: string }) {
  return (
    <Input
      type="search"
      icon={<Icon name="search" />}
      end={shortcut ? <Kbd>{shortcut}</Kbd> : undefined}
      {...props}
    />
  );
}

/* ── Field ───────────────────────────────────────────────────── */

export function Field({
  label,
  description,
  error,
  children,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <BaseField.Root className={cx("ds-field", className)} invalid={!!error}>
      <BaseField.Label className="ds-field-label">{label}</BaseField.Label>
      {children}
      {description && !error && (
        <BaseField.Description className="ds-field-description">
          {description}
        </BaseField.Description>
      )}
      {error && <div className="ds-field-error">{error}</div>}
    </BaseField.Root>
  );
}

/* ── Switch / Checkbox ───────────────────────────────────────── */

export function Switch({
  className,
  ...props
}: ComponentProps<typeof BaseSwitch.Root>) {
  return (
    <BaseSwitch.Root
      {...props}
      className={cx("ds-switch", className as string)}
    >
      <BaseSwitch.Thumb className="ds-switch-thumb" />
    </BaseSwitch.Root>
  );
}

export function Checkbox({
  className,
  ...props
}: ComponentProps<typeof BaseCheckbox.Root>) {
  return (
    <BaseCheckbox.Root
      {...props}
      className={cx("ds-checkbox", className as string)}
    >
      <BaseCheckbox.Indicator className="ds-checkbox-indicator">
        <Icon name="check" />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}

/* ── Select ──────────────────────────────────────────────────── */

export function Select<Value extends string>({
  items,
  value,
  defaultValue,
  onValueChange,
  size = "md",
  placeholder,
  "aria-label": ariaLabel,
}: {
  items: Array<{ value: Value; label: ReactNode; icon?: ReactNode }>;
  value?: Value;
  defaultValue?: Value;
  onValueChange?: (value: Value) => void;
  size?: "sm" | "md";
  placeholder?: string;
  "aria-label"?: string;
}) {
  return (
    <BaseSelect.Root
      items={items}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => next != null && onValueChange?.(next as Value)}
    >
      <BaseSelect.Trigger
        className="ds-select-trigger"
        data-size={size === "md" ? undefined : size}
        aria-label={ariaLabel}
      >
        <BaseSelect.Value placeholder={placeholder} />
        <BaseSelect.Icon render={<Icon name="chevron" />} />
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={6} alignItemWithTrigger={false}>
          <BaseSelect.Popup className="ds-popup ds-root">
            {items.map((item) => (
              <BaseSelect.Item
                key={item.value}
                value={item.value}
                className="ds-menu-item"
              >
                {item.icon}
                <BaseSelect.ItemText>{item.label}</BaseSelect.ItemText>
                <BaseSelect.ItemIndicator className="ds-menu-indicator">
                  <Icon name="check" />
                </BaseSelect.ItemIndicator>
              </BaseSelect.Item>
            ))}
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

/* ── Tabs ────────────────────────────────────────────────────── */

function TabsList({
  variant = "pill",
  children,
  className,
  ...props
}: ComponentProps<typeof BaseTabs.List> & { variant?: "pill" | "underline" }) {
  return (
    <BaseTabs.List
      {...props}
      className={cx("ds-tabs-list", className as string)}
      data-variant={variant}
    >
      {children}
      <BaseTabs.Indicator className="ds-tab-indicator" />
    </BaseTabs.List>
  );
}

function Tab({
  count,
  children,
  className,
  ...props
}: ComponentProps<typeof BaseTabs.Tab> & { count?: ReactNode }) {
  return (
    <BaseTabs.Tab {...props} className={cx("ds-tab", className as string)}>
      {children}
      {count != null && <span className="ds-tab-count">{count}</span>}
    </BaseTabs.Tab>
  );
}

/**
 * ```tsx
 * <Tabs.Root defaultValue="deployment">
 *   <Tabs.List><Tabs.Tab value="deployment">Deployment</Tabs.Tab></Tabs.List>
 *   <Tabs.Panel value="deployment">…</Tabs.Panel>
 * </Tabs.Root>
 * ```
 * Route-driven tabs: render each Tab with `render={<NavLink to=… />}`.
 */
export const Tabs = {
  Root: BaseTabs.Root,
  List: TabsList,
  Tab,
  Panel: BaseTabs.Panel,
};

/* ── Segmented control ───────────────────────────────────────── */

export function SegmentedControl<Value extends string>({
  items,
  value,
  defaultValue,
  onValueChange,
  "aria-label": ariaLabel,
}: {
  items: Array<{
    value: Value;
    label?: ReactNode;
    icon?: ReactNode;
    "aria-label"?: string;
  }>;
  value?: Value;
  defaultValue?: Value;
  onValueChange?: (value: Value) => void;
  "aria-label": string;
}) {
  return (
    <ToggleGroup
      className="ds-segmented"
      aria-label={ariaLabel}
      value={value ? [value] : undefined}
      defaultValue={defaultValue ? [defaultValue] : undefined}
      onValueChange={(next) => next[0] && onValueChange?.(next[0] as Value)}
    >
      {items.map((item) => (
        <Toggle
          key={item.value}
          value={item.value}
          aria-label={item["aria-label"]}
          className="ds-segmented-item"
        >
          {item.icon}
          {item.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
