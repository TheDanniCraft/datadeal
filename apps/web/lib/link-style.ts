import { linkVariants } from "@heroui/styles";

/** HeroUI's link, underlined so it reads as a link without hovering. */
export const link = linkVariants().base({ className: "underline" });

/** HeroUI's link inside a sentence: inline so it wraps, underlined so it reads as a link. */
export const textLink = linkVariants().base({ className: "inline underline" });
