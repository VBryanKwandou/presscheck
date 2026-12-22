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
  export const AudioLines: LucideIcon;
  export const BookOpen: LucideIcon;
  export const Check: LucideIcon;
  export const CheckCircle2: LucideIcon;
  export const Copy: LucideIcon;
  export const Download: LucideIcon;
  export const FileAudio: LucideIcon;
  export const ImageIcon: LucideIcon;
  export const Loader2: LucideIcon;
  export const Moon: LucideIcon;
  export const Pause: LucideIcon;
  export const Play: LucideIcon;
  export const RotateCcw: LucideIcon;
  export const Sun: LucideIcon;
  export const Trash2: LucideIcon;
  export const Upload: LucideIcon;
}
