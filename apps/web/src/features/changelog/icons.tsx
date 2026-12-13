import {
  ChartNoAxesColumn, Check, Command, DoorOpen, Feather, Globe, Heart, Image, Import, Languages, LayoutGrid, Link, Lock, MapPin, Moon, MousePointer2,
  Music, Settings2, Share, Sparkles, Type, User, Video, Zap, type LucideIcon,
} from "lucide-react";
import type { IconName } from "./entry.ts";

export const ICON: Record<IconName, LucideIcon> = {
  chart: ChartNoAxesColumn, cards: LayoutGrid, check: Check, command: Command, cursor: MousePointer2, door: DoorOpen, feather: Feather, globe: Globe,
  heart: Heart, image: Image, import: Import, languages: Languages, link: Link, lock: Lock, map: MapPin, moon: Moon, music: Music, settings: Settings2,
  share: Share, sparkles: Sparkles, type: Type, user: User, video: Video, zap: Zap,
};
