import "@/components/home/home.css";
import { Ticker } from "@/components/home/Ticker";
import { Nav } from "@/components/home/Nav";
import { Hero } from "@/components/home/Hero";
import { StatsBand } from "@/components/home/StatsBand";
import { PlatformShowcase } from "@/components/home/PlatformShowcase";
import { MarketsSection } from "@/components/home/MarketsSection";
import { TradingGallery } from "@/components/home/TradingGallery";
import { HowItWorks } from "@/components/home/HowItWorks";
import { Features } from "@/components/home/Features";
import { Testimonials } from "@/components/home/Testimonials";
import { FaqSection } from "@/components/home/FaqSection";
import { CtaBand } from "@/components/home/CtaBand";
import { Contact } from "@/components/home/Contact";
import { Footer } from "@/components/home/Footer";

export default function Home() {
  return (
    <div className="home-page">
      <header className="home-header">
        <Ticker />
        <Nav />
      </header>
      <Hero />
      <StatsBand />
      <PlatformShowcase />
      <MarketsSection />
      <TradingGallery />
      <HowItWorks />
      <Features />
      <Testimonials />
      <FaqSection />
      <CtaBand />
      <Contact />
      <Footer />
    </div>
  );
}
