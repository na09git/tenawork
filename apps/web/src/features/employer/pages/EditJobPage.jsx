import { useParams } from "react-router-dom";

export default function EditJobPage() {
  const { id } = useParams();

  return (
    <section className="rounded-xl border border-[#E7EFF7] bg-white p-6">
      <h1 className="text-xl font-extrabold text-[#142D4E]">Edit job</h1>
      <p className="mt-1 text-sm text-slate-500">
        Edit job placeholder ({id}).
      </p>
    </section>
  );
}
