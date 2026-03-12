import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocation } from "wouter";

type Slide = {
  id: number;
  imageData: string;
  imageMime: string;
  linkUrl: string | null;
  sortOrder: number;
};

const STORAGE_KEY = "announcement_dismissed";

export function AnnouncementPopup() {
  const [, navigate] = useLocation();
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState(0);

  const { data: slides = [] } = useQuery<Slide[]>({
    queryKey: ["/api/announcements"],
    queryFn: async () => {
      const res = await fetch("/api/announcements");
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    if (slides.length === 0) return;
    const dismissed = sessionStorage.getItem(STORAGE_KEY);
    if (!dismissed) setVisible(true);
  }, [slides]);

  const dismiss = () => {
    sessionStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
  };

  const prev = () => setCurrent(c => (c - 1 + slides.length) % slides.length);
  const next = () => setCurrent(c => (c + 1) % slides.length);

  const handleImageClick = () => {
    const link = slides[current]?.linkUrl;
    if (!link) return;
    if (link.startsWith("http://") || link.startsWith("https://")) {
      window.open(link, "_blank", "noopener noreferrer");
    } else {
      navigate(link);
      dismiss();
    }
  };

  if (!visible || slides.length === 0) return null;

  const slide = slides[current];
  const imgSrc = `data:${slide.imageMime};base64,${slide.imageData}`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={dismiss} />

      <div className="relative z-10 w-full max-w-lg sm:max-w-xl md:max-w-2xl animate-in fade-in zoom-in-95 duration-300">
        <button
          onClick={dismiss}
          className="absolute -top-3 -right-3 z-20 w-8 h-8 rounded-full bg-card border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-all shadow-lg"
          aria-label="Close announcement"
          data-testid="button-close-announcement"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="rounded-2xl overflow-hidden bg-card border border-border shadow-2xl shadow-black/50">
          <div className="relative group">
            <div
              className={`relative aspect-[16/9] overflow-hidden bg-secondary ${slide.linkUrl ? "cursor-pointer" : ""}`}
              onClick={slide.linkUrl ? handleImageClick : undefined}
              data-testid={`announcement-slide-${slide.id}`}
            >
              <img
                src={imgSrc}
                alt="Announcement"
                className="w-full h-full object-cover"
              />
              {slide.linkUrl && (
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                  <span className="opacity-0 group-hover:opacity-100 text-white text-xs font-semibold bg-black/50 px-3 py-1 rounded-full transition-opacity">
                    Click to visit
                  </span>
                </div>
              )}
            </div>

            {slides.length > 1 && (
              <>
                <button
                  onClick={prev}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors opacity-0 group-hover:opacity-100"
                  aria-label="Previous slide"
                  data-testid="button-announcement-prev"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={next}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors opacity-0 group-hover:opacity-100"
                  aria-label="Next slide"
                  data-testid="button-announcement-next"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {slides.length > 1 && (
            <div className="flex items-center justify-center gap-2 py-4 px-6 bg-card">
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrent(i)}
                  className={`rounded-full transition-all duration-200 ${i === current ? "w-6 h-2 bg-primary" : "w-2 h-2 bg-border hover:bg-muted-foreground"}`}
                  aria-label={`Go to slide ${i + 1}`}
                  data-testid={`button-announcement-dot-${i}`}
                />
              ))}
            </div>
          )}

          <div className="px-6 pb-5 pt-0 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {slides.length > 1 ? `${current + 1} of ${slides.length}` : ""}
            </p>
            <button
              onClick={dismiss}
              className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
              data-testid="button-dismiss-announcement"
            >
              Don't show again this session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
