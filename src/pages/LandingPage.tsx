import { Helmet } from "react-helmet-async";

// Página de vendas enviada pela cliente, servida como HTML estático em public/vendas.html.
export default function LandingPage() {
  return (
    <>
      <Helmet>
        <title>Gloow Up Club — seu dia organizado e seu story lindo, num app só</title>
        <meta name="description" content="Fé, finanças, saúde e rotina num app só, com mais de 18.900 figurinhas para stories. R$ 27,90, acesso vitalício." />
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
