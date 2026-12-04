import { Helmet } from "react-helmet-async";

// Página de vendas enviada pela cliente, servida como HTML estático em public/vendas.html.
export default function LandingPage() {
  return (
    <>
      <Helmet>
        <title>Gloow Up Club | o app do seu glow up feminino</title>
        <meta name="description" content="Comunidade e app web de autocuidado feminino: desafios de rotina, autoestima e bem-estar, hábitos de hidratação, sono, alimentação e exercícios, além de +1.000 figurinhas. R$ 27,90, acesso vitalício." />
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
