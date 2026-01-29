import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
}

export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div 
      className="flex flex-col items-center justify-center py-12 px-4 text-center"
      data-testid="empty-state"
    >
      <div 
        className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4"
        data-testid="empty-state-icon"
      >
        <Icon className="w-8 h-8 text-muted-foreground" />
      </div>
      <h3 className="font-medium text-foreground mb-1" data-testid="empty-state-title">
        {title}
      </h3>
      {description && (
        <p 
          className="text-sm text-muted-foreground max-w-xs"
          data-testid="empty-state-description"
        >
          {description}
        </p>
      )}
    </div>
  );
}
