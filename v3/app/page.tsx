import type { Metadata } from "next";
import { AreaList, TopLeagues } from "@ui/directory";
import { FavoritesHome } from "@ui/client/my-teams";
import { Footer, TopBar } from "@ui/shell";

export const metadata: Metadata = { title: "Matchcenter – Meine Favoriten" };
export const revalidate = 3600;

export default function Home() {
  return (
    <>
      <header className="app-head"><TopBar /></header>
      <main className="page home">
        <FavoritesHome areas={<AreaList />} topLeagues={<TopLeagues />} />
      </main>
      <Footer />
    </>
  );
}
