import { createFileRoute } from "@tanstack/react-router";
import { WaslaApp } from "@/components/WaslaApp";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: (ctx) => ({ meta: [...seo(ctx, { title: "WASLA – Finn ditt fellesskap", description: "Finn nye venner gjennom aktiviteter i nærheten. WASLA er et fellesskap for muslimer i Norge, 16+. Ikke dating.", image: "/icon.png", imageAlt: "WASLA" }).meta, { name: "theme-color", content: "#0B3028" }] }),
  component: Index,
});

function Index() { return <WaslaApp />; }
