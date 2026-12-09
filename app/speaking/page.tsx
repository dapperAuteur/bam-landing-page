import Link from "next/link";
import SpeakingRequestForm from "@/components/forms/SpeakingRequestForm";
import { getPageMetadata } from "@/lib/seo";
import { SPEAKING_REPLY_PROMISE, UNPAID_VENUES, listInWords } from "@/lib/forms/speakingRequest";

export const metadata = getPageMetadata({
  title: "Invite Brand Anthony McDonald to Your Show or Event",
  description:
    "Podcasts, YouTube, livestreams, conferences, meetups, workshops, panels, schools, libraries and museums: send Brand Anthony McDonald an invitation to talk about AI agents, developer communities, live broadcast crews, learning and more.",
  path: "/speaking",
});

const CONTACT_EMAIL = "contact@brandanthonymcdonald.com";

interface TopicLink {
  href: string;
  label: string;
  external?: boolean;
}

interface Topic {
  title: string;
  summary: string;
  links: TopicLink[];
}

// Every claim here is checked against BAM's verified record (v3.5, 2026-12-08). Crew, not
// on-air; presenter, not keynote; Part 107 in progress, not held. Ask BAM before adding a
// credit, a number or an event name that is not in the record.
const TOPICS: Topic[] = [
  {
    title: "Testing AI agents you can trust",
    summary:
      "How to check an AI agent when there is no answer key, why a person should approve what an agent does before it acts, and what my own evals caught.",
    links: [
      // Not /blog/multi-agent-eval-teardown until its correction (user task 128) is live.
      // The multi-agent course has a module on evaluating the system; the durable-HITL
      // Quickstart (live since 2026-12-08) covers a person approving before the agent acts.
      { href: "/learn/project-multi-agent-rag", label: "Build and test a multi-agent system" },
      { href: "/learn/quickstart-durable-hitl", label: "Human approval that survives a restart" },
      { href: "/blog/tool-calling-mcp-explained-for-beginners", label: "Tool calling and MCP, explained" },
      { href: "/learn", label: "Courses" },
    ],
  },
  {
    title: "One builder, more than 20 apps",
    summary:
      "Running a family of apps alone with a coding agent: one rules file, signed webhooks between apps, one sign-in, and checks that fail the build before a mistake ships.",
    links: [
      { href: "/projects", label: "See the projects" },
      { href: "/blog/what-my-tests-do-not-cover", label: "What my tests do not cover" },
    ],
  },
  {
    title: "Developer communities and learning to code",
    summary:
      "Teach What You Know, the meetup model where each developer teaches the module they just finished. How I learned React while living in Mexico and Central America, and what Developer Relations work at Dgraph taught me.",
    links: [{ href: "/experience", label: "See my experience" }],
  },
  {
    title: "Learning science in the classroom",
    summary:
      "Why people forget, how a flashcard app decides when to ask again, and what I see as an instructional assistant in a high school.",
    links: [
      { href: "https://flashlearnai.witus.online", label: "FlashLearnAI", external: true },
      { href: "/projects", label: "See the projects" },
    ],
  },
  {
    title: "Live events from the crew side",
    summary:
      "What 25 years on live sports broadcast crews teaches about shipping software, and the careers behind a live broadcast that most viewers never see.",
    links: [
      { href: "/blog/ama-sports-broadcasting", label: "Careers in sports broadcasting" },
      { href: "/experience", label: "See my experience" },
    ],
  },
  {
    title: "Museums and place-based learning",
    summary:
      "Walk through two Ghana museums from a classroom: how I shoot, link and publish 360-degree tours a museum can keep. I have consulted for the African-American Museum of Southern Arizona since it opened in 2021, and I am working toward my FAA Part 107 drone certificate.",
    links: [
      {
        href: "https://wanderlust.witus.online/en/tours/web-dubois-museum-foundation?start=1",
        label: "Tour the W.E.B. Du Bois Museum Foundation",
        external: true,
      },
    ],
  },
  {
    title: "Health software and sprinting at 100",
    summary:
      "Building health software you plan to use at 100, and the training habits behind masters sprinting. Education, not medical advice.",
    links: [
      { href: "/blog/building-a-health-dashboard-for-the-next-70-years", label: "A health dashboard for the next 70 years" },
      { href: "/blog/why-i-track-every-step-toward-100", label: "Why I track every step toward 100" },
    ],
  },
  {
    title: "Coffee and chocolate, from the farm to the cup",
    summary:
      "What chocolate and coffee producers in Ghana and Mexico City taught me while I researched a curriculum for Better Vice Club.",
    links: [{ href: "https://www.bettervice.club", label: "Better Vice Club", external: true }],
  },
];

function TopicAnchor({ link }: { link: TopicLink }) {
  const className =
    "inline-flex items-center min-h-11 text-blue-700 underline underline-offset-2 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
        {link.label}
        <span className="sr-only"> (opens in new tab)</span>
      </a>
    );
  }
  return (
    <Link href={link.href} className={className}>
      {link.label}
    </Link>
  );
}

export default function SpeakingPage() {
  return (
    <main className="bg-gray-50 section-padding pt-32">
      <div className="container-max">
        <div className="max-w-3xl mx-auto">
          <header className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Invite Brand Anthony McDonald to your show or event
            </h1>
            <p className="text-lg text-gray-700">
              I build and run the WitUS ecosystem on my own: more than 20 apps built around one
              sign-in, one inbox and one set of rules. I have worked in Developer Relations at
              Dgraph, helped run JavaScript and freeCodeCamp meetups in Phoenix, San Francisco and
              Indianapolis, and spent 25 years working on live sports broadcast crews.
            </p>
            <p className="text-lg text-gray-700 mt-4">
              Podcasts, YouTube channels, livestreams, conferences, meetups, workshops, panels,
              schools, libraries, museums and company events are all welcome. I do interviews,
              panels, talks with live demos and workshops, and I am improv trained, which helps
              when a live show goes off script.
            </p>
          </header>

          <section aria-labelledby="topics-heading" className="mb-12">
            <h2 id="topics-heading" className="text-2xl md:text-3xl font-bold text-gray-900 mb-6">
              What I talk about
            </h2>
            <ul className="grid gap-6 md:grid-cols-2">
              {TOPICS.map((topic) => (
                <li key={topic.title} className="bg-white rounded-xl shadow p-6 flex flex-col">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{topic.title}</h3>
                  <p className="text-gray-700 mb-3">{topic.summary}</p>
                  <ul className="mt-auto flex flex-wrap gap-x-4">
                    {topic.links.map((link) => (
                      <li key={link.href}>
                        <TopicAnchor link={link} />
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="terms-heading" className="mb-12 bg-white rounded-xl shadow p-6 md:p-8">
            <h2 id="terms-heading" className="text-2xl font-bold text-gray-900 mb-4">
              Before you send it
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-gray-700">
              <li>An honorarium is suggested, and travel is extra.</li>
              <li>
                I take some unpaid appearances at {listInWords(UNPAID_VENUES)}, when the event has
                no ticket price. If there is no budget, say so and tell me about your audience.
              </li>
              <li>If it is recorded, tell me whether I can share it and post clips afterward.</li>
              <li>I check every request against my calendar before I say yes.</li>
              <li>
                I reply personally {SPEAKING_REPLY_PROMISE}, with a yes, a no, or questions.
              </li>
            </ul>
          </section>

          <section aria-labelledby="form-heading" className="bg-white p-6 md:p-8 rounded-xl shadow-lg">
            <h2 id="form-heading" className="text-2xl font-bold text-gray-900 mb-2">
              Send an invitation
            </h2>
            <p className="text-gray-700 mb-6">
              Or email{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Show or event invitation")}`}
                className="text-blue-700 underline underline-offset-2 hover:text-blue-900"
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>
            <SpeakingRequestForm />
          </section>
        </div>
      </div>
    </main>
  );
}
