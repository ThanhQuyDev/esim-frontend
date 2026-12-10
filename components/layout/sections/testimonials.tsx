"use client";

import { useState, useCallback, useRef } from "react";

interface Review {
  name?: string;
  source: string;
  type?: string;
  rating?: number;
  avatar?: boolean;
  text: string;
}

interface TestimonialsSectionProps {
  dict: {
    title: string;
    subtitle?: string;
    reviews: Review[];
  };
}

function StarIcon() {
  return (
    <svg className="w-3 h-3 text-[#fac900] fill-current" viewBox="0 0 20 20">
      <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
    </svg>
  );
}

function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5 items-center">
      <p className="body-xs-medium mr-1 text-tertiary">{rating}</p>
      {[...Array(rating)].map((_, j) => (
        <StarIcon key={j} />
      ))}
    </div>
  );
}

/** User review card (Trustpilot / YouTube) */
function UserReviewCard({ review, wide = false }: { review: Review; wide?: boolean }) {
  return (
    <div className={`grid grid-rows-[min-content_1fr_min-content] gap-4 p-6 content-start bg-white rounded-sm${wide ? " w-full" : ""}`}>
      <div className="flex flex-row gap-4 items-center justify-between">
        <div className="flex flex-row gap-2 items-center">
          {review.name && (
            <address className="body-sm-medium not-italic">{review.name}</address>
          )}
        </div>
      </div>
      <div className="grid gap-3">
        <p className="body-sm text-secondary">{review.text}</p>
      </div>
      {review.rating && <RatingStars rating={review.rating} />}
    </div>
  );
}

function ReviewCard({ review }: { review: Review }) {
  return <UserReviewCard review={review} wide />;
}

/** Chevron left icon */
function ChevronLeft() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
    </svg>
  );
}

/** Chevron right icon */
function ChevronRight() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
    </svg>
  );
}

export function TestimonialsSection({ dict }: TestimonialsSectionProps) {
  // Customer reviews only. The quotes credited to Lonely Planet, CyberNews and
  // TechRadar, the press and Trustpilot/YouTube logos and the influencer
  // avatars came from Saily's site and were dropped (vande-0612 #044).
  const reviews = dict.reviews.filter((r) => !r.type);
  const totalSlides = reviews.length;
  const [currentSlide, setCurrentSlide] = useState(0);

  const goToPrev = useCallback(() => {
    setCurrentSlide((prev) => (prev === 0 ? totalSlides - 1 : prev - 1));
  }, [totalSlides]);

  const goToNext = useCallback(() => {
    setCurrentSlide((prev) => (prev === totalSlides - 1 ? 0 : prev + 1));
  }, [totalSlides]);

  // A finger swipe on the card turns the slide, not only the arrows
  // (vande-0612 #046 M33). Vertical moves still scroll the page.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) goToNext();
    else goToPrev();
  };

  return (
    <div
      data-section="Testimonials"
      data-testid="section-Testimonials"
      className="relative scroll-mt-20 xl:scroll-mt-24 group/section"
    >
      <div className="absolute top-0 group-first/section:-top-24 bottom-0 w-full">
        <div className="w-full h-full bg-blue-100" style={{ backgroundColor: "rgb(228, 234, 244)" }} />
      </div>
      <div className="relative px-4">
        <div className="py-16">
          {/* Phones: the white card reaches the page's usual 16px margin, as on
              Saily, instead of 32px (vande-0612 #046 M33). */}
          <div className="sm:mx-auto">
            <div className="container mx-auto">
              <div className="h-full w-full flex flex-col gap-y-10">
                {/* Header */}
                <div>
                  <div className="flex flex-col gap-y-6">
                    <div>
                      <h2 className="heading-xl text-center">{dict.title}</h2>
                    </div>
                    {dict.subtitle && (
                      <div>
                        <p className="text-secondary text-center">{dict.subtitle}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Reviews */}
                <div>
                  <div>
                    {/* Mobile: Carousel */}
                    <div className="md:hidden">
                      <div
                        className="relative w-full mx-auto overflow-hidden touch-pan-y"
                        data-testid="testimonials-track"
                        onTouchStart={onTouchStart}
                        onTouchEnd={onTouchEnd}
                      >
                        <div
                          className="flex transition-transform duration-300"
                          style={{ transform: `translateX(-${currentSlide * 100}%)` }}
                        >
                          {reviews.map((review, i) => (
                            <div
                              key={i}
                              className={`flex shrink-0 w-full transition-opacity ${
                                i === currentSlide ? "opacity-100" : "opacity-0"
                              }`}
                            >
                              <ReviewCard review={review} />
                            </div>
                          ))}
                        </div>
                      </div>
                      {/* Navigation */}
                      <div className="grid grid-cols-[min-content_1fr_min-content] mt-6">
                        <button
                          className="flex items-center justify-center h-8 w-8 rounded-full shrink-0 bg-primary"
                          aria-label="Previous slide"
                          onClick={goToPrev}
                        >
                          <ChevronLeft />
                        </button>
                        <div className="flex items-center justify-center">
                          <p className="body-xs text-secondary">
                            {currentSlide + 1} / {totalSlides}
                          </p>
                        </div>
                        <button
                          className="flex items-center justify-center h-8 w-8 rounded-full shrink-0 bg-primary"
                          aria-label="Next slide"
                          onClick={goToNext}
                        >
                          <ChevronRight />
                        </button>
                      </div>
                    </div>

                    {/* Tablet and desktop: one card per customer */}
                    <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                      {reviews.map((review, i) => (
                        <UserReviewCard key={i} review={review} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
