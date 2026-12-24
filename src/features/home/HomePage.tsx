import { Check, LayoutDashboard, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { outlinedControlClass, OutlinedField } from "../../components/OutlinedField";
import { useAuthStore } from "../../stores/authStore";
import { requestAccess } from "./api";
import breakdown from "./images/breakdown.webp";
import briefing from "./images/briefing.webp";
import briefingFull from "./images/briefing-full.webp";
import budgets from "./images/budgets.webp";
import intelligence from "./images/intelligence.webp";
import jira from "./images/jira.webp";
import tasks from "./images/tasks.webp";
import vault from "./images/vault.webp";

type Plan = "Free" | "Subscription";

const FREE_FEATURES = [
  ["Accounts and transfers", "Bank, cash and mobile wallet balances, and money moved between them."],
  ["Income and expenses", "Add entries one by one or in bulk, sorted into your own categories."],
  ["Recurring expenses", "Rent, bills and subscriptions, set up once."],
  ["Reports", "Balances, spending by category, weekly trends and month-to-month comparison."],
];

const PAID_FEATURES = [
  { name: "Budgets", text: "Set a weekly or monthly limit for each category and see which ones are close to it or over it.", image: budgets },
  { name: "Daily Briefing", text: "Tasks, habits, bills and expiring documents for today. Type a sentence to add something new, or ask AI to sum up your day.", image: briefing },
  { name: "Financial Intelligence", text: "Compare your spending week by week, see a month-end forecast and ask questions about your own numbers.", image: intelligence },
  { name: "Tasks & Habits", text: "To-dos with priorities and due dates, next to daily habits and their streaks.", image: tasks },
  { name: "Document Vault", text: "Keep passport, licence, insurance and warranty details together, and see what expires soon.", image: vault },
  { name: "Jira Board", text: "Create and update Jira work from here, or paste a plain text work log and turn it into tasks.", image: jira },
];

const MORE_PAID = ["File Manager with previews and versions", "Reports sent by email or Telegram", "Achievements, with drafts from finished Jira work"];

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary-400";
const primary = `${button} bg-primary-600 text-white hover:bg-primary-700`;
const secondary = `${button} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50`;
const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const heading = "text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl";

function PlanCard({ name, price, summary, items, onChoose }: { name: Plan; price: string; summary: string; items: string[]; onChoose: () => void }) {
  const paid = name === "Subscription";
  return (
    <article className={`flex flex-col rounded-2xl p-6 sm:p-8 ${paid ? "bg-primary-900 text-white" : "border border-slate-200 bg-white text-slate-900"}`}>
      <h3 className="text-xl font-bold">{name}</h3>
      <p className="mt-2 text-3xl font-bold tracking-tight">{price}</p>
      <p className={`mt-2 text-base ${paid ? "text-primary-100" : "text-slate-600"}`}>{summary}</p>
      <ul className="mb-8 mt-6 grid gap-3 text-base">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <Check aria-hidden className={`mt-1 h-4 w-4 shrink-0 ${paid ? "text-amber-300" : "text-primary-600"}`} />
            {item}
          </li>
        ))}
      </ul>
      <a href="#request" onClick={onChoose} className={`mt-auto ${paid ? `${button} bg-white text-primary-900 hover:bg-primary-50` : secondary}`}>
        {paid ? "Request a subscription" : "Request free access"}
      </a>
    </article>
  );
}

function RequestForm({ plan, setPlan }: { plan: Plan; setPlan: (plan: Plan) => void }) {
  const [form, setForm] = useState({ name: "", email: "", note: "", website: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus("sending");
    setError("");
    try {
      await requestAccess({ ...form, plan });
      setStatus("sent");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to send your request.");
      setStatus("idle");
    }
  };

  if (status === "sent") {
    return <p role="status" className="rounded-2xl bg-white p-8 text-lg text-slate-900"><strong className="block text-xl">Request sent</strong>We will reply to {form.email} about the {plan} plan.</p>;
  }

  return (
    <form onSubmit={submit} className="home-form grid gap-5 rounded-2xl bg-white p-6 text-slate-900 sm:p-8">
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 text-sm font-semibold">Plan</legend>
        {(["Free", "Subscription"] as const).map((value) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold has-checked:border-primary-600 has-checked:bg-primary-50 sm:text-base">
            <input type="radio" name="plan" value={value} checked={plan === value} onChange={() => setPlan(value)} />
            {value}
          </label>
        ))}
      </fieldset>
      <OutlinedField label="Name"><input required maxLength={120} autoComplete="name" value={form.name} onChange={set("name")} className={outlinedControlClass} /></OutlinedField>
      <OutlinedField label="Email"><input required type="email" maxLength={191} autoComplete="email" value={form.email} onChange={set("email")} className={outlinedControlClass} /></OutlinedField>
      <OutlinedField label="What do you need? (optional)"><textarea rows={3} maxLength={2000} value={form.note} onChange={set("note")} className={`${outlinedControlClass} h-auto resize-y`} /></OutlinedField>
      {/* Honeypot: people never see it, and the server drops requests that fill it in. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set("website")} className="hidden" />
      {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
      <button type="submit" disabled={status === "sending"} className={`${primary} disabled:opacity-60`}><Send aria-hidden size={17} />{status === "sending" ? "Sending…" : "Send request"}</button>
    </form>
  );
}

export default function HomePage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [active, setActive] = useState(0);
  const [plan, setPlan] = useState<Plan>("Free");
  const feature = PAID_FEATURES[active];
  const signIn = isAuthenticated ? { to: "/", label: "Open dashboard" } : { to: "/login", label: "Sign in" };

  return (
    <div className="min-h-dvh bg-white text-base text-slate-700">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className={`${container} flex h-16 items-center gap-6`}>
          <a href="#top" className="flex items-center gap-2.5 font-bold text-slate-900">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary-600 text-white"><LayoutDashboard aria-hidden className="h-5 w-5" /></span>
            <span className="text-lg">Life Dashboard</span>
          </a>
          <nav aria-label="Page sections" className="ml-auto hidden items-center gap-6 text-base font-medium text-slate-600 md:flex">
            <a href="#free" className="hover:text-primary-700">Free features</a>
            <a href="#subscription" className="hover:text-primary-700">Subscription</a>
            <a href="#plans" className="hover:text-primary-700">Plans</a>
          </nav>
          <Link to={signIn.to} className={`${secondary} ml-auto px-4 md:ml-0`}>{signIn.label}</Link>
        </div>
      </header>

      <main id="top">
        <section className="overflow-hidden bg-primary-900 text-white">
          <div className={`${container} pt-14 sm:pt-20`}>
            <h1 className="max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">Your money, tasks and documents in one dashboard</h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-primary-100">Track expenses and read your reports for free. Subscribe when you want budgets, AI answers, a daily briefing and more.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#request" onClick={() => setPlan("Free")} className={`${button} bg-white text-primary-900 hover:bg-primary-50`}>Request free access</a>
              <a href="#plans" className={`${button} border border-primary-300 text-white hover:bg-primary-800`}>Compare plans</a>
            </div>
            <img src={briefingFull} width={2040} height={1275} alt="Daily Briefing screen with tasks due, habits done, bills and budgets at risk" className="mt-12 -mb-8 w-full rounded-t-xl shadow-2xl sm:mt-16" />
          </div>
        </section>

        <section id="free" className="scroll-mt-16 py-16 sm:py-24">
          <div className={`${container} grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14`}>
            <div>
              <h2 className={heading}>Expenses and reports are free for everyone</h2>
              <dl className="mt-8 grid gap-6">
                {FREE_FEATURES.map(([name, text]) => (
                  <div key={name}><dt className="text-lg font-semibold text-slate-900">{name}</dt><dd className="mt-1 leading-relaxed">{text}</dd></div>
                ))}
              </dl>
            </div>
            <img src={breakdown} loading="lazy" width={1656} height={1178} alt="Category report with a pie chart and bars of spending by category" className="w-full rounded-xl border border-slate-200 shadow-xl shadow-primary-900/10" />
          </div>
        </section>

        <section id="subscription" className="scroll-mt-16 bg-primary-50 py-16 sm:py-24">
          <div className={container}>
            <h2 className={heading}>Everything a subscription adds</h2>
            <div className="mt-10 grid gap-8 lg:grid-cols-[16rem_1fr] lg:gap-12">
              <div role="group" aria-label="Choose a feature to view" className="grid grid-cols-2 content-start gap-2 lg:grid-cols-1">
                {PAID_FEATURES.map((item, index) => (
                  <button key={item.name} type="button" aria-pressed={index === active} onClick={() => setActive(index)} className={`min-h-12 rounded-lg px-4 py-2 text-left text-base font-semibold transition focus-visible:outline-3 focus-visible:outline-primary-400 ${index === active ? "bg-primary-600 text-white" : "bg-white text-slate-700 hover:bg-primary-100 lg:bg-transparent"}`}>{item.name}</button>
                ))}
              </div>
              <div aria-live="polite">
                <p className="max-w-2xl text-lg leading-relaxed text-slate-800 lg:min-h-[3.75rem]">{feature.text}</p>
                <img key={feature.name} src={feature.image} loading="lazy" width={1656} height={1178} alt={`${feature.name} screen`} className="mt-6 w-full rounded-xl border border-primary-200 bg-white shadow-xl shadow-primary-900/10" />
              </div>
            </div>
            <p className="mt-10 text-lg text-slate-800"><strong>Also included:</strong> {MORE_PAID.join("; ")}.</p>
          </div>
        </section>

        <section id="plans" className="scroll-mt-16 py-16 sm:py-24">
          <div className={container}>
            <h2 className={heading}>Start free, subscribe when you need more</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <PlanCard name="Free" price="BDT 0" summary="Track what you earn and spend." items={FREE_FEATURES.map(([name]) => name)} onChoose={() => setPlan("Free")} />
              <PlanCard name="Subscription" price="Price on request" summary="Everything in Free, plus:" items={[...PAID_FEATURES.map((item) => item.name), ...MORE_PAID]} onChoose={() => setPlan("Subscription")} />
            </div>
          </div>
        </section>

        <section id="request" className="scroll-mt-16 bg-primary-900 py-16 text-white sm:py-24">
          <div className={`${container} grid items-start gap-10 lg:grid-cols-2 lg:gap-16`}>
            <div>
              <h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Request access</h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-primary-100">Accounts are opened by our team. Tell us which plan you want and we will reply by email.</p>
            </div>
            <RequestForm plan={plan} setPlan={setPlan} />
          </div>
        </section>
      </main>

      <footer className="border-t border-primary-800 bg-primary-900 py-8 text-sm text-primary-100">
        <div className={`${container} flex flex-wrap justify-between gap-3`}><span>© {new Date().getFullYear()} Life Dashboard</span><span>Screens show demo data.</span></div>
      </footer>
    </div>
  );
}
