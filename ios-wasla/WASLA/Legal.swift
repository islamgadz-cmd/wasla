import SwiftUI

enum LegalDoc: String, Identifiable { case terms, privacy, rules; var id: String { rawValue } }

struct LegalView: View {
    let doc: LegalDoc
    @Environment(\.dismiss) private var dismiss
    var title: String {
        switch doc { case .terms: L("Brukervilkår", "Terms of use"); case .privacy: L("Personvernerklæring", "Privacy policy"); case .rules: L("Fellesskapsregler", "Community rules") }
    }
    var text: String {
        switch doc {
        case .rules: L("""
WASLA er en mobbefri sone. Her bygger vi vennskap gjennom respekt, trygghet og fellesskap. Alle medlemmer fortjener å bli behandlet med verdighet.

Følgende er strengt forbudt: mobbing, nettmobbing, trakassering, rasisme, diskriminering, trusler, uthenging, personangrep, seksuell trakassering, kroppspress, nedsettende kommentarer, spredning av rykter, bevisst utestenging for å mobbe, deling av andres bilder eller private opplysninger uten tillatelse, svindel, falske profiler og uønsket romantisk eller seksuell kontakt.

Alle behandles med respekt uavhengig av utseende, etnisk bakgrunn, økonomi, funksjonsevne, sosial status, alder og nivå av religiøs praksis.

WASLA er ikke en datingapp. Brudd kan føre til advarsel, fjernet innhold, begrensede funksjoner, suspensjon eller permanent utestengelse. Du kan alltid rapportere og blokkere. Rapporter er konfidensielle. Alvorlige saker vurderes av mennesker, og du kan klage på avgjørelser.
""", """
WASLA is a bully-free zone. Here we build friendships through respect, safety and community. Every member deserves to be treated with dignity.

Strictly forbidden: bullying, cyberbullying, harassment, racism, discrimination, threats, outing, personal attacks, sexual harassment, body shaming, demeaning comments, spreading rumours, deliberately excluding someone to bully them, sharing others' photos or private information without permission, fraud, fake profiles and unwanted romantic or sexual contact.

Everyone is treated with respect regardless of appearance, ethnic background, finances, disability, social status, age and level of religious practice.

WASLA is not a dating app. Violations can lead to a warning, removed content, restricted features, suspension or a permanent ban. You can always report and block. Reports are confidential. Serious cases are reviewed by people, and you can appeal decisions.
""")
        case .terms: L("""
Foreløpig versjon (desember 2026). Teksten gjennomgås juridisk før offentlig lansering.

WASLA er for muslimer bosatt i Norge, fra 16 år. Du må være manuelt verifisert av en moderator for å få tilgang. Du er ansvarlig for innhold du deler. Du må følge fellesskapsreglene. Vi kan suspendere eller utestenge kontoer ved brudd, og du kan klage. Du kan slette kontoen din når som helst i Profil.
""", """
Preliminary version (December 2026). The text will be legally reviewed before public launch.

WASLA is for Muslims living in Norway, aged 16 and up. You must be manually verified by a moderator to get access. You are responsible for content you share. You must follow the community rules. We may suspend or ban accounts for violations, and you can appeal. You can delete your account at any time under Profile.
""")
        case .privacy: L("""
Foreløpig versjon (desember 2026). Teksten og personvernkonsekvensvurderingen (DPIA) gjennomgås før offentlig lansering.

Vi samler bare det som trengs: fornavn, fødselsdato (alder), e-post, kommune, selvdeklarert religiøs tilhørighet (særlig kategori etter GDPR art. 9, behandles på grunnlag av ditt uttrykkelige samtykke), valgt avdeling og verifiseringsstatus. Verifisering gjøres manuelt av moderatorer ut fra registreringsopplysningene. Vi lagrer ikke fødselsnummer eller ID-bilder. Fødselsdato, e-post og nøyaktig adresse vises aldri til andre. Profilbilder lagres privat og vises bare til verifiserte medlemmer i samme avdeling og aldersgruppe. Profiler er ikke offentlige eller søkbare i søkemotorer.

Du kan rette opplysningene dine, eksportere dem og slette kontoen din i Profil. Kontakt support ved spørsmål.
""", """
Preliminary version (December 2026). The text and the data protection impact assessment (DPIA) will be reviewed before public launch.

We only collect what's needed: first name, date of birth (age), email, municipality, self-declared religious affiliation (a special category under GDPR art. 9, processed on your explicit consent), chosen section and verification status. Verification is done manually by moderators based on the registration information. We don't store national ID numbers or ID photos. Date of birth, email and exact address are never shown to others. Profile photos are stored privately and shown only to verified members in the same section and age group. Profiles are not public or indexed by search engines.

You can correct your data, export it and delete your account under Profile. Contact support with questions.
""")
        }
    }
    var body: some View {
        NavigationStack {
            ScrollView { Text(text).font(inter(15)).foregroundStyle(Brand.text).lineSpacing(4).padding(20).frame(maxWidth: .infinity, alignment: .leading) }
                .background(Brand.canvas)
                .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button(L("Ferdig", "Done")) { dismiss() } } }
        }
    }
}
