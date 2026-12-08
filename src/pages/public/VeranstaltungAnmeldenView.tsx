import { useEffect, useRef, type ReactNode } from 'react';
import { IconCalendarEvent, IconLoader2, IconMapPin, IconUsers } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { tx } from '@/i18n';
import { useVeranstaltungAnmeldenPage } from '@/lib/journey/pages/VeranstaltungAnmelden';
import { Bound } from '@/components/blocks/Bound';
import { FieldErrorSummary } from '@/components/blocks/FieldErrorSummary';
import { SuccessCard } from '@/components/blocks/SuccessStep';
import { PublicShell } from '@/components/PublicShell';
import { CustomSlot } from '@/components/public/CustomSlot';

const SLUG = 'veranstaltung-anmelden';

export default function VeranstaltungAnmeldenView() {
  const page = useVeranstaltungAnmeldenPage();
  const e = page.entry;
  const thanksRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (page.state === 'sent') thanksRef.current?.focus?.();
  }, [page.state]);

  if (page.state === 'loading') return <PublicShell loading />;
  if (page.state === 'unavailable') {
    return (
      <PublicShell>
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-sm">{tx('Die Seite konnte gerade nicht geladen werden.')}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Erneut versuchen')}</Button>
        </div>
      </PublicShell>
    );
  }
  if (page.state === 'missing-link') {
    return (
      <PublicShell>
        <p className="text-sm" role="alert" data-public-link-invalid="">
          {page.base.linkedId
            ? tx('Dieser Link ist nicht mehr gültig. Bitte den aktuellen Link oder QR-Code verwenden.')
            : tx('Dieser Link ist unvollständig. Bitte öffne den Link, den du bekommen hast.')}
        </p>
      </PublicShell>
    );
  }

  const free = e.subject ? e.capacity?.free(e.subject) ?? null : null;
  const places: ReactNode = free === null ? null : (
    <p
      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${free > 0 ? 'bg-muted/60' : 'bg-destructive/10 text-destructive'}`}
      data-entry-places={free}
    >
      <IconUsers size={18} stroke={1.5} className="shrink-0" aria-hidden="true" />
      {free > 0
        ? (free === 1 ? tx('Noch 1 Platz frei') : tx('Noch {n} Plätze frei').replace('{n}', String(free)))
        : e.capacity?.waitlist ? tx('Ausgebucht — Anmeldung auf die Warteliste') : tx('Ausgebucht')}
    </p>
  );

  const points = page.lists.programmpunkte;
  const program: ReactNode = points && points.records.length > 0 ? (
    <section className="flex flex-col gap-3" data-entry-program="">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <IconCalendarEvent size={18} stroke={1.5} className="shrink-0 text-primary" aria-hidden="true" />
        {tx('Programm')}
      </h2>
      <ol className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {points.records.map(r => {
          const when = points.text(r, 'beginn');
          const where = points.text(r, 'ort_name');
          const about = points.text(r, 'beschreibung');
          return (
            <li key={r.id} className="flex flex-col gap-0.5 p-3 sm:p-4">
              {when ? <span className="text-xs font-medium text-primary">{when}</span> : null}
              <span className="min-w-0 font-semibold leading-snug">{points.text(r, 'titel')}</span>
              {where ? (
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <IconMapPin size={14} stroke={1.5} className="shrink-0" aria-hidden="true" />{where}
                </span>
              ) : null}
              {about ? <span className="whitespace-pre-line text-sm text-muted-foreground">{about}</span> : null}
            </li>
          );
        })}
      </ol>
    </section>
  ) : null;

  const blocks = (place: 'before' | 'after'): ReactNode => e.displayBlocks.filter(b => b.place === place).map(b => (
    <CustomSlot key={b.contract.id} slot={`${SLUG}/${b.contract.id}`} contract={b.contract} fallback={null} />
  ));

  const more = page.base.linkedId ? (
    <p className="text-sm">
      <a
        className="inline-flex min-h-11 items-center text-primary underline underline-offset-2"
        href={`#/public/programmuebersicht?veranstaltung=${page.base.linkedId}`}
      >
        {tx('Alle Programmpunkte ansehen')}
      </a>
    </p>
  ) : null;

  let body: ReactNode;
  if (e.uncertain && page.state !== 'sent') {
    body = (
      <div className="flex flex-col items-start gap-3" role="alert" data-entry-state="uncertain">
        <p className="text-sm">{e.uncertain}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Neu laden')}</Button>
      </div>
    );
  } else if (page.state === 'empty') {
    body = (
      <div className="flex flex-col items-start gap-3" data-entry-state="empty">
        <p className="text-sm text-muted-foreground">{tx('Für diese Veranstaltung ist gerade keine Anmeldung möglich. Schau später noch einmal vorbei.')}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Neu laden')}</Button>
      </div>
    );
  } else if (page.state === 'sent') {
    body = (
      <div className="flex flex-col gap-6" data-entry-state="done">
        <SuccessCard
          focusRef={thanksRef}
          tabIndex={-1}
          className="outline-none"
          role="status"
          heading={e.waiting ? tx('Danke — du stehst auf der Warteliste.') : tx('Danke — du bist angemeldet.')}
          headingProps={{ 'data-entry-waiting': e.waiting ? '' : undefined }}
          rows={[
            ...(e.subject ? [{ key: 'subject', label: tx('Veranstaltung'), value: page.heading }] : []),
            ...e.sent.map(row => ({ key: row.key, label: row.label, value: row.value })),
          ]}
          rowsProps={{ 'data-entry-sent': '' }}
          actions={(
            <Button type="button" variant="outline" className="min-h-11" onClick={e.another} data-journey-again="">
              {tx('Weitere Person anmelden')}
            </Button>
          )}
        />
        {program}
        {more}
      </div>
    );
  } else {
    const grid = (
      <div className="grid gap-3 sm:grid-cols-2" data-entry-fields="">
        {e.fields.map(k => {
          const fb = e.fieldBlock(k);
          const drawn = <Bound key={k} form={e.form} name={k} />;
          return fb ? <div key={k} className="sm:col-span-2"><CustomSlot slot={`${SLUG}/${fb.id}`} contract={fb} fallback={drawn} /></div> : drawn;
        })}
      </div>
    );
    const sendState = e.submit.offline ? (
      <p role="status" className="rounded-xl bg-muted px-3 py-2 text-sm" data-entry-offline="">
        {tx('Keine Verbindung — deine Eingaben sind gesichert. Sobald das Netz wieder da ist, senden wir sie automatisch.')}
      </p>
    ) : e.submit.limited ? (
      <p role="status" className="rounded-xl bg-muted px-3 py-2 text-sm">{tx('Gerade sind viele gleichzeitig hier — wir senden gleich noch einmal.')}</p>
    ) : e.submit.error ? (
      <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{e.submit.error.message}</p>
    ) : null;
    body = (
      <div className="flex flex-col gap-6">
        {blocks('before')}
        {places}
        {program}
        {blocks('after')}
        <form onSubmit={ev => { void e.send(ev); }} noValidate className="flex flex-col gap-4" data-entry-state="form">
          <h2 className="text-base font-semibold">{tx('Jetzt anmelden')}</h2>
          {e.tried ? <FieldErrorSummary forms={[e.form]} /> : null}
          {grid}
          {sendState}
          <div>
            <Button type="submit" disabled={e.submit.submitting} className="min-h-11 w-full sm:w-auto" data-journey-confirm="">
              {e.submit.submitting ? <IconLoader2 size={16} stroke={1.5} className="mr-2 animate-spin" aria-hidden="true" /> : null}
              {e.submit.submitting ? tx('Wird gesendet …') : tx('Anmelden')}
            </Button>
          </div>
        </form>
        {more}
      </div>
    );
  }

  const facts = page.facts.filter(f => f.key !== 'beschreibung' || f.text);
  return (
    <PublicShell title={page.heading} description={page.lead || undefined} head="invitation" facts={facts}>
      {body}
    </PublicShell>
  );
}
