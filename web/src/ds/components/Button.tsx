import { Button as BaseButton } from "@base-ui/react/button";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "../cx";
import { Tooltip } from "./Overlay";

export type ButtonVariant =
  "primary" | "secondary" | "tertiary" | "ghost" | "danger" | "accent" | "link";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

export type ButtonProps = ComponentProps<typeof BaseButton> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** `pill` (default) or `rounded` (8px corners, for dense toolbars and groups). */
  shape?: "pill" | "rounded";
  /** Square button that holds only an icon. Give it `tooltip` or `aria-label`. */
  iconOnly?: boolean;
  /** Quiet destructive action (pairs with ghost, secondary or tertiary). */
  intent?: "neutral" | "danger";
  loading?: boolean;
  /** Wraps the button in a Tooltip. On icon-only buttons it is also the aria-label. */
  tooltip?: ReactNode;
  shortcut?: string;
};

/**
 * ```tsx
 * <Button variant="secondary" size="sm"><Icon name="share" />Share</Button>
 * <Button variant="ghost" iconOnly tooltip="More"><Icon name="menu" /></Button>
 * ```
 */
export function Button({
  variant = "secondary",
  size = "md",
  shape = "pill",
  iconOnly = false,
  intent = "neutral",
  loading = false,
  tooltip,
  shortcut,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const label =
    props["aria-label"] ??
    (iconOnly && typeof tooltip === "string" ? tooltip : undefined);
  const button = (
    <BaseButton
      {...props}
      aria-label={label}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      focusableWhenDisabled={loading}
      className={cx("ds-button", className as string)}
      data-variant={variant}
      data-size={size}
      data-shape={shape}
      data-intent={intent === "danger" ? "danger" : undefined}
      data-icon-only={iconOnly ? "" : undefined}
    >
      {loading && <span className="ds-spinner" aria-hidden="true" />}
      {loading && iconOnly ? null : children}
    </BaseButton>
  );
  if (tooltip == null) return button;
  return (
    <Tooltip content={tooltip} shortcut={shortcut}>
      {button}
    </Tooltip>
  );
}

export function ButtonGroup({
  variant,
  size,
  className,
  ...props
}: ComponentProps<"div"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <div
      role="group"
      {...props}
      className={cx("ds-button-group", className)}
      data-variant={variant}
      data-size={size}
    />
  );
}
