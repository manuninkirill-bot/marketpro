import { useState } from 'react';
import { Check, X, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

export const PRESET_COLORS = [
  { name: 'Black', hex: '#1a1a1a' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Red', hex: '#dc2626' },
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Olive', hex: '#6b7c3f' },
  { name: 'Khaki', hex: '#c3b091' },
  { name: 'Coyote', hex: '#8b7355' },
  { name: 'Brown', hex: '#8b4513' },
  { name: 'Grey', hex: '#6b7280' },
  { name: 'Orange', hex: '#ea580c' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Purple', hex: '#9333ea' },
  { name: 'Navy', hex: '#1e3a5f' },
  { name: 'Tan', hex: '#d2b48c' },
  { name: 'Ranger Green', hex: '#4a5d4a' },
  { name: 'Shadow Grey', hex: '#4a4a4a' },
  { name: 'Multicam', hex: 'linear-gradient(45deg, #5c4033, #8b7355, #6b7c3f)', isGradient: true },
  { name: 'Flecktarn', hex: 'linear-gradient(45deg, #3d4a3d, #5a6b4a, #4a5d4a)', isGradient: true },
  { name: 'CCE', hex: 'linear-gradient(45deg, #4a5a4a, #6b7b5a, #5a6b4a)', isGradient: true },
  { name: 'Woodland', hex: 'linear-gradient(45deg, #3d4a3d, #5a6b4a, #4a3d3d)', isGradient: true },
  { name: 'ATACS', hex: 'linear-gradient(45deg, #8b7355, #a08060, #6b5545)', isGradient: true },
  { name: 'Tiger Stripe', hex: 'linear-gradient(45deg, #556b2f, #4a5a2a, #3d4a25)', isGradient: true },
];

interface ColorPickerProps {
  currentColor: string | undefined;
  currentHex?: string;
  onSave: (colorName: string) => void;
  size?: 'sm' | 'md';
}

export function ColorPicker({ currentColor, currentHex, onSave, size = 'md' }: ColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customName, setCustomName] = useState(currentColor || '');
  const [selectedPreset, setSelectedPreset] = useState<typeof PRESET_COLORS[0] | null>(null);

  const handlePresetClick = (preset: typeof PRESET_COLORS[0]) => {
    setSelectedPreset(preset);
    setCustomName(preset.name);
  };

  const handleSave = () => {
    if (customName.trim()) {
      onSave(customName.trim());
      setIsOpen(false);
      setSelectedPreset(null);
    }
  };

  const handleCancel = () => {
    setIsOpen(false);
    setCustomName(currentColor || '');
    setSelectedPreset(null);
  };

  const dotSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const buttonSize = size === 'sm' ? 'w-5 h-5' : 'w-6 h-6';

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          className={`${buttonSize} rounded-full border-2 border-gray-400 flex items-center justify-center hover:border-primary transition-colors relative group`}
          style={{ background: currentHex || '#9ca3af' }}
          title="Изменить цвет"
          data-testid="button-color-picker"
        >
          <Pencil className="w-2.5 h-2.5 text-white drop-shadow-md opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="start">
        <div className="space-y-3">
          <div className="text-sm font-medium">Выберите цвет</div>
          
          <div className="grid grid-cols-6 gap-2">
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset.name}
                className={`w-8 h-8 rounded-full border-2 transition-all ${
                  selectedPreset?.name === preset.name || customName === preset.name
                    ? 'border-primary ring-2 ring-primary/30' 
                    : 'border-gray-300 hover:border-gray-400'
                }`}
                style={{ background: preset.hex }}
                onClick={() => handlePresetClick(preset)}
                title={preset.name}
                data-testid={`button-preset-color-${preset.name}`}
              >
                {(selectedPreset?.name === preset.name || customName === preset.name) && (
                  <Check className="w-4 h-4 text-white drop-shadow-md mx-auto" />
                )}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Название цвета</label>
            <Input
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Введите название..."
              className="h-8 text-sm"
              data-testid="input-color-name"
            />
          </div>

          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1"
              onClick={handleSave}
              disabled={!customName.trim()}
              data-testid="button-save-color"
            >
              <Check className="w-3 h-3 mr-1" />
              Сохранить
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleCancel}
              data-testid="button-cancel-color"
            >
              <X className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
