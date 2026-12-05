// Definizione minima: solo ciò che usa il ramo Claude.
export interface Metadata {
  title?: string | { default?: string; template?: string; absolute?: string };
  description?: string;
  [key: string]: unknown;
}
export interface Viewport {
  width?: string | number;
  initialScale?: number;
  themeColor?: string;
  [key: string]: unknown;
}
