import { Link } from 'react-router-dom';

/** Paketin kapsamadığı sayfa yerine gösterilir. */
export default function PlanLocked({ title, planNames }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-outline-variant bg-surface p-8 text-center shadow-sm">
      <span className="material-symbols-outlined text-5xl text-secondary">lock</span>
      <h2 className="mt-3 font-headline-md text-headline-md text-on-background">{title} paketinizde yok</h2>
      <p className="mt-2 text-body-md text-on-surface-variant">
        {planNames?.length
          ? `Bu özellik ${planNames.join(', ')} paketlerinde bulunuyor. Paketinizi yükselterek hemen kullanmaya başlayabilirsiniz.`
          : 'Paketinizi yükselterek bu özelliği kullanabilirsiniz.'}
      </p>
      <Link
        to="/admin/subscription"
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary-container px-5 py-2.5 font-label-md text-label-md text-on-primary-container"
      >
        <span className="material-symbols-outlined text-[20px]">workspace_premium</span>
        Paketleri İncele
      </Link>
    </div>
  );
}
