import { useState, useEffect } from "react";
import BrandedLoading from "@/components/BrandedLoading";

const SPLASH_DURATION = 2800;

export default function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const fade = window.setTimeout(() => setExiting(true), SPLASH_DURATION);
    const finish = window.setTimeout(onFinish, SPLASH_DURATION + 600);
    return () => { window.clearTimeout(fade); window.clearTimeout(finish); };
  }, [onFinish]);

  return (
    <div className={`fixed inset-0 z-[9999] overflow-hidden transition-opacity duration-500 motion-reduce:transition-none ${exiting ? "pointer-events-none opacity-0" : "opacity-100"}`}>
      <BrandedLoading />
    </div>
  );
}
