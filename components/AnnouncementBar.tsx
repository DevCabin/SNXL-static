import Link from "next/link";

export default function AnnouncementBar() {
  return (
    <div className="bg-charcoal text-silver">
      <p className="mx-auto max-w-7xl px-4 py-2 text-center font-mono text-xs font-bold uppercase tracking-wider sm:px-6">
        <Link href="/how-ordering-works" className="hover:underline underline-offset-4">
          Graphic tees up to 5XL · Request online, no payment collected →
        </Link>
      </p>
    </div>
  );
}
