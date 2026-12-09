import { getPageMetadata } from "@/lib/seo";
import {
  getCourse,
  CourseStatusBadge,
  ToolChip,
  SiblingCourses,
} from "../page";

const SLUG = "quickstart-durable-hitl";
const course = getCourse(SLUG)!;

export const metadata = getPageMetadata({
  title: `${course.title}, Quickstart Course`,
  description: course.pitch,
  path: `/learn/${SLUG}`,
});

// The four lessons as the course README names them
// (witus-triage-agent docs/course/module-0-durable-hitl/README.md, read 2026-12-08).
const LESSONS = [
  {
    n: 1,
    title: "The crash test",
    body: "Run the human-in-the-loop agent with the in-memory checkpointer, pause it on interrupt(), kill the process, and try to resume in a fresh one. The paused state is gone.",
  },
  {
    n: 2,
    title: "Swap to the Postgres checkpointer",
    body: "Point the agent at a local Postgres and swap MemorySaver for PostgresSaver, about 10 lines, then rerun the same crash test. The fresh process resumes the thread.",
  },
  {
    n: 3,
    title: "Durable interrupt patterns",
    body: "What lives in the checkpointer and what stays in memory, why a node that calls interrupt() re-runs from its first line and must stay idempotent, and the rule the triage agent follows.",
  },
  {
    n: 4,
    title: "Verify in LangSmith",
    body: "Find the interrupted thread and confirm the pause and the resume are stitched into one continuous trace across the crash.",
  },
];

export default function QuickstartCoursePage() {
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
              Quickstart Course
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
            <h2 className="text-3xl font-bold text-gray-900 mb-6">Lessons</h2>
            <ol className="space-y-4">
              {LESSONS.map((m) => (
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
                      The Quickstart on GitHub ↗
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
                    The WitUS Triage Agent repo ↗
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
              Start the Quickstart
            </h2>
            <p className="text-gray-700 mb-6 text-lg leading-relaxed">
              One notebook, four lessons, about 35 minutes, and one local Postgres.
              Clone the repo, open the notebook and run it top to bottom.
            </p>
            <a
              href={course.courseUrl ?? course.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block btn-primary bg-blue-600 text-white hover:bg-blue-700 text-lg"
            >
              Open the Quickstart on GitHub ↗
              <span className="sr-only"> (opens in new tab)</span>
            </a>
          </div>
        </div>
      </section>

      <SiblingCourses currentSlug={SLUG} />
    </main>
  );
}
