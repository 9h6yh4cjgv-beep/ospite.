// Definizione minima di React per il controllo dei tipi senza @types/react.
type SetStateAction<S> = S | ((prev: S) => S);
type Dispatch<A> = (value: A) => void;
export interface MutableRefObject<T> { current: T }
export interface RefObject<T> { readonly current: T | null }
export declare function useState<S>(initial: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
export declare function useState<S = undefined>(): [S | undefined, Dispatch<SetStateAction<S | undefined>>];
export declare function useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void;
export declare function useMemo<T>(factory: () => T, deps: readonly unknown[]): T;
export declare function useCallback<T extends (...args: any[]) => any>(cb: T, deps: readonly unknown[]): T;
export declare function useRef<T>(initial: T): MutableRefObject<T>;
export declare function useRef<T>(initial: T | null): RefObject<T>;
export declare function useRef<T = undefined>(): MutableRefObject<T | undefined>;
export type ReactNode = string | number | boolean | null | undefined | ReactElement | Iterable<ReactNode>;
export interface ReactElement { type: unknown; props: unknown; key: string | null }
export interface CSSProperties { [prop: string]: string | number | undefined }
export interface SyntheticEvent<T = Element> {
  currentTarget: T; target: EventTarget & T;
  preventDefault(): void; stopPropagation(): void;
}
export interface FormEvent<T = Element> extends SyntheticEvent<T> {}
export interface ChangeEvent<T = Element> extends SyntheticEvent<T> {}
export interface KeyboardEvent<T = Element> extends SyntheticEvent<T> { key: string; shiftKey: boolean }
export as namespace React;

declare global {
  namespace JSX {
    type Element = ReactElement;
    interface ElementChildrenAttribute { children: {} }
    interface IntrinsicAttributes { key?: string | number | null }
    // Gli handler hanno un tipo esplicito, così `e` non è un any implicito.
    interface HtmlProps {
      onChange?: (e: ChangeEvent<any>) => void;
      onClick?: (e: SyntheticEvent<any>) => void;
      onSubmit?: (e: FormEvent<any>) => void;
      onKeyDown?: (e: KeyboardEvent<any>) => void;
      onInput?: (e: ChangeEvent<any>) => void;
      [attr: string]: any;
    }
    interface IntrinsicElements { [tag: string]: HtmlProps }
  }
}
