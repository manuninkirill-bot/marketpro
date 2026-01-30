import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { hapticFeedback } from '@/lib/telegram';

interface ProductGalleryProps {
  images: string[];
  productName: string;
}

export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  
  // Reset to first image when images change (variant selection)
  useEffect(() => {
    setCurrentIndex(0);
  }, [images]);

  const goToPrevious = () => {
    hapticFeedback('selection');
    setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const goToNext = () => {
    hapticFeedback('selection');
    setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const goToIndex = (index: number) => {
    hapticFeedback('selection');
    setCurrentIndex(index);
  };

  if (images.length === 0) {
    return (
      <div 
        className="aspect-square bg-muted flex items-center justify-center rounded-md"
        data-testid="gallery-empty"
      >
        <span className="text-muted-foreground" data-testid="gallery-empty-text">Нет изображений</span>
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="product-gallery">
      <div 
        className="relative aspect-square bg-muted rounded-md overflow-hidden"
        data-testid="gallery-main-container"
      >
        <img
          src={images[currentIndex]}
          alt={`${productName} - фото ${currentIndex + 1}`}
          className="w-full h-full object-contain"
          data-testid="img-product-main"
        />
        
        {images.length > 1 && (
          <div 
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between gap-2 px-2 pointer-events-none"
            data-testid="gallery-nav-buttons"
          >
            <Button
              size="icon"
              variant="secondary"
              className="opacity-80 pointer-events-auto"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                goToPrevious();
              }}
              data-testid="button-gallery-prev"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              size="icon"
              variant="secondary"
              className="opacity-80 pointer-events-auto"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                goToNext();
              }}
              data-testid="button-gallery-next"
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        )}

        <div 
          className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-background/80 backdrop-blur-sm px-2 py-1 rounded-full text-xs font-medium"
          data-testid="gallery-counter"
        >
          {currentIndex + 1} / {images.length}
        </div>
      </div>

      {images.length > 1 && (
        <div 
          className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide"
          data-testid="gallery-thumbnails"
        >
          {images.map((image, index) => (
            <div
              key={index}
              onClick={() => goToIndex(index)}
              className={cn(
                'flex-shrink-0 aspect-square rounded-md overflow-hidden border-2 transition-colors cursor-pointer',
                'w-16',
                currentIndex === index
                  ? 'border-primary'
                  : 'border-transparent opacity-70'
              )}
              data-testid={`thumbnail-${index}`}
            >
              <img
                src={image}
                alt={`${productName} - миниатюра ${index + 1}`}
                className="w-full h-full object-cover"
                data-testid={`img-thumbnail-${index}`}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
