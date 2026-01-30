import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import banner1 from '@/assets/banner1.png';
import banner2 from '@/assets/banner2.png';
import banner3 from '@/assets/banner3.png';

const defaultBanners = [banner1, banner2, banner3];

export function BannerCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);

  const { data: banners } = useQuery<string[]>({
    queryKey: ['/api/banners'],
  });

  const displayBanners = banners && banners.length > 0 ? banners : defaultBanners;

  useEffect(() => {
    if (displayBanners.length === 0) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % displayBanners.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [displayBanners.length]);

  useEffect(() => {
    if (currentIndex >= displayBanners.length) {
      setCurrentIndex(0);
    }
  }, [displayBanners.length, currentIndex]);

  const goLeft = () => {
    setCurrentIndex((prev) => (prev - 1 + displayBanners.length) % displayBanners.length);
  };

  const goRight = () => {
    setCurrentIndex((prev) => (prev + 1) % displayBanners.length);
  };

  if (displayBanners.length === 0) return null;

  return (
    <div className="relative w-full" data-testid="banner-carousel">
      <div className="overflow-hidden rounded-lg border-2 border-primary/40 relative">
        <img
          src={displayBanners[currentIndex]}
          alt={`Баннер ${currentIndex + 1}`}
          className="w-full h-auto object-cover"
          data-testid={`img-banner-${currentIndex}`}
        />
        <button
          onClick={goLeft}
          className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-1.5 transition-colors"
          data-testid="button-banner-left"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          onClick={goRight}
          className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-1.5 transition-colors"
          data-testid="button-banner-right"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
      <div className="flex justify-center gap-2 mt-2" data-testid="banner-dots">
        {displayBanners.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentIndex(index)}
            className={`w-2 h-2 rounded-full transition-colors ${
              index === currentIndex ? 'bg-primary' : 'bg-primary/30'
            }`}
            data-testid={`button-banner-dot-${index}`}
          />
        ))}
      </div>
    </div>
  );
}
