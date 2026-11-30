import type { ComponentPropsWithoutRef } from 'react';

// Independent staff/customer locale contexts need a new root layout. Next Link
// preserves that layout on client navigation, including its old html lang/dir.
export function LocaleBoundaryLink({ children, ...props }: ComponentPropsWithoutRef<'a'>) {
  return <a {...props}>{children}</a>;
}
