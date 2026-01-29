import { useState, useEffect } from 'react';
import banner1 from '@/assets/banner1.png';
import banner2 from '@/assets/banner2.png';
import banner3 from '@/assets/banner3.png';

const banners = [banner1, banner2, banner3];

export function BannerCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative w-full" data-testid="banner-carousel">
      <div className="overflow-hidden rounded-lg border-2 border-primary/40">
        <img
          src={banners[currentIndex]}
          alt={`Баннер ${currentIndex + 1}`}
          className="w-full h-auto object-cover"
          data-testid={`img-banner-${currentIndex}`}
        />
      </div>
      <div className="flex justify-center gap-2 mt-2" data-testid="banner-dots">
        {banners.map((_, index) => (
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
