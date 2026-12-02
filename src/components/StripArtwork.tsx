import { art } from '../data/assets';

export default function StripArtwork({ className = 'hero-art', decorative = false }: {
  className?: string;
  decorative?: boolean;
}) {
  return (
    <picture className={className}>
      <source media="(max-width: 640px)" srcSet={art('strip-mobile.webp')} />
      <img
        src={art('strip-sunset.webp')}
        alt={decorative ? '' : 'Ilustración del Strip de Las Vegas al atardecer con palmeras y un gran letrero de carretera'}
        fetchPriority={decorative ? 'auto' : 'high'}
      />
    </picture>
  );
}
