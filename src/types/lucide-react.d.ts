declare module "lucide-react" {
  import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from "react";

  export interface LucideProps extends SVGProps<SVGSVGElement> {
    size?: string | number;
    strokeWidth?: string | number;
    absoluteStrokeWidth?: boolean;
  }

  export type LucideIcon = ForwardRefExoticComponent<
    Omit<LucideProps, "ref"> & RefAttributes<SVGSVGElement>
  >;

  export const AlertCircle: LucideIcon;
  export const AlertTriangle: LucideIcon;
  export const ArrowLeftRight: LucideIcon;
  export const ArrowRight: LucideIcon;
  export const ArrowUpRight: LucideIcon;
  export const AudioLines: LucideIcon;
  export const Bookmark: LucideIcon;
  export const BookmarkPlus: LucideIcon;
  export const BookOpen: LucideIcon;
  export const Check: LucideIcon;
  export const CheckCircle2: LucideIcon;
  export const ChevronDown: LucideIcon;
  export const ChevronUp: LucideIcon;
  export const Copy: LucideIcon;
  export const Download: LucideIcon;
  export const FileAudio: LucideIcon;
  export const Gauge: LucideIcon;
  export const ImageIcon: LucideIcon;
  export const Layers: LucideIcon;
  export const Loader2: LucideIcon;
  export const Mic: LucideIcon;
  export const Moon: LucideIcon;
  export const Music: LucideIcon;
  export const Pause: LucideIcon;
  export const Play: LucideIcon;
  export const Plus: LucideIcon;
  export const Redo2: LucideIcon;
  export const Repeat: LucideIcon;
  export const RotateCcw: LucideIcon;
  export const Scissors: LucideIcon;
  export const SlidersHorizontal: LucideIcon;
  export const Split: LucideIcon;
  export const Square: LucideIcon;
  export const Sun: LucideIcon;
  export const Trash2: LucideIcon;
  export const Undo2: LucideIcon;
  export const Upload: LucideIcon;
  export const Volume2: LucideIcon;
  export const VolumeX: LucideIcon;
  export const X: LucideIcon;
  export const ZoomIn: LucideIcon;
  export const ZoomOut: LucideIcon;
}
