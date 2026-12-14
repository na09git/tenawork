import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";

export default function SortMenu({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const selected =
    options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const onPointerDown = (e) =>
      !rootRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function openMenu() {
    setActive(options.indexOf(selected));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function choose(option) {
    close();
    if (option.value !== value) onChange(option.value);
  }

  function handleListKey(e) {
    const last = options.length - 1;
    const moves = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative w-full sm:w-60">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openMenu();
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-10 w-full items-center gap-2 rounded-lg border border-[#E7EFF7] bg-white px-3 text-sm shadow-sm transition hover:border-[#18A999] focus-visible:border-[#18A999] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#18A999]/15"
      >
        <ArrowUpDown className="h-4 w-4 shrink-0 text-[#0F766E]" />
        <span className="whitespace-nowrap text-slate-500">Sort by</span>
        <span className="truncate font-semibold text-[#142D4E]">
          {selected.label}
        </span>
        <ChevronDown
          className={`ml-auto h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            ref={listRef}
            role="listbox"
            tabIndex={-1}
            aria-label="Sort by"
            aria-activedescendant={`sort-option-${options[active]?.value}`}
            onKeyDown={handleListKey}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute right-0 top-full z-30 mt-2 w-full origin-top rounded-xl border border-[#E7EFF7] bg-white p-1.5 shadow-[0_16px_40px_rgba(20,45,78,0.14)] focus:outline-none"
          >
            {options.map((option, index) => {
              const isSelected = option.value === selected.value;
              return (
                <li
                  key={option.value}
                  id={`sort-option-${option.value}`}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => choose(option)}
                  onPointerEnter={() => setActive(index)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                    index === active ? "bg-[#E6F7F5]" : ""
                  } ${isSelected ? "font-semibold text-[#0F766E]" : "text-[#243247]"}`}
                >
                  {option.label}
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} />
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
