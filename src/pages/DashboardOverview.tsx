import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { IconAlertTriangle, IconCalendarPlus, IconLink, IconListDetails, IconPlus, IconUserPlus, IconUsers } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { CalendarWidget, type CalendarEvent } from '@/components/widgets/CalendarWidget';
import { RecordDoorLink } from '@/components/widgets/RecordDoorLink';
import { Button } from '@/components/ui/button';
import { extractRecordId } from '@/services/livingAppsService';
import { formatDateTime } from '@/lib/formatters';
import { countOf } from '@/config/plan';
import { gruss, namen, useClock } from '@/lib/polish';
import { appLabel, dateFnsLocale, tx } from '@/i18n';

const FLOW_PROGRAMM = '#/intents/programmpunkte-erfassen';
const FLOW_ANMELDUNG = '#/intents/anmeldung-erfassen';
const goTo = (hash: string) => () => { window.location.hash = hash; };

type Filter = 'all' | 'ohne' | 'voll';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { veranstaltungen, programmpunkte, anmeldungen } = data;
  const crud = useEntityCrud(data, {
    footer: (top) => top.type === 'veranstaltungen'
      ? { label: tx('Anmeldung erfassen'), onClick: goTo(FLOW_ANMELDUNG) }
      : undefined,
  });
  const clock = useClock();
  const today = format(clock, 'yyyy-MM-dd');
  const [filter, setFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);
  const [linkFor, setLinkFor] = useState<string | null>(null);

  // Per Veranstaltung: Personen angemeldet, Programmpunkte
  const stats = useMemo(() => {
    const booked = new Map<string, number>();
    const regs = new Map<string, number>();
    anmeldungen.forEach(a => {
      const id = extractRecordId(a.fields.veranstaltung);
      if (!id) return;
      booked.set(id, (booked.get(id) ?? 0) + (a.fields.anzahl_personen ?? 1));
      regs.set(id, (regs.get(id) ?? 0) + 1);
    });
    const points = new Map<string, number>();
    programmpunkte.forEach(p => {
      const id = extractRecordId(p.fields.veranstaltung);
      if (id) points.set(id, (points.get(id) ?? 0) + 1);
    });
    return { booked, regs, points };
  }, [anmeldungen, programmpunkte]);

  const rows = useMemo(() => veranstaltungen
    .map(v => {
      const max = v.fields.max_plaetze ?? 0;
      const booked = stats.booked.get(v.record_id) ?? 0;
      return {
        v, max, booked,
        free: max - booked,
        points: stats.points.get(v.record_id) ?? 0,
        day: (v.fields.beginn ?? '').slice(0, 10),
      };
    })
    .sort((a, b) => (a.v.fields.beginn ?? '').localeCompare(b.v.fields.beginn ?? '')),
  [veranstaltungen, stats]);

  const upcoming = rows.filter(r => r.day >= today);
  const ohne = upcoming.filter(r => r.points === 0);
  const voll = upcoming.filter(r => r.max > 0 && r.booked / r.max >= 0.9 && r.booked <= r.max);
  const ueberbucht = rows.filter(r => r.max > 0 && r.booked > r.max);
  const totalMax = upcoming.reduce((s, r) => s + r.max, 0);
  const totalBooked = upcoming.reduce((s, r) => s + r.booked, 0);
  const pct = totalMax > 0 ? Math.round((totalBooked / totalMax) * 100) : 0;

  const visible = filter === 'ohne' ? ohne : filter === 'voll' ? voll : rows;
  const events: CalendarEvent[] = visible.filter(r => r.v.fields.beginn).map(r => ({
    id: r.v.record_id,
    start: r.v.fields.beginn as string,
    title: r.v.fields.titel ?? '',
    subtitle: r.max > 0 ? tx`${r.booked} / ${r.max} Plätze` : r.v.fields.spielort_name,
    tone: r.booked > r.max && r.max > 0 ? 'destructive' : r.points === 0 ? 'warning' : r.max > 0 && r.booked / r.max >= 0.9 ? 'primary' : 'default',
  }));

  const neueste = [...crud.enriched.anmeldungen]
    .sort((a, b) => (b.createdat ?? '').localeCompare(a.createdat ?? ''))
    .slice(0, 8);

  const openVeranstaltung = (id: string) => {
    const rec = veranstaltungen.find(v => v.record_id === id);
    if (rec) crud.veranstaltungen.openDetail(rec);
  };

  const todays = upcoming.filter(r => r.day === today);
  const next = upcoming[0];
  const context = todays.length > 0
    ? tx`Heute: ${namen(todays.map(r => r.v.fields.titel ?? ''))}.`
    : next
      ? tx`Als Nächstes: ${next.v.fields.titel ?? ''} am ${formatDateTime(next.v.fields.beginn)}.`
      : tx`Noch keine anstehende Veranstaltung geplant.`;

  const listRows = showAll ? upcoming : upcoming.slice(0, 8);
  const empty = veranstaltungen.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{context}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={goTo(FLOW_PROGRAMM)}>
            <IconListDetails size={16} className="shrink-0" /> {tx('Programmpunkte erfassen')}
          </Button>
          <Button variant="outline" onClick={goTo(FLOW_ANMELDUNG)}>
            <IconUserPlus size={16} className="shrink-0" /> {tx('Anmeldung erfassen')}
          </Button>
          {crud.veranstaltungen.canWrite && (
            <Button onClick={() => crud.veranstaltungen.openCreate({})}>
              <IconPlus size={16} className="shrink-0" /> {tx('Neue Veranstaltung')}
            </Button>
          )}
        </div>
      </div>

      <DashboardGrid
        variant="split"
        hero={empty ? (
          <HeroBanner
            icon={<IconCalendarPlus size={18} />}
            action={{ label: tx('Erste Veranstaltung anlegen'), onClick: () => crud.veranstaltungen.openCreate({}) }}
          >
            {tx('Richte die Kulturtage ein: Lege die erste Veranstaltung an, danach kommen Programmpunkte und Anmeldungen.')}
          </HeroBanner>
        ) : ueberbucht.length > 0 ? (
          <HeroBanner
            icon={<IconAlertTriangle size={18} />}
            action={{ label: tx('Veranstaltung öffnen'), onClick: () => openVeranstaltung(ueberbucht[0].v.record_id) }}
          >
            <b>{namen(ueberbucht.map(r => r.v.fields.titel ?? ''))}</b>{' '}
            {tx`ist überbucht — ${ueberbucht[0].booked} Personen bei ${ueberbucht[0].max} Plätzen.`}
          </HeroBanner>
        ) : undefined}
        kpis={empty ? undefined : (
          <StatStrip>
            <StatStripItem
              title={tx('Auslastung anstehend')}
              value={totalMax > 0 ? `${pct} %` : '–'}
              icon={<IconUsers size={18} className="text-muted-foreground" />}
              tone={pct >= 90 ? 'warning' : 'default'}
            />
            <StatStripItem
              title={tx('Ohne Programmpunkte')}
              value={ohne.length}
              icon={<IconListDetails size={18} className="text-muted-foreground" />}
              tone={ohne.length > 0 ? 'warning' : 'default'}
              onClick={() => setFilter(f => (f === 'ohne' ? 'all' : 'ohne'))}
              active={filter === 'ohne'}
            />
            <StatStripItem
              title={tx('Fast ausgebucht')}
              value={voll.length}
              icon={<IconUsers size={18} className="text-muted-foreground" />}
              onClick={() => setFilter(f => (f === 'voll' ? 'all' : 'voll'))}
              active={filter === 'voll'}
            />
          </StatStrip>
        )}
        aside={
          <>
            <WorkList
              title={tx('Ohne Programmpunkte')}
              icon={<IconListDetails size={14} />}
              items={ohne.map(r => ({
                id: r.v.record_id,
                title: r.v.fields.titel ?? '',
                secondLine: <><span className="font-medium text-amber-600">{tx('Programm fehlt')}</span><span className="text-muted-foreground"> · {formatDateTime(r.v.fields.beginn)}</span></>,
                action: { label: tx('Erfassen'), onClick: goTo(FLOW_PROGRAMM) },
              }))}
              onItemClick={openVeranstaltung}
              empty={{
                text: next
                  ? tx`Alle anstehenden Veranstaltungen haben ein Programm — nächste: ${next.v.fields.titel ?? ''}.`
                  : tx('Keine anstehenden Veranstaltungen.'),
              }}
            />
            <WorkList
              title={tx('Neueste Anmeldungen')}
              icon={<IconUserPlus size={14} />}
              items={neueste.map(a => ({
                id: a.record_id,
                title: `${a.fields.vorname ?? ''} ${a.fields.nachname ?? ''}`.trim(),
                secondLine: <span className="text-muted-foreground">{a.veranstaltungName} · {tx`${a.fields.anzahl_personen ?? 1} Pers.`}</span>,
              }))}
              onItemClick={id => {
                const rec = anmeldungen.find(a => a.record_id === id);
                if (rec) crud.anmeldungen.openDetail(rec);
              }}
              empty={{
                text: tx('Noch keine Anmeldungen eingegangen.'),
                action: { label: tx('Anmeldung erfassen'), onClick: goTo(FLOW_ANMELDUNG) },
              }}
            />
          </>
        }
        primary={
          <div className="space-y-6">
            <CalendarWidget
              events={events}
              defaultView="month"
              defaultDate={next ? new Date(`${next.day}T12:00:00`) : clock}
              locale={dateFnsLocale()}
              onEventClick={ev => openVeranstaltung(ev.id)}
            />
            {!empty && (
              <section className="rounded-[27px] bg-card p-5 shadow-lg overflow-hidden">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <IconUsers size={14} />
                  <span>{tx('Auslastung & Anmeldelinks')}</span>
                </h2>
                <ul className="mt-3 divide-y divide-border">
                  {listRows.map(r => {
                    const share = r.max > 0 ? Math.min(100, Math.round((r.booked / r.max) * 100)) : 0;
                    const over = r.max > 0 && r.booked > r.max;
                    return (
                      <li key={r.v.record_id} className="py-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button type="button" onClick={() => openVeranstaltung(r.v.record_id)} className="min-w-0 text-left">
                            <div className="truncate text-sm font-medium">{r.v.fields.titel}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {formatDateTime(r.v.fields.beginn)} · {r.v.fields.spielort_name}
                              {r.points === 0 && <span className="font-medium text-amber-600"> · {tx('Ohne Programmpunkte')}</span>}
                            </div>
                          </button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setLinkFor(l => (l === r.v.record_id ? null : r.v.record_id))}
                          >
                            <IconLink size={14} className="shrink-0" /> {tx('Anmeldelink')}
                          </Button>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                            <div className={`h-full rounded-full ${over ? 'bg-destructive' : share >= 90 ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${share}%` }} />
                          </div>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {r.max > 0
                              ? (r.free >= 0 ? tx`${r.booked} von ${r.max} belegt · ${r.free} frei` : tx`${r.booked} von ${r.max} belegt`)
                              : tx`${r.booked} angemeldet`}
                          </span>
                        </div>
                        {linkFor === r.v.record_id && (
                          <div className="rounded-xl bg-muted/50 p-3">
                            <RecordDoorLink page="veranstaltung-anmelden" recordId={r.v.record_id} qr />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {upcoming.length > 8 && (
                  <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll(s => !s)}>
                    {showAll ? tx('Weniger anzeigen') : tx`Alle ${upcoming.length} anzeigen`}
                  </Button>
                )}
              </section>
            )}
          </div>
        }
      />
      {crud.surfaces}
    </div>
  );
}
