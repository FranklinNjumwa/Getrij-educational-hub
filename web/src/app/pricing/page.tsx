"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { academyApi, paymentsApi, type AcademyTier } from "@/lib/api";

const PLANS: {
  id: string; name: string; tier: AcademyTier; price: number; period: string;
  desc: string; features: string[]; highlight: boolean; cta: string;
}[] = [
  {
    id: "", name: "Free", tier: "FREE", price: 0, period: "forever",
    desc: "Get started with sample materials",
    features: ["Up to 3 sample revision papers", "Weekly English question", "Free resources", "AI Tutor access", "Quiz attempts"],
    highlight: false, cta: "Get Started Free",
  },
  {
    id: "academy-basic", name: "Basic", tier: "BASIC", price: 299, period: "per month",
    desc: "Full access to revision materials",
    features: ["All Free content", "Full revision papers", "Marking schemes & notes", "All subjects & levels", "Curriculum-mapped content"],
    highlight: false, cta: "Subscribe — KES 299/mo",
  },
  {
    id: "academy-teacher", name: "Teacher", tier: "TEACHER", price: 499, period: "per month",
    desc: "Professional teaching resources",
    features: ["All Basic content", "Teacher resource packs", "Lesson plans & schemes", "Assessment materials", "All subject resources"],
    highlight: true, cta: "Subscribe — KES 499/mo",
  },
  {
    id: "academy-premium", name: "Premium", tier: "PREMIUM", price: 999, period: "per month",
    desc: "Complete platform access + AI tools",
    features: ["All Teacher content", "✨ AI Lesson Planner", "Assessment generator", "Priority access", "Everything unlocked"],
    highlight: false, cta: "Subscribe — KES 999/mo",
  },
];

const FAQ = [
  { q: "How do I pay?", a: "All payments are processed through M-Pesa STK Push — simply enter your phone number and confirm the payment on your phone. No card needed." },
  { q: "Can I cancel anytime?", a: "Yes. Subscriptions run for 30 days. You can choose not to renew and will retain access until the expiry date." },
  { q: "What's the difference between Teacher and Premium?", a: "Teacher gives you professional teaching resources, lesson plans and schemes. Premium adds the AI Lesson Planner and assessment generator tools." },
  { q: "Is the Free tier always free?", a: "Yes. You get access to sample resources, free materials and quizzes forever at no cost." },
  { q: "Can teachers use the Student hub?", a: "Yes — Teacher subscribers get full access to all Basic (student) content as well." },
];

export default function PricingPage() {
  const [userTier, setUserTier] = useState<AcademyTier>("FREE");
  const [tierExpiresAt, setTierExpiresAt] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Upgrade flow state
  const [upgradingTier, setUpgradingTier] = useState<AcademyTier | null>(null);
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [upgradeMsg, setUpgradeMsg] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);
  const [pollingOrderId, setPollingOrderId] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("getrij_token");
    if (!token) return;
    setIsLoggedIn(true);
    fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/academy/subscribe/my-tier`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.json()).then(d => {
      setUserTier(d.academyTier ?? "FREE");
      setTierExpiresAt(d.academyTierExpiresAt ?? null);
    }).catch(() => {});
  }, []);

  // Poll order status after STK push
  useEffect(() => {
    if (!pollingOrderId) return;
    const interval = setInterval(async () => {
      try {
        const data = await paymentsApi.checkStatus(pollingOrderId);
        if (data.order.paymentStatus === "COMPLETED") {
          clearInterval(interval);
          setPollingOrderId(null);
          setUpgradeMsg({ text: "✅ Payment successful! Your subscription is now active.", type: "success" });
          setUpgradingTier(null);
          // Refresh tier
          const token = localStorage.getItem("getrij_token");
          if (token) {
            fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/academy/subscribe/my-tier`, {
              headers: { Authorization: `Bearer ${token}` }
            }).then(r => r.json()).then(d => { setUserTier(d.academyTier ?? "FREE"); setTierExpiresAt(d.academyTierExpiresAt); });
          }
        } else if (data.order.paymentStatus === "FAILED") {
          clearInterval(interval);
          setPollingOrderId(null);
          setUpgradeMsg({ text: "❌ Payment failed. Please try again.", type: "error" });
          setUpgradeLoading(false);
        }
      } catch { clearInterval(interval); setPollingOrderId(null); setUpgradeLoading(false); }
    }, 4000);
    return () => clearInterval(interval);
  }, [pollingOrderId]);

  const handleUpgrade = async (plan: typeof PLANS[0]) => {
    if (!isLoggedIn) { window.location.href = "/signup"; return; }
    if (plan.tier === "FREE") return;
    setUpgradingTier(plan.tier);
    setUpgradeMsg(null);
  };

  const handleConfirmPayment = async (plan: typeof PLANS[0]) => {
    if (!phone.trim()) { setPhoneError("Phone number is required."); return; }
    setPhoneError("");
    setUpgradeLoading(true);
    setUpgradeMsg({ text: "Sending STK Push to your phone...", type: "info" });
    try {
      // Find plan ID — fetch from API or use known IDs
      const res = await academyApi.upgrade({ tierId: plan.id, phone });
      setPollingOrderId(res.orderId);
      setUpgradeMsg({ text: `✅ ${res.message} — Waiting for confirmation...`, type: "info" });
    } catch (err: any) {
      setUpgradeMsg({ text: err.message || "Upgrade failed. Please try again.", type: "error" });
      setUpgradeLoading(false);
    }
  };

  const TIER_RANK: Record<AcademyTier, number> = { FREE: 0, BASIC: 1, TEACHER: 2, PREMIUM: 3 };
  const isCurrentTier = (tier: AcademyTier) => userTier === tier;
  const isHigherTier = (tier: AcademyTier) => TIER_RANK[userTier] > TIER_RANK[tier];

  return (
    <main style={{ minHeight: "100vh", background: "var(--black)" }}>
      {/* Nav */}
      <nav style={{ background: "rgba(10,10,10,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--black-border)", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "14px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
            <div style={{ width: 36, height: 36, borderRadius: 12, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 18, color: "var(--black)" }}>G</div>
            <span className="font-display" style={{ fontSize: 18, fontWeight: 800, color: "var(--white)" }}>Getrij</span>
          </Link>
          <div style={{ display: "flex", gap: 24, fontSize: 13, fontWeight: 600 }}>
            {[["Home", "/"], ["Resources", "/resources"], ["Courses", "/courses"], ["Pricing", "/pricing"]].map(([l, h]) => (
              <Link key={l} href={h} style={{ color: h === "/pricing" ? "var(--green-light)" : "var(--white-muted)", textDecoration: "none" }}>{l}</Link>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            {isLoggedIn
              ? <Link href="/dashboard" className="btn-green" style={{ fontSize: 13, padding: "8px 16px" }}>My Dashboard</Link>
              : <><Link href="/login" className="btn-outline-green" style={{ fontSize: 13, padding: "8px 16px" }}>Log In</Link>
                 <Link href="/signup" className="btn-green" style={{ fontSize: 13, padding: "8px 16px" }}>Sign Up Free</Link></>
            }
          </div>
        </div>
      </nav>

      {/* Header */}
      <div style={{ padding: "64px 24px 48px", textAlign: "center", background: "linear-gradient(135deg, var(--black-soft), rgba(16,185,129,0.04))" }}>
        <div className="badge-green" style={{ display: "inline-flex", marginBottom: 16 }}>Simple, Transparent Pricing</div>
        <h1 className="font-display" style={{ fontSize: 40, fontWeight: 900, color: "var(--white)", marginBottom: 12 }}>Choose Your Plan</h1>
        <p style={{ fontSize: 16, color: "var(--white-muted)", maxWidth: 480, margin: "0 auto" }}>
          Pay via M-Pesa. No hidden charges. Cancel anytime by letting it expire.
        </p>
        {isLoggedIn && userTier !== "FREE" && (
          <div style={{ marginTop: 16, display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 16px", borderRadius: 100, background: "rgba(16,185,129,0.10)", border: "1px solid rgba(16,185,129,0.2)" }}>
            <span style={{ fontSize: 13, color: "var(--green-light)", fontWeight: 600 }}>
              Current plan: <strong>{userTier}</strong>
              {tierExpiresAt && ` · expires ${new Date(tierExpiresAt).toLocaleDateString("en-KE")}`}
            </span>
          </div>
        )}
      </div>

      {/* Upgrade modal */}
      {upgradingTier && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) { setUpgradingTier(null); setUpgradeMsg(null); setUpgradeLoading(false); } }}>
          <div style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 20, padding: 28, width: "100%", maxWidth: 400, animation: "scaleIn 0.25s ease forwards" }}>
            <h3 className="font-display" style={{ fontWeight: 800, color: "var(--white)", fontSize: 20, marginBottom: 6 }}>Upgrade to {upgradingTier}</h3>
            <p style={{ fontSize: 13, color: "var(--white-muted)", marginBottom: 20 }}>
              {PLANS.find(p => p.tier === upgradingTier)?.price && `KES ${PLANS.find(p => p.tier === upgradingTier)?.price}/month — billed via M-Pesa`}
            </p>
            {upgradeMsg && (
              <div style={{ padding: "12px 14px", borderRadius: 12, marginBottom: 16, fontSize: 13, fontWeight: 600,
                background: upgradeMsg.type === "success" ? "rgba(16,185,129,0.12)" : upgradeMsg.type === "error" ? "rgba(239,68,68,0.10)" : "rgba(245,158,11,0.10)",
                color: upgradeMsg.type === "success" ? "var(--green-light)" : upgradeMsg.type === "error" ? "#fca5a5" : "var(--gold-light)",
                border: `1px solid ${upgradeMsg.type === "success" ? "rgba(16,185,129,0.2)" : upgradeMsg.type === "error" ? "rgba(239,68,68,0.2)" : "rgba(245,158,11,0.2)"}`,
              }}>{upgradeMsg.text}</div>
            )}
            {!pollingOrderId && upgradeMsg?.type !== "success" && (
              <>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: "var(--white-muted)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>M-Pesa Phone Number</label>
                <div style={{ display: "flex", gap: 8, marginBottom: phoneError ? 4 : 16 }}>
                  <div style={{ padding: "12px 14px", borderRadius: 12, background: "var(--black-soft)", border: "1.5px solid var(--black-border)", fontSize: 13, fontWeight: 700, color: "var(--white-faint)" }}>+254</div>
                  <input type="tel" placeholder="7XX XXX XXX" value={phone} onChange={e => { setPhone(e.target.value); setPhoneError(""); }} className="input-dark" style={{ flex: 1 }} />
                </div>
                {phoneError && <p style={{ fontSize: 11, color: "#fca5a5", marginBottom: 12 }}>{phoneError}</p>}
                <button onClick={() => handleConfirmPayment(PLANS.find(p => p.tier === upgradingTier)!)} disabled={upgradeLoading}
                  className="btn-green" style={{ width: "100%", justifyContent: "center", padding: "14px", fontSize: 15, opacity: upgradeLoading ? 0.7 : 1, cursor: upgradeLoading ? "not-allowed" : "pointer" }}>
                  {upgradeLoading ? "Processing..." : `Pay KES ${PLANS.find(p => p.tier === upgradingTier)?.price} →`}
                </button>
              </>
            )}
            {pollingOrderId && upgradeMsg?.type !== "success" && (
              <div style={{ textAlign: "center", padding: "16px 0" }}>
                <div className="animate-spin" style={{ width: 32, height: 32, border: "3px solid var(--green)", borderTopColor: "transparent", borderRadius: "50%", margin: "0 auto 12px" }} />
                <p style={{ fontSize: 13, color: "var(--white-muted)" }}>Waiting for M-Pesa confirmation...</p>
              </div>
            )}
            <button onClick={() => { setUpgradingTier(null); setUpgradeMsg(null); setUpgradeLoading(false); setPollingOrderId(null); }}
              style={{ display: "block", width: "100%", marginTop: 10, padding: "10px", background: "transparent", border: "none", color: "var(--white-faint)", fontSize: 13, cursor: "pointer" }}>
              {upgradeMsg?.type === "success" ? "Close" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      {/* Plans */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px 60px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20 }}>
          {PLANS.map(plan => {
            const isCurrent = isCurrentTier(plan.tier);
            const isOwned = isHigherTier(plan.tier);
            return (
              <div key={plan.tier} style={{
                background: plan.highlight ? "rgba(245,158,11,0.06)" : "var(--black-card)",
                border: `1px solid ${isCurrent ? "var(--green)" : plan.highlight ? "rgba(245,158,11,0.3)" : "var(--black-border)"}`,
                borderRadius: 20, padding: 28, position: "relative", transition: "all 0.2s",
                boxShadow: plan.highlight ? "0 0 40px rgba(245,158,11,0.08)" : "none",
              }}>
                {plan.highlight && (
                  <div style={{ position: "absolute", top: -14, left: "50%", transform: "translateX(-50%)", background: "var(--gold)", color: "var(--black)", fontWeight: 900, fontSize: 10, padding: "5px 14px", borderRadius: 100, textTransform: "uppercase", letterSpacing: "0.5px", whiteSpace: "nowrap" }}>
                    Most Popular
                  </div>
                )}
                {isCurrent && (
                  <div style={{ position: "absolute", top: -14, left: "50%", transform: "translateX(-50%)", background: "var(--green)", color: "var(--black)", fontWeight: 900, fontSize: 10, padding: "5px 14px", borderRadius: 100, textTransform: "uppercase", letterSpacing: "0.5px", whiteSpace: "nowrap" }}>
                    Your Plan
                  </div>
                )}
                <h3 className="font-display" style={{ fontSize: 20, fontWeight: 800, color: "var(--white)", marginBottom: 4 }}>{plan.name}</h3>
                <div style={{ marginBottom: 8 }}>
                  {plan.price === 0
                    ? <span className="font-display" style={{ fontSize: 32, fontWeight: 900, color: "var(--green-light)" }}>Free</span>
                    : <><span className="font-display" style={{ fontSize: 32, fontWeight: 900, color: plan.highlight ? "var(--gold-light)" : "var(--white)" }}>KES {plan.price}</span>
                       <span style={{ fontSize: 13, color: "var(--white-faint)", marginLeft: 6 }}>{plan.period}</span></>
                  }
                </div>
                <p style={{ fontSize: 13, color: "var(--white-muted)", marginBottom: 20 }}>{plan.desc}</p>
                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 24px", display: "flex", flexDirection: "column", gap: 8 }}>
                  {plan.features.map(f => (
                    <li key={f} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--white-muted)" }}>
                      <span style={{ color: "var(--green-light)", fontSize: 11, fontWeight: 900, minWidth: 16 }}>✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                {plan.tier === "FREE"
                  ? <Link href="/signup" className="btn-outline-green" style={{ width: "100%", justifyContent: "center", fontSize: 13 }}>Sign Up Free →</Link>
                  : isCurrent
                  ? <div style={{ textAlign: "center", padding: "12px", borderRadius: 12, background: "rgba(16,185,129,0.08)", border: "1px solid var(--green-border)", fontSize: 13, fontWeight: 700, color: "var(--green-light)" }}>
                      ✓ Active{tierExpiresAt ? ` · expires ${new Date(tierExpiresAt).toLocaleDateString("en-KE")}` : ""}
                    </div>
                  : isOwned
                  ? <div style={{ textAlign: "center", padding: "12px", borderRadius: 12, background: "var(--black-hover)", fontSize: 13, color: "var(--white-faint)" }}>Included in your plan</div>
                  : <button onClick={() => handleUpgrade(plan)} className={plan.highlight ? "btn-gold" : "btn-green"} style={{ width: "100%", justifyContent: "center", fontSize: 13, padding: "12px" }}>
                      {plan.cta}
                    </button>
                }
              </div>
            );
          })}
        </div>

        {/* Payment methods */}
        <div style={{ textAlign: "center", marginTop: 40 }}>
          <p style={{ fontSize: 12, color: "var(--white-faint)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 16, fontWeight: 700 }}>Payment Methods</p>
          <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
            {[{ name: "M-PESA", color: "var(--green)", desc: "Primary" }, { name: "PayPal", color: "#3b82f6", desc: "Coming soon" }, { name: "VISA/MC", color: "var(--white-faint)", desc: "Coming soon" }].map(pm => (
              <div key={pm.name} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 18px", borderRadius: 14, background: "var(--black-card)", border: "1px solid var(--black-border)" }}>
                <div style={{ padding: "4px 10px", borderRadius: 8, background: pm.color, color: "var(--black)", fontWeight: 900, fontSize: 12 }}>{pm.name}</div>
                <span style={{ fontSize: 11, color: "var(--white-faint)" }}>{pm.desc}</span>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div style={{ marginTop: 64 }}>
          <h2 className="font-display" style={{ fontSize: 28, fontWeight: 800, color: "var(--white)", textAlign: "center", marginBottom: 32 }}>Frequently Asked Questions</h2>
          <div style={{ maxWidth: 700, margin: "0 auto", display: "flex", flexDirection: "column", gap: 12 }}>
            {FAQ.map(item => (
              <div key={item.q} style={{ background: "var(--black-card)", border: "1px solid var(--black-border)", borderRadius: 16, padding: "18px 22px" }}>
                <p style={{ fontWeight: 700, color: "var(--white)", fontSize: 14, marginBottom: 8 }}>{item.q}</p>
                <p style={{ fontSize: 13, color: "var(--white-muted)", lineHeight: 1.6 }}>{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
