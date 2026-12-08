/**
 * Anmeldung telefonisch erfassen — 3-Schritt-Wizard.
 * Steps: 1) Veranstaltung wählen → 2) Vorname, Nachname, E-Mail, Anzahl Personen → 3) Platzprüfung & speichern.
 * Reads: veranstaltungen (Pick), anmeldungen (bereits belegte Plätze). Writes: anmeldungen (via useAnmeldungErfassenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, BudgetTracker, SummaryStep, SuccessStep.
 */
import { useRef, useState } from 'react';
import { IconAlertTriangle } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { BudgetTracker } from '@/components/blocks/BudgetTracker';
import { fieldText, fieldNumber, fieldDate, refFilter, useLiveList } from '@/lib/journey';
import { useAnmeldungErfassenFlow } from '@/lib/journey/flows/AnmeldungErfassen';
import { tx } from '@/i18n';

export default function AnmeldungErfassenPage() {
  const [step, setStep] = useState(1);
  // The check runs at submit time with fresh reads; it needs the current form values.
  const latest = useRef<{ eventId: string; persons: number }>({ eventId: '', persons: 0 });

  const flow = useAnmeldungErfassenFlow({
    steps: { veranstaltung: 1, vorname: 2, nachname: 2, email: 2, anzahl_personen: 2 },
    items: {
      veranstaltung: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldDate(r, 'beginn'), fieldText(r, 'spielort_name')].filter(Boolean).join(' · '),
      }),
    },
    check: async ({ port }) => {
      const { eventId, persons } = latest.current;
      if (!eventId) return null;
      const event = await port.get('veranstaltungen', eventId);
      const max = event ? fieldNumber(event, 'max_plaetze') : null;
      if (max == null) return null;
      const existing = await port.list('anmeldungen', { filter: refFilter('veranstaltung', eventId), limit: 1000 });
      const taken = existing.reduce((sum, a) => sum + (fieldNumber(a, 'anzahl_personen') ?? 0), 0);
      return max - taken < persons ? tx('Es sind nicht mehr genug Plätze frei.') : null;
    },
  });

  const form = flow.forms.anmeldungen;
  const eventId = (form.get('veranstaltung') as string | undefined) ?? '';
  const persons = Number(form.get('anzahl_personen') ?? 0) || 0;
  latest.current = { eventId, persons };

  const event = eventId ? flow.picks.veranstaltung.recordOf(eventId) : undefined;
  const maxPlaetze = event ? fieldNumber(event, 'max_plaetze') ?? 0 : 0;

  const taken = useLiveList(flow.port, 'anmeldungen', {
    intervalMs: 0,
    list: { filter: eventId ? refFilter('veranstaltung', eventId) : undefined, limit: 1000 },
    enabled: Boolean(eventId),
  });
  const belegt = taken.records.reduce((sum, a) => sum + (fieldNumber(a, 'anzahl_personen') ?? 0), 0);
  const frei = maxPlaetze - belegt;
  const tooMany = Boolean(eventId) && taken.loaded && persons > frei;

  return (
    <IntentWizardShell
      title={tx('Anmeldung erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine telefonische Anmeldung aufnehmen und vorher die freien Plätze prüfen.'),
        needs: [tx('Name und E-Mail der anrufenden Person'), tx('Gewünschte Veranstaltung'), tx('Anzahl Personen')],
      }}
    >
      <WizardStep label={tx('Veranstaltung')} description={tx('Für welche Veranstaltung möchte die Person sich anmelden?')}>
        <EntitySelectStep
          {...flow.picks.veranstaltung.select}
          {...flow.pick('veranstaltung')}
          searchPlaceholder={tx('Titel der Veranstaltung …')}
        />
      </WizardStep>

      <WizardStep label={tx('Angaben')} description={tx('Wer meldet sich an und mit wie vielen Personen?')} needs={['veranstaltung']}>
        <div className="space-y-4">
          <Bound form={form} name="vorname" />
          <Bound form={form} name="nachname" />
          <Bound form={form} name="email" />
          <Bound form={form} name="anzahl_personen" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => {
              if (!flow.validateStep(2)) return false;
              if (persons < 1) return tx('Bitte mindestens eine Person angeben.');
              return true;
            }}
            nextStepLabel={tx('Platzprüfung')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')} description={tx('Plätze prüfen und die Anmeldung speichern.')} needs={['veranstaltung', 'anzahl_personen']}>
        {!flow.submit.done && (
          <div className="space-y-4">
            {maxPlaetze > 0 && (
              <BudgetTracker
                format="count"
                unit={tx('Plätze')}
                budget={maxPlaetze}
                booked={belegt + persons}
                label={tx('Auslastung inklusive dieser Anmeldung')}
              />
            )}
            {tooMany && (
              <div className="flex items-start gap-2 rounded-xl border border-border bg-red-100 p-3 text-sm text-red-700">
                <IconAlertTriangle size={18} className="mt-0.5 shrink-0" />
                <span>
                  {tx`Nur noch ${Math.max(frei, 0)} Plätze frei — gewünscht sind ${persons}. Bitte die Anzahl anpassen.`}
                </span>
              </div>
            )}
            <SummaryStep
              forms={flow.formList}
              submit={flow.submit}
              whatHappensNext={tx('Die Anmeldung wird gespeichert und belegt sofort Plätze der Veranstaltung.')}
            />
            <StepNav onBack={() => setStep(2)} hideBack={false} nextDisabled>
              <span className="text-xs text-muted-foreground">{tx('Zum Speichern bestätigst du oben.')}</span>
            </StepNav>
          </div>
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Programmpunkte erfassen'), href: '#/intents/programmpunkte-erfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
