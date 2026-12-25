import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#090b10] text-white">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Not found</h1>
        <Link className="mt-4 inline-block text-violet-300" href="/">
          Back to SoloOS
        </Link>
      </div>
    </main>
  );
}
