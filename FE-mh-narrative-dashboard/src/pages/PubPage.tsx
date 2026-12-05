import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const team = [
  { name: "Erin Doherty", email: "Emd5@uw.edu" },
  { name: "Shuhoa Wei", email: "weish@ohsu.edu" },
  { name: "Hoa Trinh", email: "trinhho@ohsu.edu" },
  { name: "Xin Zhang", email: "Xz357@uw.edu" },
];

export default function PubPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <header className="text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-teal-700">
            Clinical interview research
          </p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
            Coherence Scores of Clinical Interviews
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-700">
            Indicators of thought disorder automatically calculated from recordings of clinical interviews.
          </p>
          <p className="mt-3 text-lg leading-relaxed text-slate-700">
            Help clinicians monitor and detect symptoms of psychosis.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/mind">Explore MIND dashboard</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/fact">Explore FACT baseline</Link>
            </Button>
          </div>
        </header>

        <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm text-slate-500">
            <time dateTime="2026-12-04">12/4/2026</time>
          </p>
          <h2 className="mt-4 text-2xl font-semibold">Team members</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {team.map((member) => (
              <li key={member.email}>
                <p className="font-medium">{member.name}</p>
                <a className="break-all text-teal-700 underline hover:text-teal-900" href={`mailto:${member.email}`}>
                  {member.email}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-8 border-t border-slate-200 pt-6 text-slate-700">
            <p>University of Washington, Oregon State Health Sciences University</p>
            <p className="mt-2">Nucleate PNW x CDL Seattle: Women's Health Research Acceleration Challenge</p>
          </div>
        </section>

        <footer className="mt-8 text-sm leading-relaxed text-slate-600">
          Thanks to Dr. Xu at Columbia, a UW Information School PhD, who created the{" "}
          <a
            href="https://sea-lab.space/MIND/"
            className="text-teal-700 underline hover:text-teal-900"
          >
            MIND dashboard
          </a>{" "}
          with synthetic patients.
        </footer>
      </div>
    </main>
  );
}
