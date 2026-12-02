import type {Metadata} from "next";
export const metadata:Metadata={title:"Ospite · Assistente del locale",robots:{index:false,follow:false}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="it"><body>{children}</body></html>;}
