import SwiftUI

@main
struct WASLAApp: App {
    @State private var app = AppState()
    init() { registerFonts() }
    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(app)
                .tint(Brand.forest)
                .task { await app.bootstrap() }
        }
    }
}

struct RootView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        Group {
            switch app.phase {
            case .loading: SplashView()
            case .signedOut: WelcomeFlow()
            case .signedIn:
                if let p = app.profile, p.isApproved { MainTabs() } else { VerificationView() }
            }
        }
        .id(app.lang)
        .environment(\.locale, Locale(identifier: app.lang == "en" ? "en_GB" : "nb_NO"))
        .font(inter(16))
    }
}

struct SplashView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        ZStack {
            Brand.emerald.ignoresSafeArea()
            GeoPattern().ignoresSafeArea()
            VStack(spacing: 16) {
                LogoMark(size: 90)
                Text("WASLA").font(inter(30, .bold)).tracking(6).foregroundStyle(Brand.gold)
                if let e = app.bootError {
                    Text(e).font(inter(14)).foregroundStyle(Brand.cream).multilineTextAlignment(.center).padding(.horizontal, 30)
                    Button(L("Prøv igjen", "Try again")) { Task { await app.bootstrap() } }
                        .buttonStyle(PillButtonStyle(kind: .gold)).padding(.horizontal, 60)
                    Button(L("Logg ut", "Sign out")) { app.signOut() }.foregroundStyle(Brand.gold)
                } else { ProgressView().tint(Brand.gold) }
            }
        }
    }
}

struct LangToggle: View {
    @Environment(AppState.self) private var app
    var light = true
    var body: some View {
        HStack(spacing: 0) {
            ForEach([("nb", "Norsk"), ("en", "English")], id: \.0) { code, name in
                Button { withAnimation { app.lang = code } } label: {
                    Text(name).font(inter(13, .semibold)).padding(.horizontal, 14).padding(.vertical, 8)
                        .background(app.lang == code ? Brand.gold : .clear, in: Capsule())
                        .foregroundStyle(app.lang == code ? Brand.emerald : (light ? Brand.cream : Brand.text))
                }
            }
        }
        .padding(3).background(.white.opacity(light ? 0.1 : 0.0), in: Capsule())
        .overlay(Capsule().strokeBorder((light ? Brand.gold : Brand.text).opacity(0.4)))
    }
}

struct WelcomeFlow: View {
    @State private var path: [Route] = []
    enum Route: Hashable { case signUp, signIn }
    var body: some View {
        NavigationStack(path: $path) {
            ZStack {
                Brand.emerald.ignoresSafeArea()
                GeoPattern().ignoresSafeArea()
                VStack(spacing: 0) {
                    Spacer(minLength: 20)
                    LogoMark(size: 96)
                    Text("WASLA").font(inter(30, .bold)).tracking(8).foregroundStyle(Brand.gold).padding(.top, 8)
                    Spacer(minLength: 20)
                    VStack(alignment: .leading, spacing: 14) {
                        Text(L("Finn ditt fellesskap.", "Find your community.")).font(inter(34, .bold)).foregroundStyle(Brand.cream)
                        Text(L("En trygg møteplass for muslimer i Norge. Bygg vennskap, opplev nye aktiviteter og bli en del av fellesskapet.",
                               "A safe meeting place for Muslims in Norway. Build friendships, discover new activities and become part of the community."))
                            .font(inter(16)).foregroundStyle(Brand.cream.opacity(0.85)).lineSpacing(3)
                        HStack(spacing: 8) {
                            ForEach([L("16+", "16+"), L("Verifiserte medlemmer", "Verified members"), L("Mobbefri sone", "Bully-free zone")], id: \.self) { t in
                                Text(t).font(inter(12, .semibold)).padding(.horizontal, 10).padding(.vertical, 6)
                                    .overlay(Capsule().strokeBorder(Brand.gold.opacity(0.7))).foregroundStyle(Brand.gold)
                            }
                        }.padding(.top, 4)
                    }.frame(maxWidth: .infinity, alignment: .leading)
                    Spacer(minLength: 24)
                    VStack(spacing: 12) {
                        Button(L("Opprett konto", "Create account")) { path.append(.signUp) }.buttonStyle(PillButtonStyle(kind: .gold))
                        Button(L("Logg inn", "Log in")) { path.append(.signIn) }.buttonStyle(PillButtonStyle(kind: .outlineLight))
                        LangToggle().padding(.top, 8)
                        Text(L("Laget av Islam G", "Created by Islam G")).font(inter(13)).foregroundStyle(Brand.cream.opacity(0.7)).padding(.top, 10)
                    }
                }
                .padding(.horizontal, 24).padding(.bottom, 16)
                .frame(maxWidth: 560)
            }
            .navigationDestination(for: Route.self) { r in
                switch r { case .signUp: SignUpView(); case .signIn: SignInView() }
            }
        }
    }
}

struct AuthScaffold<Content: View>: View {
    let title: String
    @ViewBuilder var content: Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) { content }
                .padding(20).frame(maxWidth: 560).frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Brand.canvas.ignoresSafeArea())
        .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
    }
}

struct SignInView: View {
    @Environment(AppState.self) private var app
    @State private var email = ""; @State private var password = ""
    @State private var busy = false; @State private var error: String?
    var body: some View {
        AuthScaffold(title: L("Logg inn", "Log in")) {
            TextField(L("E-post", "Email"), text: $email).textContentType(.emailAddress).keyboardType(.emailAddress)
                .textInputAutocapitalization(.never).autocorrectionDisabled().field()
            SecureField("", text: $password, prompt: Text(L("Passord", "Password"))).textContentType(.password).field()
            if let error { Text(error).font(inter(14)).foregroundStyle(Brand.danger) }
            Button {
                Task {
                    busy = true; error = nil
                    do { try await app.signIn(email: email.trimmingCharacters(in: .whitespaces), password: password) }
                    catch { self.error = friendly(error) }
                    busy = false
                }
            } label: { if busy { ProgressView().tint(Brand.cream) } else { Text(L("Logg inn", "Log in")) } }
                .buttonStyle(PillButtonStyle(kind: .emerald)).disabled(busy || email.isEmpty || password.isEmpty)
        }
    }
}

struct RegionPicker: View {
    @Environment(AppState.self) private var app
    @Binding var selection: Int?
    @State private var showing = false
    var label = L("By eller kommune", "City or municipality")
    var body: some View {
        Button { showing = true } label: {
            HStack {
                Text(selection == nil ? label : app.regionName(selection)).foregroundStyle(selection == nil ? Brand.secondary : Brand.text)
                Spacer(); Image(systemName: "chevron.up.chevron.down").font(.footnote).foregroundStyle(Brand.secondary)
            }.field()
        }
        .sheet(isPresented: $showing) { RegionSheet(selection: $selection) }
    }
}
struct RegionSheet: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @Binding var selection: Int?
    @State private var q = ""
    var body: some View {
        NavigationStack {
            List {
                ForEach(app.regions.filter { q.isEmpty || $0.name.localizedCaseInsensitiveContains(q) || ($0.county ?? "").localizedCaseInsensitiveContains(q) }) { r in
                    Button { selection = r.id; dismiss() } label: {
                        HStack {
                            VStack(alignment: .leading) {
                                Text(r.name).foregroundStyle(Brand.text)
                                Text(r.kind == "tettsted" ? L("Tettsted", "Locality") + " · " + (r.county ?? "") : (r.county ?? "")).font(inter(12)).foregroundStyle(Brand.secondary)
                            }
                            Spacer()
                            if selection == r.id { Image(systemName: "checkmark").foregroundStyle(Brand.goldText) }
                        }
                    }
                }
            }
            .searchable(text: $q, prompt: L("Søk kommune eller sted", "Search municipality or place"))
            .navigationTitle(L("Velg sted", "Choose place")).navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(L("Lukk", "Close")) { dismiss() } } }
        }
    }
}

struct SignUpView: View {
    @Environment(AppState.self) private var app
    @State private var name = ""; @State private var email = ""; @State private var password = ""
    @State private var birth = Calendar.current.date(byAdding: .year, value: -25, to: Date())!
    @State private var municipality: Int?
    @State private var section = "brothers"
    @State private var isMuslim = false; @State private var inNorway = false
    @State private var terms = false; @State private var privacy = false; @State private var rules = false; @State private var antiBully = false
    @State private var special = false
    @State private var busy = false; @State private var error: String?; @State private var needsEmail = false
    @State private var legal: LegalDoc?

    var age: Int { Calendar.current.dateComponents([.year], from: birth, to: Date()).year ?? 0 }
    var valid: Bool {
        !name.trimmingCharacters(in: .whitespaces).isEmpty && email.contains("@") && password.count >= 8 && age >= 16 && municipality != nil
        && isMuslim && inNorway && terms && privacy && rules && antiBully && special
    }

    func consent(_ text: String, _ b: Binding<Bool>, doc: LegalDoc? = nil) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Button { b.wrappedValue.toggle() } label: {
                Image(systemName: b.wrappedValue ? "checkmark.square.fill" : "square").font(.title3).foregroundStyle(b.wrappedValue ? Brand.forest : Brand.secondary)
            }.accessibilityLabel(text).accessibilityValue(b.wrappedValue ? "On" : "Off")
            VStack(alignment: .leading, spacing: 4) {
                Text(text).font(inter(14)).foregroundStyle(Brand.text)
                if let doc { Button(L("Les", "Read")) { legal = doc }.font(inter(13, .semibold)).foregroundStyle(Brand.goldText) }
            }
        }
    }

    var body: some View {
        AuthScaffold(title: L("Opprett konto", "Create account")) {
            Text(L("Vi trenger bare det nødvendige. Fødselsdato brukes til å beregne alder og beskytte mindreårige, og vises aldri til andre.",
                   "We only ask for what's needed. Your birth date is used to calculate age and protect minors, and is never shown to others."))
                .font(inter(14)).foregroundStyle(Brand.secondary)
            TextField(L("Fornavn", "First name"), text: $name).textContentType(.givenName).field()
            DatePicker(L("Fødselsdato", "Date of birth"), selection: $birth, in: ...Date(), displayedComponents: .date)
                .field().environment(\.locale, Locale(identifier: app.lang == "en" ? "en_GB" : "nb_NO"))
            if age < 16 { Text(L("Du må være minst 16 år for å bruke WASLA.", "You must be at least 16 to use WASLA.")).font(inter(13)).foregroundStyle(Brand.danger) }
            TextField(L("E-post", "Email"), text: $email).textContentType(.emailAddress).keyboardType(.emailAddress)
                .textInputAutocapitalization(.never).autocorrectionDisabled().field()
            SecureField("", text: $password, prompt: Text(L("Passord (minst 8 tegn)", "Password (min 8 characters)"))).textContentType(.newPassword).field()
            RegionPicker(selection: $municipality)
            VStack(alignment: .leading, spacing: 8) {
                Text(L("Jeg registrerer meg som", "I'm registering as")).font(inter(14, .semibold)).foregroundStyle(Brand.text)
                Picker("", selection: $section) {
                    Text(L("Gutt / mann (Brødre)", "Boy / man (Brothers)")).tag("brothers")
                    Text(L("Jente / kvinne (Søstre)", "Girl / woman (Sisters)")).tag("sisters")
                }.pickerStyle(.segmented)
                Text(L("Valget kan ikke endres senere, og avdelingen låses opp først etter godkjent identitetsverifisering.",
                       "This can't be changed later, and your section only unlocks after identity verification is approved."))
                    .font(inter(12)).foregroundStyle(Brand.secondary)
            }
            VStack(alignment: .leading, spacing: 14) {
                consent(L("Jeg bekrefter at jeg er muslim (selvdeklarert).", "I confirm that I am Muslim (self-declared)."), $isMuslim)
                consent(L("Jeg bekrefter at jeg bor i Norge.", "I confirm that I live in Norway."), $inNorway)
                consent(L("Jeg samtykker eksplisitt til at WASLA behandler opplysningen om min religiøse tilhørighet for å gi tilgang til fellesskapet. Samtykket kan trekkes tilbake ved å slette kontoen.",
                          "I explicitly consent to WASLA processing my religious affiliation to grant access to the community. I can withdraw consent by deleting my account."), $special, doc: .privacy)
                consent(L("Jeg godtar brukervilkårene.", "I accept the terms of use."), $terms, doc: .terms)
                consent(L("Jeg har lest personvernerklæringen.", "I have read the privacy policy."), $privacy, doc: .privacy)
                consent(L("Jeg godtar fellesskapsreglene.", "I accept the community rules."), $rules, doc: .rules)
                consent(L("Jeg godtar reglene mot mobbing og trakassering.", "I accept the rules against bullying and harassment."), $antiBully, doc: .rules)
            }.padding(16).card()
            if let error { Text(error).font(inter(14)).foregroundStyle(Brand.danger) }
            if needsEmail { Text(L("Sjekk e-posten din for å bekrefte kontoen, og logg deretter inn.", "Check your email to confirm your account, then log in.")).font(inter(14)).foregroundStyle(Brand.goldText) }
            Button {
                Task {
                    busy = true; error = nil
                    let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.locale = Locale(identifier: "en_US_POSIX")
                    let meta: [String: Any] = [
                        "first_name": name.trimmingCharacters(in: .whitespaces), "birth_date": f.string(from: birth),
                        "municipality_id": municipality.map(String.init) ?? "", "declared_section": section,
                        "declared_muslim": isMuslim, "declared_norway": inNorway, "accepted_terms": terms && privacy && rules && antiBully && special,
                        "language": app.lang,
                    ]
                    do {
                        let signedIn = try await app.api.signUp(email: email.trimmingCharacters(in: .whitespaces), password: password, data: meta)
                        if signedIn { await app.bootstrap() } else { needsEmail = true }
                    } catch { self.error = friendly(error) }
                    busy = false
                }
            } label: { if busy { ProgressView().tint(Brand.cream) } else { Text(L("Opprett konto", "Create account")) } }
                .buttonStyle(PillButtonStyle(kind: .emerald)).disabled(!valid || busy).opacity(valid ? 1 : 0.5)
            if !valid {
                Text(L("Fyll ut alle felt (passord minst 8 tegn) og huk av for alle samtykker for å fortsette.", "Fill in all fields (password at least 8 characters) and tick every consent to continue."))
                    .font(inter(13)).foregroundStyle(Brand.secondary).frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .sheet(item: $legal) { LegalView(doc: $0) }
    }
}

struct VerificationView: View {
    @Environment(AppState.self) private var app
    @State private var checked: Date?
    @State private var showManual = false
    @State private var appeal = ""; @State private var appealSent = false
    @State private var busy = false; @State private var confirmDelete = false
    @State private var error: String?
    var status: String { app.profile?.verificationStatus ?? "not_verified" }
    var statusText: String {
        switch status {
        case "pending": L("Verifisering pågår", "Verification in progress")
        case "approved": L("Verifisering godkjent", "Verification approved")
        case "rejected": L("Verifisering avslått", "Verification rejected")
        case "suspended": L("Kontoen er suspendert", "Account suspended")
        case "banned": L("Kontoen er permanent utestengt", "Account permanently banned")
        default: L("Ikke verifisert", "Not verified")
        }
    }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                HStack { LogoMark(size: 40, color: Brand.goldText); Spacer(); LangToggle(light: false) }
                Text(L("Verifiser kontoen din", "Verify your account")).font(inter(30, .bold)).foregroundStyle(Brand.text)
                Text(L("Alle medlemmer i WASLA er verifisert manuelt. En moderator kontrollerer opplysningene du oppga ved registrering – navn, alder, kommune og avdeling – og kan bekrefte med deg på e-post. Vi lagrer aldri fødselsnummer eller ID-bilder. Ingen avdelinger, profiler eller aktiviteter er tilgjengelige før verifiseringen er godkjent.",
                       "Every WASLA member is manually verified. A moderator checks the information you gave at registration – name, age, municipality and section – and may confirm with you by email. We never store national ID numbers or ID photos. No sections, profiles or activities are available until verification is approved."))
                    .font(inter(15)).foregroundStyle(Brand.secondary).lineSpacing(3)
                VStack(alignment: .leading, spacing: 10) {
                    Text(L("Status", "Status")).font(inter(13, .semibold)).foregroundStyle(Brand.secondary)
                    HStack(spacing: 10) {
                        Image(systemName: status == "approved" ? "checkmark.seal.fill" : status == "banned" || status == "suspended" || status == "rejected" ? "xmark.octagon.fill" : "clock.fill")
                            .foregroundStyle(Brand.goldText)
                        Text(statusText).font(inter(18, .semibold)).foregroundStyle(Brand.text)
                    }
                    Text(L("Valgt avdeling ved registrering: ", "Section chosen at registration: ") + sectionName(app.profile?.declaredSection)).font(inter(13)).foregroundStyle(Brand.secondary)
                }.padding(16).frame(maxWidth: .infinity, alignment: .leading).card()

                if status == "not_verified" || status == "rejected" {
                    Button { showManual = true } label: { Label(L("Be om manuell verifisering", "Request manual verification"), systemImage: "person.crop.circle.badge.checkmark") }
                        .buttonStyle(PillButtonStyle(kind: .emerald))
                    Text(L("En moderator kontrollerer registreringen din manuelt. Religiøs tilhørighet er selvdeklarert og behandles etter GDPR.", "A moderator manually checks your registration. Religious affiliation is self-declared and processed under GDPR."))
                        .font(inter(12)).foregroundStyle(Brand.secondary)
                }
                if status == "pending" {
                    Text(L("Forespørselen er sendt. En moderator kontrollerer opplysningene dine manuelt og kan bekrefte med deg på e-post. Du får beskjed når avgjørelsen er tatt, og fellesskapet låses opp først etter godkjenning.",
                           "Your request was sent. A moderator manually checks your information and may confirm with you by email. You'll be notified when a decision is made, and the community unlocks only after approval."))
                        .font(inter(13)).foregroundStyle(Brand.secondary)
                }
                if ["rejected", "suspended", "banned"].contains(status) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text(L("Klage", "Appeal")).font(inter(16, .semibold)).foregroundStyle(Brand.text)
                        if appealSent { Text(L("Klagen er sendt. Et menneske vurderer saken.", "Your appeal was sent. A person will review it.")).font(inter(14)).foregroundStyle(Brand.goldText) }
                        else {
                            TextField(L("Forklar hvorfor avgjørelsen er feil", "Explain why the decision is wrong"), text: $appeal, axis: .vertical).lineLimit(3...6).field()
                            Button(L("Send klage", "Send appeal")) {
                                Task {
                                    do { try await app.api.rpc("submit_appeal", ["p_message": appeal]); appealSent = true } catch { self.error = friendly(error) }
                                }
                            }.buttonStyle(PillButtonStyle(kind: .outline)).disabled(appeal.count < 5)
                        }
                    }
                }
                if let error { Text(error).font(inter(14)).foregroundStyle(Brand.danger) }
                if let checked { Text(L("Sist sjekket \(fmtDate(checked)) – status er uendret.", "Last checked \(fmtDate(checked)) – status unchanged.")).font(inter(13)).foregroundStyle(Brand.secondary) }
                Button { Task { busy = true; try? await app.loadProfile(); checked = Date(); busy = false } } label: {
                    if busy { ProgressView() } else { Label(L("Sjekk status på nytt", "Refresh status"), systemImage: "arrow.clockwise") }
                }.buttonStyle(PillButtonStyle(kind: .outline))
                HStack {
                    Button(L("Logg ut", "Log out")) { app.signOut() }
                    Spacer()
                    Button(L("Slett konto", "Delete account"), role: .destructive) { confirmDelete = true }
                }.font(inter(14, .semibold)).foregroundStyle(Brand.secondary)
            }
            .padding(22).frame(maxWidth: 560).frame(maxWidth: .infinity)
        }
        .background(Brand.canvas.ignoresSafeArea())
        .refreshable { try? await app.loadProfile() }
        .alert(L("Be om manuell verifisering?", "Request manual verification?"), isPresented: $showManual) {
            Button(L("Send forespørsel", "Send request")) {
                Task {
                    do { try await app.api.rpc("request_manual_verification", [:]); try? await app.loadProfile(); checked = Date() }
                    catch { self.error = friendly(error) }
                }
            }
            Button(L("Avbryt", "Cancel"), role: .cancel) {}
        } message: {
            Text(L("En moderator går gjennom opplysningene fra registreringen din (navn, alder, kommune og avdeling) og kan bekrefte med deg på e-post. Du får ikke tilgang til fellesskapet før verifiseringen er godkjent. Vi lagrer aldri fødselsnummer eller ID-bilder.",
                   "A moderator reviews the information from your registration (name, age, municipality and section) and may confirm with you by email. You won't get access to the community until verification is approved. We never store national ID numbers or ID photos."))
        }
        .alert(L("Slette kontoen?", "Delete account?"), isPresented: $confirmDelete) {
            Button(L("Slett", "Delete"), role: .destructive) { Task { await deleteAccount(app) } }
            Button(L("Avbryt", "Cancel"), role: .cancel) {}
        } message: { Text(L("Kontoen og alle dine data slettes permanent.", "Your account and all data are permanently deleted.")) }
    }
}

@MainActor func deleteAccount(_ app: AppState) async {
    if let p = app.profile?.avatarPath { await app.api.deleteAvatar(p) }
    do { try await app.api.rpc("delete_my_account"); app.api.clearSession(); app.resetLocal() } catch { }
}
