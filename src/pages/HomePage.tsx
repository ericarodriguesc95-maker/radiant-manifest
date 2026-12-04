import { useState, useEffect, useCallback } from "react";
import { Sparkles, ChevronRight, Bell, Settings, Shield, Trophy, Crown, Heart, ClipboardCheck, MessageCircle, ThermometerSun } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import HomeTabViews from "@/components/HomeTabViews";
import AffirmationCard from "@/components/AffirmationCard";
import DailyDevotional from "@/components/DailyDevotional";
import NotificationsPanel from "@/components/NotificationsPanel";
import DailyStreak from "@/components/DailyStreak";
import PostConquista from "@/components/PostConquista";
import StreakMedals from "@/components/StreakMedals";
import AppUpdatesModal from "@/components/AppUpdatesModal";
import ProgressPulseWidget from "@/components/ProgressPulseWidget";
import FutureSelfMessage from "@/components/FutureSelfMessage";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import brandLogo from "@/assets/gloow-up-club-logo.png";
import SectionHeading from "@/components/SectionHeading";

const HABITS_COUNT = 6;
const HOME_QUOTES = [
  "Um dia de cada vez, com intenção e leveza.",
  "A constância constrói a sua melhor versão.",
  "Seja a sua prioridade todos os dias.",
  "Feito é melhor que perfeito.",
  "Seu ritmo também é progresso.",
  "Hoje eu escolho evoluir.",
];

const HomePage = () => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [hasUnreadUpdates, setHasUnreadUpdates] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [completedHabits, setCompletedHabits] = useState<Set<string>>(new Set());
  const [unreadCount, setUnreadCount] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [currentQuote, setCurrentQuote] = useState(0);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const view = searchParams.get("view");
  const { user, profile } = useAuth();
  const firstName = (profile?.display_name || "").trim().split(/\s+/)[0] || "";

  useEffect(() => {
    const clock = window.setInterval(() => setNow(new Date()), 30000);
    const quotes = window.setInterval(() => setCurrentQuote((prev) => (prev + 1) % HOME_QUOTES.length), 4000);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(quotes);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.from("user_roles" as any).select("role").eq("user_id", user.id).eq("role", "admin").then(({ data }) => {
      setIsAdmin((data as any[])?.length > 0);
    });
  }, [user]);

  const streakCount = parseInt(localStorage.getItem("glow-up-streak") || "0");

  const fetchUnread = useCallback(async () => {
    if (!user) return;
    const { count } = await supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("read", false);
    setUnreadCount(count || 0);
  }, [user]);

  useEffect(() => { fetchUnread(); }, [fetchUnread]);

  useEffect(() => {
    if (!user) return;
    const checkUpdates = async () => {
      const [{ count: totalUpdates }, { count: readCount }] = await Promise.all([
        supabase.from("app_updates").select("*", { count: "exact", head: true }),
        supabase.from("app_update_reads").select("*", { count: "exact", head: true }).eq("user_id", user.id),
      ]);
      const unread = (totalUpdates || 0) - (readCount || 0);
      setHasUnreadUpdates(unread > 0);
      if (unread > 0) setShowUpdates(true);
    };
    checkUpdates();
  }, [user]);

  useEffect(() => {
    const handler = () => setShowUpdates(true);
    window.addEventListener("glowup:show-updates", handler);
    return () => window.removeEventListener("glowup:show-updates", handler);
  }, []);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("notif-count")
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "notifications",
        filter: `user_id=eq.${user.id}`,
      }, () => fetchUnread())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, fetchUnread]);

  const greeting = () => {
    const hour = now.getHours();
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
  };

  if (view && ["trilhas", "programas", "agenda", "biblia", "fase"].includes(view)) return <HomeTabViews view={view} />;

  return (
    <div className="home-dashboard min-h-screen">
      <header className="home-header">
        <div className="home-header-top">
          <div className="home-brand-block">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt="Sua foto de perfil" className="home-logo object-cover" /> : <img src={brandLogo} alt="Gloow Up Club" className="home-logo" />}
            <div className="min-w-0">
              <p className="eyebrow">Gloow Up Club</p>
              <h1 aria-label="Home do Gloow Up Club — painel da membra" className="home-greeting">
                {greeting()}{firstName ? `, ${firstName}` : ""}
                <span className="title-accent block">extraordinária</span>
              </h1>
            </div>
          </div>

          <div className="home-header-side">
            <time className="home-clock-block" dateTime={now.toISOString()}>
              <span className="home-clock">{now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
              <span className="home-date">{now.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</span>
            </time>
            <div className="home-header-actions">
              {isAdmin && (
                <button onClick={() => navigate("/admin/atividade")} className="home-icon-button" title="Painel Admin" aria-label="Abrir painel administrativo">
                  <Shield className="h-4 w-4" />
                </button>
              )}
              <button onClick={() => setShowNotifications(!showNotifications)} aria-label="Abrir notificações" className="home-icon-button relative">
                <Bell className="h-4 w-4" strokeWidth={1.6} />
                {unreadCount > 0 && (
                  <span className="home-notification-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
                )}
              </button>
              <button onClick={() => navigate("/settings")} aria-label="Abrir configurações" className="home-icon-button">
                <Settings className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="home-phrase-strip" aria-label="Frases motivadoras">
        <span className="home-phrase-label"><Sparkles className="h-3 w-3" /> Para hoje</span>
        <div className="home-marquee">
          <div className="home-marquee-track">
            {[0, 1].map((copy) => (
              <span key={copy} className="home-marquee-group" aria-hidden={copy === 1 ? true : undefined}>
                {HOME_QUOTES.map((q, i) => (
                  <span key={i} className="home-marquee-item">“{q}”<span className="home-marquee-star" aria-hidden="true">✦</span></span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>

      {showUpdates && <AppUpdatesModal onClose={() => { setShowUpdates(false); setHasUnreadUpdates(false); }} />}
      {showNotifications && <NotificationsPanel onClose={() => { setShowNotifications(false); fetchUnread(); }} />}

      <main className="home-content">
        <div className="home-top-grid">
          <section className="home-panel home-today-panel animate-stagger" style={{ "--stagger": 0 } as React.CSSProperties}>
            <div className="home-panel-heading">
              <div>
                <p className="eyebrow">Seu foco</p>
                <h2>Para <span className="title-accent">hoje</span></h2>
              </div>
              <span className="home-panel-badge">{now.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span>
            </div>

            <div className="home-today-intro">
              <p className="eyebrow">Comece por aqui</p>
              <h3>Apresente-se para o <span className="title-accent">clube</span></h3>
              <p className="home-today-copy">
                Esse é o seu primeiro passo. Conte quem você é, conecte-se com outras extraordinárias e ative o seu lugar na comunidade.
              </p>
              <button onClick={() => navigate("/apresentacoes")} className="home-primary-action">
                <Heart className="h-4 w-4" />
                Fazer minha apresentação
                <ChevronRight className="h-4 w-4" />
              </button>
              <div className="home-quick-actions">
                <button onClick={() => navigate("/bem-vindo")} className="home-secondary-action">
                  <Crown className="h-4 w-4" />
                  <span>Boas-vindas</span>
                </button>
                <button onClick={() => navigate("/ranking-mensal")} className="home-secondary-action">
                  <Trophy className="h-4 w-4" />
                  <span>Top clubbers</span>
                </button>
              </div>
            </div>

            <div className="home-future"><FutureSelfMessage /></div>
          </section>

          <section className="home-panel home-habits-panel animate-stagger" style={{ "--stagger": 1 } as React.CSSProperties}>
            <div className="home-panel-heading">
              <div>
                <p className="eyebrow">Constância</p>
                <h2>Hábit<span className="title-accent">os</span></h2>
              </div>
              <span className="home-panel-badge">Seu ritmo</span>
            </div>
            <div className="home-embedded"><DailyStreak completedHabits={completedHabits} requiredHabits={["meditate", "goals"]} /></div>
            <button onClick={() => navigate("/checkpoints")} className="home-checkpoint">
              <span className="home-checkpoint-icon"><ClipboardCheck className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <strong>Check-points do dia</strong>
                <small>Complete tarefas, acumule pontos e suba no ranking.</small>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
          </section>

          <section className="home-panel home-week-panel animate-stagger" style={{ "--stagger": 2 } as React.CSSProperties}>
            <div className="home-panel-heading">
              <div>
                <p className="eyebrow">Seus rituais</p>
                <h2>Minha <span className="title-accent">semana</span></h2>
              </div>
              <span className="home-panel-badge">Do dia a dia</span>
            </div>
            <div className="home-ritual-grid">
              {[
                { icon: MessageCircle, emoji: null, title: "Grupo do WhatsApp", sub: "Conecte-se com outras rainhas e cresça junto", tag: "Entrar", href: "https://chat.whatsapp.com/KqwvIi2Ht238RoSMVCS7J0", to: undefined },
                { icon: ThermometerSun, emoji: null, title: "Termômetro do mês", sub: "Três perguntas rápidas pra ajustar o app pro seu momento", tag: "Responder", href: undefined, to: "/meu-mes" },
                { icon: Trophy, emoji: null, title: now.getDay() === 5 ? "Sexta da vitória" : "Resumo da semana", sub: "Veja tudo que você construiu nos últimos 7 dias", tag: now.getDay() === 5 ? "Hoje" : null, href: undefined, to: "/resumo-sexta" },
                { icon: null, emoji: "🥗", title: "Plano alimentar da semana", sub: "7 dias, 5 refeições, lista de compras pronta", tag: "IA", href: undefined, to: "/plano-alimentar" },
              ].map(({ icon: Icon, emoji, title, sub, tag, href, to }, i) => {
                const inner = (
                  <>
                    <span className="home-ritual-icon">
                      {emoji ? <span className="text-lg">{emoji}</span> : Icon ? <Icon className="h-[18px] w-[18px]" /> : null}
                    </span>
                    <span className="home-ritual-title">{title}</span>
                    <span className="home-ritual-copy">{sub}</span>
                    {tag && <span className="home-ritual-tag">{tag}</span>}
                  </>
                );
                const className = cn("home-ritual-card animate-stagger");
                return href ? (
                  <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={className} style={{ "--stagger": 3 + i } as React.CSSProperties}>{inner}</a>
                ) : (
                  <button key={to} onClick={() => navigate(to)} className={className} style={{ "--stagger": 3 + i } as React.CSSProperties}>{inner}</button>
                );
              })}
            </div>
          </section>

          <section className="home-panel home-summary-panel animate-stagger" style={{ "--stagger": 3 } as React.CSSProperties}>
            <div className="home-panel-heading">
              <div>
                <p className="eyebrow">Sua evolução</p>
                <h2>Resu<span className="title-accent">mo</span></h2>
              </div>
              <Trophy className="h-4 w-4 text-primary" />
            </div>
            <div className="home-embedded"><StreakMedals streak={streakCount} /></div>
            <div className="home-progress"><ProgressPulseWidget /></div>
          </section>
        </div>

        <section className="home-panel home-inspiration-panel">
          <SectionHeading eyebrow="Manhã" title="Para começar o dia" />
          <div className="home-inspiration-grid">
            <div className="animate-stagger" style={{ "--stagger": 7 } as React.CSSProperties}><DailyDevotional /></div>
            <div className="animate-stagger" style={{ "--stagger": 8 } as React.CSSProperties}><AffirmationCard /></div>
          </div>
        </section>

        <div className="home-post animate-stagger" style={{ "--stagger": 9 } as React.CSSProperties}>
          <PostConquista completedCount={completedHabits.size} totalCount={HABITS_COUNT} streak={streakCount} />
        </div>

        <footer className="home-footer">
          <div className="hairline" />
          <p className="eyebrow">Gloow Up Club · Feito para mulheres extraordinárias</p>
        </footer>
      </main>
    </div>
  );
};

export default HomePage;
