interface ScriptProps {
  src?: string;
  strategy?: 'beforeInteractive' | 'afterInteractive' | 'lazyOnload' | 'worker';
  id?: string;
  [attr: string]: unknown;
}
declare function Script(props: ScriptProps): any;
export default Script;
