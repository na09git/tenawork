import PublicNavbar from "@/components/layout/PublicNavbar.jsx";
import PublicFooter from "@/components/layout/PublicFooter.jsx";
import HeroSection from "./components/HeroSection.jsx";
import ForOrganizations from "./components/ForOrganization.jsx";
import ForSeekers from "./components/ForSeeker.jsx";
import FaqSection from "./components/FaqSection.jsx";
import Testimonials from "./components/Testimonials.jsx";

export default function LandingPage() {
  return (
    <>
      <PublicNavbar />
      <main>
        <HeroSection />
        <ForOrganizations />
        <ForSeekers />
        <Testimonials />
        <FaqSection />
      </main>
      <PublicFooter />
    </>
  );
}
