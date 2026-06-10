import "@/components/home/home.css";
import { Nav } from "@/components/home/Nav";
import { Hero } from "@/components/home/Hero";
import { LivePreview } from "@/components/home/LivePreview";
import { PlatformSection } from "@/components/home/PlatformSection";
import { HowItWorks } from "@/components/home/HowItWorks";
import { StatsGrid } from "@/components/home/StatsGrid";
import { Testimonials } from "@/components/home/Testimonials";
import { CtaBand } from "@/components/home/CtaBand";
import { AppPromo } from "@/components/home/AppPromo";
import { Footer } from "@/components/home/Footer";

export default function Home() {
  return (
    <div className="home-page">
      <header className="home-header">
        <Nav />
      </header>
      <Hero />
      <LivePreview />
      <PlatformSection />
      <HowItWorks />
      <StatsGrid />
      <Testimonials />
      <CtaBand />
      <AppPromo />
      <Footer />
    </div>
  );
}
