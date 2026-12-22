# WASLA

Verifisert, kjønnsdelt vennskaps- og aktivitetsapp for muslimer i Norge.

Eksport av kildekoden fra Rork-prosjektet (snapshot, ingen to-veis synk mot Rork).
Hemmelige nøkler, `.env`-filer, `node_modules`, chat-historikk, genererte filer (bl.a. iOS `Config.swift`) og binærbilder er bevisst ikke med.

- `wasla-web/` – web-app (TanStack Start/React + Cloudflare)
- `ios-wasla/` – iPhone/iPad-app (Swift/SwiftUI)
- `backend/` – Supabase-migrasjoner og isolerte tester
