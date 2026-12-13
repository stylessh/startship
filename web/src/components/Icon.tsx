import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Add01Icon,
  Alert02Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  GitCommitIcon,
  InformationCircleIcon,
  LinkSquare02Icon,
  ArchiveIcon,
  ArrowDown01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowRightDoubleIcon,
  ArrowUp01Icon,
  ArrowUpRight01Icon,
  Book02Icon,
  BrowserIcon,
  Cancel01Icon,
  ChartLineData01Icon,
  Clock01Icon,
  CodeIcon,
  ContainerIcon,
  Copy01Icon,
  Crown03Icon,
  Database02Icon,
  Delete02Icon,
  Download01Icon,
  FavouriteIcon,
  File02Icon,
  FileAddIcon,
  Files01Icon,
  Flag02Icon,
  FlashIcon,
  Folder01Icon,
  FolderAddIcon,
  FullScreenIcon,
  GitBranchIcon,
  GridViewIcon,
  HardDriveIcon,
  HeadphonesIcon,
  HistoryIcon,
  InternetIcon,
  Key01Icon,
  Layers01Icon,
  LeftToRightListBulletIcon,
  Link01Icon,
  Logout05Icon,
  Menu01Icon,
  MinusSignIcon,
  Moon02Icon,
  MoreHorizontalIcon,
  Navigation03Icon,
  PackageIcon,
  PlayIcon,
  Plug01Icon,
  Pulse01Icon,
  PulseRectangle01Icon,
  RefreshIcon,
  Rocket01Icon,
  Search01Icon,
  SecurityCheckIcon,
  ServerStack01Icon,
  Settings02Icon,
  Shield01Icon,
  SidebarLeftIcon,
  SquareLock02Icon,
  StarIcon,
  Sun03Icon,
  TerminalIcon,
  Tick02Icon,
  Undo02Icon,
  Upload01Icon,
  UserIcon,
  UserMultipleIcon,
  Video01Icon,
  ViewIcon,
  WorkflowSquare03Icon,
  WorkflowSquare06Icon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons";

const icons = {
  database: Database02Icon,
  "hard-drive": HardDriveIcon,
  plug: Plug01Icon,
  pipeline: WorkflowSquare03Icon,
  share: WorkflowSquare06Icon,
  check: Tick02Icon,
  activity: Pulse01Icon,
  arrow: ArrowUpRight01Icon,
  back: ArrowLeft02Icon,
  next: ArrowRight02Icon,
  box: PackageIcon,
  chevron: ArrowDown01Icon,
  chevronUp: ArrowUp01Icon,
  chevronRight: ArrowRight01Icon,
  clock: Clock01Icon,
  code: CodeIcon,
  copy: Copy01Icon,
  crown: Crown03Icon,
  eye: ViewIcon,
  flag: Flag02Icon,
  film: Video01Icon,
  folder: Folder01Icon,
  "folder-add": FolderAddIcon,
  file: File02Icon,
  "file-add": FileAddIcon,
  files: Files01Icon,
  globe: InternetIcon,
  grid: GridViewIcon,
  app: BrowserIcon,
  container: ContainerIcon,
  traffic: ChartLineData01Icon,
  uptime: PulseRectangle01Icon,
  logs: LeftToRightListBulletIcon,
  heart: FavouriteIcon,
  headphones: HeadphonesIcon,
  history: HistoryIcon,
  download: Download01Icon,
  upload: Upload01Icon,
  restore: Undo02Icon,
  refresh: RefreshIcon,
  archive: ArchiveIcon,
  key: Key01Icon,
  layers: Layers01Icon,
  link: Link01Icon,
  lock: SquareLock02Icon,
  logout: Logout05Icon,
  menu: Menu01Icon,
  more: MoreHorizontalIcon,
  moon: Moon02Icon,
  sidebar: SidebarLeftIcon,
  play: PlayIcon,
  plus: Add01Icon,
  minus: MinusSignIcon,
  fit: FullScreenIcon,
  rocket: Rocket01Icon,
  search: Search01Icon,
  server: ServerStack01Icon,
  settings: Settings02Icon,
  shield: Shield01Icon,
  "shield-check": SecurityCheckIcon,
  star: StarIcon,
  sun: Sun03Icon,
  terminal: TerminalIcon,
  trash: Delete02Icon,
  user: UserIcon,
  users: UserMultipleIcon,
  wrench: Wrench01Icon,
  close: Cancel01Icon,
  bolt: FlashIcon,
  branch: GitBranchIcon,
  "git-branch": GitBranchIcon,
  expand: ArrowRightDoubleIcon,
  book: Book02Icon,
  navigate: Navigation03Icon,
  alert: Alert02Icon,
  commit: GitCommitIcon,
  "check-circle": CheckmarkCircle02Icon,
  "x-circle": CancelCircleIcon,
  info: InformationCircleIcon,
  external: LinkSquare02Icon,
} satisfies Record<string, IconSvgElement>;

export type IconName = keyof typeof icons | "github";

function GitHubMark({ size, className }: { size: number; className: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      data-icon="github"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

/**
 * The only icon component in the dashboard. Every glyph comes from the
 * Hugeicons stroke set, drawn at one stroke weight so icons stay consistent.
 * `name` is a string because some names come from the API and recipes; an
 * unknown name falls back to the box glyph.
 */
export function Icon({
  name,
  size = 24,
  strokeWidth = 1.5,
  className,
}: {
  name: IconName | (string & {});
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const cls = className ? `icon ${className}` : "icon";
  if (name === "github") return <GitHubMark size={size} className={cls} />;
  const known = Object.hasOwn(icons, name);
  return (
    <HugeiconsIcon
      icon={known ? icons[name as keyof typeof icons] : PackageIcon}
      size={size}
      strokeWidth={strokeWidth}
      className={cls}
      data-icon={known ? name : "box"}
      aria-hidden="true"
    />
  );
}
