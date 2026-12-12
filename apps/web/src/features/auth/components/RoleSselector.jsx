export default function RoleSelector({ selectedRole, onSelectRole }) {
  const roles = [
    {
      id: "EMPLOYEE",
      title: "I'm a Healthcare Pro",
      description: "Find verified clinical roles matched to your credentials.",
    },
    {
      id: "EMPLOYER",
      title: "I'm Hiring Talent",
      description: "Source vetted clinicians for your hospital or clinic.",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
      {roles.map((role) => {
        const active = selectedRole === role.id;
        return (
          <button
            key={role.id}
            type="button"
            onClick={() => onSelectRole(role.id)}
            className={`p-4 text-left rounded-xl border-2 transition-all ${
              active
                ? "border-[#18A999] bg-[#18A999]/5"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="font-semibold text-[#142D4E]">{role.title}</div>
            <p className="text-xs text-slate-500 mt-1">{role.description}</p>
          </button>
        );
      })}
    </div>
  );
}
