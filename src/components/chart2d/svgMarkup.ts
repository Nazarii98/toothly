import { Fragment, isValidElement, type ReactNode } from "react";
import {
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";

const TAGS = new Map<unknown, string>([
  [Defs, "defs"],
  [G, "g"],
  [LinearGradient, "linearGradient"],
  [Path, "path"],
  [RadialGradient, "radialGradient"],
  [Stop, "stop"],
]);

export const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** "strokeWidth" -> "stroke-width": the only attributes in use with capitals */
const attributeName = (prop: string) =>
  prop.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

type Props = Record<string, unknown> & { children?: ReactNode };

/**
 * The drawing as SVG text, so that a document shows the same chart as the screen.
 * Only for components without hooks.
 */
export function svgMarkup(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(svgMarkup).join("");
  if (!isValidElement<Props>(node)) return "";
  const { type, props } = node;
  if (type === Fragment) return svgMarkup(props.children);

  const tag = TAGS.get(type);
  if (tag) {
    const { children, ...rest } = props;
    const attributes = Object.entries(rest)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(
        ([prop, value]) =>
          ` ${attributeName(prop)}="${escapeHtml(String(value))}"`,
      );
    return `<${tag}${attributes.join("")}>${svgMarkup(children)}</${tag}>`;
  }
  const render = (typeof type === "object" ? (type as any).type : type) as (
    props: Props,
  ) => ReactNode;
  return svgMarkup(render(props));
}
