import { useMemo, useState } from 'react';
import { IconSearch, IconMapPin, IconClock } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { tx } from '@/i18n';
import { useProgrammuebersichtPage } from '@/lib/journey/pages/Programmuebersicht';
import { MapWidget } from '@/components/widgets/MapWidget';
import { PublicShell } from '@/components/PublicShell';

export default function ProgrammuebersichtView() {
  const page = useProgrammuebersichtPage();
  const [sparte, setSparte] = useState<string | null>(null);
  const l = page.list;
  const punkte = page.lists.programmpunkte;

  const sparten = useMemo(() => {
    const seen: string[] = [];
    for (const r of l.records) {
      const s = l.text(r, 'sparte');
      if (s && !seen.includes(s)) seen.push(s);
    }
    return seen;
  }, [l]);

  if (page.state === 'loading') return <PublicShell loading />;
  if (page.state === 'missing-link') {
    return (
      <PublicShell>
        <p className="text-sm" role="alert" data-public-link-invalid="">
          {tx('Dieser Link ist unvollständig. Bitte öffne den Link, den du bekommen hast.')}
        </p>
      </PublicShell>
    );
  }
  if (page.state === 'unavailable' || l.status === 'error') {
    return (
      <PublicShell>
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-sm">{tx('Die Seite konnte gerade nicht geladen werden.')}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Erneut versuchen')}</Button>
        </div>
      </PublicShell>
    );
  }

  const events = sparte ? l.records.filter(r => l.text(r, 'sparte') === sparte) : l.records;
  const q = l.query.trim().toLowerCase();
  const pointsOf = (title: string) =>
    punkte.records.filter(p => punkte.text(p, 'veranstaltung') === title && (!q || [punkte.text(p, 'titel'), punkte.text(p, 'ort_name'), punkte.text(p, 'beschreibung')].some(t => t.toLowerCase().includes(q))));

  const markers = events.flatMap(r => {
    const p = l.place(r);
    return p ? [{ id: r.id, lat: p.lat, long: p.long, title: l.text(r, 'titel') || '—', subtitle: l.text(r, 'spielort_name') || p.info || undefined }] : [];
  });

  const chip = (active: boolean) =>
    `min-h-11 min-w-11 rounded-full border px-4 text-sm font-medium ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground'}`;

  return (
    <PublicShell title={page.heading} description={page.lead || undefined} head="invitation" wide>
      <div className="flex flex-col gap-5">
        <label className="relative block">
          <span className="sr-only">{tx('Suchen')}</span>
          <IconSearch size={18} stroke={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={l.query} onChange={ev => l.setQuery(ev.target.value)} placeholder={tx('Suchen')} className="min-h-11 pl-9" data-list-search="" />
        </label>

        {sparten.length > 0 ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label={tx('Sparte')}>
            <button type="button" className={chip(sparte === null)} aria-pressed={sparte === null} onClick={() => setSparte(null)}>{tx('Alle')}</button>
            {sparten.map(s => (
              <button key={s} type="button" className={chip(sparte === s)} aria-pressed={sparte === s} onClick={() => setSparte(sparte === s ? null : s)}>{s}</button>
            ))}
          </div>
        ) : null}

        {markers.length > 0 ? (
          <div className="h-72 overflow-hidden rounded-2xl border border-border sm:h-96" data-list-map="">
            <MapWidget markers={markers} />
          </div>
        ) : null}

        <p className="text-sm text-muted-foreground" aria-live="polite">
          {events.length === 1 ? tx('1 Veranstaltung') : tx('{n} Veranstaltungen').replace('{n}', String(events.length))}
        </p>

        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-list-empty="">
            {l.total > 0 ? tx('Nichts gefunden. Ändere die Suche oder die Auswahl.') : tx('Hier ist noch nichts eingetragen.')}
          </p>
        ) : (
          <ul className="flex flex-col gap-4" data-list-records="cards">
            {events.map(r => {
              const title = l.text(r, 'titel') || '—';
              const pts = pointsOf(title);
              const when = l.text(r, 'beginn');
              const where = [l.text(r, 'spielort_name'), l.text(r, 'ort')].filter(Boolean).join(', ');
              return (
                <li key={r.id} className="overflow-hidden rounded-2xl border border-border bg-card p-4" data-list-record={r.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 text-lg font-semibold leading-snug">{title}</p>
                    {l.text(r, 'sparte') ? (
                      <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{l.text(r, 'sparte')}</span>
                    ) : null}
                  </div>
                  <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
                    {when ? <p className="flex items-center gap-2"><IconClock size={16} className="shrink-0" aria-hidden="true" />{when}</p> : null}
                    {where ? <p className="flex items-center gap-2"><IconMapPin size={16} className="shrink-0" aria-hidden="true" />{where}</p> : null}
                  </div>
                  {pts.length > 0 ? (
                    <div className="mt-3 border-t border-border pt-3">
                      <p className="mb-2 text-sm font-medium">{tx('Programmpunkte')}</p>
                      <ul className="flex flex-col gap-2">
                        {pts.map(p => (
                          <li key={p.id} className="text-sm">
                            <p className="font-medium">{punkte.text(p, 'titel')}</p>
                            <p className="text-muted-foreground">
                              {[punkte.text(p, 'beginn'), punkte.text(p, 'ort_name')].filter(Boolean).join(' · ')}
                            </p>
                            {punkte.text(p, 'beschreibung') ? <p className="whitespace-pre-line">{punkte.text(p, 'beschreibung')}</p> : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PublicShell>
  );
}
