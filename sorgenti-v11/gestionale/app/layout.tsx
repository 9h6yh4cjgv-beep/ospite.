import "./globals.css";
export const metadata={
  title:"Ospite · Area ristoratore",description:"Ricevi e segui le richieste degli ospiti dal sito del tuo locale.",
  icons:{icon:"/favicon.svg"},openGraph:{images:["/ospite-social.png"]}
};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="it"><body>{children}</body></html>;
}
