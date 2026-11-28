export default function Section({
  id,
  className = "",
  children,
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={className}>
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">{children}</div>
    </section>
  );
}
