import React from 'react';
import { cn } from './utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'teal';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading = false, children, disabled, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 disabled:pointer-events-none disabled:opacity-50';

    const variants = {
      primary: 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-[0_1px_2px_rgba(0,0,0,0.3),0_0_12px_rgba(79,70,229,0.35)] border border-indigo-400/20 active:bg-indigo-700',
      teal: 'bg-[#0EA5A0] text-white hover:bg-[#0EA5A0]/90 shadow-[0_1px_2px_rgba(0,0,0,0.3),0_0_12px_rgba(14,165,160,0.35)] border border-teal-300/20 active:bg-[#0D9488]',
      secondary: 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700/80 border border-white/10 active:bg-zinc-800',
      outline: 'border border-white/12 bg-transparent text-zinc-200 hover:bg-white/5 hover:border-white/20 active:bg-white/10',
      ghost: 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5 active:bg-white/10',
      danger: 'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 active:bg-red-500/30',
    };

    const sizes = {
      sm: 'h-8 px-3 text-xs rounded-md gap-1.5',
      md: 'h-9 px-4 text-sm rounded-lg gap-2',
      lg: 'h-11 px-5 text-base rounded-lg gap-2.5',
      icon: 'h-9 w-9 p-0 rounded-lg',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && (
          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
