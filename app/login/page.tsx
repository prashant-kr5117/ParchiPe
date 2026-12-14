"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { KeyRound, LoaderCircle, Phone } from "lucide-react";

/** Shown only while SMS is not set up on the server (see lib/server/otp.ts). */
const DEMO_OTP = "123456";
import { Logo } from "@/components/Logo";
import { Parchi } from "@/components/Parchi";

export default function Login() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [otp, setOtp] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [tries, setTries] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/auth/send").then((r) => r.json()).then((j) => setPinMode(j.mode === "pin")).catch(() => {});
    const q = new URLSearchParams(location.search);
    if (q.has("idle")) setNotice("You were signed out after no use. Log in again.");
    else if (q.has("signedOut")) setNotice("This device was signed out from another device. Log in again.");
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const [demo, setDemo] = useState(false);
  const [pinMode, setPinMode] = useState(false);
  const [hasPin, setHasPin] = useState(false);
  const [pin2, setPin2] = useState("");
  const send = (resend = false) => {
    setBusy(true); setOtp(""); setPin2(""); setErr("");
    fetch("/api/auth/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: digits, resend }) })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        setBusy(false);
        if (!r.ok) return setErr(j.error ?? "Could not send the code.");
        setDemo(!!j.demo); setPinMode(j.mode === "pin"); setHasPin(!!j.hasPin); setStep("otp"); setWait(30);
      })
      .catch(() => { setBusy(false); setErr("No internet connection. Please try again."); });
  };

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
                send();
              } else {
                const creating = pinMode && !hasPin;
                if (!/^\d{6}$/.test(otp)) return setErr(pinMode ? "Enter your 6-digit PIN." : "Enter the 6-digit code from the SMS.");
                if (creating && otp !== pin2) return setErr("The two PINs do not match.");
                if (!pinMode && tries >= 4) return setErr("Too many wrong codes. Tap Resend code to get a new one.");
                setBusy(true);
                const plan = new URLSearchParams(window.location.search).get("plan");
                fetch("/api/auth/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pinMode ? { phone: digits, plan, ...(creating ? { newPin: otp } : { pin: otp }) } : { phone: digits, otp, plan }) })
                  .then(async (r) => {
                    const j = await r.json();
                    if (!r.ok) { setBusy(false); setTries((n) => n + 1); setOtp(""); setPin2(""); return setErr(j.error ?? "Could not log in."); }
                    try {
                      localStorage.setItem("parchipe-login", JSON.stringify({ phone: digits, at: new Date().toISOString() }));
                      if (!j.db && plan) localStorage.setItem("parchipe-plan", plan);
                    } catch {}
                    let fresh = !!j.shop?.isNew;
                    try { if (!j.db) fresh = !localStorage.getItem("parchipe-demo-v1") && !localStorage.getItem("parchipe-onboarded"); } catch {}
                    router.push(fresh ? "/app/welcome" : "/app");
                  })
                  .catch(() => { setBusy(false); setErr("No internet connection. Please try again."); });
              }
            }}
          >
            <h1 className="text-[32px] font-bold tracking-tight">{step === "phone" ? "Log in to ParchiPe" : pinMode ? (hasPin ? "Enter your PIN" : "Create a PIN") : "Enter the code"}</h1>
            <p className="text-mute mt-1">{step === "phone" ? (pinMode ? "Log in with your mobile number and 6-digit PIN." : "We will send a one-time code to your mobile.") : pinMode ? (hasPin ? `For +91 ${digits.slice(0, 5)} ${digits.slice(5)}.` : `First login for +91 ${digits.slice(0, 5)} ${digits.slice(5)}. Pick a 6-digit PIN you will remember; you need it every time you log in.`) : `Sent to +91 ${digits.slice(0, 5)} ${digits.slice(5)}.`}</p>
            {notice && step === "phone" && <p className="mt-4 rounded-xl bg-warn-50 text-warn text-sm font-semibold px-4 py-3">{notice}</p>}
            {step === "phone" ? (
              <label className="block mt-6">
                <span className="label">Mobile number</span>
                <div className="flex">
                  <span className="inline-flex items-center gap-1 px-3 border border-r-0 border-line rounded-l-[10px] bg-soft text-mute"><Phone size={15} />+91</span>
                  <input id="phone" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} className="field rounded-l-none" placeholder="98110 20456" autoFocus />
                </div>
              </label>
            ) : (
              <label className="block mt-6">
                <span className="label">{pinMode ? (hasPin ? "6-digit PIN" : "New 6-digit PIN") : "6-digit code"}</span>
                <input id="otp" type={pinMode ? "password" : "text"} inputMode="numeric" autoComplete={pinMode ? (hasPin ? "current-password" : "new-password") : "one-time-code"} maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className="field tracking-[0.5em] text-center text-xl" autoFocus />
                {pinMode && !hasPin && (<>
                  <span className="label mt-4">Type the PIN again</span>
                  <input id="pin2" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ""))} className="field tracking-[0.5em] text-center text-xl" />
                  <p className="text-xs text-mute mt-2">Avoid easy PINs like 123456 or 111111.</p>
                </>)}
              </label>
            )}
            {step === "otp" && demo && !pinMode && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-warn/30 bg-warn-50 p-3 text-sm">
                <KeyRound size={16} className="text-warn shrink-0 mt-0.5" />
                <p>Demo mode: no SMS is sent. Your code is <b className="tracking-widest">{DEMO_OTP}</b>.</p>
              </div>
            )}
            {err && <p className="text-bad text-sm mt-2" role="alert">{err}</p>}
            <button disabled={busy} className="mt-5 w-full h-12 rounded-xl bg-teal text-white font-semibold hover:bg-teal-dark disabled:opacity-70 inline-flex items-center justify-center gap-2">
              {busy && <LoaderCircle size={18} className="animate-spin" />}
              {step === "phone" ? (busy ? (pinMode ? "Checking" : "Sending code") : (pinMode ? "Continue" : "Send code")) : (busy ? "Verifying" : pinMode ? (hasPin ? "Log in" : "Save PIN and log in") : "Verify and continue")}
            </button>
            {step === "otp" && (
              <div className="mt-3 flex gap-2">
                {!pinMode && <button type="button" disabled={wait > 0 || busy} onClick={() => { setTries(0); send(true); }} className="flex-1 h-11 rounded-xl font-semibold hover:bg-soft disabled:text-mute disabled:hover:bg-transparent">{wait > 0 ? `Resend code in ${wait}s` : "Resend code"}</button>}
                <button type="button" onClick={() => { setStep("phone"); setErr(""); setOtp(""); }} className="flex-1 h-11 rounded-xl font-semibold hover:bg-soft">Change number</button>
              </div>
            )}
            {step === "otp" && pinMode && hasPin && <p className="text-xs text-mute mt-3">Forgot your PIN? Ask your shop owner to remove and add you again. Owners, contact ParchiPe support.</p>}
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
