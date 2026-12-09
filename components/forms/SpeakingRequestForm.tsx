"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  GoogleReCaptchaProvider,
  useGoogleReCaptcha,
} from "react-google-recaptcha-v3";
import { AlertTriangle, CheckCircle } from "lucide-react";
import { capture } from "@/lib/analytics/capture";
import { EVENTS } from "@/lib/analytics/events";
import {
  AUDIENCE_OPTIONS,
  BUDGET_OPTIONS,
  RECORDING_OPTIONS,
  REQUEST_TYPE_OPTIONS,
  SETTING_OPTIONS,
  SPEAKING_RECAPTCHA_ACTION,
  SPEAKING_REPLY_PROMISE,
  validateSpeakingRequest,
  type SpeakingFieldErrors,
} from "@/lib/forms/speakingRequest";

const CONTACT_EMAIL = "contact@brandanthonymcdonald.com";

interface FormState {
  name: string;
  email: string;
  organization: string;
  requestType: string;
  topic: string;
  formatAndLength: string;
  dates: string;
  setting: string;
  location: string;
  audienceSize: string;
  recording: string;
  budget: string;
  budgetDetails: string;
  link: string;
  message: string;
  consent: boolean;
}

type FieldName = keyof FormState;

const initialState: FormState = {
  name: "",
  email: "",
  organization: "",
  requestType: "",
  topic: "",
  formatAndLength: "",
  dates: "",
  setting: "",
  location: "",
  audienceSize: "",
  recording: "",
  budget: "",
  budgetDetails: "",
  link: "",
  message: "",
  consent: false,
};

// The order fields appear on the page, so focus goes to the first problem.
const FIELD_ORDER: FieldName[] = [
  "name",
  "email",
  "organization",
  "requestType",
  "topic",
  "formatAndLength",
  "dates",
  "setting",
  "location",
  "audienceSize",
  "recording",
  "budget",
  "budgetDetails",
  "link",
  "message",
  "consent",
];

const fieldClass = (hasError: boolean) =>
  `w-full min-h-12 px-4 py-3 border rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-600 focus:border-transparent ${
    hasError ? "border-red-300 bg-red-50" : "border-gray-300"
  }`;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-red-700 text-sm mt-1">
      {message}
    </p>
  );
}

function SectionHeading({ step, title, hint }: { step: number; title: string; hint?: string }) {
  return (
    <legend className="mb-4">
      <span className="text-lg font-semibold text-gray-900 flex items-baseline gap-2">
        <span className="text-sm font-mono text-blue-700">{`0${step}`}</span>
        <span>{title}</span>
      </span>
      {hint && <span className="block text-sm text-gray-600 mt-1">{hint}</span>}
    </legend>
  );
}

function SpeakingRequestFormInner() {
  const { executeRecaptcha } = useGoogleReCaptcha();
  const searchParams = useSearchParams();
  const utmSource = searchParams.get("utm_source") || "";
  const utmCampaign = searchParams.get("utm_campaign") || "";

  const formRef = useRef<HTMLFormElement>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const [formData, setFormData] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<SpeakingFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");

  // The form, and the button that had focus, unmount on success. Move focus to the
  // confirmation so keyboard and screen reader users land on it instead of the page top.
  useEffect(() => {
    if (status === "success") successHeadingRef.current?.focus();
  }, [status]);

  const clearError = (name: string) => {
    if (errors[name as keyof SpeakingFieldErrors]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name as keyof SpeakingFieldErrors];
        return next;
      });
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const target = e.target;
    const value =
      target instanceof HTMLInputElement && target.type === "checkbox" ? target.checked : target.value;
    setFormData((prev) => ({ ...prev, [target.name]: value }));
    clearError(target.name);
    // A location stops being required when the setting changes to online.
    if (target.name === "setting") clearError("location");
  };

  const focusFirstError = (fieldErrors: SpeakingFieldErrors) => {
    const first = FIELD_ORDER.find((field) => fieldErrors[field]);
    if (!first) return;
    const element = formRef.current?.elements.namedItem(first);
    if (element instanceof HTMLElement) element.focus();
  };

  const describedBy = (name: FieldName, hintId?: string) =>
    [hintId, errors[name] ? `${name}-error` : undefined].filter(Boolean).join(" ") || undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");

    const check = validateSpeakingRequest(formData);
    if (!check.ok) {
      setErrors(check.errors);
      setStatus("error");
      setStatusMessage("Please fix the highlighted fields and try again.");
      focusFirstError(check.errors);
      return;
    }

    if (!executeRecaptcha) {
      setStatus("error");
      setStatusMessage("The spam check is still loading. Give it a second and try again.");
      return;
    }

    setIsSubmitting(true);
    setStatus("idle");

    try {
      const recaptchaToken = await executeRecaptcha(SPEAKING_RECAPTCHA_ACTION);

      const res = await fetch("/api/forms/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          utm_source: utmSource,
          utm_campaign: utmCampaign,
          recaptchaToken,
        }),
      });

      let result: { success: boolean; message?: string; errors?: SpeakingFieldErrors };
      try {
        result = (await res.json()) as typeof result;
      } catch {
        result = { success: false };
      }

      if (res.ok && result.success) {
        setStatus("success");
        setStatusMessage(result.message || "Thanks, your request is in.");
        setFormData(initialState);
        setErrors({});
        // Fired on the API's success branch only, so it counts completions, not attempts.
        // Only the form name is sent: no name, email or message text goes to a third party.
        capture(EVENTS.formSubmitted, { form: "speaking" });
      } else {
        // Keep what the person typed; show the problem next to each field when the API names one.
        setStatus("error");
        setStatusMessage(
          result.message ||
            `Something went wrong. Please try again, or email ${CONTACT_EMAIL}.`
        );
        if (result.errors) {
          setErrors(result.errors);
          focusFirstError(result.errors);
        }
      }
    } catch {
      setStatus("error");
      setStatusMessage(
        `Your request did not go through, so nothing was lost. Please try again, or email ${CONTACT_EMAIL}.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status === "success") {
    return (
      <div className="text-center py-8" role="status" aria-live="polite">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-8 h-8 text-green-700" aria-hidden="true" />
        </div>
        <h2
          ref={successHeadingRef}
          tabIndex={-1}
          className="text-2xl font-bold text-gray-900 mb-3 focus:outline-none"
        >
          Got it.
        </h2>
        <p className="text-gray-700 mb-6">{statusMessage}</p>
        <Link
          href="/projects"
          className="inline-flex items-center min-h-12 btn-primary bg-blue-600 text-white hover:bg-blue-700"
        >
          See what I&apos;m building
        </Link>
      </div>
    );
  }

  const needsLocation = formData.setting === "in_person" || formData.setting === "hybrid";

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-8" noValidate>
      {status === "error" && statusMessage && (
        <div
          role="alert"
          className="bg-red-50 border-l-4 border-red-500 text-red-800 p-4 rounded-md flex items-start"
        >
          <AlertTriangle className="h-5 w-5 mr-3 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      <p className="text-sm text-gray-600">Fields marked * are required.</p>

      <fieldset className="space-y-4">
        <SectionHeading step={1} title="About you" />
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
            Your name *
          </label>
          <input
            id="name"
            type="text"
            name="name"
            autoComplete="name"
            value={formData.name}
            onChange={handleChange}
            aria-invalid={!!errors.name}
            aria-describedby={describedBy("name")}
            className={fieldClass(!!errors.name)}
            required
          />
          <FieldError id="name-error" message={errors.name} />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
            Email *
          </label>
          <input
            id="email"
            type="email"
            name="email"
            autoComplete="email"
            value={formData.email}
            onChange={handleChange}
            aria-invalid={!!errors.email}
            aria-describedby={describedBy("email")}
            className={fieldClass(!!errors.email)}
            placeholder="you@example.com"
            required
          />
          <FieldError id="email-error" message={errors.email} />
        </div>
        <div>
          <label htmlFor="organization" className="block text-sm font-medium text-gray-700 mb-2">
            Show, event or organization name *
          </label>
          <input
            id="organization"
            type="text"
            name="organization"
            autoComplete="organization"
            value={formData.organization}
            onChange={handleChange}
            aria-invalid={!!errors.organization}
            aria-describedby={describedBy("organization")}
            className={fieldClass(!!errors.organization)}
            required
          />
          <FieldError id="organization-error" message={errors.organization} />
        </div>
        <div>
          <label htmlFor="link" className="block text-sm font-medium text-gray-700 mb-2">
            Link to the show or event
          </label>
          <input
            id="link"
            type="url"
            name="link"
            inputMode="url"
            value={formData.link}
            onChange={handleChange}
            aria-invalid={!!errors.link}
            aria-describedby={describedBy("link", "link-hint")}
            className={fieldClass(!!errors.link)}
            placeholder="https://"
          />
          <p id="link-hint" className="text-sm text-gray-600 mt-1">
            Your show page, channel, past episodes or event site.
          </p>
          <FieldError id="link-error" message={errors.link} />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <SectionHeading step={2} title="The appearance" />
        <div>
          <label htmlFor="requestType" className="block text-sm font-medium text-gray-700 mb-2">
            What kind of show or event? *
          </label>
          <select
            id="requestType"
            name="requestType"
            value={formData.requestType}
            onChange={handleChange}
            aria-invalid={!!errors.requestType}
            aria-describedby={describedBy("requestType")}
            className={fieldClass(!!errors.requestType)}
            required
          >
            <option value="">Choose one</option>
            {REQUEST_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError id="requestType-error" message={errors.requestType} />
        </div>
        <div>
          <label htmlFor="topic" className="block text-sm font-medium text-gray-700 mb-2">
            Topic you have in mind
          </label>
          <input
            id="topic"
            type="text"
            name="topic"
            value={formData.topic}
            onChange={handleChange}
            aria-invalid={!!errors.topic}
            aria-describedby={describedBy("topic", "topic-hint")}
            className={fieldClass(!!errors.topic)}
          />
          <p id="topic-hint" className="text-sm text-gray-600 mt-1">
            Pick one from the list above, bring your own, or leave it blank and I&apos;ll suggest one.
          </p>
          <FieldError id="topic-error" message={errors.topic} />
        </div>
        <div>
          <label htmlFor="formatAndLength" className="block text-sm font-medium text-gray-700 mb-2">
            Format and length
          </label>
          <input
            id="formatAndLength"
            type="text"
            name="formatAndLength"
            value={formData.formatAndLength}
            onChange={handleChange}
            aria-invalid={!!errors.formatAndLength}
            aria-describedby={describedBy("formatAndLength")}
            className={fieldClass(!!errors.formatAndLength)}
            placeholder="For example, a 45-minute interview or a 20-minute talk with Q&A"
          />
          <FieldError id="formatAndLength-error" message={errors.formatAndLength} />
        </div>
        <div>
          <label htmlFor="dates" className="block text-sm font-medium text-gray-700 mb-2">
            Date or date range
          </label>
          <input
            id="dates"
            type="text"
            name="dates"
            value={formData.dates}
            onChange={handleChange}
            aria-invalid={!!errors.dates}
            aria-describedby={describedBy("dates")}
            className={fieldClass(!!errors.dates)}
            placeholder="For example, March 12, 2027, any Tuesday in April, or flexible"
          />
          <FieldError id="dates-error" message={errors.dates} />
        </div>
        <div>
          <label htmlFor="setting" className="block text-sm font-medium text-gray-700 mb-2">
            Online or in person? *
          </label>
          <select
            id="setting"
            name="setting"
            value={formData.setting}
            onChange={handleChange}
            aria-invalid={!!errors.setting}
            aria-describedby={describedBy("setting")}
            className={fieldClass(!!errors.setting)}
            required
          >
            <option value="">Choose one</option>
            {SETTING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError id="setting-error" message={errors.setting} />
        </div>
        <div>
          <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-2">
            City or venue{needsLocation ? " *" : ""}
          </label>
          <input
            id="location"
            type="text"
            name="location"
            value={formData.location}
            onChange={handleChange}
            aria-invalid={!!errors.location}
            aria-describedby={describedBy("location", "location-hint")}
            className={fieldClass(!!errors.location)}
            required={needsLocation}
          />
          <p id="location-hint" className="text-sm text-gray-600 mt-1">
            Required for in-person and hybrid events.
          </p>
          <FieldError id="location-error" message={errors.location} />
        </div>
        <div>
          <label htmlFor="audienceSize" className="block text-sm font-medium text-gray-700 mb-2">
            Expected audience size
          </label>
          <select
            id="audienceSize"
            name="audienceSize"
            value={formData.audienceSize}
            onChange={handleChange}
            aria-invalid={!!errors.audienceSize}
            aria-describedby={describedBy("audienceSize", "audienceSize-hint")}
            className={fieldClass(!!errors.audienceSize)}
          >
            <option value="">Choose one</option>
            {AUDIENCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <p id="audienceSize-hint" className="text-sm text-gray-600 mt-1">
            People in the room, live viewers, or typical downloads per episode. A rough guess is fine.
          </p>
          <FieldError id="audienceSize-error" message={errors.audienceSize} />
        </div>
        <div>
          <label htmlFor="recording" className="block text-sm font-medium text-gray-700 mb-2">
            Recording and rights
          </label>
          <select
            id="recording"
            name="recording"
            value={formData.recording}
            onChange={handleChange}
            aria-invalid={!!errors.recording}
            aria-describedby={describedBy("recording")}
            className={fieldClass(!!errors.recording)}
          >
            <option value="">Choose one</option>
            {RECORDING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError id="recording-error" message={errors.recording} />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <SectionHeading
          step={3}
          title="Budget"
          hint="Optional. An honorarium is suggested and travel is extra; tell me if there is no budget."
        />
        <div>
          <label htmlFor="budget" className="block text-sm font-medium text-gray-700 mb-2">
            Honorarium and travel
          </label>
          <select
            id="budget"
            name="budget"
            value={formData.budget}
            onChange={handleChange}
            aria-invalid={!!errors.budget}
            aria-describedby={describedBy("budget")}
            className={fieldClass(!!errors.budget)}
          >
            <option value="">Choose one</option>
            {BUDGET_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError id="budget-error" message={errors.budget} />
        </div>
        <div>
          <label htmlFor="budgetDetails" className="block text-sm font-medium text-gray-700 mb-2">
            Amount or details
          </label>
          <input
            id="budgetDetails"
            type="text"
            name="budgetDetails"
            value={formData.budgetDetails}
            onChange={handleChange}
            aria-invalid={!!errors.budgetDetails}
            aria-describedby={describedBy("budgetDetails")}
            className={fieldClass(!!errors.budgetDetails)}
            placeholder="For example, $500 plus airfare and one hotel night"
          />
          <FieldError id="budgetDetails-error" message={errors.budgetDetails} />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <SectionHeading step={4} title="Anything else" />
        <div>
          <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-2">
            Message *
          </label>
          <textarea
            id="message"
            name="message"
            value={formData.message}
            onChange={handleChange}
            rows={5}
            aria-invalid={!!errors.message}
            aria-describedby={describedBy("message")}
            className={`${fieldClass(!!errors.message)} resize-y`}
            placeholder="Who is the audience, what do you want them to leave with, and anything else I should know."
            required
          />
          <FieldError id="message-error" message={errors.message} />
        </div>
        <div>
          <div className="flex items-start gap-3 min-h-11">
            <input
              id="consent"
              type="checkbox"
              name="consent"
              checked={formData.consent}
              onChange={handleChange}
              aria-invalid={!!errors.consent}
              aria-describedby={describedBy("consent")}
              className="mt-1 h-5 w-5 shrink-0 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-600"
              required
            />
            <label htmlFor="consent" className="text-sm text-gray-700">
              I agree to be contacted by email about this request. *
            </label>
          </div>
          <FieldError id="consent-error" message={errors.consent} />
        </div>
      </fieldset>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-12 btn-primary bg-blue-600 text-white hover:bg-blue-700 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting ? "Sending..." : "Send the invitation"}
      </button>
      {isSubmitting && (
        <p role="status" className="sr-only">
          Sending your request.
        </p>
      )}

      <p className="text-xs text-gray-600 text-center">
        Protected by reCAPTCHA. Google&apos;s{" "}
        <a href="https://policies.google.com/privacy" className="underline hover:text-blue-700">
          Privacy Policy
        </a>{" "}
        and{" "}
        <a href="https://policies.google.com/terms" className="underline hover:text-blue-700">
          Terms
        </a>{" "}
        apply.
      </p>
    </form>
  );
}

/**
 * The /speaking request form: a show, podcast or event inviting BAM. Posts to
 * /api/forms/speaking, which forwards to the WitUS Inbox as `speaking-invite`.
 * Without a reCAPTCHA site key it shows the email address instead of a form that
 * could never submit.
 */
export default function SpeakingRequestForm() {
  const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;

  if (!recaptchaSiteKey) {
    return (
      <div role="alert" className="text-center">
        <AlertTriangle className="w-10 h-10 text-red-600 mx-auto mb-3" aria-hidden="true" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">The form is unavailable right now</h2>
        <p className="text-gray-700">
          Please email{" "}
          <a className="underline text-blue-700" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>{" "}
          and I&apos;ll get back to you {SPEAKING_REPLY_PROMISE}.
        </p>
      </div>
    );
  }

  return (
    <GoogleReCaptchaProvider reCaptchaKey={recaptchaSiteKey}>
      <Suspense fallback={null}>
        <SpeakingRequestFormInner />
      </Suspense>
    </GoogleReCaptchaProvider>
  );
}
