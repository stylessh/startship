import type {
  ComponentProps,
  CSSProperties,
  ReactElement,
  ReactNode,
} from "react";
import { cloneElement, isValidElement } from "react";
import { cx } from "../cx";
import { Icon } from "../../components/Icon";
import { SearchInput } from "./Forms";

/* ── Shell ───────────────────────────────────────────────────── */

export function AppShell({
  sidebar,
  collapsed,
  children,
  className,
}: {
  sidebar: ReactNode;
  collapsed?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx("ds-root ds-shell", className)}
      data-sidebar={collapsed ? "collapsed" : "expanded"}
    >
      {sidebar}
      <main className="ds-main">{children}</main>
    </div>
  );
}

/* ── Sidebar ─────────────────────────────────────────────────── */

function SidebarRoot({ className, ...props }: ComponentProps<"aside">) {
  return <aside {...props} className={cx("ds-sidebar", className)} />;
}

function SidebarHeader({ children }: { children: ReactNode }) {
  return <div className="ds-sidebar-header">{children}</div>;
}

function SidebarSearch(props: ComponentProps<typeof SearchInput>) {
  return (
    <div className="ds-sidebar-search">
      <SearchInput
        size="sm"
        placeholder="Find…"
        shortcut="F"
        aria-label="Find"
        {...props}
      />
    </div>
  );
}

function SidebarBody({ children }: { children: ReactNode }) {
  return <nav className="ds-sidebar-body">{children}</nav>;
}

function SidebarSection({
  label,
  children,
}: {
  label?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="ds-sidebar-section">
      {label && <div className="ds-sidebar-label">{label}</div>}
      {children}
    </div>
  );
}

/**
 * One nav row. Pass `render={<NavLink to="…" />}` for routing; NavLink's
 * `active` class and aria-current both style the selected row.
 */
function SidebarItem({
  icon,
  label,
  end,
  hasChildren,
  active,
  render,
  onClick,
}: {
  icon?: ReactNode;
  label: ReactNode;
  end?: ReactNode;
  /** Shows the trailing caret used for expandable groups. */
  hasChildren?: boolean;
  active?: boolean;
  render?: ReactElement<{ className?: string; children?: ReactNode }>;
  onClick?: () => void;
}) {
  const content = (
    <>
      {icon}
      <span className="ds-nav-item-label">{label}</span>
      {(end || hasChildren) && (
        <span className="ds-nav-item-end">
          {end}
          {hasChildren && <Icon name="chevron" />}
        </span>
      )}
    </>
  );
  if (render && isValidElement(render))
    return cloneElement(render, {
      className: cx("ds-nav-item", render.props.className),
      children: content,
      ...(active ? { "data-active": "" } : {}),
    } as object);
  return (
    <button
      type="button"
      className="ds-nav-item"
      data-active={active ? "" : undefined}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
    >
      {content}
    </button>
  );
}

function SidebarFooter({ children }: { children: ReactNode }) {
  return <div className="ds-sidebar-footer">{children}</div>;
}

export const Sidebar = {
  Root: SidebarRoot,
  Header: SidebarHeader,
  Search: SidebarSearch,
  Body: SidebarBody,
  Section: SidebarSection,
  Item: SidebarItem,
  Footer: SidebarFooter,
};

/* ── Main panel parts ────────────────────────────────────────── */

export function Topbar({
  start,
  center,
  end,
  bordered,
}: {
  start?: ReactNode;
  center?: ReactNode;
  end?: ReactNode;
  bordered?: boolean;
}) {
  return (
    <header className="ds-topbar" data-border={bordered ? "" : undefined}>
      <div className="ds-topbar-start">{start}</div>
      <div>{center}</div>
      <div className="ds-topbar-end">{end}</div>
    </header>
  );
}

export function Breadcrumb({
  items,
  link,
}: {
  items: Array<{ label: ReactNode; href?: string }>;
  /** Render links through the app router, e.g. react-router's `Link`. */
  link?: (props: {
    href: string;
    className: string;
    children: ReactNode;
  }) => ReactNode;
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="ds-breadcrumb">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i}>
              {last ? (
                <span aria-current="page" className="ds-truncate">
                  {item.label}
                </span>
              ) : item.href ? (
                link ? (
                  link({
                    href: item.href,
                    className: "ds-truncate",
                    children: item.label,
                  })
                ) : (
                  <a href={item.href} className="ds-truncate">
                    {item.label}
                  </a>
                )
              ) : (
                <span className="ds-truncate">{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Toolbar({
  borderless,
  className,
  ...props
}: ComponentProps<"div"> & { borderless?: boolean }) {
  return (
    <div
      {...props}
      className={cx("ds-toolbar", className)}
      data-borderless={borderless ? "" : undefined}
    />
  );
}

export function MainScroll({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cx("ds-main-scroll", className)} />;
}

/** Content + right rail (Linear issue view). */
export function Split({
  side,
  sideWidth = 320,
  children,
}: {
  side: ReactNode;
  sideWidth?: number;
  children: ReactNode;
}) {
  return (
    <div
      className="ds-split"
      style={{ "--_side": `${sideWidth}px` } as CSSProperties}
    >
      <div>{children}</div>
      <aside className="ds-side-panel">{side}</aside>
    </div>
  );
}

export function SideSection({
  title,
  action,
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ds-side-section">
      <h3 className="ds-side-section-title">
        <span>{title}</span>
        {action}
      </h3>
      {children}
    </section>
  );
}
