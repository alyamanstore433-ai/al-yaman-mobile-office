import {
  BookOpen,
  Copy,
  FileText,
  Image as ImageIcon,
  Layers,
  Printer,
  Smartphone,
  SmartphoneNfc,
  Wrench,
} from "lucide-react";

export function ServiceIcon({ iconKey, size = 22 }: { iconKey: string; size?: number }) {
  switch (iconKey) {
    case "copy":
      return <Copy size={size} />;
    case "printer":
      return <Printer size={size} />;
    case "book-open":
      return <BookOpen size={size} />;
    case "image":
      return <ImageIcon size={size} />;
    case "file-text":
      return <FileText size={size} />;
    case "smartphone-nfc":
      return <SmartphoneNfc size={size} />;
    case "smartphone":
      return <Smartphone size={size} />;
    case "wrench":
      return <Wrench size={size} />;
    default:
      return <Layers size={size} />;
  }
}
