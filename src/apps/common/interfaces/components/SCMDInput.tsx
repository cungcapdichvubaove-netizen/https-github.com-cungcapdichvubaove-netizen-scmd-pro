import React from 'react';
import { cn } from '../../../../lib/utils';

interface SCMDInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const SCMDInput = React.forwardRef<HTMLInputElement, SCMDInputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="w-full space-y-2">
        {label && (
          <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">
            {label}
          </label>
        )}
        <input
          ref={ref}
          className={cn(
            'flex h-12 w-full rounded-scmd-md border border-white/10 bg-scmd-navy/80 px-4 py-2 text-sm text-white ring-offset-background transition-all file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-700 focus:border-scmd-primary focus:outline-none focus:ring-4 focus:ring-scmd-primary/5 disabled:cursor-not-allowed disabled:opacity-50',
            error && 'border-scmd-error focus:ring-scmd-error/10',
            className
          )}
          {...props}
        />
        {error && (
          <p className="text-[10px] font-bold text-scmd-error ml-1 uppercase ">{error}</p>
        )}
      </div>
    );
  }
);

SCMDInput.displayName = 'SCMDInput';
