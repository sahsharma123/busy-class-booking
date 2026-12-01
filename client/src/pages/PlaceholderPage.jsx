export default function PlaceholderPage({ title, description }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><h2 className="text-lg font-bold text-slate-900">{title}</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">{description}</p><div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center text-sm text-slate-500">This management screen is ready for its next implementation phase.</div></div>;
}
