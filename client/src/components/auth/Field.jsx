
export const inputBase =
  'w-full rounded-lg border border-border bg-surface py-2.5 pl-9 text-ink focus:outline-2 focus:outline-brand'

export default function Field({ icon: Icon, label, children }) {
  return (
    <label className="block text-sm font-medium text-ink">
      {label}
      <span className="relative mt-1.5 block font-normal">
        <Icon
          aria-hidden="true"
          size={16}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
        />
        {children}
      </span>
    </label>
  )
}
