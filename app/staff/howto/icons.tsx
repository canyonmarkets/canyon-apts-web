import {
  Compass, Search, KeyRound, Banknote, SplitSquareHorizontal, AlarmClock, Send, History, UserPlus, Receipt,
  FileSignature, CalendarCheck, Users, Pencil, Zap, PlugZap, Mail, Megaphone, Upload, FolderSearch, StickyNote,
  Undo2, Timer, DoorOpen, Ban, PhoneCall, GitCommitHorizontal, Images, BellRing, ListOrdered, Building2, Camera,
  CalendarClock, CalendarX, PieChart, FileSpreadsheet, BarChart3, PlayCircle, type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  Compass, Search, KeyRound, Banknote, SplitSquareHorizontal, AlarmClock, Send, History, UserPlus, Receipt,
  FileSignature, CalendarCheck, Users, Pencil, Zap, PlugZap, Mail, Megaphone, Upload, FolderSearch, StickyNote,
  Undo2, Timer, DoorOpen, Ban, PhoneCall, GitCommitHorizontal, Images, BellRing, ListOrdered, Building2, Camera,
  CalendarClock, CalendarX, PieChart, FileSpreadsheet, BarChart3,
};

/** A catalog icon by name. One stable component, so pages never create components while rendering. */
export function DemoIcon({ name, size = 19 }: { name: string; size?: number }) {
  const Icon = ICONS[name] ?? PlayCircle;
  return <Icon size={size} />;
}
