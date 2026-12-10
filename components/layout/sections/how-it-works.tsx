interface HowItWorksSectionProps {
  /**
   * Either the generic dict (homepage) or the per-country/region one built by
   * `buildHowItWorksDict` (#044). A step may carry an extra `note` line.
   */
  dict: Record<string, any>;
}

import { Globe } from "lucide-react";
import type { HowItWorksDemo } from "@/lib/how-it-works";

/**
 * Step 3's "eSIM is live" card in HTML: the page's flag, place and a real
 * allowance, in the page's language (vande-0612 #046 C27).
 */
function ActiveEsimCard({ demo }: { demo: HowItWorksDemo }) {
  const skeleton = (
    <div aria-hidden="true" className="flex items-center gap-3 rounded-xl bg-white/80 px-4 py-3.5">
      <span className="h-6 w-6 rounded-full bg-[#eef0f3]" />
      <span className="h-2.5 w-24 rounded-full bg-[#eef0f3]" />
      <span className="ml-auto h-4 w-12 rounded-full bg-[#e8f5ec]" />
    </div>
  );
  return (
    <div data-testid="how-it-works-demo" className="flex w-full flex-col gap-3 px-6 pb-6">
      <div className="rounded-xl bg-white p-4 text-[0.875rem] text-[#1a1a1a] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="mb-3 flex items-center gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f5f5f7]">
            {demo.flagUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={demo.flagUrl} alt="" width={24} height={24} loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <Globe aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </span>
          <span className="min-w-0 truncate text-base font-medium">{demo.name}</span>
          <span className="ml-auto shrink-0 rounded-full bg-[#e8f5ec] px-2 py-0.5 text-[0.75rem] font-medium text-[#1f8a4c]">
            {demo.labels.active}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-[#eef0f3] py-2">
          <span className="text-[#4d4e56]">{demo.labels.remaining}</span>
          <span className="font-medium">{demo.data}</span>
        </div>
        <div className="flex items-center justify-between gap-3 pt-2">
          <span className="text-[#4d4e56]">{demo.labels.expires}</span>
          <span className="font-medium">{demo.labels.expiresValue}</span>
        </div>
      </div>
      {skeleton}
    </div>
  );
}

const stepImages = [
  "/images/site/1-step.svg",
  "/images/site/2-step.svg",
  "https://res.cloudinary.com/deqfcfcwf/image/upload/v1782062654/3-step_by4lao.svg",
];

export function HowItWorksSection({ dict }: HowItWorksSectionProps) {
  return (
    <div
      data-section="HowItWorks"
      data-testid="section-HowItWorks"
      className="relative scroll-mt-20 xl:scroll-mt-24"
    >
      <div className="py-16">
        {/* Header */}
        <div className="mx-4 sm:mx-auto">
          <div className="container grid sm:gap-x-8 grid-cols-12 mb-10 mx-auto">
            <div className="col-span-12 md:col-span-8">
              {/* Eyebrow above the H2 in #6c737f, darker (vande-0612 #046 C27). */}
              <p className="body-md-medium text-[#6c737f] mb-4 scroll-mt-20 xl:scroll-mt-24">
                {dict.subtitle}
              </p>
              <div className="grid grid-cols-1 gap-y-6">
                <h2 className="heading-xl scroll-mt-20 xl:scroll-mt-24">
                  {dict.title}
                </h2>
                <p className="body-md text-secondary scroll-mt-20 xl:scroll-mt-24">
                  {dict.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Step Cards */}
        <div className="mx-4 sm:mx-auto">
          <div className="container mx-auto">
            <div className="h-full w-full flex group/stack [&>div:empty]:hidden flex-col gap-y-4">
              <div>
                <div className="grid sm:gap-x-8 md:grid-cols-3 grid-cols-1 gap-y-8">
                  {dict.steps.map((step: any, i: number) => (
                    <div key={i}>
                      <div className="flex flex-col items-start text-left rtl:text-right relative h-full word-break-word transform-gpu border-none p-0 gap-0 overflow-hidden rounded-sm bg-blue-100">
                        <div className="p-6 lg:pb-3">
                          {/* Step Number */}
                          <div className="pb-4 lg:pb-6">
                            <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white">
                              <p className="body-md-medium text-primary scroll-mt-20 xl:scroll-mt-24">
                                {step.number}
                              </p>
                            </div>
                          </div>

                          {/* Content */}
                          <div className="flex flex-col gap-3 lg:gap-4 w-full h-full">
                            <h3 className="!text-[1.25rem] body-lg-medium text-primary scroll-mt-20 xl:scroll-mt-24">
                              {step.title}
                            </h3>
                            {/* The plan facts of this country (#044) are the step's
                                text itself, not an extra box (vande-0612 #046 C27). */}
                            <p
                              data-testid={step.note ? `how-it-works-note-${i}` : undefined}
                              className="body-md text-secondary scroll-mt-20 xl:scroll-mt-24"
                            >
                              {step.note || step.description}
                            </p>
                          </div>
                        </div>

                        {/* Step Image */}
                        {i === 2 && dict.demo ? (
                          <div className="hidden md:flex items-end w-full h-full pt-3">
                            <ActiveEsimCard demo={dict.demo} />
                          </div>
                        ) : (
                        <div className="hidden md:flex justify-center items-end w-full h-full pt-3">
                          <div>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              alt={step.imageAlt}
                              loading="lazy"
                              width={368}
                              height={240}
                              decoding="async"
                              src={stepImages[i]}
                              style={{ color: "transparent" }}
                            />
                          </div>
                        </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
