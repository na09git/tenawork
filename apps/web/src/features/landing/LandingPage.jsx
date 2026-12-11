import { useState } from "react";
import PublicNavbar from "@/components/layout/PublicNavbar.jsx";
import PublicFooter from "@/components/layout/PublicFooter.jsx";
import AuthModal from "@/features/auth/components/AuthModal.jsx";
import HeroSection from "./components/HeroSection.jsx";
import HowItWorks from "./components/HowItWorks.jsx";
import DualBenefits from "./components/DualBenefits.jsx";
import AiEngineSection from "./components/AiEngineSection.jsx";
import Testimonials from "./components/Testimonials.jsx";

export default function LandingPage() {
  const [auth, setAuth] = useState({
    open: false,
    mode: "login",
    role: "EMPLOYEE",
  });
  const openAuth = (mode = "login", role = "EMPLOYEE") =>
    setAuth({ open: true, mode, role });
  return (
    <>
      <PublicNavbar onAuthOpen={openAuth} />
      <main>
        <HeroSection onAuthOpen={openAuth} />
        <HowItWorks />
        <DualBenefits onAuthOpen={openAuth} />
        <AiEngineSection />
        <Testimonials />
      </main>
      <PublicFooter />
      <AuthModal
        open={auth.open}
        mode={auth.mode}
        defaultRole={auth.role}
        onClose={() => setAuth({ ...auth, open: false })}
      />
    </>
  );
}
