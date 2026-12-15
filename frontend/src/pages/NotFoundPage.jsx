import { Link } from 'react-router-dom';
import { Card } from '../components/ui';

export default function NotFoundPage() {
  return (
    <Card className="mx-auto max-w-md text-center">
      <p className="text-sm font-semibold text-primary">404</p>
      <h1 className="mt-1 text-2xl font-semibold text-ink">Page not found</h1>
      <Link to="/" className="mt-4 inline-block text-primary hover:underline">
        Back to overview
      </Link>
    </Card>
  );
}
