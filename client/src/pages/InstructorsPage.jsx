import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Edit3, Eye, Plus, RefreshCw, Search, UserRound, X } from 'lucide-react';
import api from '../services/api';

const emptyForm = { name: '', email: '', password: '' };
const getMessage = (error, fallback) => error.response?.data?.message || fallback;
const dateTime = (value) => value ? new Date(value).toLocaleString() : '—';

function Modal({ title, subtitle, children, onClose }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><section role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold text-slate-900">{title}</h2><p className="mt-1 text-sm text-slate-500">{subtitle}</p></div><button onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button></div><div className="mt-6">{children}</div></section></div>;
}

function InstructorForm({ instructor, onClose, onSaved }) {
  const editing = Boolean(instructor);
  const [form, setForm] = useState(instructor ? { name: instructor.name, email: instructor.email, password: '' } : emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.name.trim() || !form.email.trim() || (!editing && form.password.length < 8)) {
      setError(editing ? 'Name and a valid email are required.' : 'Name, a valid email, and a password of at least 8 characters are required.');
      return;
    }
    const payload = { name: form.name.trim(), email: form.email.trim() };
    if (form.password) {
      if (form.password.length < 8) { setError('Password must be at least 8 characters.'); return; }
      payload.password = form.password;
    }
    setSaving(true);
    try {
      const { data } = editing ? await api.put(`/instructors/${instructor.id}`, payload) : await api.post('/instructors', payload);
      onSaved(data.message);
    } catch (requestError) {
      setError(getMessage(requestError, `Unable to ${editing ? 'update' : 'create'} instructor.`));
    } finally { setSaving(false); }
  };
  return <Modal title={editing ? 'Edit instructor' : 'Add instructor'} subtitle={editing ? 'Update account details or set a new password.' : 'Create an account with the INSTRUCTOR role.'} onClose={onClose}><form onSubmit={submit} className="space-y-4"><label className="block text-sm font-medium text-slate-700">Name<input required name="name" value={form.name} onChange={update} className="input mt-1.5 w-full" /></label><label className="block text-sm font-medium text-slate-700">Email<input required name="email" type="email" value={form.email} onChange={update} className="input mt-1.5 w-full" /></label><label className="block text-sm font-medium text-slate-700">{editing ? 'New password (optional)' : 'Password'}<input required={!editing} name="password" type="password" minLength="8" value={form.password} onChange={update} className="input mt-1.5 w-full" autoComplete="new-password" /><p className="mt-1 text-xs font-normal text-slate-500">At least 8 characters. Passwords are never displayed.</p></label>{error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}<div className="flex justify-end gap-3 border-t border-slate-100 pt-5"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button><button disabled={saving} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? 'Saving…' : editing ? 'Save changes' : 'Create instructor'}</button></div></form></Modal>;
}

function InstructorDetails({ instructor, onClose }) {
  return <Modal title="Instructor details" subtitle="Account information" onClose={onClose}><dl className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"><div><dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Name</dt><dd className="mt-1 font-semibold text-slate-800">{instructor.name}</dd></div><div><dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Email</dt><dd className="mt-1 font-semibold text-slate-800">{instructor.email}</dd></div><div><dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Role</dt><dd className="mt-1 font-semibold text-slate-800">{instructor.role}</dd></div><div><dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Created</dt><dd className="mt-1 font-semibold text-slate-800">{dateTime(instructor.createdAt)}</dd></div></dl></Modal>;
}

export default function InstructorsPage() {
  const [filters, setFilters] = useState({ search: '', page: 1, limit: 10 });
  const [instructors, setInstructors] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const params = useMemo(() => Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '')), [filters]);
  const load = async () => {
    setLoading(true); setError('');
    try { const { data } = await api.get('/instructors', { params }); setInstructors(data.data || []); setPagination(data.pagination); }
    catch (requestError) { setError(getMessage(requestError, 'Unable to load instructors.')); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    let active = true;
    api.get('/instructors', { params }).then(({ data }) => {
      if (active) { setInstructors(data.data || []); setPagination(data.pagination); setError(''); setLoading(false); }
    }).catch((requestError) => {
      if (active) { setError(getMessage(requestError, 'Unable to load instructors.')); setLoading(false); }
    });
    return () => { active = false; };
  }, [params]);
  const changeFilter = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value, page: 1 }));
  const saved = (text) => { setModal(null); setNotice(text); load(); };
  const view = async (id) => {
    setError('');
    try { const { data } = await api.get(`/instructors/${id}`); setModal({ type: 'details', instructor: data.data }); }
    catch (requestError) { setError(getMessage(requestError, 'Unable to load instructor details.')); }
  };
  return <div className="space-y-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-medium text-slate-500">Team</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Instructors</h2><p className="mt-1 text-sm text-slate-500">Create and maintain instructor accounts for session scheduling.</p></div><button onClick={() => setModal({ type: 'create' })} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><Plus size={18} />Add instructor</button></div>{notice && <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span className="flex items-center gap-2"><CheckCircle2 size={17} />{notice}</span><button onClick={() => setNotice('')}><X size={16} /></button></div>}{error && <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button onClick={() => setError('')}><X size={16} /></button></div>}<section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex flex-col gap-3 sm:flex-row"><label className="relative block flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input name="search" value={filters.search} onChange={changeFilter} className="input w-full pl-10" placeholder="Search name or email" /></label><button onClick={load} className="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"><RefreshCw size={16} />Refresh</button></div></section><section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">{loading ? <div className="p-12 text-center text-sm text-slate-500">Loading instructors…</div> : instructors.length === 0 ? <div className="p-12 text-center"><UserRound className="mx-auto text-slate-300" size={34} /><p className="mt-3 font-semibold text-slate-700">No instructors found</p><p className="mt-1 text-sm text-slate-500">Add an instructor or adjust your search.</p></div> : <><div className="hidden overflow-x-auto md:block"><table className="w-full text-left"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Instructor</th><th className="px-5 py-3">Email</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Created</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{instructors.map((instructor) => <tr key={instructor.id} className="hover:bg-slate-50/60"><td className="px-5 py-4 font-semibold text-slate-800">{instructor.name}</td><td className="px-5 py-4 text-sm text-slate-600">{instructor.email}</td><td className="px-5 py-4"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{instructor.role}</span></td><td className="px-5 py-4 text-sm text-slate-500">{dateTime(instructor.createdAt)}</td><td className="px-5 py-4"><div className="flex justify-end gap-1"><button onClick={() => view(instructor.id)} title="View details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Eye size={17} /></button><button onClick={() => setModal({ type: 'edit', instructor })} title="Edit instructor" className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 size={17} /></button></div></td></tr>)}</tbody></table></div><div className="divide-y divide-slate-100 md:hidden">{instructors.map((instructor) => <article key={instructor.id} className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-slate-800">{instructor.name}</p><p className="mt-1 text-sm text-slate-500">{instructor.email}</p></div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{instructor.role}</span></div><div className="mt-4 flex gap-2"><button onClick={() => view(instructor.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600"><Eye size={15} />Details</button><button onClick={() => setModal({ type: 'edit', instructor })} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600"><Edit3 size={15} />Edit</button></div></article>)}</div></>}<div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-500">{pagination ? `${pagination.total} total instructors` : '—'}</p><div className="flex items-center gap-2"><select value={filters.limit} onChange={(event) => setFilters((current) => ({ ...current, page: 1, limit: Number(event.target.value) }))} className="input py-1.5 text-sm"><option value="10">10 / page</option><option value="25">25 / page</option><option value="50">50 / page</option></select><button disabled={!pagination || pagination.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronLeft size={17} /></button><span className="text-sm text-slate-600">{pagination ? `${pagination.page} / ${Math.max(1, pagination.totalPages)}` : '—'}</span><button disabled={!pagination || pagination.page >= pagination.totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))} className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"><ChevronRight size={17} /></button></div></div></section>{modal?.type === 'create' && <InstructorForm onClose={() => setModal(null)} onSaved={saved} />}{modal?.type === 'edit' && <InstructorForm instructor={modal.instructor} onClose={() => setModal(null)} onSaved={saved} />}{modal?.type === 'details' && <InstructorDetails instructor={modal.instructor} onClose={() => setModal(null)} />}</div>;
}
