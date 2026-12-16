import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Button, Input, Select } from '@components'
import type { CountyName } from '../api/getCounties'
import { useSubmitJoin } from '../hooks/useSubmitJoin'

type JoinFormState = {
  fullName: string
  email: string
  password: string
  phone: string
  county: string
  locality: string
  motivation: string
  skills: string
  website: string
  agreement: boolean
}

type JoinRequestFormProps = {
  countiesLoading: boolean
  countiesError: string | null
  counties: CountyName[]
  organizationsLoading: boolean
  organizationsError: string | null
  hasPublicTerritorialOrganizations: boolean
}

type JoinFormStep = 1 | 2

function createInitialJoinFormState(): JoinFormState {
  return {
    fullName: '',
    email: '',
    password: '',
    phone: '',
    county: '',
    locality: '',
    motivation: '',
    skills: '',
    website: '',
    agreement: false,
  }
}

export function JoinRequestForm({
  countiesLoading,
  countiesError,
  counties,
  organizationsLoading,
  organizationsError,
  hasPublicTerritorialOrganizations,
}: JoinRequestFormProps) {
  const { submit, submitting, reset: resetSubmitJoin } = useSubmitJoin()
  const [join, setJoin] = useState<JoinFormState>(createInitialJoinFormState)
  const [showPassword, setShowPassword] = useState(false)
  const [step, setStep] = useState<JoinFormStep>(1)
  const [joinStatus, setJoinStatus] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const shouldFocusStepRef = useRef(false)

  const countyOptions = useMemo(
    () => counties.map((county) => ({ value: county, label: county })),
    [counties],
  )

  useEffect(() => {
    if (!shouldFocusStepRef.current) return

    shouldFocusStepRef.current = false
    stepHeadingRef.current?.focus()
  }, [step])

  const updateField = <Key extends keyof JoinFormState>(key: Key) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const nextValue =
        key === 'agreement'
          ? (event.target as HTMLInputElement).checked
          : event.target.value

      setJoin((current) => ({
        ...current,
        [key]: nextValue,
      }))
    }

  function moveToStep(nextStep: JoinFormStep) {
    setJoinStatus(null)
    shouldFocusStepRef.current = true
    setStep(nextStep)
  }

  function handleFirstStepSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    moveToStep(2)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!join.agreement) {
      setJoinStatus('Trebuie să accepți prelucrarea datelor (GDPR).')
      return
    }

    setJoinStatus(null)
    resetSubmitJoin()

    try {
      await submit({
        fullName: join.fullName,
        email: join.email,
        password: join.password,
        phone: join.phone,
        county: join.county,
        locality: join.locality,
        motivation: join.motivation,
        privacyConsent: true,
        privacyConsentVersion: 'aderare-v2',
        skills: join.skills,
        website: join.website,
      })

      setJoinStatus('Cererea de înscriere a fost trimisă. Mulțumim!')
      setJoin(createInitialJoinFormState())
      setShowPassword(false)
      setSubmitted(true)
    } catch (error) {
      setJoinStatus(error instanceof Error ? error.message : 'Eroare la trimitere. Încearcă din nou.')
    }
  }

  if (submitted) {
    return (
      <section className="card contact-card contact-card--success" aria-live="polite">
        <div className="contact-card__success-mark" aria-hidden="true">✓</div>
        <div>
          <div className="hero-kicker">Cerere înregistrată</div>
          <h2>Mulțumim pentru înscriere.</h2>
          <p className="muted">{joinStatus}</p>
          <p className="muted">Vei primi pe email confirmarea și informațiile despre pașii următori.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="card contact-card" id="formular-aderare" aria-labelledby="join-form-title">
      <div className="stack-12">
        <h2 id="join-form-title">Cerere de aderare</h2>
        <p className="muted">
          Completează datele pentru a trimite cererea. Contul rămâne susținător până la validarea administrativă.
        </p>
        <p className="join-form__data-note">
          Aproximativ 3 minute, în 2 pași. Sunt necesare numele, e-mailul, parola, județul, localitatea și citirea informării; telefonul, competențele și motivația sunt opționale.
        </p>
      </div>

      <div className={`join-stepper join-stepper--step-${step}`} aria-label={`Pasul ${step} din 2`}>
        <div className="join-stepper__progress" aria-hidden="true">
          <span />
        </div>
        <ol>
          <li className={step >= 1 ? 'is-active' : ''}>
            <span>{step > 1 ? '✓' : '1'}</span>
            <strong>Date de contact</strong>
          </li>
          <li className={step === 2 ? 'is-active' : ''}>
            <span>2</span>
            <strong>Cont și implicare</strong>
          </li>
        </ol>
        <p>Pasul {step} din 2</p>
      </div>

      <form className="form join-form" onSubmit={step === 1 ? handleFirstStepSubmit : handleSubmit}>
        {step === 1 ? (
          <div className="join-form__step" aria-labelledby="join-step-one-title">
            <div className="join-form__step-heading">
              <h3 id="join-step-one-title" ref={stepHeadingRef} tabIndex={-1}>Cum te putem contacta?</h3>
              <p>
                Începem cu datele necesare pentru cerere. {organizationsLoading
                  ? 'Verificăm registrul organizațional public.'
                  : organizationsError
                    ? 'Registrul organizațional nu a putut fi verificat. Formularul nu atribuie automat un responsabil sau o organizație teritorială.'
                    : hasPublicTerritorialOrganizations
                      ? 'Consultă organizațiile teritoriale publicate pentru județul tău; formularul nu atribuie automat o organizație.'
                      : 'Registrul public nu afișează filiale active, iar formularul nu atribuie automat un responsabil sau o organizație teritorială.'}
              </p>
            </div>

            <Input
              label="Nume complet"
              name="fullName"
              autoComplete="name"
              value={join.fullName}
              onChange={updateField('fullName')}
              required
              placeholder="Nume Prenume"
            />

            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              value={join.email}
              onChange={updateField('email')}
              required
              placeholder="email@exemplu.ro"
            />

            <Input
              label="Telefon (opțional)"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={join.phone}
              onChange={updateField('phone')}
              placeholder="07xx xxx xxx"
            />

            <Select
              label="Județ"
              name="county"
              value={join.county}
              onChange={updateField('county')}
              required
              disabled={countiesLoading || Boolean(countiesError)}
              placeholder={
                countiesLoading
                  ? 'Se încarcă județele…'
                  : countiesError
                    ? 'Nu s-au putut încărca județele'
                    : 'Alege județul'
              }
              options={countyOptions}
              hint={countiesError ?? undefined}
            />

            <Input
              label="Localitate"
              name="locality"
              autoComplete="address-level2"
              value={join.locality}
              onChange={updateField('locality')}
              required
              placeholder="Ex: Cluj-Napoca"
            />
          </div>
        ) : (
          <div className="join-form__step" aria-labelledby="join-step-two-title">
            <div className="join-form__step-heading">
              <h3 id="join-step-two-title" ref={stepHeadingRef} tabIndex={-1}>Cum vrei să te implici?</h3>
              <p>Creează parola contului și spune-ne ce experiență vrei să aduci în echipă.</p>
            </div>

            <div className="join-form__identity-summary">
              <div>
                <span>Cerere pentru</span>
                <strong>{join.fullName}</strong>
                <small>{join.email} · {join.locality}, {join.county}</small>
              </div>
              <button className="text-link" type="button" onClick={() => moveToStep(1)}>Editează datele</button>
            </div>

            <div className="join-form__password-field">
              <label htmlFor="join-account-password">Parolă pentru cont</label>
              <div className="join-form__password-control">
                <input
                  id="join-account-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={join.password}
                  onChange={updateField('password')}
                  required
                  placeholder="••••••••••"
                />
                <button
                  className="btn join-form__password-toggle"
                  type="button"
                  aria-controls="join-account-password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(value => !value)}
                >
                  {showPassword ? 'Ascunde parola' : 'Arată parola'}
                </button>
              </div>
              <small className="field-hint">Cont nou: minimum 12 caractere, cu cel puțin o literă și o cifră. Dacă ai deja cont, folosește parola actuală.</small>
            </div>

            <Input
              label="Competențe (opțional)"
              name="skills"
              value={join.skills}
              onChange={updateField('skills')}
              placeholder="Ex: comunicare, organizare, IT…"
            />

            <label className="field">
              <span>Motivație (opțional)</span>
              <textarea
                name="motivation"
                value={join.motivation}
                onChange={updateField('motivation')}
                maxLength={1500}
                rows={4}
                placeholder="Dacă dorești, menționează pe scurt ce te interesează."
              />
              <small className="field-hint">Nu este necesară o motivație pentru trimiterea cererii. Dacă scrii aici, evită date medicale sau alte detalii sensibile.</small>
            </label>

            <label className="field checkbox join-form__agreement">
              <input
                type="checkbox"
                required
                checked={join.agreement}
                onChange={updateField('agreement')}
              />
              <span className="muted">
                Îmi dau acordul explicit pentru prelucrarea datelor necesare analizării cererii de aderare și administrării contului, conform{' '}
                <a className="text-link" href="/documente/regulament-gdpr" target="_blank" rel="noreferrer">
                  regulamentului GDPR
                </a>
                .
              </span>
            </label>
            <p className="join-form__data-note">
              O cerere de aderare poate dezvălui opinii politice, categorie specială de date prevăzută la{' '}
              <a className="text-link" href="https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng" target="_blank" rel="noreferrer">art. 9 GDPR</a>.
              {' '}Cererea este păstrată în registrul intern și poate fi consultată de conturile autorizate pentru gestionarea aderărilor. Se trimite la pensio53@gmail.com doar o alertă administrativă, fără datele solicitantului.
              {' '}Regulamentul GDPR public este pentru consultare; temeiul juridic final și perioada de păstrare nu sunt confirmate în documentul disponibil. Cere clarificări înainte de trimitere dacă ai întrebări. Statisticile de navigare sunt separate și nu sunt asociate cererii. Citește{' '}
              <a className="text-link" href="/documente/regulament-gdpr" target="_blank" rel="noreferrer">Regulamentul GDPR</a>.
              {' '}Pentru o întrebare fără cerere, folosește pagina de{' '}
              <a className="text-link" href="/contact">contact</a>. Pentru acces, rectificare sau ștergere, folosește{' '}
              <a className="text-link" href="/contact#drepturi-gdpr">formularul privind datele personale</a>.
            </p>
          </div>
        )}

        <div
          className="join-form__honeypot"
          aria-hidden="true"
        >
          <label>
            Website
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={join.website}
              onChange={updateField('website')}
            />
          </label>
        </div>

        <div className="join-form__actions contact-card__footer">
          {step === 2 ? (
            <button className="btn" type="button" onClick={() => moveToStep(1)} disabled={submitting}>
              ← Înapoi
            </button>
          ) : null}
          <Button variant="primary" type="submit" loading={submitting}>
            {step === 1 ? 'Continuă' : 'Trimite cererea'}
          </Button>
          {joinStatus ? (
            <span className="muted contact-card__status" role="status" aria-live="polite">
              {joinStatus}
            </span>
          ) : null}
        </div>
      </form>
    </section>
  )
}
