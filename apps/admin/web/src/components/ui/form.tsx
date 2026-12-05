/**
 * src/components/ui/form.tsx
 * ------------------------------------------------------------------
 * Form components for building accessible forms with React Hook Form-like patterns.
 */

'use client';

import * as React from 'react';

interface FormFieldProps<T extends string, TValue = unknown> {
  control: {
    name: T;
    value: TValue;
    onChange: (value: TValue) => void;
  };
  render: ({ field }: { field: { name: T; value: TValue; onChange: (value: TValue) => void } }) => React.ReactNode;
}

export function FormField<T extends string, TValue = unknown>({ control, render }: FormFieldProps<T, TValue>) {
  const field = {
    name: control.name,
    value: control.value,
    onChange: control.onChange,
  };
  return render({ field });
}

export function FormItem({ children, className, ...props }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={className} {...props}>
      {children}
    </div>
  );
}

export function FormLabel({ children, ...props }: { children: React.ReactNode } & React.HTMLAttributes<HTMLLabelElement>) {
  return (
    <label {...props}>
      {children}
    </label>
  );
}

export function FormControl({ children, ...props }: { children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...props}>
      {children}
    </div>
  );
}

export function FormMessage({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p className="text-xs text-destructive mt-1">
      {children}
    </p>
  );
}

export function Form({ children, onSubmit, ...props }: { children: React.ReactNode; onSubmit?: (e: React.FormEvent) => void } & React.HTMLAttributes<HTMLFormElement>) {
  return (
    <form onSubmit={onSubmit} {...props}>
      {children}
    </form>
  );
}