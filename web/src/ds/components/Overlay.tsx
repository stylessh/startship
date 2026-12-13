import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { Menu as BaseMenu } from "@base-ui/react/menu";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cx } from "../cx";
import { Kbd } from "./Primitives";
import { Icon } from "../../components/Icon";

type Side = "top" | "bottom" | "left" | "right";
type Align = "start" | "center" | "end";

/* ── Tooltip ─────────────────────────────────────────────────── */

export const TooltipProvider = BaseTooltip.Provider;

export function Tooltip({
  content,
  shortcut,
  side = "top",
  children,
}: {
  content: ReactNode;
  shortcut?: string;
  side?: Side;
  children: ReactElement;
}) {
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side={side} sideOffset={6}>
          <BaseTooltip.Popup className="ds-tooltip ds-root">
            {content}
            {shortcut && <Kbd>{shortcut}</Kbd>}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

/* ── Menu ────────────────────────────────────────────────────── */

function MenuContent({
  side = "bottom",
  align = "start",
  sideOffset = 6,
  className,
  ...props
}: ComponentProps<typeof BaseMenu.Popup> & {
  side?: Side;
  align?: Align;
  sideOffset?: number;
}) {
  return (
    <BaseMenu.Portal>
      <BaseMenu.Positioner side={side} align={align} sideOffset={sideOffset}>
        <BaseMenu.Popup
          {...props}
          className={cx("ds-popup ds-root", className as string)}
        />
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  );
}

function MenuItem({
  intent,
  className,
  ...props
}: ComponentProps<typeof BaseMenu.Item> & { intent?: "danger" }) {
  return (
    <BaseMenu.Item
      {...props}
      data-intent={intent}
      className={cx("ds-menu-item", className as string)}
    />
  );
}

function MenuCheckboxItem({
  children,
  className,
  ...props
}: ComponentProps<typeof BaseMenu.CheckboxItem>) {
  return (
    <BaseMenu.CheckboxItem
      {...props}
      className={cx("ds-menu-item", className as string)}
    >
      {children}
      <BaseMenu.CheckboxItemIndicator className="ds-menu-indicator">
        <Icon name="check" />
      </BaseMenu.CheckboxItemIndicator>
    </BaseMenu.CheckboxItem>
  );
}

function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="ds-menu-label">{children}</div>;
}

function MenuSeparator() {
  return <BaseMenu.Separator className="ds-menu-separator" />;
}

/**
 * ```tsx
 * <Menu.Root>
 *   <Menu.Trigger render={<Button iconOnly variant="ghost" tooltip="More" />}>…</Menu.Trigger>
 *   <Menu.Content align="end">
 *     <Menu.Item>Redeploy</Menu.Item>
 *   </Menu.Content>
 * </Menu.Root>
 * ```
 */
export const Menu = {
  Root: BaseMenu.Root,
  Trigger: BaseMenu.Trigger,
  Content: MenuContent,
  Item: MenuItem,
  LinkItem: BaseMenu.LinkItem,
  CheckboxItem: MenuCheckboxItem,
  Group: BaseMenu.Group,
  Label: MenuLabel,
  Separator: MenuSeparator,
  SubmenuRoot: BaseMenu.SubmenuRoot,
  SubmenuTrigger: BaseMenu.SubmenuTrigger,
};

/* ── Popover ─────────────────────────────────────────────────── */

function PopoverContent({
  side = "bottom",
  align = "center",
  padding = "lg",
  className,
  ...props
}: ComponentProps<typeof BasePopover.Popup> & {
  side?: Side;
  align?: Align;
  padding?: "sm" | "lg";
}) {
  return (
    <BasePopover.Portal>
      <BasePopover.Positioner side={side} align={align} sideOffset={6}>
        <BasePopover.Popup
          {...props}
          data-padding={padding}
          className={cx("ds-popup ds-root", className as string)}
        />
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}

export const Popover = {
  Root: BasePopover.Root,
  Trigger: BasePopover.Trigger,
  Content: PopoverContent,
  Title: BasePopover.Title,
  Close: BasePopover.Close,
};

/* ── Dialog ──────────────────────────────────────────────────── */

function DialogContent({
  width,
  className,
  style,
  ...props
}: ComponentProps<typeof BaseDialog.Popup> & { width?: number }) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className="ds-backdrop" />
      <BaseDialog.Popup
        {...props}
        style={{
          ...(style as object),
          ["--_w" as string]: width && `${width}px`,
        }}
        className={cx("ds-dialog ds-root", className as string)}
      />
    </BaseDialog.Portal>
  );
}

function DialogHeader({
  title,
  description,
}: {
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div className="ds-dialog-header">
      <BaseDialog.Title className="ds-dialog-title">{title}</BaseDialog.Title>
      {description && (
        <BaseDialog.Description className="ds-dialog-description">
          {description}
        </BaseDialog.Description>
      )}
    </div>
  );
}

export const Dialog = {
  Root: BaseDialog.Root,
  Trigger: BaseDialog.Trigger,
  Content: DialogContent,
  Header: DialogHeader,
  Body: (props: ComponentProps<"div">) => (
    <div {...props} className={cx("ds-dialog-body", props.className)} />
  ),
  Footer: (props: ComponentProps<"div">) => (
    <div {...props} className={cx("ds-dialog-footer", props.className)} />
  ),
  Close: BaseDialog.Close,
};
