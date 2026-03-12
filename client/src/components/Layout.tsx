import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { CommunityChat } from "./CommunityChat";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col w-full">
      <Navbar />
      <main className="flex-1 w-full bg-wavy-pattern">
        {children}
      </main>
      <Footer />
      <CommunityChat />
    </div>
  );
}
