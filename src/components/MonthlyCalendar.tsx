import { useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus, Clock, Bell, Check, Trash2, Pencil, Repeat, Search, CalendarDays, List, SlidersHorizontal, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { requestNotificationPermission, sendNotification } from "@/lib/notifications";

const monthNames = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

type CategoryKey = "habitos" | "metas" | "saude" | "financas" | "espiritual" | "outros";

const CATEGORIES: Record<CategoryKey, { label: string; color: string; text: string }> = {
  habitos:    { label: "Hábitos",             color: "#E8C97A", text: "#5a4416" },
  metas:      { label: "Metas",               color: "#C9A45A", text: "#4a3810" },
  saude:      { label: "Saúde",               color: "#8CA068", text: "#2f3a1e" },
  financas:   { label: "Finanças",            color: "#8B5A2B", text: "#ffffff" },
  espiritual: { label: "Espiritual / Diário", color: "#7A6080", text: "#ffffff" },
  outros:     { label: "Outros",              color: "#6A5040", text: "#ffffff" },
};

const REMINDER_OPTIONS = [
  { value: "0", label: "Na hora" },
  { value: "5", label: "5 min antes" },
  { value: "15", label: "15 min antes" },
  { value: "30", label: "30 min antes" },
  { value: "60", label: "1 hora antes" },
  { value: "1440", label: "1 dia antes" },
  { value: "none", label: "Sem lembrete" },
];

const RECURRENCE_OPTIONS = [
  { value: "none", label: "Não repetir" },
  { value: "daily", label: "Diário" },
  { value: "weekly", label: "Semanal" },
  { value: "monthly", label: "Mensal" },
];

interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  color: string;
  category: CategoryKey;
  reminder_minutes: number | null;
  is_completed: boolean;
  recurrence: string | null;
  recurrence_parent_id: string | null;
}

function normalizeCategory(c: any): CategoryKey {
  return (c && (CATEGORIES as any)[c]) ? c as CategoryKey : "outros";
}

function generateRecurringInstances(events: CalendarEvent[], year: number, month: number): CalendarEvent[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthStart = new Date(year, month, 1);
  const result: CalendarEvent[] = [];
  const existingDates = new Set(events.map(e => e.event_date));

  for (const evt of events) {
    result.push(evt);
    if (!evt.recurrence || evt.recurrence === "none" || evt.recurrence_parent_id) continue;
    const eventDate = new Date(evt.event_date + "T00:00:00");

    if (evt.recurrence === "daily") {
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const checkDate = new Date(dateStr + "T00:00:00");
        if (checkDate > eventDate && !existingDates.has(dateStr)) {
          result.push({ ...evt, id: `${evt.id}_r_${dateStr}`, event_date: dateStr, is_completed: false, recurrence_parent_id: evt.id });
        }
      }
    } else if (evt.recurrence === "weekly") {
      const eventDow = eventDate.getDay();
      for (let d = 1; d <= daysInMonth; d++) {
        const checkDate = new Date(year, month, d);
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        if (checkDate.getDay() === eventDow && checkDate > eventDate && !existingDates.has(dateStr)) {
          result.push({ ...evt, id: `${evt.id}_r_${dateStr}`, event_date: dateStr, is_completed: false, recurrence_parent_id: evt.id });
        }
      }
    } else if (evt.recurrence === "monthly") {
      const eventDay = eventDate.getDate();
      if (eventDate < monthStart && eventDay <= daysInMonth) {
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(eventDay).padStart(2, "0")}`;
        if (!existingDates.has(dateStr)) {
          result.push({ ...evt, id: `${evt.id}_r_${dateStr}`, event_date: dateStr, is_completed: false, recurrence_parent_id: evt.id });
        }
      }
    }
  }
  return result;
}

export default function MonthlyCalendar() {
  const now = new Date();
  const [currentMonth, setCurrentMonth] = useState(now.getMonth());
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [view, setView] = useState<"month" | "list">("month");
  const [search, setSearch] = useState("");
  const [hiddenCategories, setHiddenCategories] = useState<CategoryKey[]>([]);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [rawEvents, setRawEvents] = useState<CalendarEvent[]>([]);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDayDialog, setShowDayDialog] = useState(false);
  const [dayDialogDay, setDayDialogDay] = useState<number | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const { user } = useAuth();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [category, setCategory] = useState<CategoryKey>("outros");
  const [reminderMinutes, setReminderMinutes] = useState("none");
  const [recurrence, setRecurrence] = useState("none");

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const today = now.getDate();
  const isCurrentMonth = currentMonth === now.getMonth() && currentYear === now.getFullYear();

  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const blanks = Array.from({ length: firstDay }, (_, i) => i);

  const events = generateRecurringInstances(rawEvents, currentYear, currentMonth);

  useEffect(() => {
    if (user) fetchEvents();
  }, [user, currentMonth, currentYear]);

  useEffect(() => {
    if (!user) return;
    const checkReminders = () => {
      const nowDate = new Date();
      const todayStr = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}-${String(nowDate.getDate()).padStart(2, "0")}`;
      const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
      const sentKey = "glowup_cal_reminders_sent";
      const sent: string[] = JSON.parse(localStorage.getItem(sentKey) || "[]");

      for (const evt of events) {
        if (evt.event_date !== todayStr || evt.reminder_minutes === null || !evt.start_time || evt.is_completed) continue;
        const [h, m] = evt.start_time.split(":").map(Number);
        const eventMinutes = h * 60 + m;
        const triggerMinutes = eventMinutes - evt.reminder_minutes;
        const reminderId = `${evt.id}_${todayStr}`;

        if (nowMinutes >= triggerMinutes && nowMinutes <= triggerMinutes + 2 && !sent.includes(reminderId)) {
          sendNotification("📅 " + evt.title, `${evt.start_time.slice(0, 5)}${evt.description ? ", " + evt.description : ""}`, `cal-${evt.id}`);
          sent.push(reminderId);
          localStorage.setItem(sentKey, JSON.stringify(sent));
        }
      }

      if (sent.length > 200) localStorage.setItem(sentKey, JSON.stringify(sent.slice(-50)));
    };

    requestNotificationPermission();
    const interval = setInterval(checkReminders, 30_000);
    checkReminders();
    return () => clearInterval(interval);
  }, [events, user]);

  const fetchEvents = async () => {
    if (!user) return;
    const startDate = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-01`;
    const endDate = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

    const { data } = await supabase
      .from("calendar_events")
      .select("*")
      .eq("user_id", user.id)
      .or(`and(event_date.gte.${startDate},event_date.lte.${endDate}),recurrence.neq.none`)
      .order("event_date", { ascending: true })
      .order("start_time", { ascending: true });

    if (data) {
      const normalized = (data as any[]).map(e => ({ ...e, category: normalizeCategory(e.category) })) as CalendarEvent[];
      setRawEvents(normalized);
    }
  };

  const handlePrevMonth = () => {
    if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(y => y - 1); }
    else setCurrentMonth(m => m - 1);
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(y => y + 1); }
    else setCurrentMonth(m => m + 1);
  };

  const dateStrFor = (day: number) =>
    `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const visibleEvents = events.filter(e => !hiddenCategories.includes(e.category) && (!hideCompleted || !e.is_completed) && e.title.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  const monthEvents = visibleEvents.filter(e => e.event_date.startsWith(`${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-`));

  const getEventsForDay = useCallback((day: number) => {
    const dateStr = dateStrFor(day);
    return visibleEvents.filter(e => e.event_date === dateStr);
  }, [events, currentYear, currentMonth, search, hiddenCategories, hideCompleted]);

  const resetForm = () => {
    setTitle(""); setDescription(""); setStartTime(""); setEndTime("");
    setCategory("outros"); setReminderMinutes("none"); setRecurrence("none");
  };

  const openCreateForDay = (day?: number) => {
    const d = day ?? (isCurrentMonth ? today : 1);
    setSelectedDay(d);
    setEditingEvent(null);
    resetForm();
    setEventDate(dateStrFor(d));
    setShowCreateDialog(true);
  };

  const openDayDetail = (day: number) => {
    const dayEvts = getEventsForDay(day);
    if (dayEvts.length === 0) {
      openCreateForDay(day);
      return;
    }
    setDayDialogDay(day);
    setShowDayDialog(true);
  };

  const openEditEvent = (event: CalendarEvent) => {
    if (event.id.includes("_r_")) {
      toast.info("Edite o evento original para alterar todas as repetições");
      return;
    }
    setEditingEvent(event);
    setSelectedDay(parseInt(event.event_date.split("-")[2]));
    setEventDate(event.event_date);
    setTitle(event.title);
    setDescription(event.description || "");
    setStartTime(event.start_time?.slice(0, 5) || "");
    setEndTime(event.end_time?.slice(0, 5) || "");
    setCategory(normalizeCategory(event.category));
    setReminderMinutes(event.reminder_minutes !== null ? String(event.reminder_minutes) : "none");
    setRecurrence(event.recurrence || "none");
    setShowDayDialog(false);
    setShowCreateDialog(true);
  };

  const handleSaveEvent = async () => {
    if (!user || !title.trim() || !eventDate) return;
    const reminder = reminderMinutes === "none" ? null : parseInt(reminderMinutes);
    const cat = CATEGORIES[category];

    const payload: any = {
      title: title.trim(),
      description: description.trim() || null,
      event_date: eventDate,
      start_time: startTime || null,
      end_time: endTime || null,
      color: cat.color,
      category,
      reminder_minutes: reminder,
      recurrence,
    };

    if (editingEvent) {
      const { error } = await supabase.from("calendar_events").update(payload).eq("id", editingEvent.id);
      if (error) { toast.error("Erro ao atualizar"); return; }
      toast.success("Evento atualizado!");
    } else {
      const { error } = await supabase.from("calendar_events").insert({ ...payload, user_id: user.id });
      if (error) { toast.error("Erro ao criar evento"); return; }
      toast.success("Evento criado!");
    }

    // If saved into a different month, navigate to it
    const [y, m] = eventDate.split("-").map(Number);
    if (y !== currentYear || m - 1 !== currentMonth) {
      setCurrentYear(y);
      setCurrentMonth(m - 1);
    }

    setShowCreateDialog(false);
    resetForm();
    fetchEvents();
  };

  const toggleComplete = async (event: CalendarEvent) => {
    if (event.id.includes("_r_")) {
      if (!user) return;
      const { error } = await supabase.from("calendar_events").insert({
        user_id: user.id,
        title: event.title,
        description: event.description,
        event_date: event.event_date,
        start_time: event.start_time,
        end_time: event.end_time,
        color: event.color,
        category: event.category,
        reminder_minutes: event.reminder_minutes,
        is_completed: true,
        recurrence: "none",
        recurrence_parent_id: event.recurrence_parent_id,
      });
      if (!error) fetchEvents();
      return;
    }
    await supabase.from("calendar_events").update({ is_completed: !event.is_completed }).eq("id", event.id);
    fetchEvents();
  };

  const deleteEvent = async (id: string) => {
    if (id.includes("_r_")) {
      toast.info("Apague o evento original para remover todas as repetições");
      return;
    }
    await supabase.from("calendar_events").delete().eq("id", id);
    toast.success("Evento removido");
    fetchEvents();
  };

  const formatTime = (time: string | null) => time ? time.slice(0, 5) : "";
  const selectedDateStr = selectedDay ? `${selectedDay} de ${monthNames[currentMonth]}` : "";
  const dayDialogEvts = dayDialogDay !== null ? getEventsForDay(dayDialogDay) : [];

  return (
    <>
      <section className="agenda-workspace min-w-0 space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Gloow Up Club / Meu planejamento</p>
            <h1 className="agenda-title mt-1">Minha agenda</h1>
          </div>
          <Button onClick={() => openCreateForDay()} className="rounded-lg"><Plus className="h-4 w-4" />Novo evento</Button>
        </header>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y py-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /><strong className="text-foreground">{monthEvents.length}</strong> eventos no mês</span>
          <span className="inline-flex items-center gap-1.5"><Repeat className="h-3.5 w-3.5" />{monthEvents.filter(e => e.recurrence && e.recurrence !== "none").length} recorrentes</span>
          <span className="inline-flex items-center gap-1.5"><Bell className="h-3.5 w-3.5" />{monthEvents.filter(e => e.reminder_minutes !== null).length} com lembrete</span>
        </div>

        <div className="grid min-w-0 gap-5 xl:grid-cols-[190px_minmax(0,1fr)]">
          <aside className={`${showFilters ? "block" : "hidden"} space-y-6 xl:block`}>
            <div>
              <h2 className="mb-3 font-body text-xs font-bold uppercase">Minhas categorias</h2>
              <div className="flex flex-wrap gap-2 xl:flex-col">
                {(Object.keys(CATEGORIES) as CategoryKey[]).map(k => <label key={k} className="flex cursor-pointer items-center gap-2 rounded-lg py-1.5 text-xs">
                  <input type="checkbox" checked={!hiddenCategories.includes(k)} onChange={() => setHiddenCategories(prev => prev.includes(k) ? prev.filter(c => c !== k) : [...prev, k])} className="h-3.5 w-3.5 accent-primary" />
                  <span className={`agenda-marker agenda-${k} h-2 w-2 rounded-full`} />{CATEGORIES[k].label}
                </label>)}
              </div>
              <label className="mt-3 flex cursor-pointer items-center gap-2 border-t pt-3 text-xs text-muted-foreground"><input type="checkbox" checked={hideCompleted} onChange={e => setHideCompleted(e.target.checked)} className="h-3.5 w-3.5 accent-primary" />Ocultar concluídos</label>
            </div>
            <div className="border-t pt-4">
              <h2 className="mb-2 flex items-center gap-2 font-body text-xs font-bold uppercase"><Zap className="h-3.5 w-3.5 text-primary" />Automações</h2>
              <Button variant="ghost" className="h-auto w-full justify-start rounded-lg px-2 py-2.5 text-xs" onClick={() => { openCreateForDay(); setRecurrence("daily"); }}><Repeat className="h-3.5 w-3.5" />Rotina diária<Plus className="ml-auto h-3 w-3" /></Button>
              <Button variant="ghost" className="h-auto w-full justify-start rounded-lg px-2 py-2.5 text-xs" onClick={() => { openCreateForDay(); setRecurrence("weekly"); }}><Repeat className="h-3.5 w-3.5" />Compromisso semanal<Plus className="ml-auto h-3 w-3" /></Button>
              <Button variant="ghost" className="h-auto w-full justify-start rounded-lg px-2 py-2.5 text-xs" onClick={() => { openCreateForDay(); setReminderMinutes("15"); }}><Bell className="h-3.5 w-3.5" />Evento com lembrete<Plus className="ml-auto h-3 w-3" /></Button>
            </div>
          </aside>

          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" className="mr-1 rounded-lg" onClick={() => { setCurrentMonth(now.getMonth()); setCurrentYear(now.getFullYear()); }}>Hoje</Button>
                <Button variant="ghost" size="icon" aria-label="Mês anterior" title="Mês anterior" onClick={handlePrevMonth}><ChevronLeft className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Próximo mês" title="Próximo mês" onClick={handleNextMonth}><ChevronRight className="h-4 w-4" /></Button>
                <h2 className="agenda-month-title ml-1">{monthNames[currentMonth]} <span className="font-normal text-muted-foreground">{currentYear}</span></h2>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="xl:hidden" aria-label="Categorias e automações" title="Categorias e automações" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal className="h-4 w-4" /></Button>
                <div className="flex rounded-lg border bg-muted/50 p-0.5" role="group" aria-label="Visualização da agenda">
                  <Button variant={view === "month" ? "secondary" : "ghost"} size="sm" className="rounded-md" aria-pressed={view === "month"} onClick={() => setView("month")}><CalendarDays className="h-3.5 w-3.5" />Mês</Button>
                  <Button variant={view === "list" ? "secondary" : "ghost"} size="sm" className="rounded-md" aria-pressed={view === "list"} onClick={() => setView("list")}><List className="h-3.5 w-3.5" />Lista</Button>
                </div>
              </div>
            </div>
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar eventos" placeholder="Buscar eventos…" className="rounded-lg pl-9" value={search} onChange={e => setSearch(e.target.value)} /></div>

            {view === "month" ? <div className="overflow-hidden rounded-lg border bg-card">
              <div className="grid grid-cols-7 border-b bg-muted/40 text-center">
                {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map(d => <span key={d} className="py-3 text-[10px] font-semibold text-muted-foreground sm:text-xs">{d}</span>)}
              </div>
              <div className="grid grid-cols-7">
                {blanks.map(i => <div key={`blank-${i}`} className="agenda-day border-b border-r bg-muted/20" />)}
                {days.map(day => {
                  const isToday = isCurrentMonth && day === today;
                  const dayEvts = getEventsForDay(day);
                  const visible = dayEvts.slice(0, 3);
                  const extra = dayEvts.length - visible.length;
                  return <Button key={day} variant="ghost" aria-label={`${day} de ${monthNames[currentMonth]}, ${dayEvts.length} eventos`} onClick={() => openDayDetail(day)} className={`agenda-day relative flex h-auto min-w-0 flex-col items-stretch justify-start gap-1 border-b border-r p-1.5 text-left hover:bg-muted/50 sm:p-2 ${isToday ? "bg-primary/5" : ""}`}>
                    <span className={`mb-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${isToday ? "bg-primary text-primary-foreground" : "text-foreground"}`}>{day}</span>
                    {visible.map(evt => <span key={evt.id} title={evt.title} className={`agenda-event agenda-${normalizeCategory(evt.category)} ${evt.is_completed ? "agenda-completed" : ""} min-w-0 rounded-sm px-1 py-1 text-[10px] leading-tight`}>
                      <span className="hidden truncate sm:block"><span className="agenda-event-title">{evt.start_time ? `${formatTime(evt.start_time)} ` : ""}{evt.title}</span></span>
                      <span className={`agenda-marker agenda-${normalizeCategory(evt.category)} mx-auto block h-1.5 w-1.5 rounded-full sm:hidden`} />
                    </span>)}
                    {extra > 0 && <span className="text-[9px] text-muted-foreground">+{extra}</span>}
                  </Button>;
                })}
              </div>
            </div> : <div className="overflow-hidden rounded-lg border bg-card">
              <div className="flex justify-between border-b bg-muted/40 px-4 py-3 text-xs font-semibold"><span>Compromissos</span><span>{monthEvents.length} eventos</span></div>
              {days.filter(day => getEventsForDay(day).length > 0).map(day => <div key={day} className="border-b last:border-b-0">
                <div className="flex items-center gap-2 bg-muted/20 px-4 py-2 text-xs font-semibold"><span className="text-primary">{day}</span><span className="text-muted-foreground">{new Date(currentYear, currentMonth, day).toLocaleDateString("pt-BR", { weekday: "long", month: "long" })}</span></div>
                {getEventsForDay(day).map(evt => <div key={evt.id} className="flex items-center gap-2 px-3 py-2">
                  <Button size="icon" variant="ghost" aria-label={`${evt.is_completed ? "Reabrir" : "Concluir"} ${evt.title}`} onClick={() => toggleComplete(evt)} className={`h-8 w-8 shrink-0 ${evt.is_completed ? "agenda-completed" : ""}`}><Check className={`h-4 w-4 ${evt.is_completed ? "text-primary" : "text-muted-foreground"}`} /></Button>
                  <Button variant="ghost" className="h-auto min-w-0 flex-1 justify-start whitespace-normal rounded-md px-2 py-2 text-left" onClick={() => openEditEvent(evt)}>
                    <span className={`agenda-marker agenda-${normalizeCategory(evt.category)} h-2 w-2 shrink-0 rounded-full`} />
                    <span className="min-w-0 flex-1"><span className={`block break-words text-sm ${evt.is_completed ? "line-through text-muted-foreground" : ""}`}>{evt.title}</span><span className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">{CATEGORIES[normalizeCategory(evt.category)].label}{evt.start_time && <span>{formatTime(evt.start_time)}{evt.end_time && ` – ${formatTime(evt.end_time)}`}</span>}{evt.recurrence && evt.recurrence !== "none" && <Repeat className="h-3 w-3" />}{evt.reminder_minutes !== null && <Bell className="h-3 w-3" />}</span></span>
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${evt.title}`} title="Excluir evento" className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => deleteEvent(evt.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>)}
              </div>)}
              {monthEvents.length === 0 && <div className="flex flex-col items-center gap-3 px-4 py-10 text-center"><CalendarDays className="h-7 w-7 text-muted-foreground" /><p className="text-sm text-muted-foreground">Nenhum evento neste mês{search ? " para esta busca" : ""}.</p><Button variant="outline" size="sm" onClick={() => openCreateForDay()}><Plus className="h-4 w-4" />Agendar evento</Button></div>}
            </div>}
            <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground sm:hidden">{(Object.keys(CATEGORIES) as CategoryKey[]).map(k => <span key={k} className="flex items-center gap-1"><span className={`agenda-marker agenda-${k} h-1.5 w-1.5 rounded-full`} />{CATEGORIES[k].label}</span>)}</div>
          </div>
        </div>
      </section>

      {/* Day detail dialog */}
      <Dialog open={showDayDialog} onOpenChange={setShowDayDialog}>
        <DialogContent className="max-w-sm mx-auto max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-base">
              {dayDialogDay} de {monthNames[currentMonth]}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-2">
            {dayDialogEvts.map(evt => {
              const cat = CATEGORIES[normalizeCategory(evt.category)];
              return (
                <div key={evt.id} className="flex items-center gap-2 p-2 rounded-lg bg-muted/40 group">
                  <Button variant="ghost" size="icon" aria-label={`${evt.is_completed ? "Reabrir" : "Concluir"} ${evt.title}`}
                    onClick={() => toggleComplete(evt)}
                    className={`flex-shrink-0 rounded-full border-2 flex items-center justify-center transition-all ${
                      evt.is_completed ? "bg-primary border-primary" : "border-muted-foreground/40 hover:border-primary"
                    }`}

                  >
                    {evt.is_completed && <Check className="h-2.5 w-2.5 text-primary-foreground" />}
                  </Button>
                  <span className={`agenda-marker agenda-${normalizeCategory(evt.category)} w-1 h-8 rounded-full flex-shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-body font-semibold truncate ${evt.is_completed ? "line-through text-muted-foreground" : "text-foreground"}`}>
                      {evt.title}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`agenda-event agenda-${normalizeCategory(evt.category)} text-[10px] font-body px-1.5 py-0.5 rounded`}>
                        {cat.label}
                      </span>
                      {evt.start_time && (
                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                          <Clock className="h-2.5 w-2.5" />
                          {formatTime(evt.start_time)}{evt.end_time && `, ${formatTime(evt.end_time)}`}
                        </span>
                      )}
                      {evt.recurrence && evt.recurrence !== "none" && (
                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                          <Repeat className="h-2.5 w-2.5" />
                          {RECURRENCE_OPTIONS.find(o => o.value === evt.recurrence)?.label}
                        </span>
                      )}
                      {evt.reminder_minutes !== null && (
                        <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                          <Bell className="h-2.5 w-2.5" />
                          {REMINDER_OPTIONS.find(r => r.value === String(evt.reminder_minutes))?.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Button variant="ghost" size="icon" aria-label={`Editar ${evt.title}`} className="h-8 w-8 text-muted-foreground" onClick={() => openEditEvent(evt)}>
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Excluir ${evt.title}`} className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => deleteEvent(evt.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              );
            })}

            <Button
              onClick={() => { setShowDayDialog(false); openCreateForDay(dayDialogDay ?? undefined); }}
              variant="outline"
              className="w-full font-body"
            >
              <Plus className="h-4 w-4 mr-1" /> Adicionar evento neste dia
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create/Edit Event Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-sm mx-auto max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-base">
              {editingEvent ? "Editar Evento" : `Agendar, ${selectedDateStr}`}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <Input aria-label="Título do evento" placeholder="Título do evento" value={title} onChange={e => setTitle(e.target.value)} className="font-body" />
            <Textarea placeholder="Descrição (opcional)" value={description} onChange={e => setDescription(e.target.value)} className="font-body resize-none" rows={2} />

            <div>
              <label className="text-xs text-muted-foreground font-body mb-1 block">Data</label>
              <Input aria-label="Data do evento" type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} className="font-body text-sm" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-muted-foreground font-body mb-1 block">Início</label>
                <Input aria-label="Início" type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="font-body text-sm" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground font-body mb-1 block">Fim</label>
                <Input aria-label="Fim" type="time" value={endTime} onChange={e => setEndTime(e.target.value)} className="font-body text-sm" />
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground font-body mb-1 block">Categoria</label>
              <select aria-label="Categoria" value={category} onChange={e => setCategory(e.target.value as CategoryKey)} className="h-10 w-full rounded-lg border bg-background px-3 text-sm">
                {(Object.keys(CATEGORIES) as CategoryKey[]).map(k => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}
              </select>
            </div>

            <div className="space-y-3 border-t pt-3">
              <h3 className="flex items-center gap-2 font-body text-xs font-bold"><Zap className="h-3.5 w-3.5 text-primary" />Automações do evento</h3>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs text-muted-foreground"><Repeat className="h-3 w-3" />Repetir</label>
                <select aria-label="Repetir" value={recurrence} onChange={e => setRecurrence(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 text-sm">{RECURRENCE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}</select>
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs text-muted-foreground"><Bell className="h-3 w-3" />Lembrete</label>
                <select aria-label="Lembrete" value={reminderMinutes} onChange={e => setReminderMinutes(e.target.value)} className="h-10 w-full rounded-lg border bg-background px-3 text-sm">{REMINDER_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}</select>
              </div>
            </div>

            <Button onClick={handleSaveEvent} disabled={!title.trim() || !eventDate} className="w-full rounded-lg">
              {editingEvent ? "Salvar Alterações" : "Agendar Evento"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
