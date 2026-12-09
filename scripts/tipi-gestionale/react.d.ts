// Definizioni minime di React e JSX per controllare le pagine .tsx di gestionale/ senza `npm ci`.
// Solo gli hook, gli eventi, gli elementi e gli attributi usati dalle pagine, con le firme di @types/react.
// Gli attributi sono elencati uno per uno: un nome sbagliato (es. `onclick`, `maxlength`) è un errore.
// aria-* e data-* passano perché TypeScript non controlla gli attributi JSX con il trattino.

declare namespace React {
  type Key = string | number;
  type ReactNode = JSX.Element | string | number | bigint | boolean | null | undefined | Iterable<ReactNode>;
  type SetStateAction<S> = S | ((prev: S) => S);
  type Dispatch<A> = (value: A) => void;
  interface MutableRefObject<T> { current: T }

  interface SyntheticEvent<T extends EventTarget = Element, E extends Event = Event> {
    currentTarget: T;
    target: EventTarget & T;
    nativeEvent: E;
    preventDefault(): void;
    stopPropagation(): void;
  }
  type FormEvent<T extends EventTarget = Element> = SyntheticEvent<T>;
  type ChangeEvent<T extends EventTarget = Element> = SyntheticEvent<T> & { target: EventTarget & T };
  type FocusEvent<T extends EventTarget = Element> = SyntheticEvent<T, globalThis.FocusEvent>;
  type MouseEvent<T extends EventTarget = Element> = SyntheticEvent<T, globalThis.MouseEvent>;

  interface Attributes<T extends EventTarget> {
    key?: Key;
    children?: ReactNode;
    className?: string;
    id?: string;
    role?: string;
    title?: string;
    hidden?: boolean;
    lang?: string;
    onClick?: (event: MouseEvent<T>) => void;
    onFocus?: (event: FocusEvent<T>) => void;
  }
  interface FormFieldAttributes<T extends EventTarget> extends Attributes<T> {
    name?: string;
    disabled?: boolean;
    required?: boolean;
    autoComplete?: string;
    onChange?: (event: ChangeEvent<T>) => void;
  }
  interface InputAttributes extends FormFieldAttributes<HTMLInputElement> {
    type?: "text" | "email" | "url" | "search" | "month" | "hidden" | "number" | "date" | "tel" | "checkbox";
    value?: string | number;
    defaultValue?: string | number;
    placeholder?: string;
    maxLength?: number;
    pattern?: string;
    min?: string | number;
    max?: string | number;
    readOnly?: boolean;
  }
  interface TextareaAttributes extends FormFieldAttributes<HTMLTextAreaElement> {
    value?: string;
    defaultValue?: string;
    placeholder?: string;
    maxLength?: number;
    rows?: number;
    readOnly?: boolean;
  }
  interface SelectAttributes extends FormFieldAttributes<HTMLSelectElement> {
    value?: string;
    defaultValue?: string;
  }
  interface ButtonAttributes extends Attributes<HTMLButtonElement> {
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    name?: string;
    value?: string;
  }
  interface FormAttributes extends Attributes<HTMLFormElement> {
    method?: "get" | "post";
    action?: string;
    onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  }
  interface AnchorAttributes extends Attributes<HTMLAnchorElement> {
    href?: string;
    target?: "_blank" | "_self";
    rel?: string;
    download?: string;
  }
}

declare namespace JSX {
  // Come in @types/react: il risultato di un elemento JSX.
  interface Element { readonly __jsx: true }
  // Componenti sincroni o async (componenti server di Next).
  type ElementType = string | ((props: any) => Element | null | Promise<Element | null>);
  interface ElementChildrenAttribute { children: {} }
  interface IntrinsicAttributes { key?: React.Key }
  type Plain = React.Attributes<HTMLElement>;
  interface IntrinsicElements {
    html: Plain; body: Plain; main: Plain; header: Plain; nav: Plain; section: Plain; div: Plain;
    h1: Plain; h2: Plain; h3: Plain; p: Plain; span: Plain; strong: Plain; small: Plain; code: Plain;
    br: Plain; ul: Plain; ol: Plain; li: Plain; summary: Plain;
    label: React.Attributes<HTMLLabelElement> & { htmlFor?: string };
    details: React.Attributes<HTMLDetailsElement> & { open?: boolean };
    time: React.Attributes<HTMLTimeElement> & { dateTime?: string };
    option: React.Attributes<HTMLOptionElement> & { value?: string; disabled?: boolean };
    a: React.AnchorAttributes;
    button: React.ButtonAttributes;
    form: React.FormAttributes;
    input: React.InputAttributes;
    textarea: React.TextareaAttributes;
    select: React.SelectAttributes;
  }
}

declare module "react" {
  export function useState<S>(initial: S | (() => S)): [S, React.Dispatch<React.SetStateAction<S>>];
  export function useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void;
  export function useCallback<T extends Function>(callback: T, deps: readonly unknown[]): T;
  export function useRef<T>(initial: T): React.MutableRefObject<T>;
  export type ReactNode = React.ReactNode;
}

declare module "react/jsx-runtime" {
  export import JSX = globalThis.JSX;
  export function jsx(type: unknown, props: unknown, key?: React.Key): JSX.Element;
  export function jsxs(type: unknown, props: unknown, key?: React.Key): JSX.Element;
  export const Fragment: (props: { children?: React.ReactNode }) => JSX.Element;
}

declare module "*.css";
