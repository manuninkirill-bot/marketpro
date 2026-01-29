import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ProductVariant } from '@shared/schema';
import { hapticFeedback } from '@/lib/telegram';

interface VariantSelectorProps {
  variants: ProductVariant[];
  selectedVariant: ProductVariant | null;
  onSelect: (variant: ProductVariant) => void;
}

export function VariantSelector({ variants, selectedVariant, onSelect }: VariantSelectorProps) {
  if (variants.length <= 1) return null;

  const handleSelect = (variant: ProductVariant) => {
    hapticFeedback('selection');
    onSelect(variant);
  };

  return (
    <div className="space-y-2" data-testid="variant-selector">
      <span className="text-sm font-medium text-muted-foreground" data-testid="variant-selector-label">
        Варианты:
      </span>
      <div className="flex flex-wrap gap-2" data-testid="variant-selector-options">
        {variants.map((variant) => (
          <Button
            key={variant.id}
            variant={selectedVariant?.id === variant.id ? 'default' : 'outline'}
            size="sm"
            onClick={() => handleSelect(variant)}
            data-testid={`button-variant-${variant.id}`}
          >
            {variant.color || variant.sku}
            <span className="ml-2 opacity-80">
              {variant.price.toLocaleString('ru-RU')} ₽
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}
