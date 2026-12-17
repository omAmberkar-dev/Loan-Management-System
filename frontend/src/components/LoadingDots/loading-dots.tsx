/*
 * The four-dot loader: yellow, red, green and grey, the same in both themes.
 * `size`: sm for inside a button, md for a panel.
 */
const COLOURS = ['bg-loader-yellow', 'bg-loader-red', 'bg-loader-green', 'bg-loader-grey'];

interface LoadingDotsProps {
  size?: 'sm' | 'md';
  label?: string;
}

export default function LoadingDots({ size = 'md', label = 'Loading' }: LoadingDotsProps) {
  const dot = size === 'sm' ? 'size-1.5' : 'size-2.5';
  return (
    <span role="status" aria-label={label} className="inline-flex items-center gap-1">
      {COLOURS.map((c) => (
        <i key={c} className={['inline-block animate-pulse rounded-full', dot, c].join(' ')} />
      ))}
    </span>
  );
}
