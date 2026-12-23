import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Search,
  Sparkles,
  Shirt,
  Wrench,
  Zap,
  Fuel,
  Wind,
  Baby,
  Hammer,
  ChefHat,
  Truck,
  Car,
  HeartHandshake,
  Sprout,
  BookOpen,
  Briefcase,
  Building2,
  PaintRoller,
  PawPrint,
  Tag,
} from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { getCategories, ApiError, type Category } from '@/lib/api';
import { formatNgn } from '@/lib/currency';

const ICONS: { match: RegExp; icon: typeof Sparkles }[] = [
  { match: /air.?condition|\bac\b/i, icon: Wind },
  { match: /appliance/i, icon: Wrench },
  { match: /babysit|child/i, icon: Baby },
  { match: /carpentry|wood/i, icon: Hammer },
  { match: /clean/i, icon: Sparkles },
  { match: /cook/i, icon: ChefHat },
  { match: /dispatch|delivery|errand/i, icon: Truck },
  { match: /driv/i, icon: Car },
  { match: /elder/i, icon: HeartHandshake },
  { match: /electric/i, icon: Zap },
  { match: /garden/i, icon: Sprout },
  { match: /generator|fuel/i, icon: Fuel },
  { match: /tutor|teach/i, icon: BookOpen },
  { match: /laundry|wash/i, icon: Shirt },
  { match: /office.?assist|clerical/i, icon: Briefcase },
  { match: /office.?clean/i, icon: Building2 },
  { match: /paint/i, icon: PaintRoller },
  { match: /pet/i, icon: PawPrint },
  { match: /plumb/i, icon: Wrench },
];

function iconFor(category: Category) {
  const found = ICONS.find((i) => i.match.test(category.name) || i.match.test(category.slug));
  return found?.icon ?? Tag;
}

export function AllServices() {
  const navigate = useNavigate();
  const { setCategory } = useBookingRequest();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then((cats) => {
        if (!cancelled) setCategories(cats.filter((c) => c.is_active));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load services. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = categories.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));

  function pick(category: Category) {
    setCategory(category.slug);
    navigate('/request/job-details');
  }

  return (
    <div className="min-h-screen bg-surface">
      <header className="flex items-center gap-3 px-5 md:px-8 pt-5 pb-3 max-w-2xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display font-semibold text-xl text-ink">All services</h1>
      </header>

      <div className="max-w-2xl mx-auto px-5 md:px-8 pb-10">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-faint absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search services"
            className="w-full h-12 pl-11 pr-4 rounded-pill bg-panel border border-line text-ink placeholder:text-ink-faint outline-none focus:border-brand"
          />
        </div>

        {loading && (
          <div className="flex justify-center py-10">
            <Spinner className="w-6 h-6 text-ink-faint" />
          </div>
        )}

        {error && <p className="text-red-600 text-sm mt-6">{error}</p>}

        {!loading && !error && visible.length === 0 && (
          <p className="text-ink-soft text-sm mt-6 text-center">No services match "{query}".</p>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-5">
          {visible.map((c) => {
            const Icon = iconFor(c);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => pick(c)}
                className="flex flex-col items-start gap-2.5 bg-panel border border-line rounded-card-lg p-4 text-left"
              >
                <span className="w-11 h-11 rounded-full bg-[#EDF2FC] flex items-center justify-center text-brand shrink-0">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="font-semibold text-ink text-sm">{c.name}</span>
                <span className="text-ink-soft text-xs">From {formatNgn(c.base_price_ngn)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
