import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Conditionally joins class names using `clsx` and resolves conflicting
 * Tailwind CSS utility classes using `tailwind-merge` (the last class wins).
 *
 * @example
 * mergeClasses('px-2 py-1', isActive && 'bg-blue-500', 'px-4')
 * // If isActive is true  -> 'py-1 bg-blue-500 px-4'
 * // If isActive is false -> 'py-1 px-4'
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
