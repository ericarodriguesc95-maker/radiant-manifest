import FourPointStar from "@/components/FourPointStar";

export default function BrandedLoading() {
  return (
    <div className="brand-loading-screen flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center" role="status" aria-live="polite" aria-label="Carregando Gloow Up Club">
      <div className="flex h-20 w-20 items-center justify-center rounded-full border border-primary/15 bg-card text-primary">
        <FourPointStar size={36} animate="spin" />
      </div>
      <div className="space-y-2">
        <p className="brand-loading-wordmark">Gloow Up <span className="text-foreground">club</span></p>
        <p className="font-display text-xl text-foreground">Seu próximo gloow começa aqui.</p>
      </div>
      <span className="text-xs text-muted-foreground">Carregando…</span>
    </div>
  );
}