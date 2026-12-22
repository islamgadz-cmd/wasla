import { ArrowRight, CalendarDays, CheckCircle2, Coffee, Compass, Footprints, HeartHandshake, Landmark, LockKeyhole, MapPin, ShieldCheck, Users } from "lucide-react";

type T = (no: string, en: string) => string;

export function PublicLanding({ t, onRegister, onLogin, onAbout, onWhy }: { t: T; onRegister: () => void; onLogin: () => void; onAbout: () => void; onWhy: () => void }) {
  const activities = [
    { Icon: Coffee, title: t("Kafé og prat", "Coffee & conversation"), city: "Lillestrøm", desc: t("Bli kjent over en kopp kaffe.", "Get to know each other over coffee."), kind: t("Sosialt", "Social") },
    { Icon: Footprints, title: t("Gåtur i byen", "Walk in the city"), city: "Oslo", desc: t("Frisk luft og nye vennskap.", "Fresh air and new friendships."), kind: t("Utendørs", "Outdoors") },
    { Icon: Landmark, title: t("Jummah sammen", "Jumu'ah together"), city: "Jessheim", desc: t("Dra til fredagsbønnen sammen.", "Go to Friday prayer together."), kind: t("Moské", "Mosque") },
  ];
  return (
    <div className="wl">
      <nav className="wl-nav" aria-label={t("Nettstedsnavigasjon", "Site navigation")}>
        <span className="wl-nav-tab on" aria-current="page">{t("Forsiden", "Home")}</span>
        <button type="button" className="wl-nav-tab" onClick={onWhy}>{t("Hvorfor WASLA?", "Why WASLA?")}</button>
      </nav>
      <section className="wl-hero">
        <div className="wl-hero-copy">
          <span className="wl-eyebrow"><MapPin size={15} aria-hidden="true" /> {t("For muslimer i Norge · 16+", "For Muslims in Norway · 16+")}</span>
          <h1>{t("Finn ditt fellesskap.", "Find your community.")} <em>{t("Skap ekte vennskap.", "Make real friendships.")}</em></h1>
          <p>{t("Møt nye mennesker gjennom aktiviteter i nærheten. Fra en kaffe etter skolen eller jobben til trening, turer og fredagsbønn.", "Meet new people through activities nearby. From coffee after school or work to sports, walks and Friday prayer.")}</p>
          <div className="wl-actions">
            <button className="wl-primary" type="button" onClick={onRegister}>{t("Opprett konto", "Create account")} <ArrowRight size={19} aria-hidden="true" /></button>
            <a href="#wl-activities" className="wl-outline">{t("Se hvordan det fungerer", "See how it works")}</a>
          </div>
          <p className="wl-hero-small"><ShieldCheck size={18} aria-hidden="true" /> {t("Manuell godkjenning · Ikke dating", "Manual approval · Not dating")}</p>
          <button className="wl-login" type="button" onClick={onLogin}>{t("Har du allerede konto? Logg inn", "Already have an account? Log in")}</button>
        </div>
        <div className="wl-hero-visual">
          <figure className="wl-community-photo">
            <img src="/wasla-moske-fellesskap.png" width={1671} height={941} alt={t("En imam snakker med en ung mann, og to kvinner snakker sammen utenfor en moské – én med hijab og én uten.", "An imam speaks with a young man, and two women talk together outside a mosque – one wearing a hijab and one without.")} />
            <figcaption>{t("KI-generert illustrasjon · ikke faktiske medlemmer", "AI-generated illustration · not actual members")}</figcaption>
          </figure>
        <div className="wl-demo" aria-label={t("Eksempel på aktivitetsoversikten", "Example activity overview")}>
          <div className="wl-demo-top"><span className="wl-demo-icon"><Compass size={25} aria-hidden="true" /></span><div><strong>{t("Utforsk i nærheten", "Explore nearby")}</strong><small>{t("Aktiviteter og vennskap", "Activities and friendship")}</small></div><span className="wl-demo-label">{t("Eksempel", "Example")}</span></div>
          {activities.map(({ Icon, title, city, desc, kind }) => <article className="wl-demo-row" key={city}><div className="wl-act-icon"><Icon size={25} aria-hidden="true" /></div><div><small>{kind}</small><h3>{title}</h3><p><MapPin size={13} aria-hidden="true" /> {city} <span>·</span> {desc}</p></div></article>)}
          <div className="wl-demo-note"><LockKeyhole size={17} aria-hidden="true" /> {t("Illustrasjon – ingen ekte brukerdata eller avtaler.", "Illustration – no real user data or events.")}</div>
        </div>
        </div>
      </section>

      <section id="wl-activities" className="wl-section">
        <div className="wl-section-heading"><h2>{t("Fra hei til vennskap.", "From hello to friendship.")}</h2><p>{t("Så enkelt kommer du i gang.", "Getting started is simple.")}</p></div>
        <div className="wl-grid">
          {[
            { Icon: Users, head: t("Opprett en konto", "Create an account"), body: t("Velg kommune og avdeling. Ingen profilbilder kreves for å starte.", "Choose your municipality and section. No profile picture required to begin.") },
            { Icon: ShieldCheck, head: t("Bli manuelt vurdert", "Get manually reviewed"), body: t("En administrator vurderer opplysningene før du får tilgang. Du får beskjed om status.", "An administrator reviews your details before access. You'll see your status.") },
            { Icon: CalendarDays, head: t("Finn en aktivitet", "Find an activity"), body: t("Velg noe du liker, meld interesse eller foreslå et møte selv.", "Choose something you enjoy, request to join or suggest a meetup.") }
          ].map(({ Icon, head, body }) => <article className="wl-feature" key={head}><span className="wl-feature-icon"><Icon size={23} aria-hidden="true" /></span><h3>{head}</h3><p>{body}</p></article>)}
        </div>
      </section>

      <section className="wl-trust">
        <div><span className="wl-eyebrow"><HeartHandshake size={17} aria-hidden="true" /> {t("Respekt og fellesskap", "Respect and community")}</span><h2>{t("Et sted å høre til.", "A place to belong.")}</h2><p>{t("WASLA handler om vennskap, ikke dating. Reglene og den manuelle godkjenningen skal bidra til et godt fellesskap.", "WASLA is about friendship, not dating. Community rules and manual review help build a respectful space.")}</p><button type="button" onClick={onAbout} className="wl-outline">{t("Les mer om WASLA", "Learn more about WASLA")}</button></div>
        <ul>{[
          t("Egne avdelinger for brødre og søstre", "Separate sections for brothers and sisters"),
          t("16–17-åringer har egen aldersgruppe", "Under-18s have their own age group"),
          t("Krav om manuell godkjenning", "Manual approval required"),
          t("Rapportering, blokkering og regler mot mobbing", "Reporting, blocking and anti-bullying rules")
        ].map(s => <li key={s}><CheckCircle2 size={21} aria-hidden="true" /> {s}</li>)}</ul>
      </section>
      <section className="wl-section wl-faq">
        <div className="wl-section-heading"><h2>{t("Før du blir med", "Before you join")}</h2><p>{t("Vanlige spørsmål om WASLA.", "Common questions about WASLA.")}</p></div>
        {[
          [t("Er WASLA en datingapp?", "Is WASLA a dating app?"), t("Nei. WASLA er laget for vennskap og felles aktiviteter, med separate avdelinger.", "No. WASLA is built for friendship and shared activities, with separate sections.")],
          [t("Må jeg legge ut et profilbilde?", "Do I need to post a profile photo?"), t("Nei, et profilbilde er ikke nødvendig for å opprette konto.", "No, a profile photo is not needed to create an account.")],
          [t("Hva skjer etter registreringen?", "What happens after registration?"), t("Bekreft e-posten hvis du blir bedt om det, og vent på manuell vurdering. Medlemsområdet åpnes først etter godkjenning.", "Confirm your email if prompted and wait for manual review. Member access opens only after approval.")],
          [t("Hvor mange kan delta på et møte?", "How many people can attend a meetup?"), t("Seks ja-svar er terskelen for automatisk godkjenning, ikke en maksimal deltakergrense. Mindre grupper kan be om godkjenning.", "Six yes responses is the automatic approval threshold, not a participant limit. Smaller groups may request approval.")]
        ].map(([q,a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <section className="wl-bottom"><h2>{t("Ditt neste vennskap kan starte her.", "Your next friendship could start here.")}</h2><button type="button" className="wl-primary" onClick={onRegister}>{t("Bli med i WASLA", "Join WASLA")} <ArrowRight size={19} aria-hidden="true" /></button></section>
      <footer className="wl-footer"><strong>WASLA</strong><span>{t("Laget av Islam G · Betaversjon", "Created by Islam G · Beta")}</span></footer>
    </div>
  );
}

export function WhyPage({ t, onBack, onRegister }: { t: T; onBack: () => void; onRegister: () => void }) {
  const paras: Array<[string, string]> = [
    ["Meningen med Wasla er å skape et trygt fellesskap for muslimer i Norge. Det er mange som føler seg ensomme eller ikke har så mange venner å være sammen med.",
     "The purpose of Wasla is to create a safe community for Muslims in Norway. Many people feel lonely or do not have many friends to be with."],
    ["Gjennom appen kan brødre bli kjent med andre brødre, og søstre med andre søstre. Man kan arrangere aktiviteter, dra på moskeen sammen, trene, spise eller bare møtes og være sosiale.",
     "Through the app, brothers can get to know other brothers, and sisters can get to know other sisters. You can arrange activities, go to the mosque together, exercise, eat, or simply meet and be social."],
    ["Det er ikke en datingapp, men en plattform for vennskap, samhold og fellesskap. Jeg ønsker å bygge noe som faktisk kan gjøre en positiv forskjell i det muslimske miljøet i Norge, in sha Allah.",
     "It is not a dating app, but a platform for friendship, cohesion and community. I want to build something that can actually make a positive difference in the Muslim environment in Norway, in sha Allah."],
    ["Målet er å bringe mennesker sammen i virkeligheten, ikke bare på nettet.",
     "The goal is to bring people together in real life, not just online."],
  ];
  return (
    <div className="wl wl-why-page">
      <button type="button" className="wa-linklike wl-return" onClick={onBack}>← {t("Tilbake til forsiden", "Back to home")}</button>
      <article className="wl-why-card">
        <span className="wl-eyebrow">{t("Hvorfor WASLA?", "Why WASLA?")}</span>
        <blockquote className="wl-why-quote">
          {paras.map(([no, en]) => <p key={no}>{t(no, en)}</p>)}
        </blockquote>
        <p className="wl-why-sign"><strong>Islam G</strong><span>{t("Grunnlegger av WASLA", "Founder of WASLA")}</span></p>
        <div className="wl-actions">
          <button className="wl-primary" type="button" onClick={onRegister}>{t("Bli med i WASLA", "Join WASLA")} <ArrowRight size={19} aria-hidden="true" /></button>
          <button className="wl-outline wl-outline-dark" type="button" onClick={onBack}>{t("Les mer på forsiden", "Learn more on the home page")}</button>
        </div>
      </article>
    </div>
  );
}
