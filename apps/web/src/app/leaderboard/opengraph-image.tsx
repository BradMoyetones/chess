import { ogAlt, ogSize, ogType, pageImage } from "@/features/seo/og";
import { PAGES } from "@/features/seo/pages";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogType;

export default function Image() {
  return pageImage(PAGES.leaderboard);
}
