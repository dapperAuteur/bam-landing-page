import { getPageMetadata } from "@/lib/seo";
import {
  getCourse,
  CourseStatusBadge,
  ToolChip,
  SiblingCourses,
} from "../page";

const SLUG = "foundation-reflection-loops";
const course = getCourse(SLUG)!;

export const metadata = getPageMetadata({
  title: `${course.title}, Foundation Course`,
  description: course.pitch,
  path: `/learn/${SLUG}`,
});

// The seven modules as the course names them (wanderlearn-field-reporter docs/course/,
// each module's README, read 2026-12-08). Numbered from 0, as in the repo.
const MODULES = [
  {
    n: 0,
    title: "The reflection-loop primitive, and setup",
    body: "Set up in TypeScript or Python, then build the minimal write, critique and revise loop on customer support replies. It runs offline, with no API key, and a test proves it converges and stops.",
  },
  {
    n: 1,
    title: "Bounded termination",
    body: "Give the loop four exits (an iteration counter, convergence detection, human escalation and the recursionLimit backstop) in a deliberate priority order, so it stops on every input for a reason you chose.",
  },
  {
    n: 2,
    title: "Critique design",
    body: "Write rubrics an LLM can actually score: the three ways a criterion fails, evidence and a suggestion with every verdict, and weights and pass rules kept as data.",
  },
  {
    n: 3,
    title: "Tracing reflection loops in LangSmith",
    body: "Read a cyclic trace tree and diagnose wasted iterations, critic drift, non-convergence, and a fail-soft critic that hides a total failure, taken from a real bug in a sibling agent.",
  },
  {
    n: 4,
    title: "Eval-driven reflection",
    body: "Reuse the runtime rubric as an offline regression eval: a small curated dataset, an evaluator that fails loudly on infrastructure errors, and a pairwise comparison of reflection against a single pass.",
  },
  {
    n: 5,
    title: "Production: keeping the loop honest",
    body: "Convergence metrics, alerts on runaway loops, cost per iteration, A/B tests of critic models, and a gate for when a single pass is good enough.",
  },
  {
    n: 6,
    title: "Capstone on a new domain",
    body: "Apply the whole stack to rewriting dense legal clauses in plain language, then carry the scorer to a third domain to test that the pattern transfers.",
  },
];

// The spine of the course's reading list (its docs/course/bibliography.md, APA 7, which
// lists the full set). Links checked 2026-12-08.
const BIBLIOGRAPHY_URL =
  "https://github.com/dapperAuteur/wanderlearn-field-reporter/blob/main/docs/course/bibliography.md";

const READING = [
  {
    cite: "Liu, Y., et al. (2023). G-Eval: NLG evaluation using GPT-4 with better human alignment.",
    url: "https://doi.org/10.18653/v1/2023.emnlp-main.153",
  },
  {
    cite: "Madaan, A., et al. (2023). Self-Refine: Iterative refinement with self-feedback.",
    url: "https://arxiv.org/abs/2303.17651",
  },
  {
    cite: "Shinn, N., et al. (2023). Reflexion: Language agents with verbal reinforcement learning.",
    url: "https://arxiv.org/abs/2303.11366",
  },
  {
    cite: "Zheng, L., et al. (2023). Judging LLM-as-a-judge with MT-Bench and Chatbot Arena.",
    url: "https://arxiv.org/abs/2306.05685",
  },
];

export default function FoundationCoursePage() {
  return (
    <main className="bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-600 to-purple-700 text-white pt-32 pb-16">
        <div className="container-max">
          <div className="max-w-4xl mx-auto text-center">
            <div className="flex justify-center mb-4">
              <CourseStatusBadge status={course.status} />
            </div>
            <p className="text-sm uppercase tracking-wide text-blue-200 mb-2">
              Foundation Course
            </p>
            <h1 className="text-4xl md:text-5xl font-bold mb-4">{course.title}</h1>
            <p className="text-xl text-blue-100 mb-4">{course.pitch}</p>
            {course.note && <p className="text-blue-200 font-medium">{course.note}</p>}
          </div>
        </div>
      </section>

      {/* Outline */}
      <section className="section-padding">
        <div className="container-max">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-bold text-gray-900 mb-6">Course outline</h2>
            <ol className="space-y-4">
              {MODULES.map((m) => (
                <li
                  key={m.n}
                  className="flex gap-4 bg-white border border-gray-200 rounded-xl p-5 shadow-sm"
                >
                  <span
                    className="flex-shrink-0 flex items-center justify-center h-8 w-8 rounded-full bg-blue-100 text-blue-800 font-bold text-sm"
                    aria-hidden="true"
                  >
                    {m.n}
                  </span>
                  <div>
                    <h3 className="font-semibold text-gray-900">{m.title}</h3>
                    <p className="text-gray-700 mt-1 leading-relaxed">{m.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Reading list */}
      <section className="section-padding pt-0">
        <div className="container-max">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              The literature this course rests on
            </h2>
            <p className="text-gray-600 mb-4">
              Four papers, the spine of the course&apos;s reading list. The{" "}
              <a
                href={BIBLIOGRAPHY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 underline"
              >
                full bibliography
                <span className="sr-only"> (opens in new tab)</span>
              </a>{" "}
              is in the course repo, and every lesson ends with its own references.
            </p>
            <ul className="space-y-3">
              {READING.map((r) => (
                <li key={r.url} className="text-gray-700 leading-relaxed">
                  {r.cite}{" "}
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 break-words"
                  >
                    {r.url}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Tools + Links */}
      <section className="section-padding pt-0">
        <div className="container-max">
          <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Tools used</h2>
              <div className="flex flex-wrap gap-2">
                {course.stack.map((tool) => (
                  <ToolChip key={tool} label={tool} />
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Links</h2>
              <ul className="space-y-2">
                {course.courseUrl && (
                  <li>
                    <a
                      href={course.courseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 font-medium"
                    >
                      The course on GitHub ↗
                    </a>
                  </li>
                )}
                <li>
                  <a
                    href={course.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 font-medium"
                  >
                    The Wanderlearn Field Reporter repo ↗
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Start CTA */}
      <section className="section-padding pt-0">
        <div className="container-max">
          <div className="max-w-4xl mx-auto bg-white border-2 border-blue-200 rounded-2xl p-8 md:p-10 shadow-md text-center">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
              Start the Foundation course
            </h2>
            <p className="text-gray-700 mb-6 text-lg leading-relaxed">
              Seven modules, each with lessons, a lab and a quiz, and a loop you can
              run offline with no API key. Start with Module 0 in the course folder.
            </p>
            <a
              href={course.courseUrl ?? course.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block btn-primary bg-blue-600 text-white hover:bg-blue-700 text-lg"
            >
              Open the course on GitHub ↗
              <span className="sr-only"> (opens in new tab)</span>
            </a>
          </div>
        </div>
      </section>

      <SiblingCourses currentSlug={SLUG} />
    </main>
  );
}
