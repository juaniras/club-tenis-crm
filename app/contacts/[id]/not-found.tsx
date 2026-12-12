import Link from "next/link";

export default function ContactNotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-xl font-semibold">Contact not found</h1>
      <p className="mt-2 text-stone-600">There is no contact with that identifier.</p>
      <Link href="/contacts" className="mt-4 inline-block underline">Back to all contacts</Link>
    </div>
  );
}
