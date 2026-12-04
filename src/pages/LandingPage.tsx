import { Helmet } from "react-helmet-async";

// Página de vendas enviada pela cliente, servida como HTML estático em public/vendas.html.
export default function LandingPage() {
  return (
    <>
      <Helmet>
        <title>Gloow Up Club | o app do seu glow up feminino</title>
        <meta name="description" content="Mente, corpo, finanças, fé e rotina em um só app. Desafios, diário e +1.000 figurinhas prontas. Pagamento único de R$ 27,90 com acesso vitalício. Entre no Club." />
        <link rel="canonical" href="https://www.gloowupclub.com/" />
      </Helmet>
      <iframe
        src="/vendas.html"
        title="Gloow Up Club — página de vendas"
        style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, zIndex: 70, background: "#fff" }}
      />
    </>
  );
}
