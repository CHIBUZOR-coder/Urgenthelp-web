import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';
import { adminListUsers, ApiError, type AdminUserSummary, type UserRole } from '@/lib/api';

const PAGE_SIZE = 20;

export function AdminUsers() {
  const navigate = useNavigate();
  const { accessToken } = useAdminAuth();
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState<UserRole | ''>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    adminListUsers({ role: role || null, search: search || null, page, page_size: PAGE_SIZE }, accessToken)
      .then((res) => {
        if (cancelled) return;
        setUsers(res.items);
        setTotal(res.total);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load users.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, role, search, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="p-6 max-w-5xl">
      <h1 className="font-display font-semibold text-xl text-ink">Users</h1>

      <div className="flex items-center gap-3 mt-4">
        <div className="flex items-center gap-2 bg-panel border border-line rounded-xl px-3 h-10 flex-1 max-w-xs">
          <Search className="w-4 h-4 text-ink-faint shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search name, phone, email"
            className="flex-1 bg-transparent outline-none text-sm text-ink placeholder:text-ink-faint"
          />
        </div>
        <select
          value={role}
          onChange={(e) => {
            setPage(1);
            setRole(e.target.value as UserRole | '');
          }}
          className="bg-panel border border-line rounded-xl px-3 h-10 text-sm text-ink"
        >
          <option value="">All roles</option>
          <option value="customer">Customer</option>
          <option value="helper">Helper</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      {error && <p className="text-red-600 text-sm mt-4">{error}</p>}

      <div className="mt-4 bg-panel border border-line rounded-card-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-ink-faint text-xs uppercase tracking-wide">
              <th className="text-left px-4 py-2.5">Name</th>
              <th className="text-left px-4 py-2.5">Phone</th>
              <th className="text-left px-4 py-2.5">Role</th>
              <th className="text-left px-4 py-2.5">Status</th>
              <th className="text-left px-4 py-2.5">ID verified</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr
                key={u.id}
                onClick={() => navigate(`${ADMIN_BASE}/users/${u.id}`)}
                className="border-b border-line last:border-b-0 hover:bg-panel-2 cursor-pointer"
              >
                <td className="px-4 py-3 text-ink font-medium">{u.full_name}</td>
                <td className="px-4 py-3 text-ink-soft">{u.phone}</td>
                <td className="px-4 py-3 text-ink-soft capitalize">{u.role}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                    {u.is_active ? 'Active' : 'Suspended'}
                  </span>
                </td>
                <td className="px-4 py-3 text-ink-soft">{u.is_id_verified ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && (
          <div className="flex justify-center py-8">
            <Spinner className="w-5 h-5 text-ink-faint" />
          </div>
        )}
        {!loading && users.length === 0 && <p className="text-ink-soft text-sm text-center py-8">No users found.</p>}
      </div>

      <div className="flex items-center justify-between mt-4 text-sm text-ink-soft">
        <span>
          Page {page} of {totalPages} · {total} users
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 h-9 rounded-xl border border-line disabled:opacity-40"
          >
            Previous
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 h-9 rounded-xl border border-line disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
