import { Link } from 'react-router-dom';
import { MediaImage } from '../../../shared/components/MediaImage.jsx';
import { ROUTES } from '../../../shared/utils/constants.js';

export function ActorCard({ actor }) {
  return (
    <Link
      to={ROUTES.actorDetails(actor.id)}
      className="group flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface transition-colors hover:border-primary"
    >
      <div className="relative aspect-square w-full overflow-hidden">
        <MediaImage
          src={actor.image_url}
          alt={actor.name || 'Actor portrait'}
          variant="actor"
          placeholderLabel={actor.name}
          className="h-full w-full"
        />
      </div>

      <div className="flex flex-1 flex-col justify-center p-3.5">
        <h3 className="line-clamp-1 text-sm font-semibold text-ink-primary underline-offset-4 group-hover:underline">
          {actor.name || 'Unnamed actor'}
        </h3>
      </div>
    </Link>
  );
}
