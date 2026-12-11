"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Phone } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Parchi } from "@/components/Parchi";

export default function Login() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [otp, setOtp] = useState("");
  const [err, setErr] = useState("");

  const digits = phone.replace(/\D/g, "");

  return (
    <div className="min-h-dvh grid lg:grid-cols-2">
      <div className="flex flex-col p-6 sm:p-10">
        <Logo />
        <div className="flex-1 grid place-items-center">
          <form
            className="w-full max-w-sm"
            onSubmit={(e) => {
              e.preventDefault();
              setErr("");
              if (step === "phone") {
                if (!/^[6-9]\d{9}$/.test(digits)) return setErr("Enter a 10-digit Indian mobile number.");
                setStep("otp");
              } else {
                if (!/^\d{6}$/.test(otp)) return setErr("Enter the 6-digit code.");
                router.push("/app");
              }
            }}
          >
            <h1 className="text-[32px] font-bold tracking-tight">{step === "phone" ? "Log in to ParchiPe" : "Enter the code"}</h1>
            <p className="text-mute mt-1">{step === "phone" ? "We will send a one-time code to your mobile." : `Sent to +91 ${digits.slice(0, 5)} ${digits.slice(5)}.`}</p>
            {step === "phone" ? (
              <label className="block mt-6">
                <span className="label">Mobile number</span>
                <div className="flex">
                  <span className="inline-flex items-center gap-1 px-3 border border-r-0 border-line rounded-l-[10px] bg-soft text-mute"><Phone size={15} />+91</span>
                  <input id="phone" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value)} className="field rounded-l-none" placeholder="98110 20456" autoFocus />
                </div>
              </label>
            ) : (
              <label className="block mt-6">
                <span className="label">6-digit code</span>
                <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className="field tracking-[0.5em] text-center text-xl" autoFocus />
                <span className="block text-xs text-mute mt-2">Demo: no SMS is sent. Any 6 digits will work.</span>
              </label>
            )}
            {err && <p className="text-bad text-sm mt-2" role="alert">{err}</p>}
            <button className="mt-5 w-full h-12 rounded-xl bg-teal text-white font-semibold hover:bg-teal-dark">{step === "phone" ? "Send code" : "Verify and continue"}</button>
            {step === "otp" && <button type="button" onClick={() => setStep("phone")} className="mt-3 w-full h-11 rounded-xl font-semibold hover:bg-soft">Change number</button>}
            <p className="text-xs text-mute mt-6">By continuing you agree to ParchiPe&apos;s terms and privacy policy.</p>
          </form>
        </div>
      </div>
      <div className="hidden lg:grid bg-navy place-items-center p-12 relative overflow-hidden">
        <div className="w-full max-w-md -rotate-3 drop-shadow-2xl"><Parchi sample="fmcg" className="w-full h-auto" /></div>
        <p className="absolute bottom-10 left-12 right-12 text-white/80 text-lg">“Photo lo, bill pao.” Your parchis become bills, and your bills stay in one place.</p>
      </div>
    </div>
  );
}
