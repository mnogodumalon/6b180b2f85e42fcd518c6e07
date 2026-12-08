/**
 * Programmpunkte erfassen — 3-Schritt-Wizard.
 * Steps: 1) Veranstaltung wählen → 2) Mehrere Programmpunkte erfassen → 3) Prüfen & speichern.
 * Reads: veranstaltungen. Writes: programmpunkte (mehrere pro Durchlauf).
 * Composes: IntentWizardShell, EntitySelectStep, ListEntries, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { ListEntries } from '@/components/blocks/ListEntries';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup, fieldDate } from '@/lib/journey';
import { useProgrammpunkteErfassenFlow } from '@/lib/journey/flows/ProgrammpunkteErfassen';
import { tx } from '@/i18n';

export default function ProgrammpunkteErfassenPage() {
  const [step, setStep] = useState(1);
  const flow = useProgrammpunkteErfassenFlow({
    steps: { veranstaltung: 1, titel: 2, beginn: 2, ort_name: 2, position: 2, beschreibung: 2 },
    items: {
      veranstaltung: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldLookup(r, 'sparte')?.label, fieldDate(r, 'beginn'), fieldText(r, 'spielort_name')]
          .filter(Boolean)
          .join(' · '),
      }),
    },
  });

  return (
    <IntentWizardShell
      title={tx('Programmpunkte erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Lege mehrere Programmpunkte zu einer Veranstaltung in einem Zug an.'),
        needs: [tx('Die Veranstaltung'), tx('Uhrzeit, Titel und Ort je Programmpunkt')],
      }}
    >
      <WizardStep label={tx('Veranstaltung')} description={tx('Zu welcher Veranstaltung gehören die Programmpunkte?')}>
        <EntitySelectStep
          {...flow.picks.veranstaltung.select}
          {...flow.pick('veranstaltung')}
          searchPlaceholder={tx('Titel der Veranstaltung …')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Programmpunkte')}
        description={tx('Erfasse einen Programmpunkt nach dem anderen und füge ihn hinzu.')}
        needs={['veranstaltung']}
      >
        <ListEntries list={flow.lists.programmpunkte} addLabel={tx('Programmpunkt hinzufügen')}>
          <Bound form={flow.forms.programmpunkte} name="titel" />
          <Bound form={flow.forms.programmpunkte} name="beginn" />
          <Bound form={flow.forms.programmpunkte} name="ort_name" />
          <Bound form={flow.forms.programmpunkte} name="position" />
          <Bound form={flow.forms.programmpunkte} name="beschreibung" rows={3} />
        </ListEntries>
        <StepNav
          onBack={() => setStep(1)}
          onNext={() => flow.validateStep(2)}
          nextStepLabel={tx('Prüfen')}
        />
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Alles richtig? Dann werden die Programmpunkte gespeichert.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Jeder Programmpunkt erscheint danach in der Programmübersicht der Veranstaltung.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Anmeldung telefonisch erfassen'), href: '#/intents/anmeldung-erfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
